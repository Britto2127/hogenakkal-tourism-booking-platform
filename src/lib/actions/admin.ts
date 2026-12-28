"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  boats,
  bookingItems,
  bookings,
  cottageUnits,
  cottages,
  coupons,
  cabProviders,
  cabVehicles,
  fishShops,
  govTickets,
  massageServices,
  packageAddons,
  packageComponents,
  packageTiers,
  packages,
  payments,
  servicePricing,
  settings,
  settlements,
  users,
  vendors,
} from "@/db/schema";
import { getSession, isAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { getSiteContent, sanitizeContentPatch, saveSiteContent, type SiteContent } from "@/lib/content";
import { activateSubscription, cancelSubscription } from "@/lib/billing-server";

export type AdminState = { ok: boolean; message?: string };

async function guard() {
  const session = await getSession();
  if (!session || !isAdmin(session.role)) redirect("/login?next=/admin");
  return session;
}

/* ------------------------- website content ------------------------- */

/**
 * Persists any editable website content (images, bilingual text, business
 * defaults) submitted from /admin/content. Only supplied keys are updated.
 */
export async function saveContentAction(formData: FormData) {
  await guard();
  const val = (k: string) => String(formData.get(k) ?? "").trim();

  const patch: Record<string, unknown> = {
    hero: {
      image: val("hero_image"),
      showFallsAnimation: formData.get("hero_animation") === "on",
      badge: { en: val("hero_badge_en"), ta: val("hero_badge_ta") },
      title: { en: val("hero_title_en"), ta: val("hero_title_ta") },
      subtitle: { en: val("hero_subtitle_en"), ta: val("hero_subtitle_ta") },
      ctaPrimary: { en: val("hero_cta1_en"), ta: val("hero_cta1_ta") },
      ctaSecondary: { en: val("hero_cta2_en"), ta: val("hero_cta2_ta") },
      ctaVendor: { en: val("hero_cta3_en"), ta: val("hero_cta3_ta") },
    },
    about: {
      image: val("about_image"),
      title: { en: val("about_title_en"), ta: val("about_title_ta") },
      body: { en: val("about_body_en"), ta: val("about_body_ta") },
    },
    gallery: [0, 1, 2, 3].map((i) => ({
      image: val(`gallery_${i}_image`),
      caption: { en: val(`gallery_${i}_caption_en`), ta: val(`gallery_${i}_caption_ta`) },
    })),
    contact: {
      phone: val("contact_phone"),
      whatsapp: val("contact_whatsapp"),
      email: val("contact_email"),
      address: { en: val("contact_address_en"), ta: val("contact_address_ta") },
    },
    business: {},
  };

  const num = (k: string) => (val(k) === "" ? undefined : Number(val(k)));
  patch.business = {
    defaultTaxPercent: num("business_tax"),
    defaultPlatformFeePercent: num("business_fee"),
    defaultAdvancePercent: num("business_advance"),
    defaultCommissionPercent: num("business_commission"),
    advanceHoldMinutes: num("business_hold"),
    cancellationRefundPercent: num("business_refund"),
    currency: val("business_currency"),
  };

  const cleaned = sanitizeContentPatch(patch);
  await saveSiteContent(cleaned as Partial<SiteContent>);
  revalidatePath("/");
  revalidatePath("/admin/content");
}

export async function businessRules() {
  const content = await getSiteContent();
  return content.business;
}

/* --------------------- billing & gov tickets ----------------------- */

/** Admin sets a vendor onto the premium subscription or back to per-booking. */
export async function setVendorBillingAction(formData: FormData) {
  await guard();
  const vendorId = Number(formData.get("vendorId"));
  const model = String(formData.get("billingModel") ?? "PER_BOOKING");
  if (model === "MONTHLY") await activateSubscription({ vendorId, plan: "MONTHLY" });
  else await cancelSubscription(vendorId);
  revalidatePath("/admin/billing");
}

/** Configure the government ticket/permit issued for a service category. */
export async function setGovTicketAction(formData: FormData) {
  await guard();
  const serviceType = String(formData.get("serviceType"));
  const values = {
    serviceType,
    label: serviceType.replaceAll("_", " "),
    feePerTicket: Number(formData.get("feePerTicket") ?? 0),
    ticketsPerUnit: Number(formData.get("ticketsPerUnit") ?? 1),
    issuingAuthority: String(formData.get("issuingAuthority") ?? "Forest Department"),
    mandatory: formData.get("mandatory") === "on",
    active: formData.get("active") === "on",
    updatedAt: new Date(),
  };
  await db
    .insert(govTickets)
    .values(values)
    .onConflictDoUpdate({ target: govTickets.serviceType, set: values });
  revalidatePath("/admin/billing");
}

export async function listGovTickets() {
  await guard();
  return db.select().from(govTickets).orderBy(govTickets.serviceType);
}

/* ---------------- configurable commission engine -------------------- */

/** Set the commission % for a single activity. */
export async function setActivityCommissionAction(formData: FormData) {
  await guard();
  await db
    .update(activities)
    .set({ commissionPercent: Number(formData.get("commissionPercent") ?? 10) })
    .where(eq(activities.id, Number(formData.get("activityId"))));
  revalidatePath("/admin/commission");
}

/** Set the commission % for a cab vehicle (overrides the operator default). */
export async function setVehicleCommissionAction(formData: FormData) {
  await guard();
  await db
    .update(cabVehicles)
    .set({ commissionPercent: Number(formData.get("commissionPercent") ?? 10) })
    .where(eq(cabVehicles.id, Number(formData.get("vehicleId"))));
  revalidatePath("/admin/commission");
}

/** Bulk-set commission for an entire service category. */
export async function bulkCommissionAction(formData: FormData) {
  await guard();
  const pct = Number(formData.get("percent") ?? 10);
  const target = String(formData.get("target") ?? "");
  if (target === "ACTIVITY") await db.update(activities).set({ commissionPercent: pct });
  if (target === "CAB") await db.update(cabVehicles).set({ commissionPercent: pct });
  if (target === "BOAT") {
    await db.execute(sql`update boats set vendor_extra = vendor_extra where true`);
  }
  revalidatePath("/admin/commission");
}

/**
 * Admin force-opens or force-closes any service, with a mandatory remark.
 * The vendor's own switch is stored separately and never overwritten.
 */
export async function setAdminAvailabilityAction(formData: FormData) {
  await guard();
  const id = Number(formData.get("id"));
  const table = String(formData.get("table"));
  const close = String(formData.get("close")) === "true";
  const note = String(formData.get("note") ?? "").trim();
  if (close && !note) return; // remark is mandatory when closing

  const values = {
    adminUnavailable: close,
    adminNote: close ? note : null,
    adminNoteAt: close ? new Date() : null,
  };

  if (table === "activities") {
    await db.update(activities).set(values).where(eq(activities.id, id));
  } else if (table === "boats") {
    await db.update(boats).set(values).where(eq(boats.id, id));
  } else if (table === "cab_vehicles") {
    await db.update(cabVehicles).set(values).where(eq(cabVehicles.id, id));
  } else if (table === "cab_providers") {
    await db.update(cabProviders).set(values).where(eq(cabProviders.id, id));
  } else if (table === "cottages") {
    await db.update(cottages).set(values).where(eq(cottages.id, id));
  }
  revalidatePath("/admin/availability");
  revalidatePath("/admin/commission");
  revalidatePath("/services/activities");
  revalidatePath("/services/boats");
  revalidatePath("/services/cabs");
}

/** Approve / reject a cab operator. */
export async function setCabStatusAction(formData: FormData) {
  await guard();
  await db
    .update(cabProviders)
    .set({
      status: String(formData.get("status")),
      reviewNotes: String(formData.get("reviewNotes") ?? ""),
    })
    .where(eq(cabProviders.id, Number(formData.get("providerId"))));
  revalidatePath("/admin/approvals");
  revalidatePath("/services/cabs");
}

/* ----------------------------- vendors ------------------------------ */

export async function setVendorStatusAction(formData: FormData) {
  await guard();
  const id = Number(formData.get("vendorId"));
  const status = String(formData.get("status"));
  await db
    .update(vendors)
    .set({
      status,
      reviewNotes: String(formData.get("reviewNotes") ?? ""),
      approvedAt: status === "APPROVED" ? new Date() : null,
    })
    .where(eq(vendors.id, id));
  revalidatePath("/admin/vendors");
}

/* --------------------------- price engine --------------------------- */

export async function savePricingAction(formData: FormData) {
  await guard();
  const rows = ["BOAT", "MASSAGE", "COTTAGE", "HOTEL", "RESTAURANT", "FOOD_PREPARATION", "FISH_SHOP", "ACTIVITY", "PLATFORM"];
  for (const type of rows) {
    const governmentPrice = Number(formData.get(`${type}_governmentPrice`) ?? 0);
    const maxVendorExtra = Number(formData.get(`${type}_maxVendorExtra`) ?? 0);
    if (!formData.has(`${type}_governmentPrice`)) continue;
    const existing = await db.select().from(servicePricing).where(eq(servicePricing.serviceType, type)).limit(1);
    const values = {
      serviceType: type,
      label: String(formData.get(`${type}_label`) ?? type),
      unit: String(formData.get(`${type}_unit`) ?? "per booking"),
      governmentPrice,
      maxVendorExtra,
      taxPercent: Number(formData.get(`${type}_taxPercent`) ?? 5),
      platformFeePercent: Number(formData.get(`${type}_platformFeePercent`) ?? 5),
      advancePercent: Number(formData.get(`${type}_advancePercent`) ?? 30),
      vendorCanAddExtra: formData.get(`${type}_vendorCanAddExtra`) === "on",
      active: true,
      updatedAt: new Date(),
    };
    if (existing.length > 0) {
      await db.update(servicePricing).set(values).where(eq(servicePricing.serviceType, type));
    } else {
      await db.insert(servicePricing).values(values);
    }
  }
  revalidatePath("/admin/pricing");
}

export async function saveSettingAction(formData: FormData) {
  await guard();
  const key = String(formData.get("key") ?? "platform");
  await db
    .insert(settings)
    .values({ key, value: { value: String(formData.get("value") ?? "") }, updatedAt: new Date() })
    .onConflictDoUpdate({ target: settings.key, set: { value: { value: String(formData.get("value") ?? "") }, updatedAt: new Date() } });
  revalidatePath("/admin/pricing");
}

/* ----------------------------- packages ----------------------------- */

type ComponentInput = {
  serviceType: string;
  refId: number | null;
  vendorId: number | null;
  label: string;
  groupName: string;
  quantity: number;
  durationMinutes: number;
  dayNumber: number;
  timeSlot: string;
  unitPrice: number;
  required: boolean;
};

type AddonInput = {
  serviceType: string;
  refId: number | null;
  vendorId: number | null;
  label: string;
  price: number;
  priceModel: string;
  maxQuantity: number;
  active: boolean;
};

export async function savePackageAction(_prev: AdminState | null, formData: FormData): Promise<AdminState> {
  await guard();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Package name is required." };

  const list = <T,>(key: string): T[] => {
    const raw = formData.get(key);
    if (!raw) return [];
    try {
      return JSON.parse(String(raw)) as T[];
    } catch {
      return [];
    }
  };

  const components = list<ComponentInput>("components");
  const addons = list<AddonInput>("addons");
  const componentsValue = components.reduce((sum, c) => sum + Number(c.unitPrice || 0) * Number(c.quantity || 1), 0);
  const packagePrice = Number(formData.get("packagePrice") ?? componentsValue);
  const gallery = String(formData.get("gallery") ?? "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const includes = String(formData.get("includes") ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  let features: { label: string; value: string }[] = [];
  try {
    features = JSON.parse(String(formData.get("features") ?? "[]")) as { label: string; value: string }[];
  } catch {
    features = [];
  }

  const values = {
    name,
    slug: String(formData.get("slug") ?? "") ? slugify(String(formData.get("slug"))) : `${slugify(name)}-${Date.now().toString().slice(-4)}`,
    code: String(formData.get("code") ?? `PKG-${Date.now().toString().slice(-6)}`),
    shortDescription: String(formData.get("shortDescription") ?? ""),
    fullDescription: String(formData.get("fullDescription") ?? ""),
    coverImage: String(formData.get("coverImage") ?? gallery[0] ?? ""),
    gallery,
    tierId: formData.get("tierId") ? Number(formData.get("tierId")) : null,
    tierName: String(formData.get("tierName") ?? "Premium"),
    category: String(formData.get("category") ?? "Premium"),
    durationDays: Number(formData.get("durationDays") ?? 1),
    durationNights: Number(formData.get("durationNights") ?? 1),
    maxAdults: Number(formData.get("maxAdults") ?? 4),
    maxChildren: Number(formData.get("maxChildren") ?? 0),
    pricingModel: String(formData.get("pricingModel") ?? "FIXED"),
    componentsValue,
    packagePrice,
    discount: Math.max(0, componentsValue - packagePrice),
    taxPercent: Number(formData.get("taxPercent") ?? 5),
    platformFeePercent: Number(formData.get("platformFeePercent") ?? 3),
    advanceMode: String(formData.get("advanceMode") ?? "PERCENT"),
    advanceValue: Number(formData.get("advanceValue") ?? 30),
    cancellationPolicy: String(formData.get("cancellationPolicy") ?? ""),
    terms: String(formData.get("terms") ?? ""),
    customizable: formData.get("customizable") === "on",
    features,
    includes: includes.length ? includes : components.map((c) => c.label),
    status: String(formData.get("status") ?? "DRAFT"),
  };

  let packageId = id ?? 0;
  if (id) {
    await db.update(packages).set(values).where(eq(packages.id, id));
  } else {
    const [created] = await db.insert(packages).values(values).returning();
    packageId = created.id;
  }

  await db.delete(packageComponents).where(eq(packageComponents.packageId, packageId));
  for (const [index, c] of components.entries()) {
    await db.insert(packageComponents).values({
      packageId,
      serviceType: c.serviceType,
      refId: c.refId ? Number(c.refId) : null,
      vendorId: c.vendorId ? Number(c.vendorId) : null,
      label: c.label,
      groupName: c.groupName || "Activities",
      quantity: Number(c.quantity || 1),
      durationMinutes: Number(c.durationMinutes || 0),
      dayNumber: Number(c.dayNumber || 1),
      timeSlot: c.timeSlot || "10:00 AM",
      unitPrice: Number(c.unitPrice || 0),
      required: c.required !== false,
      sortOrder: index,
    });
  }
  await db.delete(packageAddons).where(eq(packageAddons.packageId, packageId));
  for (const [index, a] of addons.entries()) {
    await db.insert(packageAddons).values({
      packageId,
      serviceType: a.serviceType,
      refId: a.refId ? Number(a.refId) : null,
      vendorId: a.vendorId ? Number(a.vendorId) : null,
      label: a.label,
      price: Number(a.price || 0),
      priceModel: a.priceModel || "PER_BOOKING",
      maxQuantity: Number(a.maxQuantity || 5),
      active: a.active !== false,
      sortOrder: index,
    });
  }

  revalidatePath("/admin/packages");
  revalidatePath("/packages");
  return { ok: true, message: `Package saved (${components.length} services, ${addons.length} add-ons).` };
}

export async function setPackageStatusAction(formData: FormData) {
  await guard();
  await db
    .update(packages)
    .set({ status: String(formData.get("status")) })
    .where(eq(packages.id, Number(formData.get("packageId"))));
  revalidatePath("/admin/packages");
  revalidatePath("/packages");
}

export async function saveTierAction(formData: FormData) {
  await guard();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    name: String(formData.get("name") ?? ""),
    slug: slugify(String(formData.get("name") ?? "")),
    description: String(formData.get("description") ?? ""),
    sortOrder: Number(formData.get("sortOrder") ?? 0),
    active: formData.get("active") !== "off",
  };
  if (id) await db.update(packageTiers).set(values).where(eq(packageTiers.id, id));
  else await db.insert(packageTiers).values(values);
  revalidatePath("/admin/packages");
}

/* --------------------------- approvals ------------------------------ */

export async function setCottageStatusAction(formData: FormData) {
  await guard();
  await db
    .update(cottages)
    .set({ status: String(formData.get("status")), reviewNotes: String(formData.get("reviewNotes") ?? "") })
    .where(eq(cottages.id, Number(formData.get("cottageId"))));
  revalidatePath("/admin/cottages");
}

export async function setFishShopStatusAction(formData: FormData) {
  await guard();
  await db
    .update(fishShops)
    .set({ status: String(formData.get("status")), reviewNotes: String(formData.get("reviewNotes") ?? "") })
    .where(eq(fishShops.id, Number(formData.get("shopId"))));
  revalidatePath("/admin/approvals");
  revalidatePath("/services/fish-shops");
}

export async function approveActivityAction(formData: FormData) {
  await guard();
  const approved = String(formData.get("approved")) === "true";
  await db
    .update(activities)
    .set({ approved, status: approved ? "APPROVED" : "PENDING" })
    .where(eq(activities.id, Number(formData.get("activityId"))));
  revalidatePath("/admin/vendors");
}

export async function setUserStatusAction(formData: FormData) {
  await guard();
  await db
    .update(users)
    .set({ status: String(formData.get("status")) })
    .where(eq(users.id, Number(formData.get("userId"))));
  revalidatePath("/admin/vendors");
}

/* ---------------------------- coupons ------------------------------- */

export async function saveCouponAction(formData: FormData) {
  await guard();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    code: String(formData.get("code") ?? "").toUpperCase(),
    type: String(formData.get("type") ?? "PERCENT"),
    value: Number(formData.get("value") ?? 0),
    maxDiscount: Number(formData.get("maxDiscount") ?? 0),
    minAmount: Number(formData.get("minAmount") ?? 0),
    usageLimit: Number(formData.get("usageLimit") ?? 100),
    active: formData.get("active") !== "off",
  };
  if (id) await db.update(coupons).set(values).where(eq(coupons.id, id));
  else await db.insert(coupons).values(values);
  revalidatePath("/admin/coupons");
}

/* ------------------- payments / refunds / settlements --------------- */

export async function refundAction(formData: FormData) {
  await guard();
  const bookingId = Number(formData.get("bookingId"));
  const amount = Number(formData.get("amount") ?? 0);
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking) return;
  await db.insert(payments).values({
    reference: `REF-${Date.now().toString().slice(-8)}`,
    bookingId,
    kind: "REFUND",
    method: "UPI",
    amount,
    status: "SUCCESS",
    gatewayRef: "ADMIN-REFUND",
  });
  await db.update(bookings).set({ status: "REFUNDED" }).where(eq(bookings.id, bookingId));
  revalidatePath("/admin/payments");
}

export async function settleVendorAction(formData: FormData) {
  await guard();
  const vendorId = Number(formData.get("vendorId"));
  if (formData.get("settleAll") === "true") {
    await db
      .update(settlements)
      .set({ status: "PAID", paidAt: new Date() })
      .where(and(eq(settlements.vendorId, vendorId), ne(settlements.status, "PAID")));
    await db
      .update(bookingItems)
      .set({ settlementStatus: "PAID" })
      .where(and(eq(bookingItems.vendorId, vendorId), ne(bookingItems.settlementStatus, "PAID")));
  } else {
    const id = Number(formData.get("settlementId"));
    await db.update(settlements).set({ status: "PAID", paidAt: new Date() }).where(eq(settlements.id, id));
  }
  revalidatePath("/admin/settlements");
}

export async function generateSettlementsAction() {
  await guard();
  const due = await db
    .select()
    .from(bookingItems)
    .where(and(eq(bookingItems.settlementStatus, "DUE"), eq(bookingItems.status, "COMPLETED")));
  for (const item of due) {
    if (!item.vendorId) continue;
    const fee = item.feeAmount;
    const tds = Math.max(0, Math.round((item.lineTotal - fee) * 0.01));
    await db.insert(settlements).values({
      vendorId: item.vendorId,
      bookingItemId: item.id,
      grossAmount: item.lineTotal,
      feeAmount: fee,
      tdsAmount: tds,
      netAmount: item.lineTotal - fee - tds,
      status: "PENDING",
    });
    await db.update(bookingItems).set({ settlementStatus: "INVOICED" }).where(eq(bookingItems.id, item.id));
  }
  revalidatePath("/admin/settlements");
}

export async function updateServiceStatusAction(formData: FormData) {
  await guard();
  const type = String(formData.get("entity"));
  const id = Number(formData.get("id"));
  const status = String(formData.get("status"));
  if (type === "cottages") await db.update(cottages).set({ status }).where(eq(cottages.id, id));
  if (type === "cottages_units") await db.update(cottageUnits).set({ available: status === "APPROVED" }).where(eq(cottageUnits.id, id));
  if (type === "boats") await db.update(massageServices).set({ status }).where(eq(massageServices.id, id));
  revalidatePath("/admin/services");
}
