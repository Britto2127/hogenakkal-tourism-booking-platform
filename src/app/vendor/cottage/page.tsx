import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { cottageUnits, cottages, vendors } from "@/db/schema";
import { Button, Card, Field, SectionTitle, Select, StatusPill, Table, Td } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { deleteCottageUnitAction, saveCottageUnitAction, saveCottageAction } from "@/lib/actions/vendor";
import { formatDate, inr } from "@/lib/format";

export default async function VendorCottagePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1) : [];
  const list = vendor
    ? await db.select().from(cottages).where(eq(cottages.vendorId, vendor.id)).orderBy(cottages.id)
    : [];
  const units = list.length
    ? await db.select().from(cottageUnits).where(eq(cottageUnits.cottageId, list[0].id)).orderBy(cottageUnits.id)
    : [];

  async function submitCottage(formData: FormData) {
    "use server";
    await saveCottageAction(null, formData);
  }

  const cottage = list[0];

  return (
    <>
      <SectionTitle
        title="Cottage management"
        subtitle="Cottage profile, units, seasonal & weekend pricing, extra guest charge and availability."
        action={cottage ? <StatusPill status={cottage.status} /> : null}
      />

      {cottage?.reviewNotes ? (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          Admin review note: {cottage.reviewNotes}
        </div>
      ) : null}

      {cottage?.adminUnavailable ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          <p className="font-bold">🔒 Admin has closed this cottage</p>
          <p className="mt-1 text-xs">
            {cottage.adminNote ?? "No remark given"}
            {cottage.adminNoteAt ? ` (${formatDate(cottage.adminNoteAt)})` : ""}
          </p>
          <p className="mt-1 text-xs">
            Customers cannot book it until admin reopens. Paid bookings already confirmed remain yours to honour.
          </p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card className="p-6">
          <h2 className="mb-3 text-lg font-bold text-slate-900">{cottage ? "Update cottage" : "Add your cottage"}</h2>
          <form action={submitCottage} className="grid gap-3 sm:grid-cols-2">
            {cottage ? <input type="hidden" name="id" value={cottage.id} /> : null}
            <Field label="Cottage name" name="name" defaultValue={cottage?.name} required className="sm:col-span-2" />
            <Field label="Owner name" name="ownerName" defaultValue={cottage?.ownerName ?? vendor?.ownerName} />
            <Field label="Mobile" name="mobile" defaultValue={cottage?.mobile ?? vendor?.mobile} />
            <Field label="Email" name="email" defaultValue={cottage?.email ?? vendor?.email} />
            <Field label="Cottage count" name="cottageCount" type="number" defaultValue={cottage?.cottageCount ?? 3} />
            <Select
              label="Cottage type"
              name="cottageType"
              defaultValue={cottage?.cottageType ?? "Independent"}
              options={["Independent", "Row house", "Riverside", "Bamboo", "Premium villa"].map((v) => ({ value: v, label: v }))}
            />
            <Select
              label="AC / Non-AC"
              name="acType"
              defaultValue={cottage?.acType ?? "AC"}
              options={["AC", "Non-AC", "Partially AC"].map((v) => ({ value: v, label: v }))}
            />
            <Field label="Maximum guests" name="maxGuests" type="number" defaultValue={cottage?.maxGuests ?? 4} />
            <Field label="Bed configuration" name="bedConfig" defaultValue={cottage?.bedConfig ?? "1 Queen + 1 Twin"} />
            <Field label="Parking" name="parking" defaultValue={cottage?.parking ?? "Free on-site parking"} />
            <Field label="Kitchen" name="kitchen" defaultValue={cottage?.kitchen ?? "Shared kitchen"} />
            <Field label="Bathroom" name="bathroom" defaultValue={cottage?.bathroom ?? "Attached western bathroom"} />
            <Field label="Check-in time" name="checkInTime" defaultValue={cottage?.checkInTime ?? "12:00 PM"} />
            <Field label="Check-out time" name="checkOutTime" defaultValue={cottage?.checkOutTime ?? "11:00 AM"} />
            <Field
              label="Government / base price per night"
              name="governmentPrice"
              type="number"
              defaultValue={cottage?.governmentPrice ?? 2100}
              hint="Admin-controlled regulated floor price"
            />
            <Field
              label="Approved vendor extra per night"
              name="vendorExtra"
              type="number"
              defaultValue={cottage?.vendorExtra ?? 1900}
              hint="Subject to admin approval (max extra cap)"
            />
            <Field label="Address" name="address" defaultValue={cottage?.address ?? vendor?.address} className="sm:col-span-2" />
            <Field label="Google Maps URL" name="mapsUrl" defaultValue={cottage?.mapsUrl ?? vendor?.mapsUrl} className="sm:col-span-2" />
            <Field label="Amenities (comma separated)" name="amenities" defaultValue={(cottage?.amenities ?? ["Geyser", "River view", "Parking", "Power backup"]).join(", ")} className="sm:col-span-2" />
            <Field label="Photo URLs (comma separated)" name="photos" defaultValue={(cottage?.photos ?? []).join(", ")} className="sm:col-span-2" />
            <Field label="Video URLs" name="videos" defaultValue={(cottage?.videos ?? []).join(", ")} className="sm:col-span-2" />
            <Field label="Description" name="description" defaultValue={cottage?.description} className="sm:col-span-2" />
            <div className="sm:col-span-2">
              <Button type="submit">{cottage ? "Save cottage" : "Create cottage"}</Button>
            </div>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="mb-1 text-lg font-bold text-slate-900">Units</h2>
          <p className="mb-3 text-sm text-slate-600">
            Each unit is individually bookable. Double booking is prevented with transactional availability checks.
          </p>
          {units.length ? (
            <Table head={["Unit", "Capacity", "Price", "Weekend", "Extra guest", "Status", ""]}>
              {units.map((u) => (
                <tr key={u.id}>
                  <Td className="font-semibold">{u.unitNumber}</Td>
                  <Td>{u.capacity}</Td>
                  <Td>{inr(u.price)}</Td>
                  <Td>{inr(u.weekendPrice)}</Td>
                  <Td>{inr(u.extraGuestCharge)}</Td>
                  <Td>
                    <StatusPill status={u.available ? "APPROVED" : "TEMPORARILY_UNAVAILABLE"} />
                  </Td>
                  <Td>
                    <form action={deleteCottageUnitAction}>
                      <input type="hidden" name="id" value={u.id} />
                      <button className="text-xs font-bold text-rose-600 hover:underline">Remove</button>
                    </form>
                  </Td>
                </tr>
              ))}
            </Table>
          ) : (
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
              Units are auto-created from the cottage count when you save the cottage.
            </p>
          )}

          {cottage ? (
            <form action={saveCottageUnitAction} className="mt-5 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="cottageId" value={cottage.id} />
              <Field label="Unit number" name="unitNumber" defaultValue={`10${units.length + 1}`} />
              <Field label="Capacity" name="capacity" type="number" defaultValue={4} />
              <Field label="Price / night" name="price" type="number" defaultValue={4000} />
              <Field label="Government / base price" name="governmentPrice" type="number" defaultValue={2800} />
              <Field label="Vendor extra" name="vendorExtra" type="number" defaultValue={1200} />
              <Field label="Weekend price" name="weekendPrice" type="number" defaultValue={4600} />
              <Field label="Seasonal price" name="seasonalPrice" type="number" defaultValue={0} />
              <Field label="Extra guest charge" name="extraGuestCharge" type="number" defaultValue={800} />
              <Field label="Amenities" name="amenities" defaultValue="AC, Geyser, Balcony" className="sm:col-span-2" />
              <div className="sm:col-span-2 flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="available" defaultChecked /> Available for sale
                </label>
                <Button type="submit" variant="outline" size="sm">
                  Add unit
                </Button>
              </div>
            </form>
          ) : null}
        </Card>
      </div>
    </>
  );
}

export const dynamic = "force-dynamic";
