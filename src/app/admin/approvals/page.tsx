import { ne } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  boats as boatList,
  cottages,
  fishItems,
  fishShops,
  foodProviders,
  massageServices,
  users,
  vendors,
} from "@/db/schema";
import { Button, Card, Field, SectionTitle, Select, StatusPill, Table, Td } from "@/components/ui";
import {
  approveActivityAction,
  setFishShopStatusAction,
  setCottageStatusAction,
  setVendorStatusAction,
  setUserStatusAction,
} from "@/lib/actions/admin";
import { formatDate, inr } from "@/lib/format";

const VENDOR_STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "SUSPENDED", "TEMPORARILY_UNAVAILABLE"];
const COTTAGE_STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "SUSPENDED", "TEMPORARILY_UNAVAILABLE"];
const SHOP_STATUSES = COTTAGE_STATUSES;

export default async function AdminApprovalsPage() {
  const [
    vendorRows,
    cottageRows,
    activityRows,
    boatRows,
    massageRows,
    foodRows,
    fishShopRows,
    fishItemRows,
    userRows,
  ] = await Promise.all([
    db.select().from(vendors).orderBy(vendors.id),
    db.select().from(cottages).orderBy(cottages.id),
    db.select().from(activities).orderBy(activities.id),
    db.select().from(boatList).orderBy(boatList.id),
    db.select().from(massageServices).orderBy(massageServices.id),
    db.select().from(foodProviders).orderBy(foodProviders.id),
    db.select().from(fishShops).orderBy(fishShops.id),
    db.select().from(fishItems).orderBy(fishItems.id),
    db.select().from(users).where(ne(users.role, "CUSTOMER")).orderBy(users.id),
  ]);

  return (
    <>
      <SectionTitle
        title="Vendor onboarding & approvals"
        subtitle="Verify documents and ID proof, set commission, approve cottage status, approve activities and regulate vendor pricing."
      />

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Vendors</h2>
        <Table head={["Vendor", "Category", "Contact", "Documents", "Bank", "Billing", "Status", "Action"]}>
          {vendorRows.map((v) => (
            <tr key={v.id}>
              <Td>
                <span className="font-semibold text-slate-900">{v.businessName}</span>
                <span className="block text-xs text-slate-500">{v.address ?? "—"}</span>
              </Td>
              <Td>{v.serviceType.replaceAll("_", " ")}</Td>
              <Td>
                <span className="text-xs">
                  {v.ownerName}
                  <br />
                  {v.mobile} · {v.email}
                </span>
              </Td>
              <Td>
                <span className="text-xs">{v.documents?.length ?? 0} docs · {v.idProof?.length ?? 0} ID</span>
              </Td>
              <Td>
                <span className="text-xs">{v.bank?.accountNumber ? `****${String(v.bank.accountNumber).slice(-4)}` : "Not submitted"}</span>
              </Td>
              <Td>
                <form action={setVendorStatusAction} className="flex items-end gap-1">
                  <input type="hidden" name="vendorId" value={v.id} />
                  <Select label="" name="status" defaultValue={v.status} options={VENDOR_STATUSES.map((s) => ({ value: s, label: s.replaceAll("_", " ") }))} className="w-40" />
                  <Button type="submit" size="sm">
                    Save
                  </Button>
                </form>
              </Td>
              <Td>
                <StatusPill status={v.status} />
                <span className="block text-[10px] text-slate-400">
                  {v.approvedAt ? formatDate(v.approvedAt) : "not approved"}
                </span>
              </Td>
              <Td>
                <form action={setUserStatusAction} className="flex items-center gap-2">
                  <input type="hidden" name="userId" value={v.userId ?? 0} />
                  <input type="hidden" name="status" value={v.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"} />
                  <button className="text-xs font-bold text-rose-600 hover:underline">
                    {v.status === "SUSPENDED" ? "Enable login" : "Suspend login"}
                  </button>
                </form>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Cottage approvals</h2>
        <Table head={["Cottage", "Owner", "Units", "Pricing (gov + extra)", "Amenities", "Status", "Action"]}>
          {cottageRows.map((c) => (
            <tr key={c.id}>
              <Td>
                <span className="font-semibold text-slate-900">{c.name}</span>
                <span className="block text-xs text-slate-500">{c.cottageType} · {c.acType} · {c.maxGuests} guests</span>
              </Td>
              <Td>
                <span className="text-xs">{c.ownerName}<br />{c.mobile}</span>
              </Td>
              <Td>{c.cottageCount}</Td>
              <Td>
                <span className="text-xs">
                  {inr(c.governmentPrice)} + {inr(c.vendorExtra)} = <strong>{inr(c.governmentPrice + c.vendorExtra)}</strong>
                </span>
              </Td>
              <Td>
                <span className="text-xs">{(c.amenities ?? []).slice(0, 3).join(", ")}</span>
              </Td>
              <Td>
                <StatusPill status={c.status} />
              </Td>
              <Td>
                <form action={setCottageStatusAction} className="flex items-end gap-1">
                  <input type="hidden" name="cottageId" value={c.id} />
                  <Select label="" name="status" defaultValue={c.status} options={COTTAGE_STATUSES.map((s) => ({ value: s, label: s.replaceAll("_", " ") }))} className="w-40" />
                  <Button type="submit" size="sm">
                    Update
                  </Button>
                </form>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Fish shop approvals</h2>
        <Table head={["Shop", "Contact", "Fish listed", "Services", "Status", "Action"]}>
          {fishShopRows.map((shop) => {
            const items = fishItemRows.filter((f) => f.shopId === shop.id);
            return (
              <tr key={shop.id}>
                <Td>
                  <span className="font-semibold text-slate-900">{shop.name}</span>
                  <span className="block text-xs text-slate-500">
                    {shop.shopType} · {shop.photos?.length ?? 0} shop photo(s)
                  </span>
                </Td>
                <Td>
                  <span className="text-xs">
                    {shop.ownerName}
                    <br />
                    {shop.mobile}
                  </span>
                </Td>
                <Td>
                  <span className="text-xs">
                    {items.length} fish · {items.filter((f) => f.available).length} available
                    {items.some((f) => (f.photos ?? []).length === 0)
                      ? ` · ${items.filter((f) => (f.photos ?? []).length === 0).length} without photos`
                      : ""}
                    <span className="block text-slate-500">
                      {items
                        .slice(0, 3)
                        .map((f) => `${f.localName || f.name} ₹${f.governmentPrice + f.vendorExtra}/kg`)
                        .join(", ")}
                    </span>
                  </span>
                </Td>
                <Td>
                  <span className="text-xs">
                    {shop.cleaningService ? "Cleaning " : ""}
                    {shop.cuttingService ? "Cutting " : ""}
                    {shop.homeDelivery ? `Delivery ₹${shop.deliveryCharge}` : ""}
                  </span>
                </Td>
                <Td>
                  <StatusPill status={shop.status} />
                </Td>
                <Td>
                  <form action={setFishShopStatusAction} className="flex items-end gap-1">
                    <input type="hidden" name="shopId" value={shop.id} />
                    <Select
                      label=""
                      name="status"
                      defaultValue={shop.status}
                      options={COTTAGE_STATUSES.map((st) => ({ value: st, label: st.replaceAll("_", " ") }))}
                      className="w-40"
                    />
                    <Button type="submit" size="sm">
                      Update
                    </Button>
                  </form>
                </Td>
              </tr>
            );
          })}
        </Table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-2">
          <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Boats & massage</h2>
          <Table head={["Service", "Price", "Status"]}>
            {boatRows.map((b) => (
              <tr key={`b-${b.id}`}>
                <Td>
                  {b.name} <span className="text-xs text-slate-500">{b.boatType}</span>
                </Td>
                <Td>{inr(b.governmentPrice + b.vendorExtra)}</Td>
                <Td>
                  <StatusPill status={b.status} />
                </Td>
              </tr>
            ))}
            {massageRows.map((m) => (
              <tr key={`m-${m.id}`}>
                <Td>
                  {m.name} <span className="text-xs text-slate-500">{m.durationMinutes} min</span>
                </Td>
                <Td>{inr(m.governmentPrice + m.vendorExtra)}</Td>
                <Td>
                  <StatusPill status={m.status} />
                </Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card className="p-2">
          <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Food partners</h2>
          <Table head={["Name", "Type", "Menu", "Status"]}>
            {foodRows.map((f) => (
              <tr key={f.id}>
                <Td>{f.name}</Td>
                <Td>{f.serviceType.replaceAll("_", " ")}</Td>
                <Td>{f.menu?.length ?? 0} items</Td>
                <Td>
                  <StatusPill status={f.status} />
                </Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card className="p-2">
          <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Activity approval</h2>
          <Table head={["Activity", "Price", "Action"]}>
            {activityRows.map((a) => (
              <tr key={a.id}>
                <Td>
                  {a.name}
                  <span className="block text-xs text-slate-500">{a.activityType}</span>
                </Td>
                <Td>{inr(a.governmentPrice + a.vendorExtra)}</Td>
                <Td>
                  <div className="flex gap-1">
                    {[true, false].map((value) => (
                      <form key={String(value)} action={approveActivityAction}>
                        <input type="hidden" name="activityId" value={a.id} />
                        <input type="hidden" name="approved" value={String(value)} />
                        <button
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                            value ? "bg-emerald-600 text-white" : "border border-slate-300 text-slate-700"
                          }`}
                        >
                          {value ? "Approve" : "Revoke"}
                        </button>
                      </form>
                    ))}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Platform users</h2>
        <Table head={["Name", "Email", "Role", "Status", "Joined"]}>
          {userRows.map((u) => (
            <tr key={u.id}>
              <Td>{u.name}</Td>
              <Td>{u.email}</Td>
              <Td>
                <span className="text-xs font-semibold">{u.role}</span>
              </Td>
              <Td>
                <StatusPill status={u.status} />
              </Td>
              <Td>
                <span className="text-xs">{formatDate(u.createdAt)}</span>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
