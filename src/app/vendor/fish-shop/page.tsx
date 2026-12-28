import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { fishItems, fishShops, vendors } from "@/db/schema";
import { Button, Card, Empty, Field, SectionTitle, Select, StatusPill, Table, Td, TextArea } from "@/components/ui";
import { getSession } from "@/lib/auth";
import {
  deleteFishItemAction,
  saveFishItemAction,
  saveFishShopAction,
  toggleFishAvailabilityAction,
  updateVendorPricingAction,
} from "@/lib/actions/vendor";
import { inr, COMMON_FISH, FISH_TYPES } from "@/lib/format";
import { pricingRows } from "@/lib/queries";

export default async function VendorFishShopPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId
    ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1)
    : [];
  const shops = vendor
    ? await db.select().from(fishShops).where(eq(fishShops.vendorId, vendor.id)).orderBy(fishShops.id)
    : [];
  const shop = shops[0];
  const fish = shop ? await db.select().from(fishItems).where(eq(fishItems.shopId, shop.id)).orderBy(fishItems.id) : [];
  const cfg = await pricingRows();
  const fishCfg = cfg.find((c) => c.serviceType === "FISH_SHOP");
  const maxExtra = fishCfg?.maxVendorExtra ?? 500;

  async function submitShop(formData: FormData) {
    "use server";
    await saveFishShopAction(null, formData);
  }

  return (
    <>
      <SectionTitle
        title="Fish shop management"
        subtitle="Add your shop, then list each fish you sell with photos and per-kg pricing. Government/base price is admin controlled; you may add an approved extra."
        action={shop ? <StatusPill status={shop.status} /> : null}
      />

      {shop?.reviewNotes ? (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          Admin review note: {shop.reviewNotes}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        <Card className="p-6">
          <h2 className="mb-3 text-lg font-bold text-slate-900">{shop ? "Update fish shop" : "Add your fish shop"}</h2>
          <form action={submitShop} className="grid gap-3 sm:grid-cols-2">
            {shop ? <input type="hidden" name="id" value={shop.id} /> : null}
            <Field label="Shop name" name="name" defaultValue={shop?.name ?? "Kaveri Fresh Fish Stall"} required className="sm:col-span-2" />
            <Field label="Owner name" name="ownerName" defaultValue={shop?.ownerName ?? vendor?.ownerName} />
            <Field label="Mobile" name="mobile" defaultValue={shop?.mobile ?? vendor?.mobile} />
            <Select
              label="Shop type"
              name="shopType"
              defaultValue={shop?.shopType ?? "Fresh fish stall"}
              options={[
                "Fresh fish stall",
                "River fish specialist",
                "Dried fish shop",
                "Prawn & crab outlet",
                "Wholesale fish supplier",
              ].map((v) => ({ value: v, label: v }))}
              className="sm:col-span-2"
            />
            <Field label="Address" name="address" defaultValue={shop?.address ?? vendor?.address} className="sm:col-span-2" />
            <Field label="Google Maps URL" name="mapsUrl" defaultValue={shop?.mapsUrl ?? vendor?.mapsUrl} className="sm:col-span-2" />
            <Field
              label="Shop photo URLs (one per line or comma separated)"
              name="photos"
              className="sm:col-span-2"
              defaultValue={(shop?.photos ?? []).join("\n")}
              hint="Storefront, display counter, ice storage, delivery van…"
            />
            <Field label="Video URLs" name="videos" className="sm:col-span-2" defaultValue={(shop?.videos ?? []).join("\n")} />
            <Field label="Minimum order (kg)" name="minOrderKg" type="number" step="0.5" defaultValue={shop?.minOrderKg ?? 0.5} />
            <Field label="Delivery charge" name="deliveryCharge" type="number" defaultValue={shop?.deliveryCharge ?? 100} />
            <div className="flex flex-wrap gap-4 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name="cleaningService" defaultChecked={shop?.cleaningService ?? true} /> Cleaning
                service
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name="cuttingService" defaultChecked={shop?.cuttingService ?? true} /> Cutting
                service
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name="homeDelivery" defaultChecked={shop?.homeDelivery ?? true} /> Home delivery
              </label>
            </div>
            <Field label="Amenities (comma separated)" name="amenities" defaultValue={(shop?.amenities ?? ["Ice storage", "Live tank", "UPI accepted"]).join(", ")} className="sm:col-span-2" />
            <TextArea label="Description" name="description" defaultValue={shop?.description} className="sm:col-span-2" rows={3} />
            <div className="sm:col-span-2">
              <Button type="submit">{shop ? "Save shop" : "Submit shop for approval"}</Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-900">Add a fish</h2>
            <p className="mt-1 text-xs text-slate-500">
              Base price is the regulated per-kg rate. Max approved vendor extra {inr(maxExtra)}/kg.
            </p>
            {shop ? (
              <form action={saveFishItemAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="shopId" value={shop.id} />
                <Field label="Fish name" name="name" defaultValue="Kendai (Katla)" required />
                <Field label="Local name" name="localName" defaultValue="Kendai" />
                <Select label="Fish type" name="fishType" defaultValue="Kaveri speciality" options={FISH_TYPES.map((t) => ({ value: t, label: t }))} />
                <Field label="Unit" name="unit" defaultValue="per kg" />
                <Field label="Government / base price per kg" name="governmentPrice" type="number" defaultValue={fishCfg?.governmentPrice ?? 250} />
                <Field label="Approved vendor extra per kg" name="vendorExtra" type="number" defaultValue={50} hint={`Max ${inr(maxExtra)}`} />
                <Field label="Minimum order (kg)" name="minQty" type="number" step="0.25" defaultValue={0.5} />
                <Field label="Available quantity (kg)" name="availableKg" type="number" step="1" defaultValue={50} />
                <Field label="Photo URLs (one per line or comma separated)" name="photos" className="sm:col-span-2" hint="Fresh whole fish, cleaned portions, cooked dish…" />
                <TextArea label="Description" name="description" rows={2} className="sm:col-span-2" placeholder="Caught this morning at the Kaveri ghat" />
                <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                  <input type="checkbox" name="available" defaultChecked /> Available for sale
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="seasonal" /> Seasonal catch
                </label>
                <div className="sm:col-span-2">
                  <Button type="submit" size="sm">
                    Add fish
                  </Button>
                </div>
              </form>
            ) : (
              <Empty>Save your fish shop first, then start listing fish.</Empty>
            )}
          </Card>

          <Card className="p-2">
            <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Your fish list</h2>
            {fish.length === 0 ? (
              <div className="p-4">
                <Empty>No fish listed yet.</Empty>
              </div>
            ) : (
              <Table head={["Fish", "Photos", "Price (base + extra)", "Stock", "Status", "Actions"]}>
                {fish.map((f) => (
                  <tr key={f.id}>
                    <Td>
                      <span className="font-semibold text-slate-900">{f.name}</span>
                      {f.localName ? <span className="block text-xs text-slate-500">{f.localName}</span> : null}
                      <span className="block text-[11px] text-slate-400">{f.fishType}{f.seasonal ? " · seasonal" : ""}</span>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1">
                        {(f.photos ?? []).slice(0, 3).map((p, i) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={i} src={p} alt={f.name} className="h-9 w-9 rounded-md object-cover" />
                        ))}
                        {(f.photos ?? []).length === 0 ? (
                          <span className="text-xs font-semibold text-amber-600">No photos</span>
                        ) : (
                          <span className="text-xs text-slate-500">{f.photos.length}</span>
                        )}
                      </div>
                    </Td>
                    <Td>
                      <span className="text-xs">
                        {inr(f.governmentPrice)} + {inr(f.vendorExtra)} = <strong>{inr(f.governmentPrice + f.vendorExtra)}</strong>/kg
                      </span>
                    </Td>
                    <Td>{Math.round(f.availableKg)} kg</Td>
                    <Td>
                      <StatusPill status={f.available ? "APPROVED" : "TEMPORARILY_UNAVAILABLE"} />
                    </Td>
                    <Td>
                      <div className="flex flex-col gap-1">
                        <form action={toggleFishAvailabilityAction}>
                          <input type="hidden" name="id" value={f.id} />
                          <button className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100">
                            {f.available ? "Mark sold out" : "Mark available"}
                          </button>
                        </form>
                        <form action={updateVendorPricingAction} className="flex items-center gap-1">
                          <input type="hidden" name="kind" value="FISH_ITEM" />
                          <input type="hidden" name="id" value={f.id} />
                          <input
                            name="governmentPrice"
                            type="number"
                            defaultValue={f.governmentPrice}
                            className="w-16 rounded-lg border border-slate-300 px-1 py-1 text-[11px]"
                            title="Base price per kg"
                          />
                          <input
                            name="vendorExtra"
                            type="number"
                            defaultValue={f.vendorExtra}
                            className="w-14 rounded-lg border border-slate-300 px-1 py-1 text-[11px]"
                            title="Vendor extra per kg"
                          />
                          <button className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white">Save</button>
                        </form>
                        <form action={deleteFishItemAction}>
                          <input type="hidden" name="id" value={f.id} />
                          <button className="text-[10px] font-bold text-rose-600 hover:underline">Remove fish</button>
                        </form>
                      </div>
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Quick add — common Kaveri fish</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {COMMON_FISH.map((f) => (
                <span key={f.name} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                  {f.name} · {f.type}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Use these as a starting point — add the correct per-kg base price and your approved extra, plus a photo of
              the actual fish you are selling.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
