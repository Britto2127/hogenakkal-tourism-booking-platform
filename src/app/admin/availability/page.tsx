import { db } from "@/db";
import { vendors } from "@/db/schema";
import { Button, Card, Empty, Field, SectionTitle, Stat, StatusPill } from "@/components/ui";
import { availabilityOverview } from "@/lib/availability-admin";
import { setAdminAvailabilityAction } from "@/lib/actions/admin";
import { formatDate } from "@/lib/format";

const GROUPS = [
  { kind: "ACTIVITY", label: "Activities", icon: "📸", table: "activities" },
  { kind: "PARISAL", label: "Parisal rides", icon: "🛶", table: "boats" },
  { kind: "CAB_VEHICLE", label: "Cab vehicles", icon: "🚕", table: "cab_vehicles" },
  { kind: "COTTAGE", label: "Cottages", icon: "🏡", table: "cottages" },
];

export default async function AdminAvailabilityPage() {
  const [rows, vendorRows] = await Promise.all([availabilityOverview(), db.select().from(vendors)]);
  const vendorName = (id: number | null) =>
    id ? (vendorRows.find((v) => v.id === id)?.businessName ?? `Vendor #${id}`) : "—";

  const closed = rows.filter((r) => !r.state.bookable);
  const byAdmin = rows.filter((r) => r.state.adminUnavailable);
  const byVendor = rows.filter((r) => !r.state.bookable && r.state.vendorUnavailable && !r.state.adminUnavailable);

  return (
    <>
      <SectionTitle
        title="Availability control panel"
        subtitle="Vendors can switch any of their own services off at any time — on both the ₹49/booking and ₹99/month plans. As admin you can force-close a service with a mandatory remark; the vendor's own switch is never overwritten."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Services tracked" value={rows.length} tone="teal" />
        <Stat label="Currently closed" value={closed.length} tone="rose" />
        <Stat label="Closed by vendor" value={byVendor.length} tone="amber" />
        <Stat label="Force-closed by admin" value={byAdmin.length} tone="violet" />
      </div>

      {closed.length > 0 ? (
        <Card className="border-amber-300 bg-amber-50 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-amber-900">
            Closed right now ({closed.length})
          </h2>
          <ul className="mt-3 space-y-2">
            {closed.map((r) => (
              <li key={`${r.table}-${r.id}`} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-lg bg-white px-2 py-1 font-semibold text-slate-900">{r.name}</span>
                <StatusPill status={r.state.closedBy === "BOTH" ? "SUSPENDED" : r.state.closedBy === "ADMIN" ? "REJECTED" : "PAUSED"} />
                <span className="text-xs text-slate-600">{r.state.reason}</span>
                <span className="text-xs text-slate-400">· {vendorName(r.vendorId)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {GROUPS.map((group) => {
        const items = rows.filter((r) => r.kind === group.kind);
        if (items.length === 0) return null;
        return (
          <Card key={group.kind} className="p-6">
            <h2 className="text-lg font-bold text-slate-900">
              {group.icon} {group.label}
              <span className="ml-2 text-sm font-normal text-slate-500">({items.length})</span>
            </h2>

            <div className="mt-4 space-y-3">
              {items.map((r) => {
                const st = r.state;
                return (
                  <div
                    key={`${r.table}-${r.id}`}
                    className={`rounded-2xl border p-4 ${
                      st.bookable ? "border-slate-200 bg-white" : "border-rose-300 bg-rose-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-slate-900">{r.name}</p>
                          <StatusPill
                            status={st.bookable ? "APPROVED" : st.adminUnavailable ? "REJECTED" : "TEMPORARILY_UNAVAILABLE"}
                          />
                        </div>
                        <p className="text-xs text-slate-500">
                          {r.detail} · {vendorName(r.vendorId)}
                        </p>

                        {/* vendor channel */}
                        {st.vendorUnavailable ? (
                          <p className="mt-2 rounded-xl bg-amber-100 px-3 py-1.5 text-xs text-amber-900">
                            <strong>Vendor remark:</strong> {st.vendorNote ?? "Temporarily unavailable"}
                            {st.vendorUntil ? ` · until ${formatDate(st.vendorUntil)}` : ""}
                          </p>
                        ) : null}

                        {/* admin channel */}
                        {st.adminUnavailable ? (
                          <p className="mt-2 rounded-xl bg-rose-100 px-3 py-1.5 text-xs text-rose-900">
                            <strong>Admin remark:</strong> {st.adminNote}
                            {st.adminNoteAt ? ` · ${formatDate(st.adminNoteAt)}` : ""}
                          </p>
                        ) : null}
                      </div>

                      {/* admin control — closing requires a mandatory remark */}
                      <div className="w-full max-w-xs shrink-0">
                        {st.adminUnavailable ? (
                          <form action={setAdminAvailabilityAction} className="space-y-2">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="table" value={r.table} />
                            <input type="hidden" name="close" value="false" />
                            <input type="hidden" name="note" value="reopened by admin" />
                            <Button type="submit" size="sm" variant="gold" className="w-full">
                              Reopen for booking
                            </Button>
                          </form>
                        ) : (
                          <form action={setAdminAvailabilityAction} className="space-y-2">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="table" value={r.table} />
                            <input type="hidden" name="close" value="true" />
                            <Field
                              label="Closing remark (required)"
                              name="note"
                              placeholder="e.g. Forest Dept closure, safety audit"
                            />
                            <Button type="submit" size="sm" variant="danger" className="w-full">
                              Force close
                            </Button>
                          </form>
                        )}
                        <p className="mt-1 text-[10px] text-slate-400">
                          {st.adminUnavailable
                            ? "Reopening clears your remark; the vendor's own switch is left untouched."
                            : "Closing requires a remark. Customers cannot book while closed."}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}

      {rows.length === 0 ? <Empty>No services registered yet.</Empty> : null}
    </>
  );
}
