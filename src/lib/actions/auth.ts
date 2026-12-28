"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, hasDbConnection } from "@/db";
import { users, vendors, type Role } from "@/db/schema";
import {
  canonicalEmail,
  clearSessionCookie,
  createSessionForUser,
  hashPassword,
  homePathForRole,
  verifyPassword,
} from "@/lib/auth";

export type AuthState = { ok: boolean; message?: string };

export async function registerAction(_prev: AuthState | null, formData: FormData): Promise<AuthState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const role = (String(formData.get("role") ?? "CUSTOMER") as Role) ?? "CUSTOMER";
  if (!name || !email || password.length < 6) {
    return { ok: false, message: "Name, email and a 6+ character password are required." };
  }
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, canonicalEmail(email)))
    .limit(1);
  if (existing.length > 0) return { ok: false, message: "An account already exists with this email." };

  const [user] = await db
    .insert(users)
    .values({ name, email, phone, passwordHash: hashPassword(password), role })
    .returning();
  const next = String(formData.get("next") ?? "");
  const destination = next && next.startsWith("/") ? next : homePathForRole(role);

  if (role !== "CUSTOMER") {
    // Vendor accounts start as a shell — the structured onboarding wizard
    // collects business details, KYC, bank and the billing plan.
    await db.insert(vendors).values({
      userId: user.id,
      businessName: name,
      ownerName: name,
      mobile: phone,
      email,
      serviceType: "COTTAGE",
      address: "",
      status: "PENDING",
    });
    await createSessionForUser(user.id);
    redirect(destination);
  }
  await createSessionForUser(user.id);
  redirect(destination);
}

export async function loginAction(_prev: AuthState | null, formData: FormData): Promise<AuthState> {
  if (!hasDbConnection) {
    return { ok: false, message: "Sign-in is unavailable because the production database is not configured." };
  }

  const email = canonicalEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    const message =
      process.env.NODE_ENV !== "production"
        ? "Invalid email or password. Try admin@hogenakkal.travel / admin123."
        : "Invalid email or password.";
    return { ok: false, message };
  }
  if (user.status !== "ACTIVE") return { ok: false, message: "Account is disabled. Contact admin." };
  await createSessionForUser(user.id);
  const next = String(formData.get("next") ?? "");
  redirect(next && next.startsWith("/") ? next : homePathForRole(user.role));
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/");
}

/**
 * Structured vendor onboarding.
 * Accepts the full 6-step wizard payload and applies the chosen billing plan.
 */
export async function vendorOnboardingAction(formData: FormData) {
  const session = await getSessionUser();
  if (!session) redirect("/login?next=/vendor/onboarding");

  const val = (k: string) => String(formData.get(k) ?? "").trim();
  const list = (k: string) =>
    String(formData.get(k) ?? "")
      .split(/[\n,]/)
      .map((x) => x.trim())
      .filter(Boolean);

  const payload = {
    businessName: val("businessName"),
    ownerName: val("ownerName"),
    mobile: val("mobile"),
    email: val("email") || session.email,
    serviceType: val("serviceType") || "COTTAGE",
    address: val("address"),
    mapsUrl: val("mapsUrl"),
    photos: list("photos"),
    videos: list("videos"),
    documents: list("documents").map((label) => ({ label, url: label })),
    idProof: val("idProof") ? [{ label: val("idProof"), url: val("idProof") }] : [],
    bank: {
      accountName: val("accountName"),
      accountNumber: val("accountNumber"),
      ifsc: val("ifsc"),
      bank: val("bankName"),
    },
    status: "UNDER_REVIEW",
  };

  if (!payload.businessName || !payload.mobile) {
    return { ok: false as const, message: "Business name and mobile number are required." };
  }

  const billingModel = val("billingModel") === "MONTHLY" ? "MONTHLY" : "PER_BOOKING";
  const existing = await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1);

  let vendorId: number;
  if (existing.length > 0) {
    vendorId = existing[0].id;
    await db.update(vendors).set({ ...payload, billingModel }).where(eq(vendors.id, vendorId));
  } else {
    const [created] = await db
      .insert(vendors)
      .values({ ...payload, userId: session.userId, billingModel })
      .returning();
    vendorId = created.id;
  }

  // Align the login role with the chosen service category
  const role = roleForService(payload.serviceType);
  if (role !== session.role) {
    await db.update(users).set({ role }).where(eq(users.id, session.userId));
    await createSessionForUser(session.userId);
  }

  // Activate the premium subscription if the vendor chose Option A
  if (billingModel === "MONTHLY") {
    const { activateSubscription } = await import("@/lib/billing-server");
    await activateSubscription({ vendorId, plan: "MONTHLY" });
  }

  revalidatePath("/vendor");
  revalidatePath("/vendor/onboarding");
  redirect(
    `/vendor?onboarded=1&plan=${billingModel}`,
  );
}

function roleForService(serviceType: string): Role {
  switch (serviceType) {
    case "HOTEL":
      return "HOTEL_VENDOR";
    case "COTTAGE":
      return "COTTAGE_VENDOR";
    case "BOAT":
    case "CORACLE":
      return "BOAT_OPERATOR";
    case "MASSAGE":
      return "MASSAGE_PROVIDER";
    case "RESTAURANT":
      return "RESTAURANT_VENDOR";
    case "FISH_SHOP":
      return "FISH_SHOP_VENDOR";
    case "CAB":
      return "CAB_VENDOR";
    case "ACTIVITY":
      return "FOOD_PROVIDER";
    default:
      return "FOOD_PROVIDER";
  }
}

async function getSessionUser() {
  const { getSession } = await import("@/lib/auth");
  return getSession();
}
