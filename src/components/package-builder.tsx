"use client";

import { useActionState, useMemo, useState } from "react";
import { savePackageAction, type AdminState } from "@/lib/actions/admin";
import { inr, serviceLabel, slugify, SELECTABLE_SERVICE_TYPES } from "@/lib/format";

export type BuilderService = {
  serviceType: string;
  refId: number;
  label: string;
  vendorId: number | null;
  vendorName: string;
  price: number;
  durationMinutes: number;
};

export type BuilderComponent = {
  serviceType: string;
  refId: number | null;
  vendorId: number | null;
  label: string;
  groupName: string;
  quantity: number;
  durationMinutes: number;
  dayNumber: number;
  timeSlot: string;
  unitPrice: number;
  required: boolean;
};

export type BuilderAddon = {
  serviceType: string;
  refId: number | null;
  vendorId: number | null;
  label: string;
  price: number;
  priceModel: string;
  maxQuantity: number;
  active: boolean;
};

const input =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const labelCls = "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600";

const GROUPS = [
  "Accommodation",
  "Water Activities",
  "Wellness",
  "Food",
  "Activities",
  "Transport",
  "Other",
];

export function PackageBuilder({
  services,
  tiers,
  initial,
}: {
  services: BuilderService[];
  tiers: { id: number; name: string }[];
  initial?: {
    id: number;
    name: string;
    slug: string;
    code: string;
    shortDescription: string | null;
    fullDescription: string | null;
    coverImage: string | null;
    gallery: string[];
    tierId: number | null;
    tierName: string;
    category: string;
    durationDays: number;
    durationNights: number;
    maxAdults: number;
    maxChildren: number;
    pricingModel: string;
    packagePrice: number;
    taxPercent: number;
    platformFeePercent: number;
    advanceMode: string;
    advanceValue: number;
    cancellationPolicy: string | null;
    terms: string | null;
    customizable: boolean;
    features: { label: string; value: string }[];
    includes: string[];
    status: string;
  } | null;
}) {
  const [state, action, pending] = useActionState<AdminState | null, FormData>(savePackageAction, null);
  const [name, setName] = useState(initial?.name ?? "Hogenakkal Premium Family Experience");
  const [components, setComponents] = useState<BuilderComponent[]>(
    initial
      ? []
      : ([
          { serviceType: "COTTAGE", groupName: "Accommodation", label: "Premium cottage – 1 night", quantity: 1, unitPrice: 4000 },
          { serviceType: "BOAT", groupName: "Water Activities", label: "Boat / coracle ride – 1 hour", quantity: 1, unitPrice: 1500 },
          { serviceType: "MASSAGE", groupName: "Wellness", label: "Oil massage – 30 min per person", quantity: 4, unitPrice: 400 },
          { serviceType: "RESTAURANT", groupName: "Food", label: "Lunch + dinner traditional menu", quantity: 1, unitPrice: 2000 },
          { serviceType: "ACTIVITY", groupName: "Activities", label: "Local sightseeing & photography", quantity: 1, unitPrice: 1000 },
        ].map((c, i) => ({
          serviceType: c.serviceType,
          refId: services.find((s) => s.serviceType === c.serviceType)?.refId ?? null,
          vendorId: services.find((s) => s.serviceType === c.serviceType)?.vendorId ?? null,
          label: c.label,
          groupName: c.groupName,
          quantity: c.quantity,
          durationMinutes: services.find((s) => s.serviceType === c.serviceType)?.durationMinutes ?? 60,
          dayNumber: 1,
          timeSlot: "10:00 AM",
          unitPrice: c.unitPrice,
          required: true,
          ...(i === -1 ? {} : {}),
        })) as BuilderComponent[]),
  );
  const [addons, setAddons] = useState<BuilderAddon[]>([
    { serviceType: "BOAT", refId: null, vendorId: null, label: "Extra boat hour", price: 1500, priceModel: "PER_BOOKING", maxQuantity: 4, active: true },
    { serviceType: "MASSAGE", refId: null, vendorId: null, label: "Extra massage per person", price: 400, priceModel: "PER_PERSON", maxQuantity: 8, active: true },
    { serviceType: "RESTAURANT", refId: null, vendorId: null, label: "Dinner", price: 500, priceModel: "PER_PERSON", maxQuantity: 10, active: true },
    { serviceType: "ACTIVITY", refId: null, vendorId: null, label: "Photography session", price: 500, priceModel: "PER_BOOKING", maxQuantity: 2, active: true },
    { serviceType: "COTTAGE", refId: null, vendorId: null, label: "Extra cottage night", price: 2000, priceModel: "PER_BOOKING", maxQuantity: 3, active: true },
  ]);
  const [features, setFeatures] = useState<{ label: string; value: string }[]>(
    initial?.features ?? [
      { label: "Cottage", value: "✓" },
      { label: "Boat", value: "✓" },
      { label: "Massage", value: "✓" },
      { label: "Breakfast", value: "✓" },
      { label: "Lunch", value: "✓" },
      { label: "Dinner", value: "✓" },
      { label: "Activities", value: "Multiple" },
      { label: "Photography", value: "Optional" },
    ],
  );

  const componentsValue = useMemo(
    () => components.reduce((sum, c) => sum + Number(c.unitPrice || 0) * Number(c.quantity || 1), 0),
    [components],
  );
  const [packagePrice, setPackagePrice] = useState(initial?.packagePrice ?? Math.round(componentsValue * 0.94));

  const updateComponent = (index: number, patch: Partial<BuilderComponent>) =>
    setComponents(components.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const updateAddon = (index: number, patch: Partial<BuilderAddon>) =>
    setAddons(addons.map((a, i) => (i === index ? { ...a, ...patch } : a)));

  return (
    <form action={action} className="space-y-6">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="components" value={JSON.stringify(components)} />
      <input type="hidden" name="addons" value={JSON.stringify(addons)} />
      <input type="hidden" name="features" value={JSON.stringify(features)} />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Package information</h2>
          <label className="block">
            <span className={labelCls}>Package name</span>
            <input name="name" value={name} onChange={(e) => setName(e.target.value)} className={input} required />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>Slug (blank = auto)</span>
              <input name="slug" defaultValue={initial?.slug ?? slugify(name)} className={input} />
            </label>
            <label className="block">
              <span className={labelCls}>Code</span>
              <input name="code" defaultValue={initial?.code ?? "HGPREM01"} className={input} />
            </label>
          </div>
          <label className="block">
            <span className={labelCls}>Short description</span>
            <input name="shortDescription" defaultValue={initial?.shortDescription ?? ""} className={input} />
          </label>
          <label className="block">
            <span className={labelCls}>Full description</span>
            <textarea name="fullDescription" rows={4} defaultValue={initial?.fullDescription ?? ""} className={input} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>Cover image URL</span>
              <input name="coverImage" defaultValue={initial?.coverImage ?? ""} className={input} />
            </label>
            <label className="block">
              <span className={labelCls}>Gallery URLs (comma separated)</span>
              <input name="gallery" defaultValue={(initial?.gallery ?? []).join(", ")} className={input} />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className={labelCls}>Tier</span>
              <select name="tierId" defaultValue={initial?.tierId ?? ""} className={input}>
                <option value="">— none —</option>
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>Tier name (display)</span>
              <input name="tierName" defaultValue={initial?.tierName ?? "Premium"} className={input} />
            </label>
            <label className="block">
              <span className={labelCls}>Category</span>
              <input name="category" defaultValue={initial?.category ?? "Family"} className={input} />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block">
              <span className={labelCls}>Days</span>
              <input name="durationDays" type="number" min={1} defaultValue={initial?.durationDays ?? 2} className={input} />
            </label>
            <label className="block">
              <span className={labelCls}>Nights</span>
              <input name="durationNights" type="number" min={1} defaultValue={initial?.durationNights ?? 1} className={input} />
            </label>
            <label className="block">
              <span className={labelCls}>Max adults</span>
              <input name="maxAdults" type="number" min={1} defaultValue={initial?.maxAdults ?? 4} className={input} />
            </label>
            <label className="block">
              <span className={labelCls}>Max children</span>
              <input name="maxChildren" type="number" min={0} defaultValue={initial?.maxChildren ?? 2} className={input} />
            </label>
          </div>
          <label className="block">
            <span className={labelCls}>Includes (one per line)</span>
            <textarea name="includes" rows={4} defaultValue={(initial?.includes ?? []).join("\n")} className={input} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>Cancellation policy</span>
              <textarea name="cancellationPolicy" rows={3} defaultValue={initial?.cancellationPolicy ?? ""} className={input} />
            </label>
            <label className="block">
              <span className={labelCls}>Terms &amp; conditions</span>
              <textarea name="terms" rows={3} defaultValue={initial?.terms ?? ""} className={input} />
            </label>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">Pricing & availability rules</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Pricing model</span>
                <select name="pricingModel" defaultValue={initial?.pricingModel ?? "FIXED"} className={input}>
                  {["FIXED", "PER_PERSON", "PER_COUPLE", "PER_FAMILY", "PER_GROUP"].map((m) => (
                    <option key={m} value={m}>{m.replaceAll("_", " ")}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Package price (₹)</span>
                <input
                  name="packagePrice"
                  type="number"
                  value={packagePrice}
                  onChange={(e) => setPackagePrice(Number(e.target.value))}
                  className={input}
                />
              </label>
              <label className="block">
                <span className={labelCls}>Tax %</span>
                <input name="taxPercent" type="number" step="0.5" defaultValue={initial?.taxPercent ?? 5} className={input} />
              </label>
              <label className="block">
                <span className={labelCls}>Platform fee %</span>
                <input name="platformFeePercent" type="number" step="0.5" defaultValue={initial?.platformFeePercent ?? 3} className={input} />
              </label>
              <label className="block">
                <span className={labelCls}>Advance mode</span>
                <select name="advanceMode" defaultValue={initial?.advanceMode ?? "PERCENT"} className={input}>
                  {["FIXED", "PERCENT", "FULL"].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Advance value</span>
                <input name="advanceValue" type="number" step="1" defaultValue={initial?.advanceValue ?? 30} className={input} />
              </label>
              <label className="block sm:col-span-2">
                <span className={labelCls}>Status</span>
                <select name="status" defaultValue={initial?.status ?? "PUBLISHED"} className={input}>
                  {["DRAFT", "PENDING_APPROVAL", "PUBLISHED", "PAUSED", "EXPIRED", "ARCHIVED"].map((s) => (
                    <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                <input type="checkbox" name="customizable" defaultChecked={initial?.customizable ?? true} /> Customers can
                customise this package with add-ons
              </label>
            </div>
            <div className="mt-4 rounded-2xl bg-gradient-to-br from-teal-50 to-amber-50 p-4 text-sm">
              <p className="flex justify-between"><span>Regular value of components</span><strong>{inr(componentsValue)}</strong></p>
              <p className="flex justify-between"><span>Package price</span><strong>{inr(packagePrice)}</strong></p>
              <p className="flex justify-between text-emerald-700">
                <span>Customer saves</span>
                <strong>{inr(Math.max(0, componentsValue - packagePrice))}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">Feature matrix</h2>
            <p className="mt-1 text-xs text-slate-500">Powers the comparison table — rows are admin configured.</p>
            <div className="mt-3 space-y-2">
              {features.map((f, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    value={f.label}
                    onChange={(e) => setFeatures(features.map((x, j) => (i === j ? { ...x, label: e.target.value } : x)))}
                    className={input}
                    placeholder="Feature"
                  />
                  <input
                    value={f.value}
                    onChange={(e) => setFeatures(features.map((x, j) => (i === j ? { ...x, value: e.target.value } : x)))}
                    className={input}
                    placeholder="✓ / Premium / Private"
                  />
                  <button type="button" onClick={() => setFeatures(features.filter((_, j) => j !== i))} className="rounded-xl border border-slate-300 px-3 text-xs font-bold text-rose-600">
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setFeatures([...features, { label: "", value: "✓" }])}
                className="rounded-xl border border-dashed border-slate-400 px-3 py-2 text-xs font-bold text-slate-600"
              >
                + Add feature row
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Service components</h2>
          <button
            type="button"
            onClick={() =>
              setComponents([
                ...components,
                {
                  serviceType: "ACTIVITY",
                  refId: services[0]?.refId ?? null,
                  vendorId: services[0]?.vendorId ?? null,
                  label: "New component",
                  groupName: "Activities",
                  quantity: 1,
                  durationMinutes: 60,
                  dayNumber: 1,
                  timeSlot: "10:00 AM",
                  unitPrice: 500,
                  required: true,
                },
              ])
            }
            className="rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white"
          >
            + Add service
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {components.map((c, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 p-3">
              <div className="grid gap-2 sm:grid-cols-6">
                <select
                  value={c.serviceType}
                  onChange={(e) => {
                    const found = services.find((s) => s.serviceType === e.target.value);
                    updateComponent(i, {
                      serviceType: e.target.value,
                      refId: found?.refId ?? null,
                      vendorId: found?.vendorId ?? null,
                      unitPrice: found?.price ?? c.unitPrice,
                      label: found?.label ?? c.label,
                    });
                  }}
                  className={input}
                >
                  {SELECTABLE_SERVICE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {serviceLabel(t)}
                    </option>
                  ))}
                </select>
                <select
                  value={`${c.serviceType}:${c.refId ?? ""}`}
                  onChange={(e) => {
                    const [type, ref] = e.target.value.split(":");
                    const found = services.find((s) => s.serviceType === type && String(s.refId) === ref);
                    updateComponent(i, {
                      serviceType: type,
                      refId: found ? found.refId : null,
                      vendorId: found?.vendorId ?? null,
                      label: found?.label ?? c.label,
                      unitPrice: found?.price ?? c.unitPrice,
                      durationMinutes: found?.durationMinutes ?? c.durationMinutes,
                    });
                  }}
                  className={`${input} sm:col-span-2`}
                >
                  <option value={`${c.serviceType}:`}>Open component (assigned per booking)</option>
                  {services
                    .filter((s) => s.serviceType === c.serviceType)
                    .map((s) => (
                      <option key={s.refId} value={`${s.serviceType}:${s.refId}`}>
                        {s.label} · {s.vendorName} · {inr(s.price)}
                      </option>
                    ))}
                </select>
                <input value={c.label} onChange={(e) => updateComponent(i, { label: e.target.value })} className={`${input} sm:col-span-2`} placeholder="Customer facing label" />
                <select value={c.groupName} onChange={(e) => updateComponent(i, { groupName: e.target.value })} className={input}>
                  {GROUPS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <input type="number" value={c.quantity} onChange={(e) => updateComponent(i, { quantity: Number(e.target.value) })} className={input} title="Quantity" />
                <input type="number" value={c.unitPrice} onChange={(e) => updateComponent(i, { unitPrice: Number(e.target.value) })} className={input} title="Unit price" />
                <input value={c.timeSlot} onChange={(e) => updateComponent(i, { timeSlot: e.target.value })} className={input} title="Time slot" />
                <input type="number" value={c.dayNumber} onChange={(e) => updateComponent(i, { dayNumber: Number(e.target.value) })} className={input} title="Day" />
                <input type="number" value={c.durationMinutes} onChange={(e) => updateComponent(i, { durationMinutes: Number(e.target.value) })} className={input} title="Duration minutes" />
                <label className="flex items-center gap-1 text-xs text-slate-600">
                  <input type="checkbox" checked={c.required} onChange={(e) => updateComponent(i, { required: e.target.checked })} /> Required
                </label>
                <button type="button" onClick={() => setComponents(components.filter((_, j) => j !== i))} className="rounded-xl border border-slate-300 px-2 text-xs font-bold text-rose-600">
                  Remove
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Line total: <strong>{inr(c.unitPrice * c.quantity)}</strong>
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Premium add-ons</h2>
          <button
            type="button"
            onClick={() =>
              setAddons([
                ...addons,
                { serviceType: "ACTIVITY", refId: null, vendorId: null, label: "New add-on", price: 500, priceModel: "PER_BOOKING", maxQuantity: 3, active: true },
              ])
            }
            className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-900"
          >
            + Add add-on
          </button>
        </div>
        <div className="mt-4 space-y-2">
          {addons.map((a, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-6">
              <input value={a.label} onChange={(e) => updateAddon(i, { label: e.target.value })} className={`${input} sm:col-span-2`} placeholder="Add-on label" />
              <select value={a.serviceType} onChange={(e) => updateAddon(i, { serviceType: e.target.value })} className={input}>
                {SELECTABLE_SERVICE_TYPES.map((t) => (
                  <option key={t} value={t}>{serviceLabel(t)}</option>
                ))}
              </select>
              <input type="number" value={a.price} onChange={(e) => updateAddon(i, { price: Number(e.target.value) })} className={input} />
              <select value={a.priceModel} onChange={(e) => updateAddon(i, { priceModel: e.target.value })} className={input}>
                {["PER_BOOKING", "PER_PERSON", "PER_NIGHT", "PER_HOUR"].map((m) => (
                  <option key={m} value={m}>{m.replaceAll("_", " ")}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <input type="number" value={a.maxQuantity} onChange={(e) => updateAddon(i, { maxQuantity: Number(e.target.value) })} className={input} title="Max qty" />
                <button type="button" onClick={() => setAddons(addons.filter((_, j) => j !== i))} className="rounded-xl border border-slate-300 px-2 text-xs font-bold text-rose-600">
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {state?.message ? (
        <p className={`rounded-xl px-4 py-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
          {state.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-60">
          {pending ? "Saving…" : "Save & publish package"}
        </button>
        <span className="text-xs text-slate-500">
          {components.length} service components · {addons.length} add-ons · {features.length} comparison rows
        </span>
      </div>
    </form>
  );
}
