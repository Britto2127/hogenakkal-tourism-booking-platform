import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { cabProviders, cabVehicles, vendors } from "@/db/schema";
import { Button, Card, Empty, Field, SectionTitle, Select, StatusPill, Table, Td } from "@/components/ui";
import { getSession } from "@/lib/auth";
import {
  assignDriverAction,
  deleteVehicleAction,
  saveCabProviderAction,
  saveVehicleAction,
  toggleCabAvailabilityAction,
  toggleVehicleAvailabilityAction,
} from "@/lib/actions/vendor";
import { inr, VEHICLE_TYPES, PICKUP_POINTS } from "@/lib/format";

export default async function VendorCabPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId
    ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1)
    : [];
  const providers = vendor
    ? await db.select().from(cabProviders).where(eq(cabProviders.vendorId, vendor.id)).orderBy(cabProviders.id)
    : [];
  const provider = providers[0];
  const vehicles = provider
    ? await db.select().from(cabVehicles).where(eq(cabVehicles.providerId, provider.id)).orderBy(cabVehicles.id)
    : [];

  async function submitProvider(formData: FormData) {
    "use server";
    await saveCabProviderAction(null, formData);
  }

  return (
    <>
      <SectionTitle
        title="Cab &amp; pickup-drop business"
        subtitle="Onboard your vehicles, set per-km pricing, and track every trip from assignment to drop. Availability can be toggled per vehicle."
        action={provider ? <StatusPill status={provider.temporarilyUnavailable ? "TEMPORARILY_UNAVAILABLE" : provider.status} /> : null}
      />

      {!provider ? (
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Register your cab business</h2>
          <p className="mt-1 text-sm text-slate-600">
            Add your operation once, then list each vehicle you own.
          </p>
          <form action={submitProvider} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Business name" name="businessName" required className="sm:col-span-2" placeholder="Hogenakkal Travels" />
            <Field label="Owner name" name="ownerName" />
            <Field label="Mobile" name="mobile" placeholder="+91" />
            <Field label="Address" name="address" className="sm:col-span-2" />
            <Field label="Google Maps link" name="mapsUrl" className="sm:col-span-2" placeholder="https://maps.app.goo.gl/…" />
            <Field label="Service area" name="serviceArea" placeholder="Hogenakkal, Dharmapuri, Salem, Bengaluru" className="sm:col-span-2" />
            <Field label="Government price per km (₹)" name="governmentPricePerKm" type="number" defaultValue={18} />
            <Field label="Your extra per km (₹)" name="vendorExtraPerKm" type="number" defaultValue={5} />
            <Field label="Photo URLs (one per line)" name="photos" className="sm:col-span-2" hint="Vehicle exterior, interior, driver" />
            <div className="sm:col-span-2">
              <Button type="submit">Submit for approval</Button>
            </div>
          </form>
        </Card>
      ) : (
        <>
          {/* -------- provider card + global toggle -------- */}
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{provider.businessName}</h2>
                <p className="text-sm text-slate-600">{provider.address}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Service area: {provider.serviceArea ?? "—"} · Gov ₹{provider.governmentPricePerKm}/km + your extra ₹
                  {provider.vendorExtraPerKm}/km
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <StatusPill status={provider.status} />
                <form action={toggleCabAvailabilityAction} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={provider.id} />
                  <input
                    name="note"
                    placeholder="Reason (optional)"
                    className="w-44 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  />
                  <Button type="submit" size="sm" variant={provider.temporarilyUnavailable ? "gold" : "outline"}>
                    {provider.temporarilyUnavailable ? "Back in service" : "Temporarily unavailable"}
                  </Button>
                </form>
              </div>
            </div>
            {provider.temporarilyUnavailable && provider.unavailableNote ? (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                ⚠ {provider.unavailableNote}
              </p>
            ) : null}
          </Card>

          {/* -------- vehicles -------- */}
          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-900">Your vehicles</h2>
            <p className="mt-1 text-sm text-slate-600">
              Each vehicle is individually bookable and can be marked unavailable on its own.
            </p>

            {vehicles.length === 0 ? (
              <div className="mt-4">
                <Empty>No vehicles yet — add your first one below.</Empty>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {vehicles.map((v) => (
                  <div key={v.id} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900">
                          {v.model} <span className="text-xs font-normal text-slate-500">· {v.vehicleType}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono">{v.registrationNumber}</span> · {v.seats} seats ·{" "}
                          {v.ac ? "AC" : "Non-AC"} · {v.temporarilyUnavailable ? "unavailable" : v.available ? "available" : "hidden"}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          Base {inr(v.baseFare)} + ₹{v.perKmRate}/km · driver allowance {inr(v.driverAllowance)}
                        </p>
                        {v.temporarilyUnavailable && v.unavailableNote ? (
                          <p className="mt-1 text-xs text-amber-700">⚠ {v.unavailableNote}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <StatusPill status={v.temporarilyUnavailable ? "TEMPORARILY_UNAVAILABLE" : "APPROVED"} />
                        <form action={toggleVehicleAvailabilityAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="id" value={v.id} />
                          <input
                            name="note"
                            placeholder="Reason"
                            className="w-36 rounded-lg border border-slate-300 px-2 py-1 text-[11px]"
                          />
                          <Button type="submit" size="sm" variant={v.temporarilyUnavailable ? "gold" : "outline"}>
                            {v.temporarilyUnavailable ? "Available" : "Unavailable"}
                          </Button>
                        </form>
                        <form action={deleteVehicleAction}>
                          <input type="hidden" name="id" value={v.id} />
                          <button className="text-[11px] font-bold text-rose-600 hover:underline">Remove vehicle</button>
                        </form>
                      </div>
                    </div>
                    {v.photos?.length ? (
                      <div className="mt-3 flex gap-2">
                        {v.photos.slice(0, 4).map((p, i) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={i} src={p} alt={v.model} className="h-16 w-24 rounded-lg object-cover" />
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            <form action={saveVehicleAction} className="mt-6 grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-3">
              <input type="hidden" name="providerId" value={provider.id} />
              <Select
                label="Vehicle type"
                name="vehicleType"
                defaultValue="Sedan"
                options={VEHICLE_TYPES.map((t) => ({ value: t, label: t }))}
              />
              <Field label="Model" name="model" placeholder="Swift Dzire" required />
              <Field label="Registration number" name="registrationNumber" placeholder="TN29AB1234" required />
              <Field label="Seats" name="seats" type="number" defaultValue={4} />
              <Field label="Base fare (₹)" name="baseFare" type="number" defaultValue={300} />
              <Field label="Per km rate (₹)" name="perKmRate" type="number" defaultValue={15} />
              <Field label="Driver allowance (₹)" name="driverAllowance" type="number" defaultValue={300} />
              <Field label="Photo URLs" name="photos" className="sm:col-span-2" />
              <div className="flex items-end gap-3 sm:col-span-3">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="ac" defaultChecked /> Air conditioned
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="available" defaultChecked /> Available for booking
                </label>
                <Button type="submit" size="sm">
                  Add vehicle
                </Button>
              </div>
            </form>
          </Card>
        </>
      )}

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Trip tracking</h2>
        <p className="mt-1 text-sm text-slate-600">
          Assign a driver to each booked trip, then move it through: Assigned → On the way → Picked up → Dropped.
        </p>
        <a href="/vendor/trips" className="mt-3 inline-block rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white">
          Open trip desk →
        </a>
      </Card>
    </>
  );
}
