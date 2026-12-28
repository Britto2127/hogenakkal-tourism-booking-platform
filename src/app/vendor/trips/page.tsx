import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookingItems, bookings, cabProviders, cabVehicles, users, vendors } from "@/db/schema";
import { Button, Card, Empty, Field, SectionTitle, StatusPill, Table, Td } from "@/components/ui";
import { getSession, isVendor } from "@/lib/auth";
import { advanceTripAction, assignDriverAction } from "@/lib/actions/vendor";
import { formatDate, inr } from "@/lib/format";

const NEXT_LABEL: Record<string, string> = {
  NONE: "Assign driver first",
  ASSIGNED: "Start – on the way",
  ON_THE_WAY: "Picked up",
  PICKED_UP: "Complete drop",
  DROPPED: "Completed",
};

export default async function VendorTripsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId
    ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1)
    : [];

  const trips = vendor
    ? await db
        .select({ item: bookingItems, ref: bookings.reference, customer: users.name, phone: users.phone })
        .from(bookingItems)
        .innerJoin(bookings, eq(bookingItems.bookingId, bookings.id))
        .innerJoin(users, eq(bookings.customerId, users.id))
        .where(eq(bookingItems.vendorId, vendor.id))
        .orderBy(bookingItems.id)
    : [];

  const cabTrips = trips.filter((t) => t.item.serviceType === "CAB");
  const myVehicles = vendor
    ? await db
        .select({ vehicle: cabVehicles, providerId: cabProviders.id })
        .from(cabVehicles)
        .innerJoin(cabProviders, eq(cabVehicles.providerId, cabProviders.id))
        .where(eq(cabProviders.vendorId, vendor.id))
    : [];

  return (
    <>
      <SectionTitle
        title="Trip desk"
        subtitle="Assign drivers, verify the customer OTP, and move each trip through pickup and drop. Every state change is timestamped."
      />

      {cabTrips.length === 0 ? (
        <Empty>No cab trips booked yet. Once a customer books a pickup, it appears here.</Empty>
      ) : (
        <div className="space-y-4">
          {cabTrips.map(({ item, ref, customer, phone }) => (
            <Card key={item.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-xs font-bold text-teal-700">{item.reference}</p>
                    <StatusPill status={item.trackingStatus} />
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {item.pickupLocation} → {item.dropLocation}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDate(item.serviceDate)} {item.startTime ?? ""} · {item.distanceKm} km
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {customer} · {phone ?? "—"}
                  </p>
                  {item.otp ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Start OTP: <span className="font-mono font-bold text-slate-900">{item.otp}</span>
                    </p>
                  ) : null}
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold text-slate-900">{inr(item.lineTotal)}</p>
                  <p className="text-[11px] text-slate-500">
                    commission {inr(item.commissionAmount)} ({item.commissionPercent}%)
                  </p>
                  <p className="text-[11px] text-slate-500">fee {inr(item.feeAmount)}</p>
                </div>
              </div>

              {item.trackingStatus === "NONE" ? (
                <form action={assignDriverAction} className="mt-4 grid items-end gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
                  <input type="hidden" name="itemId" value={item.id} />
                  <select name="vehicleId" className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
                    {myVehicles.filter((v) => v.vehicle.available && !v.vehicle.temporarilyUnavailable).map((v) => (
                      <option key={v.vehicle.id} value={v.vehicle.id}>
                        {v.vehicle.model} · {v.vehicle.registrationNumber}
                      </option>
                    ))}
                  </select>
                  <Field label="Driver name" name="driverName" placeholder="Mani K" />
                  <Field label="Driver phone" name="driverPhone" placeholder="+91" />
                  <Button type="submit" size="sm">
                    Assign & start
                  </Button>
                </form>
              ) : (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <p className="font-bold text-slate-900">{item.driverName}</p>
                    <p className="text-slate-500">
                      {item.driverPhone} · <span className="font-mono">{item.vehicleNumber}</span>
                    </p>
                  </div>
                  {item.trackingStatus !== "DROPPED" ? (
                    <form action={advanceTripAction}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <Button type="submit" size="sm" variant="gold">
                        {NEXT_LABEL[item.trackingStatus] ?? "Advance"} →
                      </Button>
                    </form>
                  ) : (
                    <span className="text-xs font-bold text-emerald-700">✓ Trip completed — settlement due</span>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">All my service bookings</h2>
        <Table head={["Reference", "Service", "Customer", "Date", "Amount", "Commission", "Status"]}>
          {trips.map(({ item, customer }) => (
            <tr key={`all-${item.id}`}>
              <Td className="font-mono text-xs">{item.reference}</Td>
              <Td>{item.label}</Td>
              <Td>{customer}</Td>
              <Td>
                <span className="text-xs">{formatDate(item.serviceDate ?? item.checkIn)}</span>
              </Td>
              <Td>{inr(item.lineTotal)}</Td>
              <Td>
                {inr(item.commissionAmount)}
                <span className="block text-[10px] text-slate-400">{item.commissionPercent}%</span>
              </Td>
              <Td>
                <StatusPill status={item.status} />
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
