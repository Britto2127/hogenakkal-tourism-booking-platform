import { db } from "@/db";
import { govTickets, subscriptions, vendors } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { Button, Card, Field, SectionTitle, Select, Stat, StatusPill, Table, Td } from "@/components/ui";
import { savePricingAction, setGovTicketAction, setVendorBillingAction } from "@/lib/actions/admin";
import { PER_BOOKING_FEE, SUBSCRIPTION_PLANS } from "@/lib/billing";
import { formatDate, inr } from "@/lib/format";
import { listFishShops, pricingRows } from "@/lib/queries";

const GOV_CATEGORIES = [
  { type: "BOAT_RIDE", label: "Parisal ride ticket" },
  { type: "ENTRY_PERMIT", label: "Falls entry permit" },
  { type: "VEHICLE_PASS", label: "Vehicle / parking pass" },
  { type: "CAMERA_FEE", label: "Camera / photography fee" },
];

export default async function AdminBillingPage() {
  const [vendorRows, subRows, govRows, agg] = await Promise.all([
    db.select().from(vendors).orderBy(vendors.id),
    db
      .select({ sub: subscriptions, vendorName: vendors.businessName })
      .from(subscriptions)
      .innerJoin(vendors, eq(subscriptions.vendorId, vendors.id))
      .orderBy(desc(subscriptions.id)),
    db.select().from(govTickets).orderBy(govTickets.serviceType),
    db
      .select({
        bookings: sql<number>`count(*)::int`,
        fees: sql<number>`coalesce(sum(fee_amount), 0)::int`,
      })
      .from(sql`booking_items`),
  ]);

  const stats = agg[0] ?? { bookings: 0, fees: 0 };
  const mrr = vendorRows.filter((v) => v.subscriptionStatus === "ACTIVE").length * SUBSCRIPTION_PLANS.MONTHLY.amount;
  const subscribed = vendorRows.filter((v) => v.subscriptionStatus === "ACTIVE").length;

  const getGov = (type: string) => govRows.find((g) => g.serviceType === type);

  return (
    <>
      <SectionTitle
        title="Vendor billing &amp; government tickets"
        subtitle="No revenue-share commission. The platform earns a flat per-booking fee, or a monthly premium subscription. Government tickets are issued automatically at pre-booking."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Per-booking fee" value={`₹${PER_BOOKING_FEE}`} tone="teal" hint="Flat, not a percentage" />
        <Stat label="Monthly premium" value={`₹${SUBSCRIPTION_PLANS.MONTHLY.amount}`} tone="amber" hint="Unlimited bookings" />
        <Stat label="Subscribed vendors" value={`${subscribed}/${vendorRows.length}`} tone="violet" />
        <Stat label="Est. monthly subscription revenue" value={inr(mrr)} tone="rose" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label="Per-booking fees collected" value={inr(stats.fees)} />
        <Stat label="Booking items billed" value={stats.bookings} />
      </div>

      {/* ---------------- fee configuration ---------------- */}
      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Platform fee configuration</h2>
        <p className="mt-1 text-sm text-slate-600">
          Set the flat per-booking fee and subscription price. These replace any revenue-share commission.
        </p>
        <form action={savePricingAction} className="mt-4 grid gap-3 sm:grid-cols-4">
          <Field label="Per-booking fee (₹)" name="PER_BOOKING_FEE" type="number" defaultValue={PER_BOOKING_FEE} />
          <Field label="Monthly premium (₹)" name="SUB_MONTHLY" type="number" defaultValue={SUBSCRIPTION_PLANS.MONTHLY.amount} />
          <Field label="Annual premium (₹)" name="SUB_ANNUAL" type="number" defaultValue={SUBSCRIPTION_PLANS.ANNUAL.amount} />
          <div className="flex items-end">
            <Button type="submit" size="sm">
              Save fee config
            </Button>
          </div>
        </form>
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
          <p className="font-bold text-slate-800">How billing works</p>
          <ul className="mt-1 space-y-1">
            <li>• Pay-per-booking vendor: ₹{PER_BOOKING_FEE} flat fee per confirmed booking — charged to the vendor, not added to the customer price.</li>
            <li>• Premium vendor: ₹{SUBSCRIPTION_PLANS.MONTHLY.amount}/month for unlimited bookings, ₹0 per-booking fee.</li>
            <li>• Premium pays for itself after {Math.ceil(SUBSCRIPTION_PLANS.MONTHLY.amount / PER_BOOKING_FEE)} bookings per month.</li>
          </ul>
        </div>
      </Card>

      {/* ---------------- vendor billing table ---------------- */}
      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Vendor billing plans</h2>
        <Table head={["Vendor", "Category", "Current plan", "Subscription ends", "Change plan"]}>
          {vendorRows.map((v) => (
            <tr key={v.id}>
              <Td className="font-semibold">{v.businessName}</Td>
              <Td>{v.serviceType.replaceAll("_", " ")}</Td>
              <Td>
                {v.billingModel === "MONTHLY" ? (
                  <span className="text-xs font-bold text-emerald-700">Premium ₹99/mo</span>
                ) : (
                  <span className="text-xs">₹{PER_BOOKING_FEE}/booking</span>
                )}
                <StatusPill status={v.subscriptionStatus} />
              </Td>
              <Td>
                <span className="text-xs">
                  {v.subscriptionExpiresAt ? formatDate(v.subscriptionExpiresAt) : "—"}
                </span>
              </Td>
              <Td>
                <form action={setVendorBillingAction} className="flex items-end gap-1">
                  <input type="hidden" name="vendorId" value={v.id} />
                  <Select
                    label=""
                    name="billingModel"
                    defaultValue={v.billingModel}
                    options={[
                      { value: "PER_BOOKING", label: `₹${PER_BOOKING_FEE}/booking` },
                      { value: "MONTHLY", label: `Premium ₹${SUBSCRIPTION_PLANS.MONTHLY.amount}/mo` },
                    ]}
                    className="w-40"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    Apply
                  </Button>
                </form>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      {/* ---------------- subscription invoices ---------------- */}
      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Subscription revenue</h2>
        {subRows.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No subscription payments yet.</p>
        ) : (
          <Table head={["Reference", "Vendor", "Plan", "Amount", "Period", "Status"]}>
            {subRows.map(({ sub, vendorName }) => (
              <tr key={sub.id}>
                <Td className="font-mono text-xs">{sub.reference}</Td>
                <Td className="font-semibold">{vendorName}</Td>
                <Td>{sub.plan}</Td>
                <Td className="font-semibold">{inr(sub.amount)}</Td>
                <Td>
                  <span className="text-xs">
                    {formatDate(sub.periodStart)} → {sub.periodEnd ? formatDate(sub.periodEnd) : "—"}
                  </span>
                </Td>
                <Td>
                  <StatusPill status={sub.status} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {/* ---------------- government tickets ---------------- */}
      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Government tickets &amp; permits</h2>
        <p className="mt-1 text-sm text-slate-600">
          Configured here, these are issued automatically with the pre-booking and printed on the QR ticket. Boats and
          falls entry require a Forest Department ticket.
        </p>
        <div className="mt-4 space-y-3">
          {GOV_CATEGORIES.map((cat) => {
            const g = getGov(cat.type);
            return (
              <form
                key={cat.type}
                action={setGovTicketAction}
                className="grid items-end gap-3 rounded-2xl border border-slate-200 p-4 sm:grid-cols-6"
              >
                <input type="hidden" name="serviceType" value={cat.type} />
                <div className="sm:col-span-2">
                  <p className="text-sm font-bold text-slate-900">{cat.label}</p>
                  <p className="text-xs text-slate-500">{g?.issuingAuthority ?? "Forest Department"}</p>
                </div>
                <Field label="Fee / ticket (₹)" name="feePerTicket" type="number" defaultValue={g?.feePerTicket ?? 0} />
                <Field label="Tickets per unit" name="ticketsPerUnit" type="number" defaultValue={g?.ticketsPerUnit ?? 1} />
                <Field label="Authority" name="issuingAuthority" defaultValue={g?.issuingAuthority ?? "Forest Department"} />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-slate-700">
                    <input type="checkbox" name="mandatory" defaultChecked={g?.mandatory ?? true} /> Auto-issue
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700">
                    <input type="checkbox" name="active" defaultChecked={g?.active ?? true} /> Active
                  </label>
                  <Button type="submit" size="sm" variant="outline">
                    Save
                  </Button>
                </div>
              </form>
            );
          })}
        </div>
      </Card>
    </>
  );
}
