import type { ServiceType } from "@/db/schema";

export function inr(amount: number | null | undefined): string {
  const value = Math.round(Number(amount ?? 0));
  return `₹${value.toLocaleString("en-IN")}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(`${value}T00:00:00`) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00`).getTime();
  const b = new Date(`${checkOut}T00:00:00`).getTime();
  const nights = Math.round((b - a) / 86_400_000);
  return nights > 0 ? nights : 1;
}

export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00`).getDay();
  return day === 0 || day === 6;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function refCode(prefix: string, size = 6): string {
  let out = "";
  for (let i = 0; i < size; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `${prefix}-${out}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export type ServiceMeta = {
  type: ServiceType;
  label: string;
  icon: string;
  blurb: string;
  href: string;
  vendorRole: string;
  vendorLabel: string;
};

/**
 * Coracle and boating are the SAME service at Hogenakkal — a boat ride on the
 * Kaveri, where the boat may be a traditional bamboo coracle (parisal) or a
 * motor/mechanised boat. Both share one inventory table, one vendor role and
 * one customer-facing category, and differ only by `boatType`.
 */
export type PrimaryServiceType = Exclude<ServiceType, "CORACLE">;

export const SERVICE_META: Record<PrimaryServiceType, ServiceMeta> = {
  HOTEL: {
    type: "HOTEL",
    label: "Hotels",
    icon: "🏨",
    blurb: "Riverside stays, budget rooms & premium hotels near the falls",
    href: "/services/hotels",
    vendorRole: "HOTEL_VENDOR",
    vendorLabel: "Hotel",
  },
  COTTAGE: {
    type: "COTTAGE",
    label: "Cottages",
    icon: "🏡",
    blurb: "Private AC & non-AC cottages with river views",
    href: "/services/cottages",
    vendorRole: "COTTAGE_VENDOR",
    vendorLabel: "Cottage",
  },
  BOAT: {
    type: "BOAT",
    label: "Parisal Ride",
    icon: "🛶",
    blurb: "Traditional parisal (coracle) rides at the falls — 4 members, 45 minutes",
    href: "/services/boats",
    vendorRole: "BOAT_OPERATOR",
    vendorLabel: "Boat Operator",
  },
  MASSAGE: {
    type: "MASSAGE",
    label: "Massage",
    icon: "💆",
    blurb: "Famous Hogenakkal oil massage by certified therapists",
    href: "/services/massage",
    vendorRole: "MASSAGE_PROVIDER",
    vendorLabel: "Massage Provider",
  },
  FOOD_PREPARATION: {
    type: "FOOD_PREPARATION",
    label: "Food Preparation",
    icon: "🍛",
    blurb: "Fresh fish curry cooked on the riverside by local cooks",
    href: "/services/food-preparation",
    vendorRole: "FOOD_PROVIDER",
    vendorLabel: "Food Provider",
  },
  RESTAURANT: {
    type: "RESTAURANT",
    label: "Restaurants",
    icon: "🍽️",
    blurb: "Restaurants & family dining with river fresh catch",
    href: "/services/restaurants",
    vendorRole: "RESTAURANT_VENDOR",
    vendorLabel: "Restaurant",
  },
  FISH_SHOP: {
    type: "FISH_SHOP",
    label: "Fish Shops",
    icon: "🐟",
    blurb: "Fresh Kaveri river fish by the kilo — cleaned, cut & delivered",
    href: "/services/fish-shops",
    vendorRole: "FISH_SHOP_VENDOR",
    vendorLabel: "Fish Shop",
  },
  CAB: {
    type: "CAB",
    label: "Cab & Pickup",
    icon: "🚕",
    blurb: "Pickup & drop from Dharmapuri, Salem & Bengaluru with tracked drivers",
    href: "/services/cabs",
    vendorRole: "CAB_VENDOR",
    vendorLabel: "Cab Operator",
  },
  ACTIVITY: {
    type: "ACTIVITY",
    label: "Activities",
    icon: "📸",
    blurb: "Sightseeing, photography walks & local experiences",
    href: "/services/activities",
    vendorRole: "FOOD_PROVIDER",
    vendorLabel: "Activity Partner",
  },
};

/** Categories exposed to customers / package builder (Coracle folded into Boat). */
export const SERVICE_CATEGORIES = Object.values(SERVICE_META);
export const SERVICE_LIST = SERVICE_CATEGORIES;

/** Service types selectable as a package component / vendor service. */
export const SELECTABLE_SERVICE_TYPES: PrimaryServiceType[] = [
  "HOTEL",
  "COTTAGE",
  "BOAT",
  "MASSAGE",
  "RESTAURANT",
  "FOOD_PREPARATION",
  "FISH_SHOP",
  "ACTIVITY",
  "CAB",
];

export const VEHICLE_TYPES = [
  "Hatchback",
  "Sedan",
  "SUV",
  "Tempo Traveller",
  "Minibus",
];

export const PICKUP_POINTS = [
  "Hogenakkal Falls",
  "Hogenakkal Bus Stand",
  "Dharmapuri Railway Station",
  "Dharmapuri Bus Stand",
  "Salem Airport",
  "Salem Railway Station",
  "Bengaluru (Majestic)",
  "Hosur",
];

export const FISH_TYPES = [
  "River fish",
  "Kaveri speciality",
  "Sea fish",
  "Dry fish",
  "Prawn / Shellfish",
  "Crab",
];

export const COMMON_FISH = [
  { name: "Kendai (Katla)", localName: "Kendai", type: "Kaveri speciality" },
  { name: "Keluthi (Catfish)", localName: "Keluthi", type: "Kaveri speciality" },
  { name: "Rohu", localName: "Rohu", type: "River fish" },
  { name: "Mrigal", localName: "Mrigal", type: "River fish" },
  { name: "Tilapia", localName: "Tilapia", type: "River fish" },
  { name: "Aykura (Murrel)", localName: "Aykura", type: "Kaveri speciality" },
  { name: "Prawn", localName: "Iral", type: "Prawn / Shellfish" },
  { name: "Crab", localName: "Nandu", type: "Crab" },
];

/**
 * Hogenakkal only operates traditional bamboo coracles (parisal).
 * There are no motor / mechanised boats.
 */
export const BOAT_TYPES = [
  "Parisal (Coracle) – 4 seater",
  "Parisal (Coracle) – 2 seater",
  "Parisal (Coracle) – Premium",
];

/** The single fixed ride configuration at Hogenakkal. */
export const PARISAL_CONFIG = {
  capacity: 4,
  durationMinutes: 45,
  governmentPrice: 1500,
  label: "Parisal ride",
  blurb: "4 members · 45 minutes · ₹1,500 per parisal",
} as const;

/** Legacy CORACLE rows resolve to the unified Boat & Coracle category. */
export function serviceLabel(type?: string | null): string {
  if (!type) return "Service";
  if (type === "CORACLE") return "Parisal Ride";
  return SERVICE_META[type as PrimaryServiceType]?.label ?? type.replaceAll("_", " ");
}

/** Normalises any legacy coracle reference onto the unified BOAT category. */
export function primaryServiceType(type?: string | null): PrimaryServiceType {
  if (!type) return "ACTIVITY";
  if (type === "CORACLE") return "BOAT";
  return type as PrimaryServiceType;
}

export function round(value: number): number {
  return Math.round(value);
}

export function money(n: number) {
  return Math.max(0, Math.round(n));
}

export function pct(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

/** Deterministic QR payload for a booking item / package booking */
export function qrPayload(reference: string, kind: "BOOKING" | "ITEM" = "ITEM") {
  return `HOGENAKKAL|${kind}|${reference}`;
}
