import { Button, Card, Field, SectionTitle, Table, Td } from "@/components/ui";
import { listCoupons, pricingRows } from "@/lib/queries";
import { saveCouponAction, savePricingAction, saveSettingAction } from "@/lib/actions/admin";
import { inr } from "@/lib/format";
import { GOVERNMENT_BASE_PRICES, PLATFORM_DEFAULTS } from "@/lib/pricing";
import { getSiteContent } from "@/lib/content";

const ROWS: { type: string; label: string; unit: string; fallback: number }[] = [
  { type: "BOAT", label: "Parisal (coracle) ride", unit: "per parisal / 45 min · 4 members", fallback: 1500 },
  { type: "MASSAGE", label: "Oil massage", unit: "per person / 15 min", fallback: GOVERNMENT_BASE_PRICES.MASSAGE },
  { type: "COTTAGE", label: "Cottage", unit: "per night", fallback: GOVERNMENT_BASE_PRICES.COTTAGE },
  { type: "HOTEL", label: "Hotel room", unit: "per night", fallback: GOVERNMENT_BASE_PRICES.HOTEL },
  { type: "RESTAURANT", label: "Restaurant food", unit: "per plate", fallback: GOVERNMENT_BASE_PRICES.RESTAURANT },
  { type: "FOOD_PREPARATION", label: "Food preparation", unit: "per person", fallback: GOVERNMENT_BASE_PRICES.FOOD_PREPARATION },
  { type: "ACTIVITY", label: "Tourist activity", unit: "per person", fallback: GOVERNMENT_BASE_PRICES.ACTIVITY },
  { type: "FISH_SHOP", label: "Fish shop (per kg)", unit: "per kg", fallback: 250 },
];

export default async function AdminPricingPage() {
  const [rows, coupons, content] = await Promise.all([pricingRows(), listCoupons(), getSiteContent()]);
  const D = {
    taxPercent: content.business.defaultTaxPercent,
    platformFeePercent: content.business.defaultPlatformFeePercent,
    advancePercent: content.business.defaultAdvancePercent,
  };
  const get = (type: string) => rows.find((r) => r.serviceType === type);

  return (
    <>
      <SectionTitle
        title="Price engine & business rules"
        subtitle="Government/base price, maximum approved vendor extra, tax, platform fee, minimum advance and commission — never hard-coded, always editable here."
      />

      <form action={savePricingAction} className="space-y-4">
        <Card className="p-2">
          <Table head={["Service", "Government / base price", "Max vendor extra", "Tax %", "Platform fee %", "Advance %", "Vendor extra allowed"]}>
            {ROWS.map((row) => {
              const existing = get(row.type);
              return (
                <tr key={row.type}>
                  <Td>
                    <input type="hidden" name={`${row.type}_label`} value={row.label} />
                    <input type="hidden" name={`${row.type}_unit`} value={row.unit} />
                    <span className="font-semibold text-slate-900">{row.label}</span>
                    <span className="block text-xs text-slate-500">{row.unit}</span>
                  </Td>
                  <Td>
                    <Field label="" name={`${row.type}_governmentPrice`} type="number" defaultValue={existing?.governmentPrice ?? row.fallback} className="w-32" />
                  </Td>
                  <Td>
                    <Field label="" name={`${row.type}_maxVendorExtra`} type="number" defaultValue={existing?.maxVendorExtra ?? 1500} className="w-32" />
                  </Td>
                  <Td>
                    <Field label="" name={`${row.type}_taxPercent`} type="number" step="0.5" defaultValue={existing?.taxPercent ?? D.taxPercent} className="w-24" />
                  </Td>
                  <Td>
                    <Field label="" name={`${row.type}_platformFeePercent`} type="number" step="0.5" defaultValue={existing?.platformFeePercent ?? D.platformFeePercent} className="w-24" />
                  </Td>
                  <Td>
                    <Field label="" name={`${row.type}_advancePercent`} type="number" step="1" defaultValue={existing?.advancePercent ?? D.advancePercent} className="w-24" />
                  </Td>
                  <Td>
                    <input type="checkbox" name={`${row.type}_vendorCanAddExtra`} defaultChecked={existing?.vendorCanAddExtra ?? true} />
                  </Td>
                </tr>
              );
            })}
          </Table>
          <div className="p-4">
            <Button type="submit">Save price engine</Button>
          </div>
        </Card>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Global platform defaults</h2>
          <p className="mt-1 text-sm text-slate-600">Applied when a service or package has no override.</p>
          <form action={saveSettingAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="key" value="platform" />
            <Field label="Platform label" name="value" defaultValue="Hogenakkal Tourism Premium" />
            <Field label="Advance hold window (min)" name="hold" type="number" defaultValue={content.business.advanceHoldMinutes} hint="How long a booking holds inventory while awaiting advance" />
            <div className="sm:col-span-2">
              <Button type="submit" variant="outline" size="sm">
                Save setting
              </Button>
            </div>
          </form>
          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
            <p className="font-bold text-slate-800">Price rule enforced platform-wide</p>
            <p className="mt-1">
              Government / base price + approved vendor extra (+ approved activity) = customer price. Vendors submit an
              extra; admin approves or rejects it. The regulated portion is always reported separately.
            </p>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Coupons</h2>
          <form action={saveCouponAction} className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Code" name="code" defaultValue="HGPREMIUM" required />
            <Field label="Coupon type" name="type" defaultValue="PERCENT" />
            <Field label="Value (% or ₹)" name="value" type="number" defaultValue={5} step="0.5" />
            <Field label="Max discount ₹" name="maxDiscount" type="number" defaultValue={500} />
            <Field label="Min amount ₹" name="minAmount" type="number" defaultValue={2000} />
            <Field label="Usage limit" name="usageLimit" type="number" defaultValue={200} />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="active" defaultChecked /> Active
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm">
                Save coupon
              </Button>
            </div>
          </form>
          <div className="mt-4">
            <Table head={["Code", "Type", "Value", "Cap", "Min", "Used", "Status"]}>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <Td className="font-mono text-xs font-bold">{c.code}</Td>
                  <Td>{c.type}</Td>
                  <Td>{c.value}</Td>
                  <Td>{inr(c.maxDiscount)}</Td>
                  <Td>{inr(c.minAmount)}</Td>
                  <Td>
                    {c.usedCount}/{c.usageLimit}
                  </Td>
                  <Td>{c.active ? "Active" : "Disabled"}</Td>
                </tr>
              ))}
            </Table>
          </div>
        </Card>
      </div>
    </>
  );
}
