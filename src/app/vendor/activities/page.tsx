import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, vendors } from "@/db/schema";
import { Button, Card, Empty, Field, SectionTitle, StatusPill, Table, Td, TextArea } from "@/components/ui";
import { getSession } from "@/lib/auth";
import {
  saveActivityAction,
  toggleActivityAvailabilityAction,
  updateVendorPricingAction,
} from "@/lib/actions/vendor";
import { formatDate, inr } from "@/lib/format";

const ADMIN_CLOSED_NOTE = "Closed by admin";

const TYPES = ["SIGHTSEEING", "PHOTOGRAPHY", "TREKKING", "BOATING_SUPPORT", "OTHER"];

export default async function VendorActivitiesPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId
    ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1)
    : [];
  const rows = vendor
    ? await db.select().from(activities).where(eq(activities.vendorId, vendor.id)).orderBy(activities.id)
    : [];

  return (
    <>
      <SectionTitle
        title="My activities"
        subtitle="Each activity has its own availability switch. Turning one off hides it from customers instantly without affecting your other activities."
      />

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Add an activity</h2>
        <form action={saveActivityAction} className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Activity name" name="name" placeholder="Falls viewpoint walk" required className="sm:col-span-2" />
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Category</span>
            <select name="activityType" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {TYPES.map((t) => (
                <option key={t} value={t}>{t.replaceAll("_", " ")}</option>
              ))}
            </select>
          </label>
          <Field label="Government / base price (₹)" name="governmentPrice" type="number" defaultValue={500} />
          <Field label="Your extra (₹)" name="vendorExtra" type="number" defaultValue={100} />
          <Field label="Duration (min)" name="durationMinutes" type="number" defaultValue={60} />
          <Field label="Capacity (persons)" name="capacity" type="number" defaultValue={10} />
          <Field label="Photo URLs" name="photos" className="sm:col-span-2" />
          <TextArea label="Description" name="description" rows={2} className="sm:col-span-3" />
          <div className="sm:col-span-3">
            <Button type="submit" size="sm">
              Submit activity for approval
            </Button>
          </div>
        </form>
      </Card>

      {rows.some((a) => a.adminUnavailable) ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          <p className="font-bold">🔒 Admin has closed {rows.filter((a) => a.adminUnavailable).length} of your activities</p>
          <ul className="mt-2 space-y-1 text-xs">
            {rows
              .filter((a) => a.adminUnavailable)
              .map((a) => (
                <li key={`admin-${a.id}`}>
                  <strong>{a.name}</strong> — {a.adminNote ?? "No remark given"}
                  {a.adminNoteAt ? ` (${formatDate(a.adminNoteAt)})` : ""}
                </li>
              ))}
          </ul>
          <p className="mt-2 text-xs">
            You cannot reopen these yourself. Contact admin — your own availability switch is unaffected and will apply
            again once admin reopens.
          </p>
        </div>
      ) : null}

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">
          Availability &amp; pricing
        </h2>
        {rows.length === 0 ? (
          <div className="p-4">
            <Empty>No activities yet. Add one above to start receiving bookings.</Empty>
          </div>
        ) : (
          <Table head={["Activity", "Price", "Commission", "Status", "Temporarily unavailable"]}>
            {rows.map((a) => (
              <tr key={a.id}>
                <Td>
                  <span className="font-semibold text-slate-900">{a.name}</span>
                  <span className="block text-xs text-slate-500">
                    {a.activityType.replaceAll("_", " ")} · {a.durationMinutes} min · {a.capacity} pax
                    {a.approved ? " · approved" : " · awaiting approval"}
                  </span>
                </Td>
                <Td>
                  <span className="text-xs">
                    {inr(a.governmentPrice + a.vendorExtra)}
                    <span className="block text-slate-400">
                      {inr(a.governmentPrice)} + {inr(a.vendorExtra)}
                    </span>
                  </span>
                </Td>
                <Td>
                  <form action={updateVendorPricingAction} className="flex items-center gap-1">
                    <input type="hidden" name="kind" value="ACTIVITY" />
                    <input type="hidden" name="id" value={a.id} />
                    <input
                      name="governmentPrice"
                      type="number"
                      defaultValue={a.governmentPrice}
                      className="w-16 rounded-lg border border-slate-300 px-1 py-1 text-[11px]"
                      title="Base price"
                    />
                    <input
                      name="vendorExtra"
                      type="number"
                      defaultValue={a.vendorExtra}
                      className="w-14 rounded-lg border border-slate-300 px-1 py-1 text-[11px]"
                      title="Your extra"
                    />
                    <button className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white">Save</button>
                  </form>
                  <span className="mt-1 block text-[10px] text-slate-400">
                    platform takes {a.commissionPercent}%
                  </span>
                </Td>
                <Td>
                  <StatusPill
                    status={
                      a.adminUnavailable
                        ? "REJECTED"
                        : a.temporarilyUnavailable
                          ? "TEMPORARILY_UNAVAILABLE"
                          : a.approved
                            ? "APPROVED"
                            : "PENDING"
                    }
                  />
                  {a.adminUnavailable ? (
                    <span className="mt-1 block text-[10px] text-rose-700">
                      🔒 {a.adminNote ?? "Closed by admin"}
                    </span>
                  ) : null}
                </Td>
                <Td>
                  <form action={toggleActivityAvailabilityAction} className="flex flex-col gap-1.5">
                    <input type="hidden" name="id" value={a.id} />
                    <input
                      name="note"
                      placeholder="Reason (water level, weather…)"
                      className="w-48 rounded-lg border border-slate-300 px-2 py-1 text-[11px]"
                    />
                    <input type="date" name="until" className="w-48 rounded-lg border border-slate-300 px-2 py-1 text-[11px]" />
                    <Button type="submit" size="sm" variant={a.temporarilyUnavailable ? "gold" : "outline"}>
                      {a.temporarilyUnavailable ? "Make available" : "Temporarily unavailable"}
                    </Button>
                  </form>
                  {a.temporarilyUnavailable ? (
                    <span className="mt-1 block text-[11px] text-amber-700">
                      ⚠ {a.unavailableNote ?? "Unavailable"}
                      {a.unavailableUntil ? ` until ${formatDate(a.unavailableUntil)}` : ""}
                    </span>
                  ) : null}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
