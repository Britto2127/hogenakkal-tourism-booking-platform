/**
 * Client-safe billing constants.
 * Kept free of any server-only imports so client components can render prices.
 */

export const PER_BOOKING_FEE = 49;

export const SUBSCRIPTION_PLANS = {
  MONTHLY: { label: "Premium Monthly", amount: 99, days: 30 },
  ANNUAL: { label: "Premium Annual", amount: 999, days: 365 },
} as const;

export type SubscriptionPlan = keyof typeof SUBSCRIPTION_PLANS;

export const BILLING_MODELS = ["PER_BOOKING", "MONTHLY"] as const;
export type BillingModel = (typeof BILLING_MODELS)[number];

/** Break-even point where Premium becomes cheaper than per-booking. */
export const PREMIUM_BREAK_EVEN = Math.ceil(SUBSCRIPTION_PLANS.MONTHLY.amount / PER_BOOKING_FEE);

/** Is the vendor's premium subscription currently active? */
export function isSubscriptionActive(v: {
  subscriptionStatus?: string | null;
  subscriptionExpiresAt?: Date | string | null;
}): boolean {
  if (v.subscriptionStatus !== "ACTIVE") return false;
  if (!v.subscriptionExpiresAt) return false;
  return new Date(v.subscriptionExpiresAt).getTime() > Date.now();
}

export type FeeResult = {
  vendorFee: number;
  coveredBySubscription: boolean;
  plan: string | null;
};

/**
 * Resolve the platform fee for a booking line.
 * Subscribed vendors pay nothing per booking; everyone else pays the flat fee.
 */
export function resolveVendorFee(
  vendor: {
    billingModel?: string | null;
    subscriptionStatus?: string | null;
    subscriptionExpiresAt?: Date | string | null;
  } | null,
  opts: { perBookingFee?: number } = {},
): FeeResult {
  const flat = opts.perBookingFee ?? PER_BOOKING_FEE;
  if (!vendor) return { vendorFee: 0, coveredBySubscription: false, plan: null };
  if (isSubscriptionActive(vendor)) {
    return { vendorFee: 0, coveredBySubscription: true, plan: "MONTHLY" };
  }
  return { vendorFee: flat, coveredBySubscription: false, plan: null };
}
