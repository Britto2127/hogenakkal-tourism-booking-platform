import { money, nightsBetween, isWeekend } from "./format";

/* ================================================================== */
/* Admin controlled global defaults (overridable per package/service)  */
/* ================================================================== */

export const PLATFORM_DEFAULTS = {
  taxPercent: 5,
  platformFeePercent: 3,
  advancePercent: 30,
  commissionPercent: 10,
  tdsPercent: 1,
};

export const GOVERNMENT_BASE_PRICES = {
  BOAT: 1500,
  CORACLE: 900,
  MASSAGE: 400,
  COTTAGE: 3000,
  HOTEL: 2000,
  RESTAURANT: 250,
  FOOD_PREPARATION: 300,
  ACTIVITY: 500,
};

/* ================================================================== */
/* Quote types                                                         */
/* ================================================================== */

export type QuoteLine = {
  label: string;
  detail?: string;
  amount: number;
  kind: "component" | "addon" | "discount" | "tax" | "fee" | "charge";
  group?: string;
};

export type Quote = {
  lines: QuoteLine[];
  units: number;
  regularValue: number;
  componentsTotal: number;
  addonsTotal: number;
  packageDiscount: number;
  couponDiscount: number;
  taxableAmount: number;
  taxAmount: number;
  taxPercent: number;
  platformFee: number;
  platformFeePercent: number;
  totalAmount: number;
  advanceAmount: number;
  balanceAmount: number;
  governmentBase: number;
  vendorExtra: number;
  perUnitLabel: string;
};

function emptyQuote(): Quote {
  return {
    lines: [],
    units: 1,
    regularValue: 0,
    componentsTotal: 0,
    addonsTotal: 0,
    packageDiscount: 0,
    couponDiscount: 0,
    taxableAmount: 0,
    taxAmount: 0,
    taxPercent: PLATFORM_DEFAULTS.taxPercent,
    platformFee: 0,
    platformFeePercent: PLATFORM_DEFAULTS.platformFeePercent,
    totalAmount: 0,
    advanceAmount: 0,
    balanceAmount: 0,
    governmentBase: 0,
    vendorExtra: 0,
    perUnitLabel: "package",
  };
}

/* ================================================================== */
/* Advance / tax helpers                                               */
/* ================================================================== */

export function computeAdvance(
  total: number,
  mode: string,
  value: number,
): { advance: number; balance: number; mode: string } {
  let advance: number;
  if (mode === "FULL") advance = total;
  else if (mode === "FIXED") advance = Math.min(total, Math.round(value));
  else advance = Math.round((total * value) / 100);
  advance = Math.max(1, Math.min(advance, total));
  return { advance, balance: total - advance, mode };
}

export function unitsForModel(model: string, adults: number, children: number, qty: number) {
  switch (model) {
    case "PER_PERSON":
      return Math.max(1, adults + children);
    case "PER_COUPLE":
      return Math.max(1, Math.ceil(adults / 2));
    case "PER_FAMILY":
      return Math.max(1, qty);
    case "PER_GROUP":
      return Math.max(1, qty);
    default:
      return 1;
  }
}

export function unitNoun(model: string) {
  switch (model) {
    case "PER_PERSON":
      return "person";
    case "PER_COUPLE":
      return "couple";
    case "PER_FAMILY":
      return "family";
    case "PER_GROUP":
      return "group";
    default:
      return "package";
  }
}

/* ================================================================== */
/* Package quote – ALL maths happens on the backend                    */
/* ================================================================== */

export type QuoteComponent = {
  id: number;
  label: string;
  groupName: string;
  serviceType: string;
  quantity: number;
  unitPrice: number;
  required: boolean;
  timeSlot?: string | null;
  dayNumber?: number;
  durationMinutes?: number;
  vendorId?: number | null;
  refId?: number | null;
};

export type QuoteAddon = {
  id: number;
  label: string;
  serviceType: string;
  price: number;
  quantity: number;
  vendorId?: number | null;
  refId?: number | null;
};

export function quotePackage(input: {
  packagePrice: number;
  pricingModel: string;
  taxPercent?: number;
  platformFeePercent?: number;
  advanceMode?: string;
  advanceValue?: number;
  discount?: number;
  adults: number;
  children: number;
  qty: number;
  components: QuoteComponent[];
  addons: QuoteAddon[];
  coupon?: { code: string; type: string; value: number; maxDiscount: number; minAmount?: number } | null;
  customEntries?: { label: string; amount: number }[];
}): Quote {
  const q = emptyQuote();
  const units = unitsForModel(input.pricingModel, input.adults, input.children, input.qty);
  q.units = units;
  q.perUnitLabel = unitNoun(input.pricingModel);

  // 1. Components at list price (regular value)
  for (const c of input.components) {
    const amount = money(c.unitPrice * c.quantity * units);
    q.componentsTotal += amount;
    q.lines.push({
      label: c.label,
      detail: `${c.quantity} × ${money(c.unitPrice)}${units > 1 ? ` × ${units} ${q.perUnitLabel}` : ""}`,
      amount,
      kind: "component",
      group: c.groupName,
    });
  }
  q.regularValue += q.componentsTotal;

  // 2. Optional add-ons
  for (const a of input.addons) {
    const amount = money(a.price * Math.max(1, a.quantity));
    q.addonsTotal += amount;
    q.lines.push({
      label: `Add-on: ${a.label}`,
      detail: `${a.quantity} × ${money(a.price)}`,
      amount,
      kind: "addon",
      group: "Add-ons",
    });
  }

  // 3. Custom trip extras / customization entries
  for (const entry of input.customEntries ?? []) {
    q.addonsTotal += money(entry.amount);
    q.lines.push({
      label: entry.label,
      amount: money(entry.amount),
      kind: "addon",
      group: "Customization",
    });
  }

  // 4. Package price for the selected model
  const packageBase = money(input.packagePrice * units);
  q.packageDiscount = Math.max(0, q.regularValue + q.addonsTotal - packageBase);
  const adminDiscount = Math.min(money(input.discount ?? 0), packageBase);
  const payableBase = packageBase - adminDiscount + q.addonsTotal;

  q.lines.push({
    label: `Package price (${input.pricingModel.replaceAll("_", " ").toLowerCase()} · ${units} ${q.perUnitLabel}${units > 1 ? "s" : ""})`,
    detail: q.packageDiscount ? "Bundle discount applied" : undefined,
    amount: packageBase,
    kind: "charge",
    group: "Package",
  });
  if (adminDiscount > 0) {
    q.lines.push({ label: "Promotional discount", amount: -adminDiscount, kind: "discount" });
  }
  if (q.packageDiscount > 0) {
    q.lines.push({
      label: "You save (package bundle)",
      amount: -q.packageDiscount,
      kind: "discount",
    });
  }

  // 5. Coupon
  let couponDiscount = 0;
  if (input.coupon && payableBase >= (input.coupon.minAmount ?? 0)) {
    couponDiscount =
      input.coupon.type === "PERCENT"
        ? Math.round((payableBase * input.coupon.value) / 100)
        : Math.round(input.coupon.value);
    if (input.coupon.maxDiscount > 0) couponDiscount = Math.min(couponDiscount, input.coupon.maxDiscount);
    couponDiscount = Math.min(couponDiscount, payableBase);
    q.couponDiscount = couponDiscount;
    q.lines.push({
      label: `Coupon ${input.coupon.code}`,
      amount: -couponDiscount,
      kind: "discount",
    });
  }

  const taxable = Math.max(0, payableBase - couponDiscount);
  const taxPercent = input.taxPercent ?? PLATFORM_DEFAULTS.taxPercent;
  const feePercent = input.platformFeePercent ?? PLATFORM_DEFAULTS.platformFeePercent;
  const taxAmount = Math.round((taxable * taxPercent) / 100);
  const platformFee = Math.round((packageBase * feePercent) / 100);

  q.taxPercent = taxPercent;
  q.platformFeePercent = feePercent;
  q.taxableAmount = taxable;
  q.taxAmount = taxAmount;
  q.platformFee = platformFee;
  q.totalAmount = taxable + taxAmount + platformFee;

  q.lines.push({ label: `GST / taxes (${taxPercent}%)`, amount: taxAmount, kind: "tax" });
  if (platformFee > 0) {
    q.lines.push({
      label: `Platform fee (${feePercent}%)`,
      amount: platformFee,
      kind: "fee",
    });
  }

  const adv = computeAdvance(
    q.totalAmount,
    input.advanceMode ?? "PERCENT",
    input.advanceValue ?? PLATFORM_DEFAULTS.advancePercent,
  );
  q.advanceAmount = adv.advance;
  q.balanceAmount = adv.balance;
  return q;
}

/* ================================================================== */
/* Lodging night price (weekend / seasonal aware)                      */
/* ================================================================== */

export function lodgingNightPrice(unit: {
  price: number;
  weekendPrice?: number | null;
  seasonalPrice?: number | null;
  governmentPrice?: number | null;
  vendorExtra?: number | null;
}, date: string) {
  const weekend = isWeekend(date);
  const base = weekend && unit.weekendPrice ? unit.weekendPrice : unit.price;
  const seasonal = unit.seasonalPrice && unit.seasonalPrice > base ? unit.seasonalPrice : 0;
  return { price: money(base + seasonal), weekend, seasonal: seasonal > 0 };
}

/* ================================================================== */
/* Service / custom trip quote                                         */
/* ================================================================== */

export function quoteService(input: {
  lines: { label: string; detail?: string; amount: number; governmentBase?: number; vendorExtra?: number }[];
  taxPercent?: number;
  platformFeePercent?: number;
  advanceMode?: string;
  advanceValue?: number;
  coupon?: { code: string; type: string; value: number; maxDiscount: number; minAmount: number } | null;
  customEntries?: { label: string; amount: number }[];
}): Quote {
  const q = emptyQuote();
  for (const l of input.lines) {
    const amount = money(l.amount);
    q.componentsTotal += amount;
    q.regularValue += amount;
    q.governmentBase += money(l.governmentBase ?? 0);
    q.vendorExtra += money(l.vendorExtra ?? 0);
    q.lines.push({ label: l.label, detail: l.detail, amount, kind: "component", group: "Services" });
  }
  for (const entry of input.customEntries ?? []) {
    q.addonsTotal += money(entry.amount);
    q.regularValue += money(entry.amount);
    q.lines.push({ label: entry.label, amount: money(entry.amount), kind: "addon", group: "Add-ons" });
  }
  if (q.governmentBase > 0 && q.vendorExtra > 0) {
    q.lines.push({
      label: "Government/base price portion",
      detail: `${money(q.governmentBase)} regulated + ${money(q.vendorExtra)} approved vendor extra`,
      amount: 0,
      kind: "component",
      group: "Regulated pricing",
    });
  }

  const serviceBase = q.componentsTotal + q.addonsTotal;
  let couponDiscount = 0;
  if (input.coupon && serviceBase >= input.coupon.minAmount) {
    couponDiscount =
      input.coupon.type === "PERCENT"
        ? Math.round((serviceBase * input.coupon.value) / 100)
        : Math.round(input.coupon.value);
    if (input.coupon.maxDiscount > 0) couponDiscount = Math.min(couponDiscount, input.coupon.maxDiscount);
    couponDiscount = Math.min(couponDiscount, serviceBase);
    q.couponDiscount = couponDiscount;
    q.lines.push({ label: `Coupon ${input.coupon.code}`, amount: -couponDiscount, kind: "discount" });
  }

  const taxable = Math.max(0, serviceBase - couponDiscount);
  const taxPercent = input.taxPercent ?? PLATFORM_DEFAULTS.taxPercent;
  const feePercent = input.platformFeePercent ?? PLATFORM_DEFAULTS.platformFeePercent;
  const taxAmount = Math.round((taxable * taxPercent) / 100);
  const platformFee = Math.round((taxable * feePercent) / 100);
  q.taxableAmount = taxable;
  q.taxPercent = taxPercent;
  q.platformFeePercent = feePercent;
  q.taxAmount = taxAmount;
  q.platformFee = platformFee;
  q.totalAmount = taxable + taxAmount + platformFee;
  q.lines.push({ label: `GST / taxes (${taxPercent}%)`, amount: taxAmount, kind: "tax" });
  if (platformFee > 0) q.lines.push({ label: `Platform fee (${feePercent}%)`, amount: platformFee, kind: "fee" });

  const adv = computeAdvance(
    q.totalAmount,
    input.advanceMode ?? "PERCENT",
    input.advanceValue ?? PLATFORM_DEFAULTS.advancePercent,
  );
  q.advanceAmount = adv.advance;
  q.balanceAmount = adv.balance;
  return q;
}

/* ================================================================== */
/* Digital itinerary generator                                         */
/* ================================================================== */

export type ItineraryDay = {
  day: number;
  title: string;
  items: { time: string; title: string }[];
};

export function buildItinerary(input: {
  days: number;
  checkIn?: string | null;
  checkOut?: string | null;
  checkInTime?: string;
  checkOutTime?: string;
  meals: { breakfast?: boolean; lunch?: boolean; dinner?: boolean };
  activities: { label: string; time: string; day?: number }[];
}): ItineraryDay[] {
  const days: ItineraryDay[] = [];
  const { meals } = input;
  const activities = input.activities ?? [];
  const ci = input.checkInTime ?? "11:00 AM";
  const co = input.checkOutTime ?? "11:00 AM";

  for (let day = 1; day <= Math.max(1, input.days); day += 1) {
    const items: { time: string; title: string }[] = [];
    if (day === 1) items.push({ time: ci, title: "Arrive Hogenakkal · Check-in & freshen up" });
    else if (meals.breakfast) items.push({ time: "8:00 AM", title: "Breakfast" });

    const dayActs = activities.filter((a) => (a.day ?? 1) === day);
    for (const a of dayActs) items.push({ time: a.time, title: a.label });

    if (meals.lunch) items.push({ time: "1:00 PM", title: "Lunch – local river fresh menu" });
    if (meals.dinner) items.push({ time: "7:30 PM", title: "Dinner" });
    if (day === input.days && input.checkOut) items.push({ time: co, title: "Check-out & departure" });
    if (items.length === 0) items.push({ time: "10:00 AM", title: "Leisure / optional add-ons" });
    days.push({ day, title: `Day ${day}`, items });
  }
  return days;
}

export function nightsLabel(checkIn?: string | null, checkOut?: string | null) {
  if (!checkIn || !checkOut) return 1;
  return nightsBetween(checkIn, checkOut);
}
