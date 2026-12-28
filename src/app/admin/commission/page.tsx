import { db } from "@/db";
import { activities, cabProviders, cabVehicles, vendors } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Button, Card, Field, SectionTitle, Stat, StatusPill, Table, Td } from "@/components/ui";
import {
  bulkCommissionAction,
  setActivityCommissionAction,
  setVehicleCommissionAction,
} from "@/lib/actions/admin";
import { inr, serviceLabel } from "@/lib/format";

export default async function AdminCommissionPage() {
  const [activityRows, vehicleRows, providerRows, vendorRows] = await Promise.all([
    db.select().from(activities).orderBy(activities.id),
    db.select().from(cabVehicles).orderBy(cabVehicles.id),
    db.select().from(cabProviders).orderBy(cabProviders.id),
    db.select().from(vendors),
  ]);

  const vendorName = (id: number | null) =>
    id ? (vendorRows.find((v) => v.id === id)?.businessName ?? `Vendor #${id}`) : "—";
  const providerName = (id: number) => providerRows.find((p) => p.id === id)?.businessName ?? `Operator #${id}`;

  const avgActivity = activityRows.length
    ? activityRows.reduce((s, a) => s + a.commissionPercent, 0) / activityRows.length
    : 0;
  const avgVehicle = vehicleRows.length
    ? vehicleRows.reduce((s, v) => s + v.commissionPercent, 0) / vehicleRows.length
    : 0;

  return (
    <>
      <SectionTitle
        title="Commission engine"
        subtitle="Set the platform commission per activity and per vehicle. Commission is a percentage of the booking line amount and is configurable here — nothing is hard-coded."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Activities configured" value={activityRows.length} tone="teal" />
        <Stat label="Average activity commission" value={`${avgActivity.toFixed(1)}%`} tone="amber" />
        <Stat label="Vehicles configured" value={vehicleRows.length} tone="violet" />
        <Stat label="Average vehicle commission" value={`${avgVehicle.toFixed(1)}%`} tone="rose" />
      </div>

      {/* ---------- bulk ---------- */}
      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Bulk apply</h2>
        <p className="mt-1 text-sm text-slate-600">
          Apply one percentage to every record in a category, then fine-tune individual rows below.
        </p>
        <form action={bulkCommissionAction} className="mt-4 flex flex-wrap items-end gap-3">
          <Field label="Commission %" name="percent" type="number" step="0.5" defaultValue={10} className="w-32" />
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Category</span>
            <select name="target" className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="ACTIVITY">All activities</option>
              <option value="CAB">All cab vehicles</option>
            </select>
          </label>
          <Button type="submit" size="sm">
            Apply to all
          </Button>
        </form>
      </Card>

      {/* ---------- activities ---------- */}
      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">
          Activity commission &amp; availability
        </h2>
        {activityRows.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No activities registered yet.</p>
        ) : (
          <Table head={["Activity", "Vendor", "Price", "Commission %", "Availability", "Manage"]}>
            {activityRows.map((a) => (
              <tr key={a.id}>
                <Td>
                  <span className="font-semibold text-slate-900">{a.name}</span>
                  <span className="block text-xs text-slate-500">
                    {serviceLabel("ACTIVITY")} · {a.durationMinutes} min · {a.capacity} pax
                  </span>
                </Td>
                <Td>
                  <span className="text-xs">{vendorName(a.vendorId)}</span>
                </Td>
                <Td>{inr(a.governmentPrice + a.vendorExtra)}</Td>
                <Td>
                  <form action={setActivityCommissionAction} className="flex items-center gap-1">
                    <input type="hidden" name="activityId" value={a.id} />
                    <input
                      name="commissionPercent"
                      type="number"
                      step="0.5"
                      defaultValue={a.commissionPercent}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white">Set</button>
                  </form>
                  <span className="mt-0.5 block text-[10px] text-slate-400">
                    {inr(Math.round(((a.governmentPrice + a.vendorExtra) * a.commissionPercent) / 100))} per booking
                  </span>
                </Td>
                <Td>
                  <StatusPill status={a.temporarilyUnavailable ? "TEMPORARILY_UNAVAILABLE" : a.approved ? "APPROVED" : "PENDING"} />
                  {a.unavailableNote ? (
                    <span className="mt-0.5 block text-[10px] text-amber-700">{a.unavailableNote}</span>
                  ) : null}
                </Td>
                <Td>
                  <div className="flex flex-col gap-1">
                    <StatusPill status={a.temporarilyUnavailable || a.adminUnavailable ? "TEMPORARILY_UNAVAILABLE" : "APPROVED"} />
                    <a href="/admin/availability" className="text-[10px] font-bold text-teal-700 hover:underline">
                      Manage availability →
                    </a>
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {/* ---------- vehicles ---------- */}
      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Cab vehicle commission</h2>
        {vehicleRows.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No vehicles registered yet.</p>
        ) : (
          <Table head={["Vehicle", "Operator", "Rate", "Commission %", "Availability"]}>
            {vehicleRows.map((v) => (
              <tr key={v.id}>
                <Td>
                  <span className="font-semibold text-slate-900">{v.model}</span>
                  <span className="block font-mono text-[11px] text-slate-500">{v.registrationNumber}</span>
                </Td>
                <Td>
                  <span className="text-xs">{providerName(v.providerId)}</span>
                </Td>
                <Td>
                  <span className="text-xs">
                    base {inr(v.baseFare)} + ₹{v.perKmRate}/km
                  </span>
                </Td>
                <Td>
                  <form action={setVehicleCommissionAction} className="flex items-center gap-1">
                    <input type="hidden" name="vehicleId" value={v.id} />
                    <input
                      name="commissionPercent"
                      type="number"
                      step="0.5"
                      defaultValue={v.commissionPercent}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white">Set</button>
                  </form>
                </Td>
                <Td>
                  <StatusPill status={v.temporarilyUnavailable ? "TEMPORARILY_UNAVAILABLE" : v.available ? "APPROVED" : "PENDING"} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
