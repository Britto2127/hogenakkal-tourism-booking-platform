import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, boats, foodProviders, hotels, massageServices, vendors } from "@/db/schema";
import { Button, Card, Field, Img, SectionTitle, Select, StatusPill, Table, Td, TextArea } from "@/components/ui";
import { getSession } from "@/lib/auth";
import {
  toggleBoatAvailabilityAction,
  saveActivityAction,
  saveBoatAction,
  saveFoodAction,
  saveHotelAction,
  saveHotelRoomAction,
  saveMassageAction,
  updateVendorPricingAction,
} from "@/lib/actions/vendor";
import { inr } from "@/lib/format";
import { pricingRows } from "@/lib/queries";
import { PARISAL_CONFIG } from "@/lib/format";

export default async function VendorServicesPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1) : [];
  const cfg = await pricingRows();

  const [myBoats, myMassage, myFood, myActivities, myHotels] = vendor
    ? await Promise.all([
        db.select().from(boats).where(eq(boats.vendorId, vendor.id)),
        db.select().from(massageServices).where(eq(massageServices.vendorId, vendor.id)),
        db.select().from(foodProviders).where(eq(foodProviders.vendorId, vendor.id)),
        db.select().from(activities).where(eq(activities.vendorId, vendor.id)),
        db.select().from(hotels).where(eq(hotels.vendorId, vendor.id)),
      ])
    : [[], [], [], [], []];

  return (
    <>
      <SectionTitle
        title="Services, pricing & activities"
        subtitle="Government/base prices are locked by admin. You may add an approved vendor extra within the allowed cap — every change is re-reviewed."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* BOAT */}
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Parisal (Coracle) rides</h2>
          <p className="mt-1 text-xs text-slate-500">
            Hogenakkal operates only traditional bamboo parisal (coracle). There are no motor boats.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Regulated base {inr(cfg.find((c) => c.serviceType === "BOAT")?.governmentPrice ?? 1500)} / boat / hour · max
            vendor extra {inr(cfg.find((c) => c.serviceType === "BOAT")?.maxVendorExtra ?? 1500)}
          </p>
          <form action={saveBoatAction} className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Name" name="name" defaultValue="Hogenakkal Falls Boat Ride" required className="sm:col-span-2" />
            <input type="hidden" name="serviceType" value="BOAT" />
            <input type="hidden" name="boatType" value="Parisal (Coracle) – 4 seater" />
            <div className="rounded-xl bg-teal-50 p-3 text-xs text-teal-900 sm:col-span-2">
              <p className="font-bold">Parisal only — no motor boats</p>
              <p className="mt-0.5">
                Hogenakkal runs traditional bamboo coracles only. Fixed configuration: 4 members, 45 minutes,
                ₹1,500 government price per parisal.
              </p>
            </div>
            <Field label="Seats per parisal" name="capacity" type="number" defaultValue={PARISAL_CONFIG.capacity} hint="Standard parisal carries 4 members" />
            <Field label="Parisals available" name="totalUnits" type="number" defaultValue={4} />
            <Field label="Government / base price" name="governmentPrice" type="number" defaultValue={PARISAL_CONFIG.governmentPrice} hint="Fixed at ₹1,500 per parisal" />
            <Field label="Approved vendor extra" name="vendorExtra" type="number" defaultValue={0} />
            <Field label="Ride duration (minutes)" name="durationMinutes" type="number" defaultValue={PARISAL_CONFIG.durationMinutes} hint="Standard ride is 45 minutes" />
            <Field label="Photo URLs (one per line)" name="photos" className="sm:col-span-2" hint="Boat, ghat, life jackets, group on board…" />
            <TextArea label="Description" name="description" rows={2} className="sm:col-span-2" />
            <div className="sm:col-span-2 flex flex-wrap gap-3">
              <Button type="submit" size="sm">
                Save boat service
              </Button>
            </div>
          </form>
          {myBoats.length ? (
            <div className="mt-4 space-y-2">
              {myBoats.map((b) => (
                <div key={b.id} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex-1 text-sm font-semibold text-slate-800">
                      {b.name} · base {inr(b.governmentPrice)}{" "}
                      <StatusPill status={b.temporarilyUnavailable ? "TEMPORARILY_UNAVAILABLE" : b.status} />
                    </span>
                    <form action={updateVendorPricingAction} className="flex items-end gap-1">
                      <input type="hidden" name="kind" value="BOAT" />
                      <input type="hidden" name="id" value={b.id} />
                      <Field label="Vendor extra" name="vendorExtra" type="number" defaultValue={b.vendorExtra} className="w-24" />
                      <Button type="submit" variant="outline" size="sm">
                        Update
                      </Button>
                    </form>
                  </div>
                  <form action={toggleBoatAvailabilityAction} className="mt-2 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={b.id} />
                    <input
                      name="note"
                      placeholder="Reason (water level, maintenance…)"
                      className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <Button type="submit" size="sm" variant={b.temporarilyUnavailable ? "gold" : "outline"}>
                      {b.temporarilyUnavailable ? "Available" : "Temporarily unavailable"}
                    </Button>
                    {b.temporarilyUnavailable && b.unavailableNote ? (
                      <span className="text-xs text-amber-700">⚠ {b.unavailableNote}</span>
                    ) : null}
                  </form>
                </div>
              ))}
            </div>
          ) : null}
        </Card>

        {/* MASSAGE */}
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Massage</h2>
          <p className="mt-1 text-xs text-slate-500">
            Regulated base {inr(cfg.find((c) => c.serviceType === "MASSAGE")?.governmentPrice ?? 400)} / person / 15 min
          </p>
          <form action={saveMassageAction} className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Name" name="name" defaultValue="Traditional Oil Massage" required className="sm:col-span-2" />
            <Select
              label="Type"
              name="massageType"
              defaultValue="Oil Massage"
              options={["Oil Massage", "Head & Shoulder", "Full Body", "Herbal"].map((v) => ({ value: v, label: v }))}
            />
            <Field label="Duration (minutes)" name="durationMinutes" type="number" defaultValue={30} />
            <Field label="Government / base price per person" name="governmentPrice" type="number" defaultValue={400} />
            <Field label="Approved vendor extra" name="vendorExtra" type="number" defaultValue={0} />
            <Field label="Slots per day" name="slotsPerDay" type="number" defaultValue={8} />
            <Field label="Photo URLs (one per line)" name="photos" className="sm:col-span-2" />
            <TextArea label="Description" name="description" rows={2} className="sm:col-span-2" />
            <div className="sm:col-span-2">
              <Button type="submit" size="sm">
                Save massage service
              </Button>
            </div>
          </form>
          {myMassage.length ? (
            <div className="mt-4 space-y-2">
              {myMassage.map((m) => (
                <form key={m.id} action={updateVendorPricingAction} className="flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-3">
                  <input type="hidden" name="kind" value="MASSAGE" />
                  <input type="hidden" name="id" value={m.id} />
                  <span className="flex-1 text-sm font-semibold text-slate-800">
                    {m.name} · base {inr(m.governmentPrice)} <StatusPill status={m.status} />
                  </span>
                  <Field label="Vendor extra" name="vendorExtra" type="number" defaultValue={m.vendorExtra} className="w-28" />
                  <Button type="submit" variant="outline" size="sm">
                    Update
                  </Button>
                </form>
              ))}
            </div>
          ) : null}
        </Card>

        {/* FOOD */}
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Restaurant / food preparation</h2>
          <form action={saveFoodAction} className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Name" name="name" defaultValue="Riverside Fish Kitchen" required className="sm:col-span-2" />
            <Select
              label="Service type"
              name="serviceType"
              defaultValue="RESTAURANT"
              options={[
                { value: "RESTAURANT", label: "Restaurant" },
                { value: "FOOD_PREPARATION", label: "Food preparation" },
              ]}
            />
            <Field label="Base price / plate" name="governmentPrice" type="number" defaultValue={250} />
            <Field label="Vendor extra" name="vendorExtra" type="number" defaultValue={0} />
            <Field label="Photo URLs" name="photos" className="sm:col-span-2" />
            <TextArea
              label="Menu JSON"
              name="menu"
              rows={4}
              className="sm:col-span-2"
              defaultValue={JSON.stringify(
                [
                  { code: "BREAKFAST", label: "Breakfast (idli, dosa, pongal)", price: 120, perPerson: true },
                  { code: "LUNCH", label: "Lunch meals (non-veg)", price: 250, perPerson: true },
                  { code: "DINNER", label: "Dinner (fish curry meals)", price: 300, perPerson: true },
                  { code: "SNACKS", label: "Evening snacks", price: 150, perPerson: true },
                ],
                null,
                0,
              )}
              hint='[{"code":"LUNCH","label":"Lunch meals","price":250,"perPerson":true}]'
            />
            <div className="sm:col-span-2">
              <Button type="submit" size="sm">
                Save food service
              </Button>
            </div>
          </form>
          {myFood.length ? (
            <div className="mt-4">
              <Table head={["Name", "Type", "Menu items", "Status"]}>
                {myFood.map((f) => (
                  <tr key={f.id}>
                    <Td className="font-semibold">{f.name}</Td>
                    <Td>{f.serviceType.replaceAll("_", " ")}</Td>
                    <Td>{f.menu.length}</Td>
                    <Td>
                      <StatusPill status={f.status} />
                    </Td>
                  </tr>
                ))}
              </Table>
            </div>
          ) : null}
        </Card>

        {/* ACTIVITY + HOTEL */}
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Tourist activity</h2>
          <form action={saveActivityAction} className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Activity name" name="name" defaultValue="Falls sightseeing walk" required className="sm:col-span-2" />
            <Select
              label="Category"
              name="activityType"
              defaultValue="SIGHTSEEING"
              options={[
                { value: "SIGHTSEEING", label: "Sightseeing" },
                { value: "PHOTOGRAPHY", label: "Photography" },
                { value: "TREKKING", label: "Trekking" },
                { value: "OTHER", label: "Other approved activity" },
              ]}
            />
            <Field label="Duration (minutes)" name="durationMinutes" type="number" defaultValue={60} />
            <Field label="Government / base price" name="governmentPrice" type="number" defaultValue={500} />
            <Field label="Vendor extra" name="vendorExtra" type="number" defaultValue={0} />
            <Field label="Capacity" name="capacity" type="number" defaultValue={10} />
            <Field label="Photo URLs (one per line)" name="photos" className="sm:col-span-2" />
            <TextArea label="Description" name="description" rows={2} className="sm:col-span-2" />
            <div className="sm:col-span-2">
              <Button type="submit" size="sm">
                Submit activity for approval
              </Button>
            </div>
          </form>
          {myActivities.length ? (
            <div className="mt-4">
              <Table head={["Activity", "Category", "Price", "Approved", "Status"]}>
                {myActivities.map((a) => (
                  <tr key={a.id}>
                    <Td className="font-semibold">{a.name}</Td>
                    <Td>{a.activityType}</Td>
                    <Td>{inr(a.governmentPrice + a.vendorExtra)}</Td>
                    <Td>{a.approved ? "Yes" : "No"}</Td>
                    <Td>
                      <StatusPill status={a.status} />
                    </Td>
                  </tr>
                ))}
              </Table>
            </div>
          ) : null}

          <h2 className="mt-8 text-lg font-bold text-slate-900">Hotel & rooms (optional)</h2>
          <form action={saveHotelAction} className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Hotel name" name="name" defaultValue="Hogenakkal River Residency" required className="sm:col-span-2" />
            <Field label="Address" name="address" className="sm:col-span-2" />
            <Field label="Category" name="category" defaultValue="Budget" />
            <Field label="Amenities" name="amenities" defaultValue="WiFi, Parking, Hot water" />
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" variant="outline">
                Save hotel
              </Button>
            </div>
          </form>
          {myHotels.length ? (
            <form action={saveHotelRoomAction} className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              <input type="hidden" name="hotelId" value={myHotels[0].id} />
              <Field label="Room type" name="roomType" defaultValue="Deluxe Double" />
              <Field label="Capacity" name="capacity" type="number" defaultValue={2} />
              <Field label="Total rooms" name="totalRooms" type="number" defaultValue={4} />
              <Field label="Price / night" name="price" type="number" defaultValue={1800} />
              <Field label="Government / base price" name="governmentPrice" type="number" defaultValue={1200} />
              <Field label="Vendor extra" name="vendorExtra" type="number" defaultValue={600} />
              <Field label="Weekend price" name="weekendPrice" type="number" defaultValue={2100} />
              <Field label="Extra guest charge" name="extraGuestCharge" type="number" defaultValue={500} />
              <div className="sm:col-span-2">
                <Button type="submit" size="sm">
                  Add room type
                </Button>
              </div>
            </form>
          ) : null}
        </Card>
      </div>
    </>
  );
}
