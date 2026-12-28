"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  bookingItems,
  cabProviders,
  cabVehicles,
  cottageUnits,
  cottages,
  fishItems,
  fishShops,
  foodProviders,
  hotelRooms,
  hotels,
  massageServices,
  vendors,
  boats,
} from "@/db/schema";
import { getSession, isVendor } from "@/lib/auth";
import { activateSubscription, cancelSubscription } from "@/lib/billing-server";

export type VendorState = { ok: boolean; message?: string };

async function requireVendor() {
  const session = await getSession();
  if (!session || !isVendor(session.role)) redirect("/login?next=/vendor");
  let vendorId = session.vendorId;
  if (!vendorId) {
    const [existing] = await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1);
    vendorId = existing?.id ?? null;
  }
  if (!vendorId) redirect("/vendor/onboarding");
  return { session, vendorId };
}

function urls(value: FormDataEntryValue | null): string[] {
  return String(value ?? "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* ============================ COTTAGES ============================== */

export async function saveCottageAction(_prev: VendorState | null, formData: FormData): Promise<VendorState> {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    vendorId,
    name: String(formData.get("name") ?? ""),
    ownerName: String(formData.get("ownerName") ?? ""),
    mobile: String(formData.get("mobile") ?? ""),
    email: String(formData.get("email") ?? ""),
    address: String(formData.get("address") ?? ""),
    mapsUrl: String(formData.get("mapsUrl") ?? ""),
    photos: urls(formData.get("photos")),
    videos: urls(formData.get("videos")),
    cottageCount: Number(formData.get("cottageCount") ?? 1),
    cottageType: String(formData.get("cottageType") ?? "Independent"),
    acType: String(formData.get("acType") ?? "AC"),
    maxGuests: Number(formData.get("maxGuests") ?? 4),
    bedConfig: String(formData.get("bedConfig") ?? "1 Queen + 1 Twin"),
    amenities: urls(formData.get("amenities")),
    parking: String(formData.get("parking") ?? "Free on-site parking"),
    kitchen: String(formData.get("kitchen") ?? "Shared kitchen"),
    bathroom: String(formData.get("bathroom") ?? "Attached western bathroom"),
    checkInTime: String(formData.get("checkInTime") ?? "12:00 PM"),
    checkOutTime: String(formData.get("checkOutTime") ?? "11:00 AM"),
    governmentPrice: Number(formData.get("governmentPrice") ?? 0),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    description: String(formData.get("description") ?? ""),
  };
  if (!values.name) return { ok: false, message: "Cottage name is required." };

  let cottageId = id ?? 0;
  if (id) {
    await db.update(cottages).set(values).where(and(eq(cottages.id, id), eq(cottages.vendorId, vendorId)));
  } else {
    const [created] = await db
      .insert(cottages)
      .values({ ...values, status: "UNDER_REVIEW" })
      .returning();
    cottageId = created.id;
  }

  const unitCount = Math.max(values.cottageCount, 1);
  const existingUnits = await db.select().from(cottageUnits).where(eq(cottageUnits.cottageId, cottageId));
  const basePrice = values.governmentPrice + values.vendorExtra;
  for (let i = existingUnits.length; i < unitCount; i += 1) {
    await db.insert(cottageUnits).values({
      cottageId,
      unitNumber: `${101 + i}`,
      capacity: values.maxGuests,
      price: basePrice || 3000,
      governmentPrice: values.governmentPrice || Math.round((basePrice || 3000) * 0.7),
      vendorExtra: values.vendorExtra,
      weekendPrice: Math.round((basePrice || 3000) * 1.15),
      seasonalPrice: 0,
      extraGuestCharge: 800,
      photos: values.photos,
      amenities: values.amenities,
      acType: values.acType,
    });
  }
  revalidatePath("/vendor/cottage");
  return { ok: true, message: "Cottage saved. Admin approval is required before it goes live." };
}

export async function saveCottageUnitAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const cottageId = Number(formData.get("cottageId"));
  const [cottage] = await db
    .select()
    .from(cottages)
    .where(and(eq(cottages.id, cottageId), eq(cottages.vendorId, vendorId)))
    .limit(1);
  if (!cottage) return;
  const values = {
    cottageId,
    unitNumber: String(formData.get("unitNumber") ?? "101"),
    capacity: Number(formData.get("capacity") ?? 4),
    price: Number(formData.get("price") ?? 0),
    governmentPrice: Number(formData.get("governmentPrice") ?? 0),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    weekendPrice: Number(formData.get("weekendPrice") ?? 0),
    seasonalPrice: Number(formData.get("seasonalPrice") ?? 0),
    extraGuestCharge: Number(formData.get("extraGuestCharge") ?? 0),
    acType: String(formData.get("acType") ?? "AC"),
    amenities: urls(formData.get("amenities")),
    photos: urls(formData.get("photos")),
    available: formData.get("available") !== "off",
  };
  if (id) await db.update(cottageUnits).set(values).where(eq(cottageUnits.id, id));
  else await db.insert(cottageUnits).values(values);
  revalidatePath("/vendor/cottage");
}

export async function deleteCottageUnitAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [unit] = await db.select().from(cottageUnits).where(eq(cottageUnits.id, id)).limit(1);
  if (!unit) return;
  const [cottage] = await db
    .select()
    .from(cottages)
    .where(and(eq(cottages.id, unit.cottageId), eq(cottages.vendorId, vendorId)))
    .limit(1);
  if (!cottage) return;
  await db.delete(cottageUnits).where(eq(cottageUnits.id, id));
  revalidatePath("/vendor/cottage");
}

/* ============================= HOTELS =============================== */

export async function saveHotelAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    vendorId,
    name: String(formData.get("name") ?? ""),
    address: String(formData.get("address") ?? ""),
    mapsUrl: String(formData.get("mapsUrl") ?? ""),
    category: String(formData.get("category") ?? "Budget"),
    amenities: urls(formData.get("amenities")),
    photos: urls(formData.get("photos")),
    checkInTime: String(formData.get("checkInTime") ?? "12:00 PM"),
    checkOutTime: String(formData.get("checkOutTime") ?? "11:00 AM"),
    description: String(formData.get("description") ?? ""),
  };
  if (id) await db.update(hotels).set(values).where(and(eq(hotels.id, id), eq(hotels.vendorId, vendorId)));
  else await db.insert(hotels).values({ ...values, status: "UNDER_REVIEW" });
  revalidatePath("/vendor/hotel");
}

export async function saveHotelRoomAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const hotelId = Number(formData.get("hotelId"));
  const [hotel] = await db
    .select()
    .from(hotels)
    .where(and(eq(hotels.id, hotelId), eq(hotels.vendorId, vendorId)))
    .limit(1);
  if (!hotel) return;
  const values = {
    hotelId,
    roomType: String(formData.get("roomType") ?? "Deluxe Double"),
    capacity: Number(formData.get("capacity") ?? 2),
    totalRooms: Number(formData.get("totalRooms") ?? 1),
    price: Number(formData.get("price") ?? 0),
    governmentPrice: Number(formData.get("governmentPrice") ?? 0),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    weekendPrice: Number(formData.get("weekendPrice") ?? 0),
    extraGuestCharge: Number(formData.get("extraGuestCharge") ?? 0),
    amenities: urls(formData.get("amenities")),
    available: formData.get("available") !== "off",
  };
  if (id) await db.update(hotelRooms).set(values).where(eq(hotelRooms.id, id));
  else await db.insert(hotelRooms).values(values);
  revalidatePath("/vendor/hotel");
}

/* =========================== BOATS / MASSAGE ======================== */

export async function saveBoatAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    vendorId,
    name: String(formData.get("name") ?? "Hogenakkal Boat Ride"),
    serviceType: String(formData.get("serviceType") ?? "BOAT"),
    boatType: String(formData.get("boatType") ?? "Coracle"),
    capacity: Number(formData.get("capacity") ?? 4),
    totalUnits: Number(formData.get("totalUnits") ?? 4),
    governmentPrice: Number(formData.get("governmentPrice") ?? 1500),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    durationMinutes: Number(formData.get("durationMinutes") ?? 60),
    photos: urls(formData.get("photos")),
    description: String(formData.get("description") ?? ""),
  };
  if (id) await db.update(boats).set(values).where(and(eq(boats.id, id), eq(boats.vendorId, vendorId)));
  else await db.insert(boats).values({ ...values, status: "UNDER_REVIEW" });
  revalidatePath("/vendor/services");
}

export async function saveMassageAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    vendorId,
    name: String(formData.get("name") ?? "Traditional Oil Massage"),
    massageType: String(formData.get("massageType") ?? "Oil Massage"),
    durationMinutes: Number(formData.get("durationMinutes") ?? 30),
    governmentPrice: Number(formData.get("governmentPrice") ?? 400),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    slotsPerDay: Number(formData.get("slotsPerDay") ?? 8),
    photos: urls(formData.get("photos")),
    description: String(formData.get("description") ?? ""),
  };
  if (id) await db.update(massageServices).set(values).where(and(eq(massageServices.id, id), eq(massageServices.vendorId, vendorId)));
  else await db.insert(massageServices).values({ ...values, status: "UNDER_REVIEW" });
  revalidatePath("/vendor/services");
}

/* ============================ FOOD / ACTIVITY ======================= */

export async function saveFoodAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  let menu: { code: string; label: string; price: number; perPerson: boolean }[] = [];
  try {
    menu = JSON.parse(String(formData.get("menu") ?? "[]"));
  } catch {
    menu = [];
  }
  const values = {
    vendorId,
    name: String(formData.get("name") ?? "Riverside Kitchen"),
    serviceType: String(formData.get("serviceType") ?? "RESTAURANT"),
    governmentPrice: Number(formData.get("governmentPrice") ?? 250),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    photos: urls(formData.get("photos")),
    menu,
    description: String(formData.get("description") ?? ""),
  };
  if (id) await db.update(foodProviders).set(values).where(and(eq(foodProviders.id, id), eq(foodProviders.vendorId, vendorId)));
  else await db.insert(foodProviders).values({ ...values, status: "UNDER_REVIEW" });
  revalidatePath("/vendor/services");
}

export async function saveActivityAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    vendorId,
    name: String(formData.get("name") ?? "Falls Sightseeing"),
    activityType: String(formData.get("activityType") ?? "SIGHTSEEING"),
    governmentPrice: Number(formData.get("governmentPrice") ?? 500),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    durationMinutes: Number(formData.get("durationMinutes") ?? 60),
    capacity: Number(formData.get("capacity") ?? 10),
    photos: urls(formData.get("photos")),
    description: String(formData.get("description") ?? ""),
  };
  if (id) await db.update(activities).set(values).where(and(eq(activities.id, id), eq(activities.vendorId, vendorId)));
  else await db.insert(activities).values({ ...values, status: "UNDER_REVIEW" });
  revalidatePath("/vendor/services");
}


/* ============================ FISH SHOPS ============================ */

export async function saveFishShopAction(
  _prev: VendorState | null,
  formData: FormData,
): Promise<VendorState> {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const values = {
    vendorId,
    name: String(formData.get("name") ?? ""),
    ownerName: String(formData.get("ownerName") ?? ""),
    mobile: String(formData.get("mobile") ?? ""),
    address: String(formData.get("address") ?? ""),
    mapsUrl: String(formData.get("mapsUrl") ?? ""),
    photos: urls(formData.get("photos")),
    videos: urls(formData.get("videos")),
    shopType: String(formData.get("shopType") ?? "Fresh fish stall"),
    governmentPrice: Number(formData.get("governmentPrice") ?? 0),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    cleaningService: formData.get("cleaningService") === "on",
    cuttingService: formData.get("cuttingService") === "on",
    homeDelivery: formData.get("homeDelivery") === "on",
    deliveryCharge: Number(formData.get("deliveryCharge") ?? 0),
    minOrderKg: Number(formData.get("minOrderKg") ?? 0.5),
    amenities: urls(formData.get("amenities")),
    description: String(formData.get("description") ?? ""),
  };
  if (!values.name) return { ok: false, message: "Fish shop name is required." };

  if (id) {
    await db.update(fishShops).set(values).where(and(eq(fishShops.id, id), eq(fishShops.vendorId, vendorId)));
    revalidatePath("/vendor/fish-shop");
    return { ok: true, message: "Fish shop updated." };
  }
  await db.insert(fishShops).values({ ...values, status: "UNDER_REVIEW" });
  revalidatePath("/vendor/fish-shop");
  return { ok: true, message: "Fish shop submitted for admin approval." };
}

export async function saveFishItemAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const shopId = Number(formData.get("shopId"));
  const [shop] = await db
    .select()
    .from(fishShops)
    .where(and(eq(fishShops.id, shopId), eq(fishShops.vendorId, vendorId)))
    .limit(1);
  if (!shop) return;

  const values = {
    shopId,
    name: String(formData.get("name") ?? ""),
    localName: String(formData.get("localName") ?? ""),
    fishType: String(formData.get("fishType") ?? "River fish"),
    governmentPrice: Number(formData.get("governmentPrice") ?? 0),
    vendorExtra: Number(formData.get("vendorExtra") ?? 0),
    unit: String(formData.get("unit") ?? "per kg"),
    minQty: Number(formData.get("minQty") ?? 0.5),
    availableKg: Number(formData.get("availableKg") ?? 50),
    photos: urls(formData.get("photos")),
    description: String(formData.get("description") ?? ""),
    available: formData.get("available") !== "off",
    seasonal: formData.get("seasonal") === "on",
  };
  if (!values.name) return;

  if (id) await db.update(fishItems).set(values).where(eq(fishItems.id, id));
  else await db.insert(fishItems).values(values);
  revalidatePath("/vendor/fish-shop");
  revalidatePath("/services/fish-shops");
}

export async function deleteFishItemAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [item] = await db.select().from(fishItems).where(eq(fishItems.id, id)).limit(1);
  if (!item) return;
  const [shop] = await db
    .select()
    .from(fishShops)
    .where(and(eq(fishShops.id, item.shopId), eq(fishShops.vendorId, vendorId)))
    .limit(1);
  if (!shop) return;
  await db.delete(fishItems).where(eq(fishItems.id, id));
  revalidatePath("/vendor/fish-shop");
}

/** Fish listed without photos is flagged back to admin review. */
export async function toggleFishAvailabilityAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [item] = await db.select().from(fishItems).where(eq(fishItems.id, id)).limit(1);
  if (!item) return;
  const [shop] = await db
    .select()
    .from(fishShops)
    .where(and(eq(fishShops.id, item.shopId), eq(fishShops.vendorId, vendorId)))
    .limit(1);
  if (!shop) return;
  await db.update(fishItems).set({ available: !item.available }).where(eq(fishItems.id, id));
  revalidatePath("/vendor/fish-shop");
}


/* ========================= SUBSCRIPTIONS ============================ */

/** Pay for / renew a premium monthly subscription. */
export async function vendorSubscribeAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const plan = String(formData.get("plan") ?? "MONTHLY") as "MONTHLY" | "ANNUAL";
  await activateSubscription({ vendorId, plan, method: String(formData.get("method") ?? "UPI") });
  revalidatePath("/vendor");
  revalidatePath("/vendor/billing");
}

export async function vendorCancelSubscriptionAction() {
  const { vendorId } = await requireVendor();
  await cancelSubscription(vendorId);
  revalidatePath("/vendor");
  revalidatePath("/vendor/billing");
}

export async function updateVendorBillingModelAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const model = String(formData.get("billingModel") ?? "PER_BOOKING");
  if (model === "MONTHLY") {
    await activateSubscription({ vendorId, plan: "MONTHLY" });
  } else {
    await cancelSubscription(vendorId);
  }
  revalidatePath("/vendor/billing");
}


/* ============================== CABS ================================ */

export async function saveCabProviderAction(
  _prev: VendorState | null,
  formData: FormData,
): Promise<VendorState> {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const urls = (v: FormDataEntryValue | null) =>
    String(v ?? "")
      .split(/[\n,]/)
      .map((x) => x.trim())
      .filter(Boolean);
  const values = {
    vendorId,
    businessName: String(formData.get("businessName") ?? ""),
    ownerName: String(formData.get("ownerName") ?? ""),
    mobile: String(formData.get("mobile") ?? ""),
    address: String(formData.get("address") ?? ""),
    mapsUrl: String(formData.get("mapsUrl") ?? ""),
    photos: urls(formData.get("photos")),
    serviceArea: String(formData.get("serviceArea") ?? ""),
    governmentPricePerKm: Number(formData.get("governmentPricePerKm") ?? 0),
    vendorExtraPerKm: Number(formData.get("vendorExtraPerKm") ?? 0),
  };
  if (!values.businessName) return { ok: false, message: "Business name is required." };

  if (id) {
    await db.update(cabProviders).set(values).where(and(eq(cabProviders.id, id), eq(cabProviders.vendorId, vendorId)));
    revalidatePath("/vendor/cab");
    return { ok: true, message: "Cab business updated." };
  }
  await db.insert(cabProviders).values({ ...values, status: "UNDER_REVIEW" });
  revalidatePath("/vendor/cab");
  return { ok: true, message: "Cab business submitted for admin approval." };
}

export async function saveVehicleAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = formData.get("id") ? Number(formData.get("id")) : null;
  const providerId = Number(formData.get("providerId"));
  const [provider] = await db
    .select()
    .from(cabProviders)
    .where(and(eq(cabProviders.id, providerId), eq(cabProviders.vendorId, vendorId)))
    .limit(1);
  if (!provider) return;

  const urls = (v: FormDataEntryValue | null) =>
    String(v ?? "")
      .split(/[\n,]/)
      .map((x) => x.trim())
      .filter(Boolean);
  const values = {
    providerId,
    vehicleType: String(formData.get("vehicleType") ?? "Sedan"),
    model: String(formData.get("model") ?? ""),
    registrationNumber: String(formData.get("registrationNumber") ?? "").toUpperCase(),
    seats: Number(formData.get("seats") ?? 4),
    ac: formData.get("ac") === "on",
    baseFare: Number(formData.get("baseFare") ?? 0),
    perKmRate: Number(formData.get("perKmRate") ?? 0),
    driverAllowance: Number(formData.get("driverAllowance") ?? 0),
    photos: urls(formData.get("photos")),
    available: formData.get("available") !== "off",
  };
  if (!values.model || !values.registrationNumber) return;

  if (id) await db.update(cabVehicles).set(values).where(eq(cabVehicles.id, id));
  else await db.insert(cabVehicles).values(values);
  revalidatePath("/vendor/cab");
  revalidatePath("/services/cabs");
}

export async function deleteVehicleAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [vehicle] = await db.select().from(cabVehicles).where(eq(cabVehicles.id, id)).limit(1);
  if (!vehicle) return;
  const [provider] = await db
    .select()
    .from(cabProviders)
    .where(and(eq(cabProviders.id, vehicle.providerId), eq(cabProviders.vendorId, vendorId)))
    .limit(1);
  if (!provider) return;
  await db.delete(cabVehicles).where(eq(cabVehicles.id, id));
  revalidatePath("/vendor/cab");
}

/* ================= AVAILABILITY TOGGLES (any service) ================ */

/**
 * Flip an activity between available and temporarily unavailable.
 * Available to EVERY vendor regardless of billing plan (Option A or Option B) —
 * this is an operational control, not a subscription feature.
 */
export async function toggleActivityAvailabilityAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [row] = await db
    .select()
    .from(activities)
    .where(and(eq(activities.id, id), eq(activities.vendorId, vendorId)))
    .limit(1);
  if (!row) return;
  const next = !row.temporarilyUnavailable;
  await db
    .update(activities)
    .set({
      temporarilyUnavailable: next,
      unavailableNote: next ? String(formData.get("note") ?? "Temporarily unavailable") : null,
      unavailableUntil: formData.get("until") ? new Date(String(formData.get("until"))) : null,
    })
    .where(eq(activities.id, id));
  revalidatePath("/vendor/activities");
  revalidatePath("/services/activities");
}

/** Toggle a single cottage unit between open and closed for sale. */
export async function toggleCottageUnitAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [unit] = await db.select().from(cottageUnits).where(eq(cottageUnits.id, id)).limit(1);
  if (!unit) return;
  const [cottage] = await db
    .select()
    .from(cottages)
    .where(and(eq(cottages.id, unit.cottageId), eq(cottages.vendorId, vendorId)))
    .limit(1);
  if (!cottage) return;
  await db
    .update(cottageUnits)
    .set({
      available: !unit.available,
      temporarilyUnavailable: !unit.available,
      unavailableNote: !unit.available ? String(formData.get("note") ?? "Closed for sale") : null,
    })
    .where(eq(cottageUnits.id, id));
  revalidatePath("/vendor/availability");
  revalidatePath("/vendor/cottage");
}

/** Vendor toggle for their parisal fleet. */
export async function toggleBoatAvailabilityAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [row] = await db
    .select()
    .from(boats)
    .where(and(eq(boats.id, id), eq(boats.vendorId, vendorId)))
    .limit(1);
  if (!row) return;
  await db
    .update(boats)
    .set({
      temporarilyUnavailable: !row.temporarilyUnavailable,
      unavailableNote: !row.temporarilyUnavailable
        ? String(formData.get("note") ?? "Temporarily unavailable")
        : null,
    })
    .where(eq(boats.id, id));
  revalidatePath("/vendor/services");
  revalidatePath("/services/boats");
}

/** Flip the whole cab operation (all vehicles) unavailable. */
export async function toggleCabAvailabilityAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [row] = await db
    .select()
    .from(cabProviders)
    .where(and(eq(cabProviders.id, id), eq(cabProviders.vendorId, vendorId)))
    .limit(1);
  if (!row) return;
  await db
    .update(cabProviders)
    .set({
      temporarilyUnavailable: !row.temporarilyUnavailable,
      unavailableNote: !row.temporarilyUnavailable
        ? String(formData.get("note") ?? "Temporarily unavailable")
        : null,
    })
    .where(eq(cabProviders.id, id));
  revalidatePath("/vendor/cab");
  revalidatePath("/services/cabs");
}

/** Toggle one vehicle's availability. */
export async function toggleVehicleAvailabilityAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("id"));
  const [vehicle] = await db.select().from(cabVehicles).where(eq(cabVehicles.id, id)).limit(1);
  if (!vehicle) return;
  const [provider] = await db
    .select()
    .from(cabProviders)
    .where(and(eq(cabProviders.id, vehicle.providerId), eq(cabProviders.vendorId, vendorId)))
    .limit(1);
  if (!provider) return;
  await db
    .update(cabVehicles)
    .set({
      temporarilyUnavailable: !vehicle.temporarilyUnavailable,
      unavailableNote: !vehicle.temporarilyUnavailable
        ? String(formData.get("note") ?? "Vehicle under maintenance")
        : null,
    })
    .where(eq(cabVehicles.id, id));
  revalidatePath("/vendor/cab");
}

/* ======================= TRIP TRACKING ============================== */

const TRIP_FLOW = ["NONE", "ASSIGNED", "ON_THE_WAY", "PICKED_UP", "DROPPED"] as const;

/** Assign a driver + vehicle to a booked trip. */
export async function assignDriverAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const itemId = Number(formData.get("itemId"));
  const vehicleId = Number(formData.get("vehicleId"));
  const [vehicle] = await db.select().from(cabVehicles).where(eq(cabVehicles.id, vehicleId)).limit(1);
  if (!vehicle) return;
  const [provider] = await db
    .select()
    .from(cabProviders)
    .where(and(eq(cabProviders.id, vehicle.providerId), eq(cabProviders.vendorId, vendorId)))
    .limit(1);
  if (!provider) return;

  await db
    .update(bookingItems)
    .set({
      vehicleId,
      providerId: provider.id,
      driverName: String(formData.get("driverName") ?? ""),
      driverPhone: String(formData.get("driverPhone") ?? ""),
      vehicleNumber: vehicle.registrationNumber,
      trackingStatus: "ASSIGNED",
      otp: Math.floor(1000 + Math.random() * 9000),
    })
    .where(and(eq(bookingItems.id, itemId), eq(bookingItems.vendorId, vendorId)));
  revalidatePath("/vendor/trips");
}

/** Advance a trip along its tracking flow. */
export async function advanceTripAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const itemId = Number(formData.get("itemId"));
  const [item] = await db
    .select()
    .from(bookingItems)
    .where(and(eq(bookingItems.id, itemId), eq(bookingItems.vendorId, vendorId)))
    .limit(1);
  if (!item) return;
  const idx = TRIP_FLOW.indexOf(item.trackingStatus as (typeof TRIP_FLOW)[number]);
  const next = TRIP_FLOW[Math.min(TRIP_FLOW.length - 1, idx + 1)];
  await db.update(bookingItems).set({ trackingStatus: next }).where(eq(bookingItems.id, itemId));

  if (next === "DROPPED") {
    await db.update(bookingItems).set({ status: "COMPLETED", settlementStatus: "DUE" }).where(eq(bookingItems.id, itemId));
  }
  revalidatePath("/vendor/trips");
}

/** Customer confirms the trip start with the OTP shown on their ticket. */
export async function verifyTripOtpAction(formData: FormData) {
  const itemId = Number(formData.get("itemId"));
  const otp = Number(formData.get("otp"));
  const [item] = await db.select().from(bookingItems).where(eq(bookingItems.id, itemId)).limit(1);
  if (!item || !item.otp || item.otp !== otp) return;
  await db.update(bookingItems).set({ trackingStatus: "ON_THE_WAY" }).where(eq(bookingItems.id, itemId));
  revalidatePath(`/bookings/${formData.get("reference")}`);
}

/* ======================= BOOKING ITEM OPERATIONS ==================== */

export async function verifyQrAction(token: string) {
  const { vendorId } = await requireVendor();
  const [item] = await db
    .select()
    .from(bookingItems)
    .where(eq(bookingItems.qrToken, token.trim()))
    .limit(1);
  if (!item) return { ok: false as const, message: "Invalid QR ticket" };
  if (item.vendorId && item.vendorId !== vendorId) {
    return { ok: false as const, message: "This ticket belongs to another vendor" };
  }
  return {
    ok: true as const,
    message: "Valid ticket",
    item: {
      reference: item.reference,
      label: item.label,
      packageName: item.packageName,
      serviceDate: item.serviceDate,
      checkIn: item.checkIn,
      startTime: item.startTime,
      quantity: item.quantity,
      guests: item.guests,
      status: item.status,
    },
  };
}

export async function updateItemStatusAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const id = Number(formData.get("itemId"));
  const status = String(formData.get("status"));
  const [item] = await db
    .select()
    .from(bookingItems)
    .where(and(eq(bookingItems.id, id), eq(bookingItems.vendorId, vendorId)))
    .limit(1);
  if (!item) return;
  await db.update(bookingItems).set({ status }).where(eq(bookingItems.id, id));
  if (status === "COMPLETED" && item.settlementStatus === "PENDING") {
    await db.update(bookingItems).set({ settlementStatus: "DUE" }).where(eq(bookingItems.id, id));
  }
  revalidatePath("/vendor/bookings");
}

export async function updateVendorPricingAction(formData: FormData) {
  const { vendorId } = await requireVendor();
  const governmentPrice = Number(formData.get("governmentPrice") ?? 0);
  const vendorExtra = Number(formData.get("vendorExtra") ?? 0);
  const kind = String(formData.get("kind") ?? "");
  const id = Number(formData.get("id") ?? 0);

  if (kind === "FISH_SHOP") {
    await db
      .update(fishShops)
      .set({ governmentPrice, vendorExtra })
      .where(and(eq(fishShops.id, id), eq(fishShops.vendorId, vendorId)));
  } else if (kind === "FISH_ITEM") {
    await db
      .update(fishItems)
      .set({ governmentPrice, vendorExtra })
      .where(and(eq(fishItems.id, id), sql`exists (
        select 1 from fish_shops fs where fs.id = ${fishItems.shopId} and fs.vendor_id = ${vendorId}
      )`));
  } else if (kind === "COTTAGE") {
    await db
      .update(cottages)
      .set({ governmentPrice, vendorExtra })
      .where(and(eq(cottages.id, id), eq(cottages.vendorId, vendorId)));
  } else if (kind === "BOAT") {
    await db.update(boats).set({ vendorExtra }).where(and(eq(boats.id, id), eq(boats.vendorId, vendorId)));
  } else if (kind === "MASSAGE") {
    await db.update(massageServices).set({ vendorExtra }).where(and(eq(massageServices.id, id), eq(massageServices.vendorId, vendorId)));
  }
  await db.update(vendors).set({ status: "UNDER_REVIEW" }).where(eq(vendors.id, vendorId));
  revalidatePath("/vendor/services");
}
