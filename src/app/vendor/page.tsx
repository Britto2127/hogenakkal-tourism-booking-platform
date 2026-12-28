import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { bookingItems, settlements, vendors } from "@/db/schema";
import { Button, Card, Empty, SectionTitle, Stat, StatusPill, Table, Td } from "@/components/ui";
import { getSession, isVendor } from "@/lib/auth";
import { vendorBookings } from "@/lib/queries";
import { formatDate, inr } from "@/lib/format";
import { vendorSubscribeAction } from "@/lib/actions/vendor";
import { isSubscriptionActive } from "@/lib/billing";

export default async function VendorDashboard({
  searchParams,
}: {
  searchParams: Promise<{ onboarded?: string; plan?: string }>;
}) {
  const { onboarded, plan } = await searchParams;
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");

  const [vendor] = isVendor(session.role)
    ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1)
    : [];

  if (!vendor) {
    return (
      <>
        <SectionTitle title="Complete your vendor onboarding" subtitle="Submit your business profile, documents and bank details to start receiving bookings." />
        <Empty>
          <Link href="/vendor/onboarding" className="font-bold text-teal-700 hover:underline">
            Open onboarding form →
          </Link>
        </Empty>
      </>
    );
  }

  const items = await vendorBookings(vendor.id);
  const [agg] = await db
    .select({
      gross: sql<number>`coalesce(sum(${bookingItems.lineTotal}), 0)::int`,
      fees: sql<number>`coalesce(sum(${bookingItems.feeAmount}), 0)::int`,
      settlement: sql<number>`coalesce(sum(${bookingItems.settlementAmount}), 0)::int`,
      completed: sql<number>`count(*) filter (where ${bookingItems.status} = 'COMPLETED')::int`,
      upcoming: sql<number>`count(*) filter (where ${bookingItems.status} = 'CONFIRMED')::int`,
    })
    .from(bookingItems)
    .where(eq(bookingItems.vendorId, vendor.id));

  const [payout] = await db
    .select({ due: sql<number>`coalesce(sum(${settlements.netAmount}), 0)::int` })
    .from(settlements)
    .where(and(eq(settlements.vendorId, vendor.id), sql`${settlements.status} <> 'PAID'`));

  return (
    <>
      {onboarded === "1" ? (
        <div className="rise rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-bold">
            ✅ Application submitted{plan === "MONTHLY" ? " · Premium activated" : ""}
          </p>
          <p className="mt-1">
            {plan === "MONTHLY"
              ? `Your ₹99/month Premium subscription is active — unlimited bookings with no per-booking fee.`
              : `You're on pay-per-booking at ₹49 per confirmed booking. Upgrade to Premium any time from Billing.`}{" "}
            Admin will verify your documents before your listing goes live.
          </p>
          <a href="/vendor/billing" className="mt-2 inline-block text-xs font-bold underline">
            View plan &amp; billing →
          </a>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle title={vendor.businessName} subtitle={`${vendor.serviceType.replaceAll("_", " ")} · ${vendor.ownerName} · ${vendor.mobile}`} />
        <div className="flex items-center gap-3">
          <StatusPill status={vendor.status} />
          <Link href="/vendor/services" className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white">
            Manage services
          </Link>
        </div>
      </div>

      {vendor.status !== "APPROVED" ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">Approval pending</p>
          <p className="mt-1">
            Your profile is <strong>{vendor.status.replaceAll("_", " ")}</strong>. Admin verification of documents, ID
            proof and bank details is required before your inventory appears to customers.
            {vendor.reviewNotes ? ` Note from admin: ${vendor.reviewNotes}` : ""}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat
          label="Gross service value"
          value={inr(agg?.gross ?? 0)}
          tone="teal"
        />
        <Stat
          label="Platform fee charged"
          value={inr(agg?.fees ?? 0)}
          hint={
            vendor.billingModel === "MONTHLY"
              ? "₹0 per booking — Premium subscription active"
              : "₹49 per booking"
          }
        />
        <Stat label="Net payable" value={inr(agg?.settlement ?? 0)} tone="violet" />
        <Stat label="Upcoming services" value={agg?.upcoming ?? 0} tone="amber" />
        <Stat label="Payout pending" value={inr(payout?.due ?? 0)} tone="rose" />
      </div>

      <Card className="p-2">
        <div className="flex items-center justify-between px-3 py-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Your service bookings</h2>
          <Link href="/vendor/bookings" className="text-xs font-bold text-teal-700 hover:underline">
            Open booking desk →
          </Link>
        </div>
        {items.length === 0 ? (
          <div className="p-4">
            <Empty>No bookings assigned yet. Once approved, package components and direct bookings appear here.</Empty>
          </div>
        ) : (
          <Table head={["Booking ID", "Service", "Guests", "Date / time", "Amount", "Platform fee", "Status"]}>
            {items.slice(0, 8).map((row) => (
              <tr key={row.item.id}>
                <Td className="font-mono text-xs">{row.item.reference}</Td>
                <Td>
                  <span className="font-semibold text-slate-900">{row.item.label}</span>
                  {row.item.packageName ? <span className="block text-xs text-slate-500">Package: {row.item.packageName}</span> : null}
                </Td>
                <Td>{row.item.guests}</Td>
                <Td>
                  <span className="text-xs">
                    {formatDate(row.item.serviceDate ?? row.item.checkIn)} {row.item.startTime ?? ""}
                  </span>
                </Td>
                <Td>{inr(row.item.lineTotal)}</Td>
                <Td>{row.item.feeAmount > 0 ? inr(row.item.feeAmount) : "Premium"}</Td>
                <Td>
                  <StatusPill status={row.item.status} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Your plan &amp; settlement</h2>
        <p className="mt-1 text-sm text-slate-600">
          {vendor.billingModel === "MONTHLY"
            ? `Premium subscription active — no per-booking fee. Gross ${inr(agg?.gross ?? 0)} · net ${inr(agg?.settlement ?? 0)}.`
            : `Pay per booking: ${inr(agg?.fees ?? 0)} charged so far at ₹49 per booking. Gross ${inr(agg?.gross ?? 0)} · net ${inr(agg?.settlement ?? 0)}.`}{" "}
          Payouts are released by admin after service completion.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div
            className={`rounded-2xl border p-4 ${
              vendor.billingModel === "MONTHLY"
                ? "border-emerald-300 bg-emerald-50"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {vendor.billingModel === "MONTHLY" ? "Premium Monthly" : "Pay per booking"}
            </p>
            {vendor.billingModel === "MONTHLY" ? (
              <>
                <p className="mt-1 text-2xl font-extrabold text-emerald-800">₹99/month</p>
                <p className="text-xs text-emerald-700">
                  Active until{" "}
                  {vendor.subscriptionExpiresAt
                    ? new Date(vendor.subscriptionExpiresAt).toLocaleDateString("en-IN")
                    : "—"}
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">₹49/booking</p>
                <p className="text-xs text-slate-500">Flat platform fee · no revenue share</p>
              </>
            )}
            <form action={vendorSubscribeAction} className="mt-3">
              <input type="hidden" name="vendorId" value={vendor.id} />
              <input type="hidden" name="plan" value="MONTHLY" />
              <Button type="submit" size="sm" variant={vendor.billingModel === "MONTHLY" ? "outline" : "gold"}>
                {vendor.billingModel === "MONTHLY" ? "Renew ₹99" : "Upgrade to Premium ₹99/mo"}
              </Button>
            </form>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Compare</p>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              <li>₹49 per booking — pay as you go</li>
              <li>₹99/month — unlimited bookings, no per-booking fee</li>
              <li className="font-semibold text-emerald-700">Premium pays for itself after 3 bookings</li>
            </ul>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/vendor/bookings" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700">
            Scan customer QR
          </Link>
          <Link href="/vendor/onboarding" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700">
            Update KYC / bank details
          </Link>
          <Button href="/vendor/cottage" variant="outline" size="sm">
            Manage cottage units
          </Button>
        </div>
      </Card>
    </>
  );
}
