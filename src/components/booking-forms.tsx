"use client";

import { useActionState, useMemo, useState } from "react";
import { bookCustomTripAction, bookPackageAction, bookServiceAction, type ActionState } from "@/lib/actions/booking";
import { computeAdvance, quotePackage, unitNoun, unitsForModel } from "@/lib/pricing";
import { inr, nightsBetween } from "@/lib/format";
import { t as translate, type Locale, type DictKey } from "@/lib/i18n";
import { PriceRow } from "./ui";

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const labelClass = "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600";

function Alert({ state }: { state: ActionState | null }) {
  if (!state?.message) return null;
  return (
    <p
      className={`rounded-xl px-3 py-2 text-sm ${
        state.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"
      }`}
    >
      {state.message}
    </p>
  );
}

/* ================================================================== */
/* Individual service booking (cottage / hotel / boat / massage ...)    */
/* ================================================================== */

export function ServiceBookingForm(props: {
  serviceType: string;
  refId: number;
  unitId?: number | null;
  unitPrice: number;
  governmentPrice: number;
  vendorExtra: number;
  capacity: number;
  extraGuestCharge?: number;
  advancePercent: number;
  taxPercent: number;
  feePercent: number;
  menu?: { code: string; label: string; price: number; perPerson: boolean }[];
  lodging: boolean;
  loggedIn: boolean;
  serviceLabel: string;
  locale?: Locale;
  holdMinutes?: number;
}) {
  const L = props.locale ?? "en";
  const tc = (k: DictKey) => translate(L, k);
  const [state, action, pending] = useActionState<ActionState | null, FormData>(bookServiceAction, null);
  const todayStr = new Date().toISOString().slice(0, 10);
  const [checkIn, setCheckIn] = useState(todayStr);
  const [checkOut, setCheckOut] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [menu, setMenu] = useState<Record<string, number>>({});

  const nights = props.lodging ? nightsBetween(checkIn, checkOut) : 1;
  const persons = adults + children;
  const extraGuests = props.lodging ? Math.max(0, persons - props.capacity * quantity) : 0;

  let subtotal = 0;
  if (props.lodging) {
    subtotal = props.unitPrice * nights * quantity + extraGuests * (props.extraGuestCharge ?? 0);
  } else if (props.menu && props.menu.length > 0) {
    subtotal = props.menu.reduce((sum, item) => {
      const qty = menu[item.code] ?? 0;
      if (!qty) return sum;
      return sum + (item.perPerson ? item.price * qty * persons : item.price * qty);
    }, 0);
  } else if (props.serviceType === "MASSAGE" || props.serviceType === "ACTIVITY") {
    subtotal = props.unitPrice * persons;
  } else {
    subtotal = props.unitPrice * quantity;
  }

  const tax = Math.round((subtotal * props.taxPercent) / 100);
  const fee = Math.round((subtotal * props.feePercent) / 100);
  const total = subtotal + tax + fee;
  const advance = Math.max(1, Math.round((total * props.advancePercent) / 100));

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="serviceType" value={props.serviceType} />
      <input type="hidden" name="refId" value={props.refId} />
      <input type="hidden" name="unitId" value={props.unitId ?? ""} />
      <input type="hidden" name="menuItems" value={JSON.stringify(props.menu?.map((m) => ({ code: m.code, qty: menu[m.code] ?? 0 })).filter((x) => x.qty > 0) ?? [])} />

      {props.lodging ? (
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={labelClass}>{tc("form.checkIn")}</span>
            <input type="date" name="checkIn" value={checkIn} min={todayStr} onChange={(e) => setCheckIn(e.target.value)} className={inputClass} />
          </label>
          <label>
            <span className={labelClass}>{tc("form.checkOut")}</span>
            <input type="date" name="checkOut" value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} className={inputClass} />
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={labelClass}>{tc("form.serviceDate")}</span>
            <input type="date" name="date" defaultValue={todayStr} min={todayStr} className={inputClass} />
          </label>
          <label>
            <span className={labelClass}>{tc("form.startTime")}</span>
            <input type="text" name="startTime" defaultValue="10:00 AM" className={inputClass} />
          </label>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <label>
          <span className={labelClass}>{tc("form.adults")}</span>
          <input type="number" name="adults" min={1} value={adults} onChange={(e) => setAdults(Number(e.target.value))} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>{tc("form.children")}</span>
          <input type="number" name="children" min={0} value={children} onChange={(e) => setChildren(Number(e.target.value))} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>{props.lodging ? tc("form.cottages") : props.serviceType === "BOAT" ? "Parisals" : tc("form.quantity")}</span>
          <input type="number" name="quantity" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className={inputClass} />
        </label>
      </div>

      {props.menu && props.menu.length > 0 ? (
        <div className="rounded-xl border border-slate-200 p-3">
          <p className={labelClass}>{tc("form.menuTitle")}</p>
          <div className="space-y-2">
            {props.menu.map((m) => (
              <div key={m.code} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-700">
                  {m.label} <span className="text-slate-400">· {inr(m.price)}{m.perPerson ? "/person" : ""}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  value={menu[m.code] ?? 0}
                  onChange={(e) => setMenu({ ...menu, [m.code]: Number(e.target.value) })}
                  className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl bg-slate-50 p-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{tc("form.priceBreakdown")}</p>
        <PriceRow label={`${inr(props.unitPrice)} ${props.lodging ? "per night" : "per unit"}`} detail={props.lodging ? `${nights} night(s) × ${quantity}` : undefined} amount={props.lodging ? props.unitPrice * nights * quantity : subtotal} />
        {extraGuests > 0 ? <PriceRow label={`Extra guest charge (${extraGuests})`} amount={extraGuests * (props.extraGuestCharge ?? 0)} /> : null}
        <PriceRow label={`${tc("form.gst")} (${props.taxPercent}%)`} amount={tax} />
        <PriceRow label={`${tc("form.platformFee")} (${props.feePercent}%)`} amount={fee} />
        <div className="mt-2 border-t border-slate-200 pt-2">
          <PriceRow label={tc("form.total")} amount={total} bold />
          <PriceRow label={`${tc("form.advance")} (${props.advancePercent}%)`} amount={advance} bold />
          <PriceRow label={tc("form.balance")} amount={total - advance} />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {tc("form.regulatedNote")}: {inr(props.governmentPrice)} + {inr(props.vendorExtra)}
        </p>
      </div>

      <label>
        <span className={labelClass}>{tc("form.coupon")}</span>
        <input name="coupon" placeholder="HGEND10" className={inputClass} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>Contact name</span>
          <input name="contactName" className={inputClass} placeholder="Full name" />
        </label>
        <label>
          <span className={labelClass}>{tc("form.mobile")}</span>
          <input name="contactPhone" className={inputClass} placeholder="+91" />
        </label>
      </div>

      <Alert state={state} />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
      >
        {pending ? "Checking availability…" : props.loggedIn ? `Pay advance ${inr(advance)} & confirm` : "Sign in to book"}
      </button>
      <p className="text-center text-xs text-slate-500">Availability is verified transactionally before confirmation.</p>
    </form>
  );
}



/* ================================================================== */
/* Cab / pickup-drop booking – priced by distance on the backend       */
/* ================================================================== */

export function CabBookingForm(props: {
  providerId: number;
  vehicles: {
    id: number;
    model: string;
    vehicleType: string;
    seats: number;
    ac: boolean;
    baseFare: number;
    perKmRate: number;
    driverAllowance: number;
    registrationNumber: string;
    photos: string[];
  }[];
  governmentPricePerKm: number;
  advancePercent: number;
  taxPercent: number;
  feePercent: number;
  pickupPoints: string[];
  loggedIn: boolean;
  locale?: Locale;
}) {
  const L = props.locale ?? "en";
  const tc = (k: DictKey) => translate(L, k);
  const [state, action, pending] = useActionState<ActionState | null, FormData>(bookServiceAction, null);
  const [vehicleId, setVehicleId] = useState(props.vehicles[0]?.id ?? 0);
  const [pickup, setPickup] = useState(props.pickupPoints[0] ?? "");
  const [drop, setDrop] = useState(props.pickupPoints[1] ?? "");
  const [km, setKm] = useState(40);
  const [roundTrip, setRoundTrip] = useState(false);
  const todayStr = new Date().toISOString().slice(0, 10);

  const vehicle = props.vehicles.find((v) => v.id === vehicleId) ?? props.vehicles[0];
  const multipliers = roundTrip ? 2 : 1;
  const perKm = props.governmentPricePerKm + (vehicle?.perKmRate ?? 0);
  const travel = perKm * km * multipliers;
  const allowance = roundTrip ? (vehicle?.driverAllowance ?? 0) * 2 : 0;
  const subtotal = (vehicle?.baseFare ?? 0) + travel + allowance;
  const tax = Math.round((subtotal * props.taxPercent) / 100);
  const fee = Math.round((subtotal * props.feePercent) / 100);
  const total = subtotal + tax + fee;
  const advance = Math.max(1, Math.round((total * props.advancePercent) / 100));

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="serviceType" value="CAB" />
      <input type="hidden" name="refId" value={vehicleId} />
      <input type="hidden" name="unitId" value="" />
      <input type="hidden" name="date" value={todayStr} />
      <input type="hidden" name="startTime" value="9:00 AM" />

      <label className="block">
        <span className={labelClass}>Vehicle</span>
        <select value={vehicleId} onChange={(e) => setVehicleId(Number(e.target.value))} className={inputClass}>
          {props.vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.model} · {v.vehicleType} · {v.seats} seats · {v.ac ? "AC" : "Non-AC"}
            </option>
          ))}
        </select>
        {vehicle ? (
          <span className="mt-1 block text-xs text-slate-500">
            <span className="font-mono">{vehicle.registrationNumber}</span> · base {inr(vehicle.baseFare)} + ₹
            {vehicle.perKmRate}/km
          </span>
        ) : null}
      </label>

      <label className="block">
        <span className={labelClass}>Pickup point</span>
        <input
          list="pickup-points"
          name="pickupLocation"
          value={pickup}
          onChange={(e) => setPickup(e.target.value)}
          className={inputClass}
          placeholder="Dharmapuri Railway Station"
        />
        <datalist id="pickup-points">
          {props.pickupPoints.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </label>

      <label className="block">
        <span className={labelClass}>Drop point</span>
        <input
          list="drop-points"
          name="dropLocation"
          value={drop}
          onChange={(e) => setDrop(e.target.value)}
          className={inputClass}
          placeholder="Hogenakkal Falls"
        />
        <datalist id="drop-points">
          {props.pickupPoints.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>Distance (km)</span>
          <input
            type="number"
            name="distanceKm"
            min={1}
            value={km}
            onChange={(e) => setKm(Number(e.target.value))}
            className={inputClass}
          />
        </label>
        <label>
          <span className={labelClass}>Pickup date</span>
          <input type="date" defaultValue={todayStr} min={todayStr} className={inputClass} />
        </label>
      </div>

      <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
        <input type="checkbox" name="roundTrip" checked={roundTrip} onChange={(e) => setRoundTrip(e.target.checked)} />
        Round trip (double the km + driver return allowance)
      </label>

      <div className="rounded-2xl bg-slate-50 p-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{tc("form.priceBreakdown")}</p>
        <PriceRow label="Base fare" amount={vehicle?.baseFare ?? 0} />
        <PriceRow
          label={`${inr(perKm)}/km × ${km} km${roundTrip ? " × 2" : ""}`}
          amount={travel}
        />
        {allowance ? <PriceRow label="Driver allowance" amount={allowance} /> : null}
        <div className="mt-2 border-t border-slate-200 pt-2">
          <PriceRow label={`${tc("form.gst")} (${props.taxPercent}%)`} amount={tax} />
          <PriceRow label={`${tc("form.platformFee")} (${props.feePercent}%)`} amount={fee} />
          <PriceRow label={tc("form.total")} amount={total} bold />
          <PriceRow label={`${tc("form.advance")} (${props.advancePercent}%)`} amount={advance} bold />
          <PriceRow label={tc("form.balance")} amount={total - advance} />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Gov {inr(props.governmentPricePerKm)}/km + operator ₹{vehicle?.perKmRate ?? 0}/km
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>{tc("form.contactName")}</span>
          <input name="contactName" className={inputClass} placeholder={tc("auth.fullName")} />
        </label>
        <label>
          <span className={labelClass}>{tc("form.mobile")}</span>
          <input name="contactPhone" className={inputClass} placeholder="+91" />
        </label>
      </div>
      <label>
        <span className={labelClass}>{tc("form.coupon")}</span>
        <input name="coupon" placeholder="HGEND10" className={inputClass} />
      </label>

      <Alert state={state} />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
      >
        {pending ? tc("form.checking") : props.loggedIn ? `${tc("form.payAdvance")} ${inr(advance)}` : tc("form.signInToBook")}
      </button>
      <p className="text-center text-xs text-slate-500">{tc("form.availabilityNote")}</p>
    </form>
  );
}

/* ================================================================== */
/* Fish shop order – priced per kilogram on the backend                */
/* ================================================================== */

export function FishOrderForm(props: {
  refId: number;
  fish: { code: string; label: string; price: number; minQty: number; availableKg: number; photos: string[] }[];
  minOrderKg: number;
  cleaningService: boolean;
  cuttingService: boolean;
  homeDelivery: boolean;
  deliveryCharge: number;
  advancePercent: number;
  taxPercent: number;
  feePercent: number;
  loggedIn: boolean;
  locale?: Locale;
}) {
  const L = props.locale ?? "en";
  const tc = (k: DictKey) => translate(L, k);
  const [state, action, pending] = useActionState<ActionState | null, FormData>(bookServiceAction, null);
  const [kg, setKg] = useState<Record<string, number>>({});
  const [delivery, setDelivery] = useState(false);
  const [cleanCut, setCleanCut] = useState(true);

  const todayStr = new Date().toISOString().slice(0, 10);
  const picked = props.fish.filter((f) => (kg[f.code] ?? 0) > 0);
  const fishTotal = picked.reduce((sum, f) => sum + Math.round(f.price * (kg[f.code] ?? 0)), 0);
  const totalKg = picked.reduce((sum, f) => sum + (kg[f.code] ?? 0), 0);
  const handling = cleanCut && fishTotal > 0 ? 50 : 0;
  const deliveryFee = delivery && props.homeDelivery ? props.deliveryCharge : 0;
  const subtotal = fishTotal + handling + deliveryFee;
  const tax = Math.round((subtotal * props.taxPercent) / 100);
  const fee = Math.round((subtotal * props.feePercent) / 100);
  const total = subtotal + tax + fee;
  const advance = Math.max(1, Math.round((total * props.advancePercent) / 100));
  const belowMin = fishTotal > 0 && totalKg < props.minOrderKg;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="serviceType" value="FISH_SHOP" />
      <input type="hidden" name="refId" value={props.refId} />
      <input type="hidden" name="unitId" value="" />
      <input type="hidden" name="startTime" value="5:00 PM" />
      <input
        type="hidden"
        name="menuItems"
        value={JSON.stringify(picked.map((f) => ({ code: f.code, qty: kg[f.code] ?? 0 })))}
      />
      <input type="hidden" name="homeDelivery" value={delivery ? "on" : ""} />
      <input type="hidden" name="cleanCut" value={cleanCut ? "on" : ""} />

      <div className="space-y-2">
        {props.fish.map((f) => (
          <div key={f.code} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2">
            {f.photos?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.photos[0]} alt={f.label} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
            ) : (
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-teal-50 text-xl">🐟</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{f.label}</p>
              <p className="text-xs text-slate-500">
                {inr(f.price)}/kg · min {f.minQty} kg · ~{Math.round(f.availableKg)} kg left
              </p>
            </div>
            <input
              type="number"
              min={0}
              step={0.5}
              value={kg[f.code] ?? 0}
              onChange={(e) => setKg({ ...kg, [f.code]: Number(e.target.value) })}
              className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              aria-label={`${f.label} quantity in kg`}
            />
          </div>
        ))}
        {props.fish.length === 0 ? <p className="text-sm text-slate-500">No fish listed right now.</p> : null}
      </div>

      {props.cleaningService || props.cuttingService ? (
        <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <input type="checkbox" checked={cleanCut} onChange={(e) => setCleanCut(e.target.checked)} />
          {tc("form.cleaning")} (+{inr(50)})
        </label>
      ) : null}
      {props.homeDelivery ? (
        <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} />
          {tc("form.homeDelivery")} (+{inr(props.deliveryCharge)})
        </label>
      ) : null}

      <div className="rounded-2xl bg-slate-50 p-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{tc("form.orderSummary")}</p>
        {picked.length === 0 ? <p className="text-sm text-slate-500">{tc("form.minOrderPick")}</p> : null}
        {picked.map((f) => (
          <PriceRow
            key={f.code}
            label={f.label}
            detail={`${kg[f.code]} kg × ${inr(f.price)}/kg`}
            amount={Math.round(f.price * (kg[f.code] ?? 0))}
          />
        ))}
        {handling ? <PriceRow label="Cleaning & cutting" amount={handling} /> : null}
        {deliveryFee ? <PriceRow label="Home delivery" amount={deliveryFee} /> : null}
        <div className="mt-2 border-t border-slate-200 pt-2">
          <PriceRow label={`${tc("form.gst")} (${props.taxPercent}%)`} amount={tax} />
          <PriceRow label={`${tc("form.platformFee")} (${props.feePercent}%)`} amount={fee} />
          <PriceRow label={tc("form.total")} amount={total} bold />
          <PriceRow label={`${tc("form.advance")} (${props.advancePercent}%)`} amount={advance} bold />
          <PriceRow label={tc("form.balanceOnDelivery")} amount={total - advance} />
        </div>
        {belowMin ? (
          <p className="mt-2 text-xs font-semibold text-rose-600">
            {tc("form.minOrderError")} {props.minOrderKg} kg — {totalKg.toFixed(1)} kg
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>{tc("form.pickupDate")}</span>
          <input type="date" name="date" defaultValue={todayStr} min={todayStr} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>{tc("form.mobile")}</span>
          <input name="contactPhone" className={inputClass} placeholder="+91" />
        </label>
      </div>
      <label>
        <span className={labelClass}>{tc("form.contactName")}</span>
        <input name="contactName" className={inputClass} placeholder={tc("auth.fullName")} />
      </label>
      <label>
        <span className={labelClass}>{tc("form.coupon")}</span>
        <input name="coupon" placeholder="HGEND10" className={inputClass} />
      </label>

      <Alert state={state} />
      <button
        type="submit"
        disabled={pending || belowMin || picked.length === 0}
        className="w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
      >
        {pending ? tc("form.checking") : props.loggedIn ? `${tc("form.payAdvance")} ${inr(advance)}` : tc("form.signInToBook")}
      </button>
    </form>
  );
}

/* ================================================================== */
/* Premium package booking                                             */
/* ================================================================== */

export function PackageBookingForm(props: {
  packageId: number;
  packageName: string;
  packagePrice: number;
  pricingModel: string;
  componentsValue: number;
  discount: number;
  taxPercent: number;
  feePercent: number;
  advanceMode: string;
  advanceValue: number;
  maxAdults: number;
  maxChildren: number;
  durationDays: number;
  addons: { id: number; label: string; price: number; priceModel: string; maxQuantity: number; serviceType: string }[];
  components: { id: number; label: string; groupName: string; quantity: number; unitPrice: number; serviceType: string }[];
  loggedIn: boolean;
  locale?: Locale;
}) {
  const L = props.locale ?? "en";
  const tc = (k: DictKey) => translate(L, k);
  const [state, action, pending] = useActionState<ActionState | null, FormData>(bookPackageAction, null);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [date, setDate] = useState(tomorrow);
  const [adults, setAdults] = useState(Math.min(4, props.maxAdults));
  const [children, setChildren] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [coupon, setCoupon] = useState("");

  const units = unitsForModel(props.pricingModel, adults, children, quantity);
  const quote = useMemo(
    () =>
      quotePackage({
        packagePrice: props.packagePrice,
        pricingModel: props.pricingModel,
        taxPercent: props.taxPercent,
        platformFeePercent: props.feePercent,
        advanceMode: props.advanceMode,
        advanceValue: props.advanceValue,
        adults,
        children,
        qty: quantity,
        components: props.components.map((c) => ({
          id: c.id,
          label: c.label,
          groupName: c.groupName,
          serviceType: c.serviceType,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          required: true,
        })),
        addons: props.addons
          .filter((a) => selected[a.id] > 0)
          .map((a) => ({ id: a.id, label: a.label, serviceType: a.serviceType, price: a.price, quantity: selected[a.id] })),
      }),
    [adults, children, quantity, selected, props],
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="packageId" value={props.packageId} />
      <input type="hidden" name="addons" value={JSON.stringify(Object.entries(selected).filter(([, q]) => q > 0).map(([id, qty]) => ({ id: Number(id), qty })))} />

      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>{tc("form.travelDate")}</span>
          <input type="date" name="date" value={date} min={today()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>{tc("form.nights")}</span>
          <input type="number" name="nights" min={1} max={Math.max(1, props.durationDays)} defaultValue={props.durationDays > 1 ? 1 : 1} className={inputClass} />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <label>
          <span className={labelClass}>{tc("form.adults")}</span>
          <input type="number" name="adults" min={1} max={props.maxAdults} value={adults} onChange={(e) => setAdults(Number(e.target.value))} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>{tc("form.children")}</span>
          <input type="number" name="children" min={0} max={props.maxChildren} value={children} onChange={(e) => setChildren(Number(e.target.value))} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>{unitNoun(props.pricingModel)}s</span>
          <input type="number" name="quantity" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className={inputClass} />
        </label>
      </div>

      {props.addons.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{tc("form.addons")}</p>
          <div className="space-y-2">
            {props.addons.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="text-slate-700">
                  {a.label} <span className="text-slate-400">+{inr(a.price)}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={a.maxQuantity}
                  value={selected[a.id] ?? 0}
                  onChange={(e) => setSelected({ ...selected, [a.id]: Number(e.target.value) })}
                  className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl bg-gradient-to-br from-teal-50 to-amber-50 p-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{tc("form.transparency")}</p>
        {quote.lines.map((line, i) => (
          <PriceRow key={`${line.label}-${i}`} label={line.label} detail={line.detail} amount={line.amount} tone={line.kind === "discount" ? "discount" : undefined} />
        ))}
        <div className="mt-2 border-t border-slate-200 pt-2">
          <PriceRow label={tc("form.finalPayable")} amount={quote.totalAmount} bold />
          <PriceRow
            label={`${tc("form.advance")} (${props.advanceMode === "FULL" ? "100%" : props.advanceMode === "FIXED" ? "—" : `${props.advanceValue}%`})`}
            amount={quote.advanceAmount}
            bold
          />
          <PriceRow label={tc("form.balance")} amount={quote.balanceAmount} />
        </div>
      </div>

      <label>
        <span className={labelClass}>{tc("form.coupon")}</span>
        <input name="coupon" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="HGPREMIUM" className={inputClass} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>{tc("form.contactName")}</span>
          <input name="contactName" className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>{tc("form.mobile")}</span>
          <input name="contactPhone" className={inputClass} placeholder="+91" />
        </label>
      </div>

      <Alert state={state} />
      <button type="submit" disabled={pending} className="w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-900 hover:bg-amber-400 disabled:opacity-60">
        {pending
          ? tc("form.checking")
          : props.loggedIn
            ? `${tc("form.payAdvance")} ${inr(quote.advanceAmount)}`
            : tc("form.signInToBook")}
      </button>
      <p className="text-center text-xs text-slate-500">
        Cottage + boat + massage + food availability are all checked before confirmation.
      </p>
    </form>
  );
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

/* ================================================================== */
/* Custom Hogenakkal trip builder                                      */
/* ================================================================== */

export type FishCatalogGroup = {
  shopId: number;
  minOrderKg: number;
  items: { code: string; label: string; price: number; minQty: number; photos: string[] }[];
};

export type BuilderOption = {
  id: number;
  label: string;
  sublabel?: string;
  price: number;
  governmentPrice?: number;
  vendorExtra?: number;
  capacity?: number;
  extraGuestCharge?: number;
  photo?: string | null;
};

export function CustomTripWizard(props: {
  loggedIn: boolean;
  fishShops?: BuilderOption[];
  fishCatalog?: FishCatalogGroup[];
  cottages: BuilderOption[];
  hotelRooms: BuilderOption[];
  boats: BuilderOption[];
  massages: BuilderOption[];
  food: (BuilderOption & { menu?: { code: string; label: string; price: number; perPerson: boolean }[] })[];
  activities: BuilderOption[];
  taxPercent: number;
  feePercent: number;
  advancePercent: number;
  locale?: Locale;
}) {
  const L = props.locale ?? "en";
  const tc = (k: DictKey) => translate(L, k);
  const [state, action, pending] = useActionState<ActionState | null, FormData>(bookCustomTripAction, null);
  const [step, setStep] = useState(1);
  const [checkIn, setCheckIn] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [nights, setNights] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [cottageUnitId, setCottageUnitId] = useState<number | null>(null);
  const [hotelRoomId, setHotelRoomId] = useState<number | null>(null);
  const [boatId, setBoatId] = useState<number | null>(null);
  const [boatQty, setBoatQty] = useState(1);
  const [massageId, setMassageId] = useState<number | null>(null);
  const [foodId, setFoodId] = useState<number | null>(null);
  const [fishShopId, setFishShopId] = useState<number | null>(null);
  const [fishKg, setFishKg] = useState<Record<string, number>>({});
  const [fishDelivery, setFishDelivery] = useState(false);
  const [activityIds, setActivityIds] = useState<number[]>([]);
  const [extras, setExtras] = useState<Record<string, number>>({});

  const persons = adults + children;
  const selectedCottage = props.cottages.find((c) => c.id === cottageUnitId);
  const selectedRoom = props.hotelRooms.find((c) => c.id === hotelRoomId);
  const selectedBoat = props.boats.find((b) => b.id === boatId);
  const selectedMassage = props.massages.find((m) => m.id === massageId);
  const selectedFood = props.food.find((f) => f.id === foodId);
  const selectedFishShop = props.fishShops?.find((f) => f.id === fishShopId);
  const fishGroup = props.fishCatalog?.find((g) => g.shopId === fishShopId);
  const fishPicked = (fishGroup?.items ?? []).filter((f) => (fishKg[f.code] ?? 0) > 0);
  const fishTotal = fishPicked.reduce((sum, f) => sum + Math.round(f.price * (fishKg[f.code] ?? 0)), 0);
  const fishKgTotal = fishPicked.reduce((sum, f) => sum + (fishKg[f.code] ?? 0), 0);
  const fishDeliveryFee =
    selectedFishShop && fishDelivery && props.fishCatalog?.find((g) => g.shopId === selectedFishShop.id)
      ? 100
      : 0;

  const extraCatalog: { key: string; label: string; price: number }[] = [
    { key: "photo", label: "Photography session", price: 500 },
    { key: "pickup", label: "Pickup & drop (Dharmapuri)", price: 1200 },
    { key: "snacks", label: "Evening snacks basket", price: 350 },
    { key: "decoration", label: "Special cottage decoration", price: 900 },
  ];

  const lines: { label: string; detail?: string; amount: number }[] = [];
  const lodge = selectedCottage ?? selectedRoom;
  if (lodge) {
    const price = lodge.price;
    lines.push({ label: lodge.label, detail: `${inr(price)} × ${nights} night(s)`, amount: price * nights });
  }
  if (selectedBoat) lines.push({ label: selectedBoat.label, detail: `${inr(selectedBoat.price)} × ${boatQty}`, amount: selectedBoat.price * boatQty });
  if (selectedMassage) lines.push({ label: selectedMassage.label, detail: `${inr(selectedMassage.price)} × ${persons} person(s)`, amount: selectedMassage.price * persons });
  if (selectedFood) lines.push({ label: selectedFood.label, detail: `${inr(selectedFood.price)} × ${persons} person(s)`, amount: selectedFood.price * persons });
  if (selectedFishShop) {
    for (const f of fishPicked) {
      lines.push({ label: `Fresh fish · ${f.label}`, detail: `${fishKg[f.code]} kg × ${inr(f.price)}/kg`, amount: Math.round(f.price * (fishKg[f.code] ?? 0)) });
    }
    if (fishDeliveryFee) lines.push({ label: "Fish home delivery", amount: fishDeliveryFee });
  }
  for (const id of activityIds) {
    const a = props.activities.find((x) => x.id === id);
    if (a) lines.push({ label: a.label, detail: `${inr(a.price)} × ${persons} person(s)`, amount: a.price * persons });
  }
  const extrasTotal =
    Object.entries(extras).reduce((sum, [key, qty]) => {
      const item = extraCatalog.find((e) => e.key === key);
      return sum + (item ? item.price * qty : 0);
    }, 0) + fishTotal + fishDeliveryFee;

  const subtotal = lines.reduce((s, l) => s + l.amount, 0) + extrasTotal;
  const tax = Math.round((subtotal * props.taxPercent) / 100);
  const fee = Math.round((subtotal * props.feePercent) / 100);
  const total = subtotal + tax + fee;
  const adv = computeAdvance(total, "PERCENT", props.advancePercent);

  const payload = {
    fishShopId,
    fishItems: fishPicked.map((f) => ({ code: f.code, qty: fishKg[f.code] ?? 0 })),
    homeDelivery: fishDelivery,
    cottageUnitId,
    hotelRoomId,
    boatId,
    boatQty,
    massageId,
    foodId,
    activityIds,
    addons: Object.entries(extras)
      .filter(([, qty]) => qty > 0)
      .map(([key, qty]) => {
        const item = extraCatalog.find((e) => e.key === key)!;
        return { label: `${item.label} × ${qty}`, amount: item.price * qty };
      }),
  };

  const steps = ["Stay", "Boat", "Massage", "Food", "Fish", "Activities", "Add-ons", "Review"];
  const optionList = (options: BuilderOption[], value: number | null, setter: (id: number | null) => void, allowNone = true) => (
    <div className="grid gap-2 sm:grid-cols-2">
      {allowNone ? (
        <button
          type="button"
          onClick={() => setter(null)}
          className={`rounded-xl border px-3 py-2 text-left text-sm ${value === null ? "border-teal-600 bg-teal-50" : "border-slate-200 bg-white"}`}
        >
          Skip this step
        </button>
      ) : null}
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => setter(o.id)}
          className={`rounded-xl border px-3 py-2 text-left text-sm ${value === o.id ? "border-teal-600 bg-teal-50" : "border-slate-200 bg-white hover:border-slate-300"}`}
        >
          <span className="block font-semibold text-slate-800">{o.label}</span>
          <span className="block text-xs text-slate-500">
            {o.sublabel ? `${o.sublabel} · ` : ""}
            {inr(o.price)}
          </span>
        </button>
      ))}
      {options.length === 0 ? <p className="text-sm text-slate-500">No approved options yet.</p> : null}
    </div>
  );

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <input type="hidden" name="checkIn" value={checkIn} />
      <input type="hidden" name="nights" value={nights} />
      <input type="hidden" name="adults" value={adults} />
      <input type="hidden" name="children" value={children} />
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />

      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {steps.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => setStep(i + 1)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${step === i + 1 ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-600"}`}
            >
              {i + 1}. {s}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label>
              <span className={labelClass}>{tc("form.checkIn")}</span>
              <input type="date" value={checkIn} min={today()} onChange={(e) => setCheckIn(e.target.value)} className={inputClass} />
            </label>
            <label>
              <span className={labelClass}>{tc("form.nights")}</span>
              <input type="number" min={1} max={5} value={nights} onChange={(e) => setNights(Number(e.target.value))} className={inputClass} />
            </label>
            <label>
              <span className={labelClass}>{tc("form.adults")}</span>
              <input type="number" min={1} value={adults} onChange={(e) => setAdults(Number(e.target.value))} className={inputClass} />
            </label>
            <label>
              <span className={labelClass}>{tc("form.children")}</span>
              <input type="number" min={0} value={children} onChange={(e) => setChildren(Number(e.target.value))} className={inputClass} />
            </label>
          </div>

          {step === 1 ? <div>{optionList(props.cottages, cottageUnitId, setCottageUnitId)}<div className="mt-4">{optionList(props.hotelRooms, hotelRoomId, setHotelRoomId)}</div></div> : null}
          {step === 2 ? (
            <div>
              {optionList(props.boats, boatId, setBoatId)}
              <label className="mt-3 block w-40">
                <span className={labelClass}>Parisals</span>
                <input type="number" min={1} value={boatQty} onChange={(e) => setBoatQty(Number(e.target.value))} className={inputClass} />
              </label>
            </div>
          ) : null}
          {step === 3 ? <div>{optionList(props.massages, massageId, setMassageId)}</div> : null}
          {step === 4 ? <div>{optionList(props.food, foodId, setFoodId)}</div> : null}
          {step === 5 ? (
            <div className="space-y-3">
              <div>{optionList(props.fishShops ?? [], fishShopId, setFishShopId)}</div>
              {fishGroup ? (
                <div className="space-y-2">
                  <p className={labelClass}>Choose fish &amp; weight (kg) · minimum {fishGroup.minOrderKg} kg total</p>
                  {fishGroup.items.map((f) => (
                    <div key={f.code} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                      {f.photos?.[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={f.photos[0]} alt={f.label} className="h-10 w-10 rounded-lg object-cover" />
                      ) : (
                        <span className="grid h-10 w-10 place-items-center rounded-lg bg-teal-50">🐟</span>
                      )}
                      <span className="flex-1">{f.label}</span>
                      <span className="text-slate-500">{inr(f.price)}/kg</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={fishKg[f.code] ?? 0}
                        onChange={(e) => setFishKg({ ...fishKg, [f.code]: Number(e.target.value) })}
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1"
                        aria-label={`${f.label} kg`}
                      />
                    </div>
                  ))}
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={fishDelivery} onChange={(e) => setFishDelivery(e.target.checked)} /> Home delivery
                  </label>
                </div>
              ) : null}
            </div>
          ) : null}
          {step === 6 ? (
            <div className="space-y-2">
              {props.activities.map((a) => (
                <label key={a.id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={activityIds.includes(a.id)}
                    onChange={(e) => setActivityIds(e.target.checked ? [...activityIds, a.id] : activityIds.filter((x) => x !== a.id))}
                  />
                  <span className="flex-1">{a.label}</span>
                  <span className="text-slate-500">{inr(a.price)}/person</span>
                </label>
              ))}
            </div>
          ) : null}
          {step === 7 ? (
            <div className="space-y-2">
              {extraCatalog.map((e) => (
                <div key={e.key} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <span>
                    {e.label} <span className="text-slate-400">+{inr(e.price)}</span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={extras[e.key] ?? 0}
                    onChange={(ev) => setExtras({ ...extras, [e.key]: Number(ev.target.value) })}
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1"
                  />
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex justify-between">
            <button type="button" onClick={() => setStep(Math.max(1, step - 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">
              Back
            </button>
            <button type="button" onClick={() => setStep(Math.min(steps.length, step + 1))} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
              Next
            </button>
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Your custom trip</p>
          {lines.length === 0 ? <p className="text-sm text-slate-500">Select services to see your total.</p> : null}
          {lines.map((l, i) => (
            <PriceRow key={i} label={l.label} detail={l.detail} amount={l.amount} />
          ))}
          {extrasTotal > 0 ? <PriceRow label="Add-ons" amount={extrasTotal} /> : null}
          <div className="mt-2 border-t border-slate-200 pt-2">
            <PriceRow label={`${tc("form.gst")} (${props.taxPercent}%)`} amount={tax} />
            <PriceRow label={`${tc("form.platformFee")} (${props.feePercent}%)`} amount={fee} />
            <PriceRow label={tc("form.total")} amount={total} bold />
            <PriceRow label={`${tc("form.advance")} (${props.advancePercent}%)`} amount={adv.advance} bold />
            <PriceRow label={tc("form.balance")} amount={adv.balance} />
          </div>
          <label className="mt-3 block">
            <span className={labelClass}>{tc("form.coupon")}</span>
            <input name="coupon" className={inputClass} placeholder="HGEND10" />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <input name="contactName" placeholder="Contact name" className={inputClass} />
            <input name="contactPhone" placeholder="Mobile" className={inputClass} />
          </div>
          <Alert state={state} />
          <button type="submit" disabled={pending} className="mt-3 w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60">
            {pending ? tc("form.checking") : props.loggedIn ? `${tc("form.payAdvance")} ${inr(adv.advance)}` : tc("form.signInToBook")}
          </button>
        </div>
        <p className="text-xs text-slate-500">
          {persons} guest(s) · {nights} night(s) · Government/base price + approved vendor extra is shown on every line.
        </p>
      </aside>
    </form>
  );
}
