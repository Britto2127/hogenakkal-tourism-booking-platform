import { redirect } from "next/navigation";
import { Button, Card, Empty, Field, SectionTitle, Select, Stat, StatusPill, Table, Td } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { bookingItems, subscriptions, vendors } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { PER_BOOKING_FEE, SUBSCRIPTION_PLANS, isSubscriptionActive } from "@/lib/billing";
import { vendorCancelSubscriptionAction, vendorSubscribeAction } from "@/lib/actions/vendor";
import { formatDate, inr } from "@/lib/format";

export default async function VendorBillingPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId
    ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1)
    : [];
  if (!vendor) {
    return (
      <>
        <SectionTitle title="Billing & subscription" />
        <Empty>Complete vendor onboarding first.</Empty>
      </>
    );
  }

  const [invoices, agg] = await Promise.all([
    db.select().from(subscriptions).where(eq(subscriptions.vendorId, vendor.id)).orderBy(desc(subscriptions.id)),
    db
      .select({
        bookings: sql<number>`count(*)::int`,
        fees: sql<number>`coalesce(sum(${bookingItems.feeAmount}), 0)::int`,
        gross: sql<number>`coalesce(sum(${bookingItems.lineTotal}), 0)::int`,
      })
      .from(bookingItems)
      .where(eq(bookingItems.vendorId, vendor.id)),
  ]);

  const active = isSubscriptionActive(vendor);
  const stats = agg[0] ?? { bookings: 0, fees: 0, gross: 0 };
  const savings = Math.max(0, stats.bookings * PER_BOOKING_FEE - (SUBSCRIPTION_PLANS.MONTHLY?.amount ?? 99));

  return (
    <>
      <SectionTitle
        title="Billing &amp; subscription"
        subtitle="The platform does not take a share of your revenue. Choose a flat per-booking fee or go Premium for unlimited bookings."
        action={<StatusPill status={active ? "ACTIVE" : "INACTIVE"} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Current plan" value={active ? "Premium" : "Pay per booking"} tone={active ? "teal" : "slate"} />
        <Stat label="Bookings this period" value={stats.bookings} />
        <Stat label="Fees paid so far" value={inr(stats.fees)} tone="amber" />
        <Stat label="Gross service value" value={inr(stats.gross)} tone="violet" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className={`p-6 ${!active ? "ring-2 ring-teal-600" : ""}`}>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Pay as you go</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">₹{PER_BOOKING_FEE}</p>
          <p className="text-sm font-semibold text-slate-600">per booking</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-600">
            <li>✓ Flat fee — no percentage of your revenue</li>
            <li>✓ Charged only when a booking is confirmed</li>
            <li>✓ Cancel any time, no lock-in</li>
            <li className="text-slate-500">Best for fewer than 3 bookings a month</li>
          </ul>
          {active ? (
            <form action={vendorCancelSubscriptionAction} className="mt-5">
              <Button type="submit" variant="outline" size="sm">
                Switch back to pay-per-booking
              </Button>
            </form>
          ) : (
            <p className="mt-5 rounded-xl bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
              Your current plan
            </p>
          )}
        </Card>

        <Card className={`p-6 ${active ? "ring-2 ring-amber-500" : ""}`}>
          <p className="text-xs font-bold uppercase tracking-wide text-amber-600">Premium subscription</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">₹{SUBSCRIPTION_PLANS.MONTHLY.amount}</p>
          <p className="text-sm font-semibold text-slate-600">per month</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-600">
            <li>✓ Unlimited bookings — ₹0 per booking</li>
            <li>✓ Priority listing &amp; premium badge</li>
            <li>✓ Included in packages and custom trips</li>
            <li className="font-semibold text-emerald-700">
              Pays for itself after {Math.ceil((SUBSCRIPTION_PLANS.MONTHLY.amount ?? 99) / PER_BOOKING_FEE)} bookings
              {savings > 0 ? ` (you would have saved ${inr(savings)})` : ""}
            </li>
          </ul>
          <form action={vendorSubscribeAction} className="mt-5 flex flex-wrap items-end gap-2">
            <input type="hidden" name="vendorId" value={vendor.id} />
            <Select
              label="Plan"
              name="plan"
              defaultValue="MONTHLY"
              options={[
                { value: "MONTHLY", label: `Monthly — ₹${SUBSCRIPTION_PLANS.MONTHLY.amount}` },
                { value: "ANNUAL", label: `Annual — ₹${SUBSCRIPTION_PLANS.ANNUAL.amount}` },
              ]}
              className="w-48"
            />
            <Button type="submit" variant="gold">
              {active ? "Renew subscription" : "Subscribe now"}
            </Button>
          </form>
          {active ? (
            <p className="mt-3 text-xs text-emerald-700">
              Active until {vendor.subscriptionExpiresAt ? formatDate(vendor.subscriptionExpiresAt) : "—"}
            </p>
          ) : null}
        </Card>
      </div>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Subscription invoices</h2>
        {invoices.length === 0 ? (
          <div className="p-4">
            <Empty>No subscription payments yet.</Empty>
          </div>
        ) : (
          <Table head={["Reference", "Plan", "Amount", "Period", "Method", "Status"]}>
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <Td className="font-mono text-xs">{inv.reference}</Td>
                <Td>{inv.plan}</Td>
                <Td className="font-semibold">{inr(inv.amount)}</Td>
                <Td>
                  <span className="text-xs">
                    {formatDate(inv.periodStart)} → {inv.periodEnd ? formatDate(inv.periodEnd) : "—"}
                  </span>
                </Td>
                <Td>{inv.method}</Td>
                <Td>
                  <StatusPill status={inv.status} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
