import { redirect } from "next/navigation";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  bookingItems,
  bookings,
  boats,
  cabProviders,
  cabVehicles,
  cottageUnits,
  cottages,
  fishItems,
  fishShops,
  vendors,
} from "@/db/schema";
import { Button, Card, Empty, Field, SectionTitle, Stat, StatusPill } from "@/components/ui";
import { getSession, isVendor } from "@/lib/auth";
import { availabilityOverview } from "@/lib/availability-admin";
import {
  toggleCottageUnitAction,
  toggleActivityAvailabilityAction,
  toggleBoatAvailabilityAction,
  toggleCabAvailabilityAction,
  toggleVehicleAvailabilityAction,
  toggleFishAvailabilityAction,
} from "@/lib/actions/vendor";
import { refundBookingAction, releaseExpiredHoldsAction } from "@/lib/actions/booking";
import { formatDate, inr } from "@/lib/format";

type Row = {
  key: string;
  table: "activities" | "boats" | "cab_vehicles" | "cottages" | "fish_items";
  id: number;
  name: string;
  detail: string;
  closed: boolean;
  note: string | null;
  until: Date | string | null;
  /** Active (paid) bookings that the vendor must honour */
  activeBookings: number;
  activeValue: number;
  /** Unpaid holds that would be released */
  holds: number;
  action: "toggle" | "fish" | "cottage" | "none";
};

export default async function VendorAvailabilityPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor/availability");
  if (!isVendor(session.role)) redirect("/account/bookings");

  const [vendor] = await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1);
  if (!vendor) redirect("/vendor/onboarding");

  // Free up inventory from holds whose advance window lapsed
  let released = 0;
  try {
    released = await releaseExpiredHoldsAction();
  } catch {
    released = 0;
  }

  // Booking counts per service item
  const bookingAgg = await db
    .select({
      serviceType: bookingItems.serviceType,
      refId: bookingItems.refId,
      status: bookings.status,
      count: sql<number>`count(*)::int`,
      value: sql<number>`coalesce(sum(${bookings.amountPaid}), 0)::int`,
    })
    .from(bookingItems)
    .innerJoin(bookings, eq(bookingItems.bookingId, bookings.id))
    .where(eq(bookingItems.vendorId, vendor.id))
    .groupBy(bookingItems.serviceType, bookingItems.refId, bookings.status);

  const stats = (serviceType: string, refId: number) => {
    const rows = bookingAgg.filter((r) => r.serviceType === serviceType && r.refId === refId);
    const paid = rows.filter((r) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "SERVICED"].includes(r.status));
    const pending = rows.filter((r) => r.status === "PENDING_PAYMENT");
    return {
      activeBookings: paid.reduce((s, r) => s + r.count, 0),
      activeValue: paid.reduce((s, r) => s + r.value, 0),
      holds: pending.reduce((s, r) => s + r.count, 0),
    };
  };

  const rows: Row[] = [];

  // activities
  const myActivities = await db.select().from(activities).where(eq(activities.vendorId, vendor.id));
  for (const a of myActivities) {
    const s = stats("ACTIVITY", a.id);
    rows.push({
      key: `activities-${a.id}`,
      table: "activities",
      id: a.id,
      action: "toggle",
      name: a.name,
      detail: `Activity · ${a.durationMinutes} min · ${a.capacity} pax`,
      closed: a.temporarilyUnavailable,
      note: a.unavailableNote,
      until: a.unavailableUntil,
      ...s,
    });
  }

  // parisals
  const myBoats = await db.select().from(boats).where(eq(boats.vendorId, vendor.id));
  for (const b of myBoats) {
    const s = stats("BOAT", b.id);
    rows.push({
      key: `boats-${b.id}`,
      table: "boats",
      id: b.id,
      action: "toggle",
      name: b.name,
      detail: `Parisal · ${b.capacity} members · ${b.durationMinutes} min`,
      closed: b.temporarilyUnavailable,
      note: b.unavailableNote,
      until: null,
      ...s,
    });
  }

  // cab fleet
  const myProviders = await db.select().from(cabProviders).where(eq(cabProviders.vendorId, vendor.id));
  const providerIds = myProviders.map((p) => p.id);
  const myVehicles = providerIds.length
    ? await db.select().from(cabVehicles).where(inArray(cabVehicles.providerId, providerIds))
    : [];
  for (const v of myVehicles) {
    const s = stats("CAB", v.id);
    const provider = myProviders.find((p) => p.id === v.providerId);
    rows.push({
      key: `cab_vehicles-${v.id}`,
      table: "cab_vehicles",
      id: v.id,
      action: "toggle",
      name: `${v.model} (${v.registrationNumber})`,
      detail: `Cab · ${v.vehicleType} · ${v.seats} seats · ${provider?.businessName ?? ""}`,
      closed: v.temporarilyUnavailable,
      note: v.unavailableNote,
      until: null,
      ...s,
    });
  }

  // fish
  const myShops = await db.select().from(fishShops).where(eq(fishShops.vendorId, vendor.id));
  const shopIds = myShops.map((s) => s.id);
  const myFish = shopIds.length
    ? await db.select().from(fishItems).where(inArray(fishItems.shopId, shopIds))
    : [];
  for (const f of myFish) {
    const s = stats("FISH_SHOP", f.id);
    const shop = myShops.find((x) => x.id === f.shopId);
    rows.push({
      key: `fish_items-${f.id}`,
      table: "fish_items",
      id: f.id,
      action: "fish",
      name: f.localName ? `${f.name} (${f.localName})` : f.name,
      detail: `Fish · ${shop?.name ?? ""} · ${inr(f.governmentPrice + f.vendorExtra)}/kg`,
      closed: !f.available,
      note: f.available ? null : "Marked sold out",
      until: null,
      ...s,
    });
  }

  // cottage units (booked rooms the vendor must honour)
  const myCottages = await db.select().from(cottages).where(eq(cottages.vendorId, vendor.id));
  const cottageIds = myCottages.map((c) => c.id);
  const myUnits = cottageIds.length
    ? await db.select().from(cottageUnits).where(inArray(cottageUnits.cottageId, cottageIds))
    : [];
  for (const u of myUnits) {
    const s = stats("COTTAGE", u.id);
    const cottage = myCottages.find((c) => c.id === u.cottageId);
    rows.push({
      key: `cottage_units-${u.id}`,
      table: "cottages",
      id: u.id,
      action: "cottage",
      name: `${cottage?.name ?? "Cottage"} · Unit ${u.unitNumber}`,
      detail: `Room · ${u.capacity} guests · ${inr(u.price)}/night`,
      closed: !u.available,
      note: u.available ? null : "Unit closed for sale",
      until: null,
      ...s,
    });
  }

  // Admin force-closures affecting this vendor
  const overview = await availabilityOverview();
  const adminClosed = overview.filter((o) => o.vendorId === vendor.id && o.state.adminUnavailable);

  const closedCount = rows.filter((r) => r.closed).length;
  const honourValue = rows.reduce((s, r) => s + r.activeValue, 0);
  const refundNeeded = rows.filter((r) => r.closed && r.activeBookings > 0);

  return (
    <>
      <SectionTitle
        title="Availability"
        subtitle="Switch off anything you own — on either the ₹49/booking or ₹99/month plan, this is never restricted. Once a booking is paid the room or slot is yours to honour; anything unpaid is released automatically."
        action={<StatusPill status={vendor.status} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Things you listed" value={rows.length} tone="teal" />
        <Stat label="Marked unavailable" value={closedCount} tone="amber" />
        <Stat label="Paid bookings to honour" value={rows.reduce((s, r) => s + r.activeBookings, 0)} tone="violet" />
        <Stat label="Value you must deliver" value={inr(honourValue)} tone="rose" />
      </div>

      {released > 0 ? (
        <div className="rise rounded-2xl border border-teal-300 bg-teal-50 p-4 text-sm text-teal-900">
          ✅ Released {released} unpaid hold{released === 1 ? "" : "s"} whose advance window expired. Those rooms/slots
          are back on sale and no refund was owed.
        </div>
      ) : null}

      {adminClosed.length > 0 ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-5 text-sm text-rose-900">
          <p className="font-bold">
            🔒 Admin has force-closed {adminClosed.length} of your listing{adminClosed.length === 1 ? "" : "s"}
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {adminClosed.map((o) => (
              <li key={`ac-${o.table}-${o.id}`}>
                <strong>{o.name}</strong> — {o.state.adminNote ?? "No remark given"}
                {o.state.adminNoteAt ? ` (${formatDate(o.state.adminNoteAt)})` : ""}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">
            You cannot reopen these yourself. Contact the platform admin — your own availability switch is stored
            separately and will apply again once admin reopens.
          </p>
        </div>
      ) : null}

      {refundNeeded.length > 0 ? (
        <Card className="border-rose-300 bg-rose-50 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-rose-900">
            ⚠ Closed while holding paid bookings — refund required
          </h2>
          <p className="mt-1 text-xs text-rose-800">
            These are paid bookings you can no longer deliver because you marked the service unavailable. Refund each
            customer 80% of what they paid.
          </p>
          <ul className="mt-3 space-y-2">
            {refundNeeded.map((r) => (
              <li key={`rn-${r.key}`} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-lg bg-white px-2 py-1 font-semibold text-slate-900">{r.name}</span>
                <span className="text-xs text-slate-600">
                  {r.activeBookings} booking(s) · {inr(r.activeValue)} collected
                </span>
                <form action={refundBookingAction} className="ml-auto">
                  <input type="hidden" name="vendorId" value={vendor.id} />
                  <input
                    type="hidden"
                    name="serviceType"
                    value={
                      r.table === "boats"
                        ? "BOAT"
                        : r.table === "activities"
                          ? "ACTIVITY"
                          : r.table === "cab_vehicles"
                            ? "CAB"
                            : r.table === "fish_items"
                              ? "FISH_SHOP"
                              : "COTTAGE"
                    }
                  />
                  <input type="hidden" name="refId" value={r.id} />
                  <Button type="submit" size="sm" variant="danger">
                    Refund all 80%
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Your inventory</h2>
        <p className="mt-1 text-sm text-slate-600">
          Closing a service hides it from customers immediately. Paid bookings stay yours to deliver; only unpaid holds
          are released.
        </p>

        {rows.length === 0 ? (
          <div className="mt-4">
            <Empty>
              You haven&apos;t listed anything yet. Add services from the dashboard and they will appear here with their
              own availability switch.
            </Empty>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {rows.map((r) => (
              <div
                key={r.key}
                className={`rounded-2xl border p-4 ${r.closed ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900">{r.name}</p>
                      <StatusPill status={r.closed ? "TEMPORARILY_UNAVAILABLE" : "APPROVED"} />
                    </div>
                    <p className="text-xs text-slate-500">{r.detail}</p>
                    <div className="mt-1 flex flex-wrap gap-3 text-[11px]">
                      {r.activeBookings > 0 ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                          {r.activeBookings} paid booking(s) · {inr(r.activeValue)} — must honour
                        </span>
                      ) : (
                        <span className="text-slate-400">No paid bookings</span>
                      )}
                      {r.holds > 0 ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                          {r.holds} unpaid hold(s) — will be released
                        </span>
                      ) : null}
                    </div>
                    {r.closed && r.note ? (
                      <p className="mt-2 rounded-xl bg-white px-3 py-1.5 text-xs text-amber-900">
                        ⚠ {r.note}
                        {r.until ? ` · until ${formatDate(r.until)}` : ""}
                      </p>
                    ) : null}
                  </div>

                  {/* toggle */}
                  {r.action === "toggle" ? (
                    <AvailabilityToggle
                      action={
                        r.table === "activities"
                          ? toggleActivityAvailabilityAction
                          : r.table === "boats"
                            ? toggleBoatAvailabilityAction
                            : toggleVehicleAvailabilityAction
                      }
                      id={r.id}
                      closed={r.closed}
                    />
                  ) : r.action === "fish" ? (
                    <FishToggle id={r.id} closed={r.closed} />
                  ) : r.action === "cottage" ? (
                    <AvailabilityToggle action={toggleCottageUnitAction} id={r.id} closed={r.closed} />
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

function AvailabilityToggle({
  action,
  id,
  closed,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: number;
  closed: boolean;
}) {
  return (
    <form action={action} className="w-full max-w-xs shrink-0 space-y-2">
      <input type="hidden" name="id" value={id} />
      {!closed ? (
        <>
          <Field label="Reason" name="note" placeholder="Water level, maintenance, family event…" />
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Until (optional)</span>
            <input type="date" name="until" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
        </>
      ) : null}
      <Button type="submit" size="sm" variant={closed ? "gold" : "outline"} className="w-full">
        {closed ? "Make available again" : "Mark temporarily unavailable"}
      </Button>
    </form>
  );
}

function FishToggle({ id, closed }: { id: number; closed: boolean }) {
  return (
    <form action={toggleFishAvailabilityAction} className="shrink-0">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" variant={closed ? "gold" : "outline"}>
        {closed ? "Back in stock" : "Mark sold out"}
      </Button>
    </form>
  );
}
