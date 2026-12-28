import { db } from "@/db";
import { subscriptions, vendors } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { refCode } from "./format";
import { SUBSCRIPTION_PLANS, type SubscriptionPlan } from "./billing";

/** Activate (or renew) a vendor's premium subscription. */
export async function activateSubscription(input: {
  vendorId: number;
  plan: SubscriptionPlan;
  method?: string;
}) {
  const cfg = SUBSCRIPTION_PLANS[input.plan];
  const now = new Date();
  const periodEnd = new Date(now.getTime() + cfg.days * 86_400_000);

  await db.insert(subscriptions).values({
    vendorId: input.vendorId,
    plan: input.plan,
    amount: cfg.amount,
    status: "ACTIVE",
    method: input.method ?? "UPI",
    periodStart: now,
    periodEnd,
    reference: refCode("SUB", 8),
  });

  await db
    .update(vendors)
    .set({
      billingModel: "MONTHLY",
      subscriptionStatus: "ACTIVE",
      subscriptionPlan: input.plan,
      subscriptionStartedAt: now,
      subscriptionExpiresAt: periodEnd,
    })
    .where(eq(vendors.id, input.vendorId));

  return { periodEnd, amount: cfg.amount };
}

/** Cancel a vendor's subscription – they revert to per-booking fees. */
export async function cancelSubscription(vendorId: number) {
  await db
    .update(subscriptions)
    .set({ status: "CANCELLED" })
    .where(and(eq(subscriptions.vendorId, vendorId), eq(subscriptions.status, "ACTIVE")));
  await db
    .update(vendors)
    .set({ billingModel: "PER_BOOKING", subscriptionStatus: "INACTIVE", subscriptionPlan: null })
    .where(eq(vendors.id, vendorId));
}

export async function vendorSubscriptions(vendorId: number) {
  return db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.vendorId, vendorId))
    .orderBy(desc(subscriptions.id));
}

/** Expire any subscription whose period has lapsed. */
export async function expireLapsedSubscriptions() {
  await db
    .update(vendors)
    .set({ billingModel: "PER_BOOKING", subscriptionStatus: "EXPIRED" })
    .where(and(eq(vendors.subscriptionStatus, "ACTIVE"), eq(vendors.billingModel, "MONTHLY")));
}
