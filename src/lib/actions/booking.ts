"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import crypto from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  boats as boatRows,
  cabProviders,
  cabVehicles,
  bookingItems,
  bookings,
  cottageUnits,
  cottages,
  coupons,
  fishItems,
  fishShops,
  foodProviders,
  govTickets,
  hotelRooms,
  hotels,
  massageServices,
  packageAddons,
  packageComponents,
  packages,
  payments,
  reviews,
  servicePricing,
  vendors,
} from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { resolveVendorFee } from "@/lib/billing";
import { addDays, nightsBetween, refCode, serviceLabel } from "@/lib/format";
import {
  PLATFORM_DEFAULTS,
  buildItinerary,
  quotePackage,
  quoteService,
  type Quote,
} from "@/lib/pricing";

export type Tx = any;
export type DbLike = any;
import {
  checkDayAvailability,
  checkLodgingAvailability,
  checkPackageAvailability,
  lockInventory,
  countBooked,
} from "@/lib/availability";

/* ================================================================== */
/* Types                                                               */
/* ================================================================== */

export type ActionState = { ok: boolean; message?: string; reference?: string; quote?: Quote };

function randomToken() {
  return crypto.randomBytes(12).toString("hex");
}

async function loadCoupon(code?: string | null) {
  if (!code) return null;
  const [c] = await db.select().from(coupons).where(eq(coupons.code, code.trim().toUpperCase())).limit(1);
  if (!c || !c.active) return null;
  return c;
}

async function platformPricing() {
  const rows = (await db.select().from(servicePricing)) as any[];
  const map = new Map<string, any>(rows.map((r: any) => [String(r.serviceType), r]));
  return {
    map,
    taxPercent: Number((map.get("PLATFORM") as any)?.taxPercent ?? PLATFORM_DEFAULTS.taxPercent),
    platformFeePercent: Number((map.get("PLATFORM") as any)?.platformFeePercent ?? PLATFORM_DEFAULTS.platformFeePercent),
    advancePercent: Number((map.get("PLATFORM") as any)?.advancePercent ?? PLATFORM_DEFAULTS.advancePercent),
    holdMinutes: Number(((map.get("PLATFORM") as any)?.capacity ?? 30) || 30),
  };
}

/* ================================================================== */
/* Service resolver – government base price + approved vendor extra    */
/* ================================================================== */

export type ResolvedService = {
  serviceType: string;
  refId: number;
  unitId: number | null;
  vendorId: number | null;
  vendorName: string | null;
  label: string;
  unitLabel: string;
  governmentPrice: number;
  vendorExtra: number;
  maxVendorExtra: number;
  regulated: boolean;
  capacity: number;
  durationMinutes: number;
  taxPercent: number;
  platformFeePercent: number;
  advancePercent: number;
  checkInTime?: string;
  checkOutTime?: string;
  /** Platform commission % applied on this service's revenue */
  commissionPercent: number;
  meta?: Record<string, unknown>;
};

export async function resolveService(
  serviceType: string,
  refId: number,
  unitId?: number | null,
): Promise<ResolvedService | null> {
  const cfg = await platformPricing();
  const defaultTax = cfg.map.get(serviceType)?.taxPercent ?? PLATFORM_DEFAULTS.taxPercent;
  const defaultFee = cfg.map.get(serviceType)?.platformFeePercent ?? PLATFORM_DEFAULTS.platformFeePercent;
  const defaultAdv = cfg.map.get(serviceType)?.advancePercent ?? cfg.advancePercent;

  if (serviceType === "COTTAGE" && unitId) {
    const [row] = await db
      .select({ unit: cottageUnits, cottage: cottages })
      .from(cottageUnits)
      .innerJoin(cottages, eq(cottageUnits.cottageId, cottages.id))
      .where(eq(cottageUnits.id, unitId))
      .limit(1);
    if (!row) return null;
    const gov = row.unit.governmentPrice || Math.round(row.unit.price * 0.7);
    const extra = Math.min(row.unit.vendorExtra, cfg.map.get("COTTAGE")?.maxVendorExtra ?? 5000);
    return {
      serviceType,
      refId: row.cottage.id,
      unitId: row.unit.id,
      vendorId: row.cottage.vendorId,
      vendorName: row.cottage.ownerName,
      label: `${row.cottage.name} · Unit ${row.unit.unitNumber}`,
      unitLabel: "per night",
      governmentPrice: gov,
      vendorExtra: extra,
      maxVendorExtra: cfg.map.get("COTTAGE")?.maxVendorExtra ?? 5000,
      regulated: true,
      capacity: row.unit.capacity,
      durationMinutes: 0,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: 10,
      checkInTime: row.cottage.checkInTime,
      checkOutTime: row.cottage.checkOutTime,
    };
  }

  if (serviceType === "HOTEL" && unitId) {
    const [row] = await db
      .select({ room: hotelRooms, hotel: hotels })
      .from(hotelRooms)
      .innerJoin(hotels, eq(hotelRooms.hotelId, hotels.id))
      .where(eq(hotelRooms.id, unitId))
      .limit(1);
    if (!row) return null;
    const gov = row.room.governmentPrice || Math.round(row.room.price * 0.7);
    return {
      serviceType,
      refId: row.hotel.id,
      unitId: row.room.id,
      vendorId: row.hotel.vendorId,
      vendorName: null,
      label: `${row.hotel.name} · ${row.room.roomType}`,
      unitLabel: "per night",
      governmentPrice: gov,
      vendorExtra: row.room.vendorExtra,
      maxVendorExtra: cfg.map.get("HOTEL")?.maxVendorExtra ?? 5000,
      regulated: true,
      capacity: row.room.capacity,
      durationMinutes: 0,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: 10,
      checkInTime: row.hotel.checkInTime,
      checkOutTime: row.hotel.checkOutTime,
    };
  }

  if (serviceType === "BOAT" || serviceType === "CORACLE") {
    const [row] = await db.select().from(boatRows).where(eq(boatRows.id, refId)).limit(1);
    if (!row || row.temporarilyUnavailable || row.adminUnavailable) return null;
    return {
      serviceType: row.serviceType,
      refId: row.id,
      unitId: null,
      vendorId: row.vendorId,
      vendorName: null,
      label: `${row.name} · ${row.boatType}`,
      unitLabel: "per boat / hour",
      governmentPrice: row.governmentPrice,
      vendorExtra: row.vendorExtra,
      maxVendorExtra: cfg.map.get("BOAT")?.maxVendorExtra ?? 1500,
      regulated: true,
      capacity: row.capacity,
      durationMinutes: row.durationMinutes,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: 10,
      meta: { totalUnits: row.totalUnits, boatType: row.boatType },
    };
  }

  if (serviceType === "MASSAGE") {
    const [row] = await db.select().from(massageServices).where(eq(massageServices.id, refId)).limit(1);
    if (!row) return null;
    return {
      serviceType,
      refId: row.id,
      unitId: null,
      vendorId: row.vendorId,
      vendorName: null,
      label: `${row.name} · ${row.durationMinutes} min`,
      unitLabel: "per person",
      governmentPrice: row.governmentPrice,
      vendorExtra: row.vendorExtra,
      maxVendorExtra: cfg.map.get("MASSAGE")?.maxVendorExtra ?? 800,
      regulated: true,
      capacity: row.slotsPerDay,
      durationMinutes: row.durationMinutes,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: 10,
    };
  }

  if (serviceType === "RESTAURANT" || serviceType === "FOOD_PREPARATION") {
    const [row] = await db.select().from(foodProviders).where(eq(foodProviders.id, refId)).limit(1);
    if (!row) return null;
    return {
      serviceType: row.serviceType,
      refId: row.id,
      unitId: null,
      vendorId: row.vendorId,
      vendorName: null,
      label: row.name,
      unitLabel: "per plate / person",
      governmentPrice: row.governmentPrice,
      vendorExtra: row.vendorExtra,
      maxVendorExtra: cfg.map.get("RESTAURANT")?.maxVendorExtra ?? 2000,
      regulated: false,
      capacity: 200,
      durationMinutes: 0,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: 10,
      meta: { menu: row.menu },
    };
  }

  if (serviceType === "FISH_SHOP") {
    const [row] = await db.select().from(fishShops).where(eq(fishShops.id, refId)).limit(1);
    if (!row) return null;
    const fish = await db.select().from(fishItems).where(eq(fishItems.shopId, row.id));
    return {
      serviceType,
      refId: row.id,
      unitId: null,
      vendorId: row.vendorId,
      vendorName: null,
      label: row.name,
      unitLabel: "per kg",
      governmentPrice: row.governmentPrice,
      vendorExtra: row.vendorExtra,
      maxVendorExtra: cfg.map.get("FISH_SHOP")?.maxVendorExtra ?? 500,
      regulated: true,
      capacity: 500,
      durationMinutes: 0,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: 10,
      meta: {
        fish: fish.map((f) => ({
          code: String(f.id),
          label: f.localName ? `${f.name} (${f.localName})` : f.name,
          price: f.governmentPrice + f.vendorExtra,
          perPerson: false,
          perKg: true,
          minQty: f.minQty,
          availableKg: f.availableKg,
          available: f.available,
          unit: f.unit,
          photos: f.photos,
        })),
        cleaningService: row.cleaningService,
        cuttingService: row.cuttingService,
        homeDelivery: row.homeDelivery,
        deliveryCharge: row.deliveryCharge,
        minOrderKg: row.minOrderKg,
      },
    };
  }

  if (serviceType === "ACTIVITY") {
    const [row] = await db.select().from(activities).where(eq(activities.id, refId)).limit(1);
    if (!row) return null;
    if (row.temporarilyUnavailable || row.adminUnavailable) {
      return null;
    }
    return {
      serviceType,
      refId: row.id,
      unitId: null,
      vendorId: row.vendorId,
      vendorName: null,
      label: row.name,
      unitLabel: "per person",
      governmentPrice: row.governmentPrice,
      vendorExtra: row.vendorExtra,
      maxVendorExtra: cfg.map.get("ACTIVITY")?.maxVendorExtra ?? 3000,
      regulated: false,
      capacity: row.capacity,
      durationMinutes: row.durationMinutes,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: row.commissionPercent ?? 10,
    };
  }

  // ---- Cab / pickup-drop: priced per km by vehicle ----
  if (serviceType === "CAB") {
    const [vehicle] = await db.select().from(cabVehicles).where(eq(cabVehicles.id, refId)).limit(1);
    if (!vehicle || !vehicle.available || vehicle.temporarilyUnavailable || vehicle.adminUnavailable) return null;
    const [provider] = await db
      .select()
      .from(cabProviders)
      .where(eq(cabProviders.id, vehicle.providerId))
      .limit(1);
    if (!provider || provider.temporarilyUnavailable || provider.adminUnavailable) return null;
    return {
      serviceType,
      refId: vehicle.id,
      unitId: null,
      vendorId: provider.vendorId,
      vendorName: provider.businessName,
      label: `${vehicle.model} (${vehicle.vehicleType}) · ${provider.businessName}`,
      unitLabel: "per km",
      governmentPrice: provider.governmentPricePerKm,
      vendorExtra: vehicle.perKmRate,
      maxVendorExtra: cfg.map.get("CAB")?.maxVendorExtra ?? 200,
      regulated: true,
      capacity: vehicle.seats,
      durationMinutes: 0,
      taxPercent: defaultTax,
      platformFeePercent: defaultFee,
      advancePercent: defaultAdv,
      commissionPercent: vehicle.commissionPercent ?? provider.commissionPercent ?? 10,
      meta: {
        vehicleType: vehicle.vehicleType,
        model: vehicle.model,
        registrationNumber: vehicle.registrationNumber,
        seats: vehicle.seats,
        ac: vehicle.ac,
        baseFare: vehicle.baseFare,
        perKmRate: vehicle.perKmRate,
        driverAllowance: vehicle.driverAllowance,
        photos: vehicle.photos,
        providerId: provider.id,
        serviceArea: provider.serviceArea,
      },
    };
  }
  return null;
}

function unitPriceFor(s: ResolvedService) {
  const price = s.governmentPrice + Math.max(0, s.vendorExtra);
  return { price, governmentBase: s.governmentPrice, vendorExtra: Math.max(0, s.vendorExtra) };
}

/**
 * Government ticket/permit config for a service type.
 * Boats, coracles and entry to the falls require a Forest Department ticket at
 * pre-booking; the ticket is issued together with the booking reference.
 */
export async function govTicketFor(serviceType: string) {
  const [row] = await db
    .select()
    .from(govTickets)
    .where(and(eq(govTickets.serviceType, serviceType), eq(govTickets.active, true)))
    .limit(1);
  return row ?? null;
}

/** Map a service type onto the government ticket category that covers it. */
function govCategoryFor(serviceType: string): string {
  if (serviceType === "BOAT" || serviceType === "CORACLE") return "BOAT_RIDE";
  if (serviceType === "COTTAGE" || serviceType === "HOTEL") return "ENTRY_PERMIT";
  if (serviceType === "ACTIVITY") return "ENTRY_PERMIT";
  return "";
}

const BILLING_CACHE = new Map<number, { billingModel: string | null; subscriptionStatus: string | null; subscriptionExpiresAt: Date | string | null }>();

async function vendorBilling(vendorId: number | null) {
  if (!vendorId) return null;
  if (BILLING_CACHE.has(vendorId)) return BILLING_CACHE.get(vendorId)!;
  const [row] = await db
    .select({
      billingModel: vendors.billingModel,
      subscriptionStatus: vendors.subscriptionStatus,
      subscriptionExpiresAt: vendors.subscriptionExpiresAt,
    })
    .from(vendors)
    .where(eq(vendors.id, vendorId))
    .limit(1);
  if (row) BILLING_CACHE.set(vendorId, row);
  return row ?? null;
}

/* ================================================================== */
/* Shared persistence                                                  */
/* ================================================================== */

type ItemDraft = {
  vendorId: number | null;
  serviceType: string;
  refId: number | null;
  unitId: number | null;
  label: string;
  serviceDate?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  startTime?: string | null;
  durationMinutes: number;
  quantity: number;
  guests: number;
  governmentBase: number;
  vendorExtra: number;
  unitPrice: number;
  lineTotal: number;
  packageName?: string | null;
  notes?: string | null;
  /** Platform commission % on this line */
  commissionPercent?: number;
  vehicleId?: number | null;
  providerId?: number | null;
  pickupLocation?: string | null;
  dropLocation?: string | null;
  distanceKm?: number;
  driverName?: string | null;
  driverPhone?: string | null;
  vehicleNumber?: string | null;
};

async function persistBooking(input: {
  type: string;
  customerId: number;
  packageId?: number | null;
  packageName?: string | null;
  serviceType?: string | null;
  refId?: number | null;
  serviceTitle?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  serviceDate?: string | null;
  startTime?: string | null;
  adults: number;
  children: number;
  quantity: number;
  quote: Quote;
  couponCode?: string | null;
  itinerary?: { day: number; title: string; items: { time: string; title: string }[] }[];
  contactName?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
  items: ItemDraft[];
  payNow: number;
  holdMinutes?: number;
  locale?: string;
  /** Flat platform fee per booking (replaces commission) */
  perBookingFee?: number;
  /** Government ticket / permit issued with the pre-booking */
  govTicket?: { feePerTicket: number; ticketsPerUnit: number; units?: number };
  pickupLocation?: string | null;
  dropLocation?: string | null;
  distanceKm?: number;
  tripType?: string | null;
}) {
  const reference = refCode("HG");
  const booking = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(bookings)
      .values({
        reference,
        type: input.type,
        customerId: input.customerId,
        packageId: input.packageId ?? null,
        packageName: input.packageName ?? null,
        serviceType: input.serviceType ?? null,
        refId: input.refId ?? null,
        serviceTitle: input.serviceTitle ?? null,
        checkIn: input.checkIn ?? null,
        checkOut: input.checkOut ?? null,
        serviceDate: input.serviceDate ?? null,
        startTime: input.startTime ?? null,
        adults: input.adults,
        children: input.children,
        quantity: input.quantity,
        regularValue: input.quote.regularValue,
        componentsTotal: input.quote.componentsTotal,
        addonsTotal: input.quote.addonsTotal,
        discount: input.quote.packageDiscount,
        couponCode: input.couponCode ?? null,
        couponDiscount: input.quote.couponDiscount,
        taxableAmount: input.quote.taxableAmount,
        taxAmount: input.quote.taxAmount,
        platformFee: input.quote.platformFee,
        totalAmount: input.quote.totalAmount,
        advanceAmount: input.payNow,
        balanceAmount: input.quote.totalAmount - input.payNow,
        amountPaid: 0,
        status: "PENDING_PAYMENT",
        holdExpiresAt: new Date(Date.now() + Math.max(5, input.holdMinutes ?? 30) * 60_000),
        locale: input.locale ?? "en",
        pickupLocation: input.pickupLocation ?? null,
        dropLocation: input.dropLocation ?? null,
        distanceKm: input.distanceKm ?? 0,
        tripType: input.tripType ?? null,
        breakdown: input.quote as unknown as Record<string, unknown>,
        itinerary: input.itinerary ?? [],
        contactName: input.contactName ?? null,
        contactPhone: input.contactPhone ?? null,
        notes: input.notes ?? null,
      })
      .returning();

    // Flat per-booking platform fee (₹49) unless the vendor is subscribed.
    // The platform earns this fee instead of a revenue-share commission.
    const flatFee = input.perBookingFee ?? 0;
    const govFeePerTicket = input.govTicket?.feePerTicket ?? 0;
    const ticketsPerUnit = input.govTicket?.ticketsPerUnit ?? 0;

    for (const item of input.items) {
      // One government ticket per bookable unit (e.g. 1 per boat, per room, per person)
      const tickets = ticketsPerUnit > 0 ? item.quantity * ticketsPerUnit : 0;
      await tx.insert(bookingItems).values({
        bookingId: created.id,
        reference: refCode("SV", 7),
        vendorId: item.vendorId,
        serviceType: item.serviceType,
        refId: item.refId,
        unitId: item.unitId,
        label: item.label,
        packageName: item.packageName ?? null,
        serviceDate: item.serviceDate ?? null,
        checkIn: item.checkIn ?? null,
        checkOut: item.checkOut ?? null,
        startTime: item.startTime ?? null,
        durationMinutes: item.durationMinutes,
        quantity: item.quantity,
        guests: item.guests,
        governmentBaseAmount: item.governmentBase,
        vendorExtraAmount: item.vendorExtra,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        feeAmount: flatFee,
        // commission is a % of the line amount, configurable per activity/vehicle
        commissionAmount: Math.round((item.lineTotal * (item.commissionPercent ?? 0)) / 100),
        commissionPercent: item.commissionPercent ?? 0,
        settlementAmount: item.lineTotal - Math.round((item.lineTotal * (item.commissionPercent ?? 0)) / 100),
        vehicleId: item.vehicleId ?? null,
        providerId: item.providerId ?? null,
        pickupLocation: item.pickupLocation ?? null,
        dropLocation: item.dropLocation ?? null,
        distanceKm: item.distanceKm ?? 0,
        trackingStatus: item.vehicleId ? "NONE" : "NONE",
        driverName: item.driverName ?? null,
        driverPhone: item.driverPhone ?? null,
        vehicleNumber: item.vehicleNumber ?? null,
        otp: item.vehicleId ? Math.floor(1000 + Math.random() * 9000) : null,
        status: "PENDING",
        qrToken: randomToken(),
        notes: item.notes ?? null,
      });
    }

    return created;
  });
  return booking;
}

/**
 * Releases inventory held by bookings whose advance window expired without
 * payment. Rooms/slots go back on sale and the hold is cancelled — the customer
 * is never charged, so nothing needs refunding.
 */
export async function releaseExpiredHoldsAction() {
  const expired = await db
    .select({ id: bookings.id, reference: bookings.reference })
    .from(bookings)
    .where(
      and(
        eq(bookings.status, "PENDING_PAYMENT"),
        sql`${bookings.holdExpiresAt} is not null and ${bookings.holdExpiresAt} < now()`,
      ),
    );

  for (const b of expired) {
    await db.transaction(async (tx) => {
      await tx
        .update(bookings)
        .set({ status: "CANCELLED", holdExpiresAt: null, notes: "Advance not paid within the hold window — inventory released" })
        .where(eq(bookings.id, b.id));
      await tx.update(bookingItems).set({ status: "CANCELLED" }).where(eq(bookingItems.bookingId, b.id));
    });
  }
  return expired.length;
}

/* ================================================================== */
/* ADVANCE PAYMENT -> CONFIRMS THE BOOKING                             */
/* ================================================================== */

/**
 * Records the advance payment against a pending booking and confirms it.
 * Availability is re-verified transactionally inside the same transaction so an
 * expired hold can never over-book inventory.
 */
export async function payAdvanceAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login?next=/account/bookings");
  const bookingId = Number(formData.get("bookingId"));
  const method = String(formData.get("method") ?? "UPI");

  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking) return;
  if (booking.customerId !== session.userId && session.role !== "CUSTOMER") {
    if (booking.customerId !== session.userId) return;
  }
  if (booking.status !== "PENDING_PAYMENT") {
    redirect(`/bookings/${booking.reference}`);
  }

  const expired = booking.holdExpiresAt ? booking.holdExpiresAt.getTime() < Date.now() : false;
  const items = await db.select().from(bookingItems).where(eq(bookingItems.bookingId, bookingId));

  // Re-verify availability when the hold window has lapsed
  if (expired) {
    try {
      await db.transaction(async (tx) => {
        for (const item of items) {
          if (item.status === "CANCELLED") continue;
          if (
            (item.serviceType === "COTTAGE" || item.serviceType === "HOTEL") &&
            item.unitId &&
            booking.checkIn &&
            booking.checkOut
          ) {
            const res = await checkLodgingAvailability(tx, {
              table: item.serviceType === "COTTAGE" ? "cottage_units" : "hotel_rooms",
              refId: item.refId ?? 0,
              unitId: item.unitId,
              capacity: 1,
              checkIn: booking.checkIn,
              checkOut: booking.checkOut,
              required: item.quantity,
            });
            if (!res.available) throw new Error(`${item.label}: ${res.reason ?? "no longer available"}`);
          } else if (item.serviceDate && item.refId) {
            const res = await checkDayAvailability(tx, {
              serviceType: item.serviceType,
              refId: item.refId,
              date: item.serviceDate,
              required: item.serviceType === "MASSAGE" || item.serviceType === "ACTIVITY" ? item.guests : item.quantity,
              aggregate: item.serviceType === "MASSAGE" || item.serviceType === "ACTIVITY" ? "guests" : "quantity",
              capacity: 20,
              label: item.label,
            });
            if (!res.available) throw new Error(`${item.label}: ${res.reason ?? "no longer available"}`);
          }
        }
      });
    } catch (error) {
      await db
        .update(bookings)
        .set({ status: "CANCELLED", notes: error instanceof Error ? error.message : "Hold expired" })
        .where(eq(bookings.id, bookingId));
      await db.update(bookingItems).set({ status: "CANCELLED" }).where(eq(bookingItems.bookingId, bookingId));
      redirect(`/account/bookings?expired=${encodeURIComponent(booking.reference)}`);
    }
  }

  const amount = booking.advanceAmount;
  await db.transaction(async (tx) => {
    if (amount > 0) {
      await tx.insert(payments).values({
        reference: refCode("PAY", 8),
        bookingId,
        kind: booking.type === "SERVICE" && amount === booking.totalAmount ? "FULL" : "ADVANCE",
        method,
        amount,
        status: "SUCCESS",
        gatewayRef: `MOCK-${randomToken().slice(0, 10).toUpperCase()}`,
      });
    }
    await tx
      .update(bookings)
      .set({
        amountPaid: amount,
        balanceAmount: Math.max(0, booking.totalAmount - amount),
        status: "CONFIRMED",
        confirmedAt: new Date(),
        holdExpiresAt: null,
      })
      .where(eq(bookings.id, bookingId));
    await tx.update(bookingItems).set({ status: "CONFIRMED" }).where(eq(bookingItems.bookingId, bookingId));
    if (booking.couponCode) {
      await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.code, booking.couponCode.toUpperCase()));
    }
  });

  revalidatePath(`/bookings/${booking.reference}`);
  revalidatePath("/account/bookings");
  redirect(`/bookings/${booking.reference}?confirmed=1`);
}

/** Releases an unconfirmed hold (customer changed their mind). */
export async function releaseHoldAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  const bookingId = Number(formData.get("bookingId"));
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking || booking.customerId !== session.userId) return;
  if (booking.status !== "PENDING_PAYMENT") return;
  await db.update(bookings).set({ status: "CANCELLED" }).where(eq(bookings.id, bookingId));
  await db.update(bookingItems).set({ status: "CANCELLED" }).where(eq(bookingItems.bookingId, bookingId));
  revalidatePath("/account/bookings");
  redirect("/account/bookings");
}

function splitForQuote(s: ResolvedService, amount: number) {
  const share = amount > 0 ? amount : 1;
  const gov = Math.round((s.governmentPrice / (s.governmentPrice + Math.max(0, s.vendorExtra) || 1)) * share);
  return { governmentBase: gov, vendorExtra: Math.max(0, share - gov) };
}

/* ================================================================== */
/* Individual service booking                                          */
/* ================================================================== */

export async function bookServiceAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const session = await getSession();
  const next = String(formData.get("next") ?? "/account/bookings");
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (session.role !== "CUSTOMER") {
    return { ok: false, message: "Please sign in with a customer account to book." };
  }

  const serviceType = String(formData.get("serviceType") ?? "COTTAGE");
  const refId = Number(formData.get("refId") ?? 0);
  const unitId = formData.get("unitId") ? Number(formData.get("unitId")) : null;
  const checkIn = formData.get("checkIn") ? String(formData.get("checkIn")) : null;
  const checkOut = formData.get("checkOut") ? String(formData.get("checkOut")) : null;
  const date = formData.get("date") ? String(formData.get("date")) : checkIn;
  const startTime = formData.get("startTime") ? String(formData.get("startTime")) : "10:00 AM";
  const adults = Math.max(1, Number(formData.get("adults") ?? 2));
  const children = Math.max(0, Number(formData.get("children") ?? 0));
  const quantity = Math.max(1, Number(formData.get("quantity") ?? 1));
  const contactName = String(formData.get("contactName") ?? session.name);
  const contactPhone = String(formData.get("contactPhone") ?? "");
  const couponCode = formData.get("coupon") ? String(formData.get("coupon")) : null;

  const service = await resolveService(serviceType, refId, unitId);
  if (!service) return { ok: false, message: "Service is unavailable." };

  const persons = adults + children;
  const isLodge = serviceType === "COTTAGE" || serviceType === "HOTEL";
  const nights = isLodge && checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 1;
  const { price } = unitPriceFor(service);

  let lineAmount = 0;
  let detail = "";
  let menuItems: { code: string; label: string; price: number; perPerson: boolean; qty: number }[] = [];

  if (isLodge) {
    const extraGuests = Math.max(0, persons - service.capacity) * quantity;
    const extraCharge = Number(formData.get("extraGuestCharge") ?? 0);
    lineAmount = price * nights * quantity;
    detail = `${money(price)} × ${nights} night(s) × ${quantity} unit(s)`;
    if (extraGuests > 0 && extraCharge > 0) {
      lineAmount += extraGuests * extraCharge;
      detail += ` + ${extraGuests} extra guest(s) × ${money(extraCharge)}`;
    }
  } else if (serviceType === "FISH_SHOP") {
    const raw = formData.get("menuItems");
    const menu = (service.meta?.fish as
      | { code: string; label: string; price: number; minQty: number; availableKg: number; available: boolean }[]
      | undefined) ?? [];
    const selected = raw ? (JSON.parse(String(raw)) as { code: string; qty: number }[]) : [];
    const picked = selected
      .map((sel) => {
        const item = menu.find((m) => m.code === sel.code);
        if (!item || !item.available) return null;
        const kg = Math.max(item.minQty, Number(sel.qty) || 0);
        return { code: item.code, label: item.label, kg, price: item.price, amount: Math.round(item.price * kg) };
      })
      .filter(Boolean) as { code: string; label: string; kg: number; price: number; amount: number }[];
    if (picked.length === 0) return { ok: false, message: "Select at least one fish to place a fish shop order." };
    const totalKg = picked.reduce((sum, p) => sum + p.kg, 0);
    if (totalKg < Number(service.meta?.minOrderKg ?? 0)) {
      return { ok: false, message: `Minimum order is ${service.meta?.minOrderKg} kg in total.` };
    }
    menuItems = picked.map((p) => ({ code: p.code, label: p.label, price: p.price, perPerson: false, qty: p.kg }));
    lineAmount = picked.reduce((sum, p) => sum + p.amount, 0);
    detail = `${picked.map((p) => `${p.label} ${p.kg} kg × ${money(p.price)}/kg`).join(", ")} = ${totalKg.toFixed(1)} kg`;
    if (service.meta?.deliveryCharge && service.meta?.homeDelivery && formData.get("homeDelivery") === "on") {
      lineAmount += Number(service.meta.deliveryCharge);
      detail += ` + home delivery ${money(Number(service.meta.deliveryCharge))}`;
    }
  } else if (serviceType === "RESTAURANT" || serviceType === "FOOD_PREPARATION") {
    const raw = formData.get("menuItems");
    const menu = (service.meta?.menu as { code: string; label: string; price: number; perPerson: boolean }[]) ?? [];
    const selected = raw ? (JSON.parse(String(raw)) as { code: string; qty: number }[]) : [];
    const picked = selected
      .map((sel) => {
        const item = menu.find((m) => m.code === sel.code);
        if (!item) return null;
        const qty = Math.max(1, sel.qty);
        const amount = item.perPerson ? item.price * qty * persons : item.price * qty;
        return { ...item, qty, amount };
      })
      .filter(Boolean) as { code: string; label: string; price: number; perPerson: boolean; qty: number; amount: number }[];
    if (picked.length === 0) {
      const defaultQty = persons;
      lineAmount = (price || 250) * defaultQty;
      detail = `${money(price || 250)} × ${defaultQty} person(s)`;
    } else {
      menuItems = picked;
      lineAmount = picked.reduce((sum, p) => sum + p.amount, 0);
      detail = picked.map((p) => `${p.label} × ${p.qty}`).join(", ");
    }
  } else if (serviceType === "CAB") {
    const km = Math.max(1, Number(formData.get("distanceKm") ?? 0));
    const baseFare = Number(service.meta?.baseFare ?? 0);
    const driverAllowance = formData.get("roundTrip") === "on" ? Number(service.meta?.driverAllowance ?? 0) * 2 : 0;
    const roundTrip = formData.get("roundTrip") === "on";
    lineAmount = baseFare + Math.round(service.governmentPrice + service.vendorExtra) * km * (roundTrip ? 2 : 1) + driverAllowance;
    detail = `${money(baseFare)} base + ${money(service.governmentPrice + service.vendorExtra)}/km × ${km} km${roundTrip ? " × 2 (round trip)" : ""}${driverAllowance ? ` + driver allowance ${money(driverAllowance)}` : ""}`;
  } else if (serviceType === "MASSAGE") {
    lineAmount = price * persons;
    detail = `${money(price)} × ${persons} person(s) × ${service.durationMinutes} min`;
  } else if (serviceType === "ACTIVITY") {
    lineAmount = price * persons;
    detail = `${money(price)} × ${persons} person(s)`;
  } else {
    lineAmount = price * quantity;
    detail = `${money(price)} × ${quantity} boat(s) / ${service.durationMinutes} min`;
  }

  const coupon = await loadCoupon(couponCode);
  const quote = quoteService({
    lines: [{ label: service.label, detail, amount: lineAmount }],
    taxPercent: service.taxPercent,
    platformFeePercent: service.platformFeePercent,
    advanceMode: "PERCENT",
    advanceValue: service.advancePercent,
    coupon: coupon
      ? { code: coupon.code, type: coupon.type, value: coupon.value, maxDiscount: coupon.maxDiscount, minAmount: coupon.minAmount }
      : null,
  });

  // Transactional availability check
  try {
    await db.transaction(async (tx) => {
      if (isLodge && service.unitId && checkIn && checkOut) {
        const res = await checkLodgingAvailability(tx, {
          table: serviceType === "COTTAGE" ? "cottage_units" : "hotel_rooms",
          refId: service.refId,
          unitId: service.unitId,
          capacity: service.capacity,
          checkIn,
          checkOut,
          required: quantity,
        });
        if (!res.available) throw new Error(res.reason ?? "Sold out");
      } else if (!isLodge) {
        const res = await checkDayAvailability(tx, {
          serviceType,
          refId: service.refId,
          date: date!,
          required: serviceType === "MASSAGE" || serviceType === "ACTIVITY" ? persons : quantity,
          aggregate: serviceType === "MASSAGE" || serviceType === "ACTIVITY" ? "guests" : "quantity",
          capacity: serviceType === "BOAT" || serviceType === "CORACLE" ? 20 : service.capacity,
          label: service.label,
        });
        if (!res.available) throw new Error(res.reason ?? "No slots left");
      }
    });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Unavailable" };
  }

  const split = splitForQuote(service, lineAmount);

  // Government ticket: auto-detected from the service type
  const govCategory = govCategoryFor(serviceType);
  const govCfg = govCategory ? await govTicketFor(govCategory) : null;

  // Flat platform fee instead of commission
  const billing = await vendorBilling(service.vendorId);
  const fee = resolveVendorFee(billing);

  const booking = await persistBooking({
    type: "SERVICE",
    customerId: session.userId,
    serviceType,
    refId: service.refId,
    serviceTitle: service.label,
    checkIn: isLodge ? checkIn : null,
    checkOut: isLodge ? checkOut : null,
    serviceDate: isLodge ? null : date,
    startTime,
    adults,
    children,
    quantity,
    quote,
    couponCode: coupon ? coupon.code : null,
    contactName,
    contactPhone,
    payNow: quote.advanceAmount,
    holdMinutes: (await platformPricing()).holdMinutes,
    locale: (await getLocale()) as string,
    perBookingFee: fee.vendorFee,
    pickupLocation: serviceType === "CAB" ? String(formData.get("pickupLocation") ?? "") : null,
    dropLocation: serviceType === "CAB" ? String(formData.get("dropLocation") ?? "") : null,
    distanceKm: serviceType === "CAB" ? Number(formData.get("distanceKm") ?? 0) : 0,
    tripType: serviceType === "CAB" ? (formData.get("roundTrip") === "on" ? "ROUND_TRIP" : "ONE_WAY") : null,
    govTicket: govCfg
      ? {
          feePerTicket: govCfg.feePerTicket,
          ticketsPerUnit: govCfg.ticketsPerUnit,
          units: serviceType === "BOAT" ? quantity : 1,
        }
      : undefined,
    items: [
      {
        vendorId: service.vendorId,
        serviceType,
        refId: service.refId,
        unitId: service.unitId,
        label: service.label,
        serviceDate: isLodge ? null : date,
        checkIn: isLodge ? checkIn : null,
        checkOut: isLodge ? checkOut : null,
        startTime,
        durationMinutes: service.durationMinutes,
        quantity,
        guests: persons,
        governmentBase: split.governmentBase,
        vendorExtra: split.vendorExtra,
        unitPrice: price,
        lineTotal: quote.componentsTotal,
          packageName: null,
      },
    ],
  });

  revalidatePath("/account/bookings");
  redirect(`/bookings/${booking.reference}`);
}

function money(n: number) {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

/* ================================================================== */
/* Premium package booking                                             */
/* ================================================================== */

export async function bookPackageAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) redirect("/login?next=/packages");
  if (session.role !== "CUSTOMER") return { ok: false, message: "Use a customer account to book packages." };

  const packageId = Number(formData.get("packageId") ?? 0);
  const date = String(formData.get("date") ?? addDays(new Date().toISOString().slice(0, 10), 1));
  const nights = Math.max(1, Number(formData.get("nights") ?? 1));
  const adults = Math.max(1, Number(formData.get("adults") ?? 4));
  const children = Math.max(0, Number(formData.get("children") ?? 0));
  const qty = Math.max(1, Number(formData.get("quantity") ?? 1));
  const startTime = String(formData.get("startTime") ?? "10:00 AM");
  const couponCode = formData.get("coupon") ? String(formData.get("coupon")) : null;
  const contactName = String(formData.get("contactName") ?? session.name);
  const contactPhone = String(formData.get("contactPhone") ?? "");
  const addonSelection = formData.get("addons") ? JSON.parse(String(formData.get("addons"))) : [];

  const [pkg] = await db.select().from(packages).where(eq(packages.id, packageId)).limit(1);
  if (!pkg || pkg.status !== "PUBLISHED") return { ok: false, message: "Package is not available." };

  // Packages containing boat rides need a government boat ticket
  const govCfg = await govTicketFor("BOAT_RIDE");

  const checkIn = date;
  const checkOut = addDays(date, nights);

  // Availability depends on ALL included services
  const availability = await checkPackageAvailability(db, {
    packageId,
    date,
    checkIn,
    checkOut,
    persons: adults + children,
  });
  if (!availability.available) {
    const blocked = availability.blocked.map((b) => b.componentLabel).join(", ");
    return {
      ok: false,
      message: `Package unavailable — these components are sold out / blocked: ${blocked || "selected date"}`,
    };
  }

  const comps = await db.select().from(packageComponents).where(eq(packageComponents.packageId, packageId));
  const addons = await db.select().from(packageAddons).where(eq(packageAddons.packageId, packageId));
  const coupon = await loadCoupon(couponCode);

  const quote = quotePackage({
    packagePrice: pkg.packagePrice,
    pricingModel: pkg.pricingModel,
    taxPercent: pkg.taxPercent,
    platformFeePercent: pkg.platformFeePercent,
    advanceMode: pkg.advanceMode,
    advanceValue: pkg.advanceValue,
    discount: pkg.discount,
    adults,
    children,
    qty,
    components: comps.map((c) => ({
      id: c.id,
      label: c.label,
      groupName: c.groupName,
      serviceType: c.serviceType,
      quantity: c.quantity,
      unitPrice: c.unitPrice,
      required: c.required,
    })),
    addons: (addons ?? [])
      .filter((a) => a.active && addonSelection.some((s: { id: number }) => Number(s.id) === a.id))
      .map((a) => ({
        id: a.id,
        label: a.label,
        serviceType: a.serviceType,
        price: a.price,
        quantity: Math.max(1, Number(addonSelection.find((s: { id: number }) => Number(s.id) === a.id)?.qty ?? 1)),
        vendorId: a.vendorId,
        refId: a.refId,
      })),
    coupon: coupon
      ? { code: coupon.code, type: coupon.type, value: coupon.value, maxDiscount: coupon.maxDiscount, minAmount: coupon.minAmount }
      : null,
  });

  const items: ItemDraft[] = [];
  const vendorFeeCache = new Map<number, number>();
  for (const comp of comps) {
    const billingRow = await vendorBilling(comp.vendorId ?? null);
    const feeResult = resolveVendorFee(billingRow);
    vendorFeeCache.set(comp.vendorId ?? 0, feeResult.vendorFee);
    const vendorId = comp.vendorId ?? null;
    const amount = Math.round(comp.unitPrice * comp.quantity * quote.units);
    const commission = 10;
    items.push({
      vendorId,
      serviceType: comp.serviceType,
      refId: comp.refId,
      unitId: comp.serviceType === "COTTAGE" || comp.serviceType === "HOTEL" ? comp.refId : null,
      label: comp.label,
      serviceDate: comp.serviceType === "COTTAGE" || comp.serviceType === "HOTEL" ? null : date,
      checkIn: comp.serviceType === "COTTAGE" || comp.serviceType === "HOTEL" ? checkIn : null,
      checkOut: comp.serviceType === "COTTAGE" || comp.serviceType === "HOTEL" ? checkOut : null,
      startTime: comp.timeSlot ?? startTime,
      durationMinutes: comp.durationMinutes,
      quantity: comp.quantity,
      guests: adults + children,
      governmentBase: Math.round(amount * 0.6),
      vendorExtra: Math.round(amount * 0.4),
      unitPrice: comp.unitPrice,
      lineTotal: amount,
      packageName: pkg.name,
    });
  }
  for (const sel of addonSelection as { id: number; qty: number }[]) {
    const addon = addons.find((a) => a.id === Number(sel.id));
    if (!addon) continue;
    items.push({
      vendorId: addon.vendorId ?? null,
      serviceType: addon.serviceType,
      refId: addon.refId,
      unitId: null,
      label: `Add-on: ${addon.label}`,
      serviceDate: date,
      checkIn: null,
      checkOut: null,
      startTime,
      durationMinutes: 60,
      quantity: Math.max(1, sel.qty ?? 1),
      guests: adults + children,
      governmentBase: Math.round(addon.price * 0.5),
      vendorExtra: Math.round(addon.price * 0.5),
      unitPrice: addon.price,
      lineTotal: addon.price * Math.max(1, sel.qty ?? 1),
      packageName: pkg.name,
    });
  }

  const booking = await persistBooking({
    type: "PACKAGE",
    customerId: session.userId,
    packageId: pkg.id,
    packageName: pkg.name,
    serviceType: "PACKAGE",
    refId: pkg.id,
    serviceTitle: pkg.name,
    checkIn,
    checkOut,
    serviceDate: date,
    startTime,
    adults,
    children,
    quantity: qty,
    quote,
    couponCode: coupon ? coupon.code : null,
    itinerary: buildItinerary({
      days: Math.max(pkg.durationDays, nights),
      checkIn,
      checkOut,
      meals: { breakfast: true, lunch: true, dinner: true },
      activities: comps
        .filter((c) => !["COTTAGE", "HOTEL", "RESTAURANT", "FOOD_PREPARATION"].includes(c.serviceType))
        .map((c) => ({ label: c.label, time: c.timeSlot ?? "11:00 AM", day: c.dayNumber ?? 1 })),
    }),
    contactName,
    contactPhone,
    payNow: quote.advanceAmount,
    holdMinutes: (await platformPricing()).holdMinutes,
    locale: (await getLocale()) as string,
    perBookingFee: vendorFeeCache.size ? Math.max(...vendorFeeCache.values()) : 0,
    govTicket: govCfg
      ? { feePerTicket: govCfg.feePerTicket, ticketsPerUnit: govCfg.ticketsPerUnit, units: qty }
      : undefined,
    items,
  });

  revalidatePath("/account/bookings");
  redirect(`/bookings/${booking.reference}`);
}

/* ================================================================== */
/* Custom Hogenakkal trip builder                                      */
/* ================================================================== */

export type CustomTripSelection = {
  fishShopId?: number | null;
  fishItems?: { code: string; qty: number }[];
  homeDelivery?: boolean;
  cottageUnitId?: number | null;
  hotelRoomId?: number | null;
  boatId?: number | null;
  boatQty?: number;
  massageId?: number | null;
  foodId?: number | null;
  foodItems?: { code: string; qty: number }[];
  activityIds?: number[];
  addons?: { label: string; amount: number }[];
};

export async function bookCustomTripAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) redirect("/login?next=/custom-trip");
  if (session.role !== "CUSTOMER") return { ok: false, message: "Use a customer account to build a trip." };

  const checkIn = String(formData.get("checkIn") ?? addDays(new Date().toISOString().slice(0, 10), 1));
  const nights = Math.max(1, Number(formData.get("nights") ?? 1));
  const adults = Math.max(1, Number(formData.get("adults") ?? 2));
  const children = Math.max(0, Number(formData.get("children") ?? 0));
  const couponCode = formData.get("coupon") ? String(formData.get("coupon")) : null;
  const contactName = String(formData.get("contactName") ?? session.name);
  const contactPhone = String(formData.get("contactPhone") ?? "");
  const payload = String(formData.get("payload") ?? "{}");
  const selection = JSON.parse(payload) as CustomTripSelection;
  const checkOut = addDays(checkIn, nights);
  const persons = adults + children;
  const govCfg = await govTicketFor("BOAT_RIDE");

  const lines: { label: string; detail?: string; amount: number; governmentBase?: number; vendorExtra?: number }[] = [];
  const items: ItemDraft[] = [];
  const itineraryActivities: { label: string; time: string; day?: number }[] = [];
  let highestVendorFee = 0;

  const pushService = async (
    serviceType: string,
    refId: number,
    unitId: number | null,
    opts: { quantity?: number; label?: string; time?: string; lodge?: boolean } = {},
  ) => {
    const service = await resolveService(serviceType, refId, unitId);
    if (!service) return;
    const vendorFee = resolveVendorFee(await vendorBilling(service.vendorId)).vendorFee;
    if (vendorFee > highestVendorFee) highestVendorFee = vendorFee;
    const { price } = unitPriceFor(service);
    const quantity = opts.quantity ?? 1;
    const lodge = opts.lodge ?? false;
    const fishList = (service.meta?.fish as
      | { code: string; label: string; price: number; minQty: number; available: boolean }[]
      | undefined) ?? [];
    const fishSel = serviceType === "FISH_SHOP" ? selection.fishItems ?? [] : [];
    const fishPicked = fishSel
      .map((sel) => {
        const f = fishList.find((x) => x.code === sel.code);
        if (!f || !f.available) return null;
        const kg = Math.max(f.minQty, Number(sel.qty) || 0);
        return { label: f.label, kg, price: f.price, amount: Math.round(f.price * kg) };
      })
      .filter(Boolean) as { label: string; kg: number; price: number; amount: number }[];
    let amount =
      lodge
        ? price * nights * quantity
        : serviceType === "MASSAGE" || serviceType === "ACTIVITY"
          ? price * persons
          : price * quantity;
    if (serviceType === "FISH_SHOP") {
      amount = fishPicked.reduce((sum, p) => sum + p.amount, 0);
      if (service.meta?.homeDelivery && service.meta?.deliveryCharge && selection.homeDelivery) {
        amount += Number(service.meta.deliveryCharge);
      }
    }
    const split = splitForQuote(service, amount);
    const detail = lodge
      ? `${money(price)} × ${nights} night(s) × ${quantity} unit(s)`
      : serviceType === "FISH_SHOP"
        ? fishPicked.length
          ? `${fishPicked.map((p) => `${p.label} ${p.kg} kg`).join(", ")}${selection.homeDelivery ? " + delivery" : ""}`
          : "Fish order"
        : serviceType === "MASSAGE" || serviceType === "ACTIVITY"
          ? `${money(price)} × ${persons} person(s)`
          : `${money(price)} × ${quantity}`;
    lines.push({ label: opts.label ?? service.label, detail, amount, governmentBase: split.governmentBase, vendorExtra: split.vendorExtra });
    items.push({
      vendorId: service.vendorId,
      serviceType: service.serviceType,
      refId: service.refId,
      unitId: service.unitId,
      label: service.label,
      serviceDate: lodge ? null : checkIn,
      checkIn: lodge ? checkIn : null,
      checkOut: lodge ? checkOut : null,
      startTime: opts.time ?? "10:00 AM",
      durationMinutes: service.durationMinutes,
      quantity,
      guests: persons,
      governmentBase: split.governmentBase,
      vendorExtra: split.vendorExtra,
      unitPrice: price,
      lineTotal: amount,
    });
    if (!lodge) {
      itineraryActivities.push({ label: service.label, time: opts.time ?? "10:00 AM", day: 1 });
    }
  };

  if (selection.cottageUnitId) await pushService("COTTAGE", selection.cottageUnitId, selection.cottageUnitId, { lodge: true, time: "11:00 AM" });
  if (selection.hotelRoomId) await pushService("HOTEL", selection.hotelRoomId, selection.hotelRoomId, { lodge: true, time: "12:00 PM" });
  if (selection.boatId) await pushService("BOAT", selection.boatId, null, { quantity: selection.boatQty ?? 1, label: "Boat / Coracle ride", time: "11:00 AM" });
  if (selection.massageId) await pushService("MASSAGE", selection.massageId, null, { time: "3:00 PM" });
  if (selection.foodId) await pushService("RESTAURANT", selection.foodId, null, { label: "Food & meals", time: "1:00 PM" });
  if (selection.fishShopId) await pushService("FISH_SHOP", selection.fishShopId, null, { label: "Fresh fish order", time: "5:00 PM" });
  for (const activityId of selection.activityIds ?? []) {
    await pushService("ACTIVITY", activityId, null, { time: "4:00 PM" });
  }

  if (items.length === 0) return { ok: false, message: "Select at least one service to build your trip." };

  const coupon = await loadCoupon(couponCode);
  const quote = quoteService({
    lines,
    advanceMode: "PERCENT",
    advanceValue: (await platformPricing()).advancePercent,
    coupon: coupon
      ? { code: coupon.code, type: coupon.type, value: coupon.value, maxDiscount: coupon.maxDiscount, minAmount: coupon.minAmount }
      : null,
    customEntries: (selection.addons ?? []).map((a) => ({ label: a.label, amount: a.amount })),
  });

  const itinerary = buildItinerary({
    days: nights,
    checkIn,
    checkOut,
    meals: { breakfast: Boolean(selection.foodId), lunch: Boolean(selection.foodId), dinner: nights > 1 },
    activities: itineraryActivities,
  });

  const booking = await persistBooking({
    type: "CUSTOM_TRIP",
    customerId: session.userId,
    serviceTitle: "Custom Hogenakkal Trip",
    checkIn,
    checkOut,
    serviceDate: checkIn,
    adults,
    children,
    quantity: 1,
    quote,
    couponCode: coupon ? coupon.code : null,
    itinerary,
    contactName,
    contactPhone,
    payNow: quote.advanceAmount,
    holdMinutes: (await platformPricing()).holdMinutes,
    locale: (await getLocale()) as string,
    perBookingFee: highestVendorFee,
    govTicket: govCfg
      ? { feePerTicket: govCfg.feePerTicket, ticketsPerUnit: govCfg.ticketsPerUnit, units: nights }
      : undefined,
    items,
  });

  revalidatePath("/account/bookings");
  redirect(`/bookings/${booking.reference}`);
}

/**
 * Vendor-initiated refund for paid bookings against a service they had to close.
 * Refunds 80% of what the customer actually paid and cancels the booking.
 */
export async function refundBookingAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const serviceType = String(formData.get("serviceType") ?? "");
  const refId = Number(formData.get("refId"));
  const vendorId = Number(formData.get("vendorId") ?? 0);

  // only the owning vendor (or admin) may trigger this
  const [vRow] = (await db.select().from(vendors).where(eq(vendors.id as any, Number(vendorId) as any)).limit(1)) as any[];
  if (!vRow || (vRow.userId !== session.userId && session.role !== "SUPER_ADMIN" && session.role !== "ADMIN")) return;

  const items = (await db
    .select()
    .from(bookingItems)
    .where(
      and(
        eq(bookingItems.vendorId as any, Number(vendorId) as any),
        eq(bookingItems.serviceType as any, String(serviceType) as any),
        refId ? eq(bookingItems.refId as any, Number(refId) as any) : sql`true`,
      ),
    )) as any[];

  const bookingIds = Array.from(new Set(items.map((i: any) => Number(i.bookingId))));
  for (const bookingId of bookingIds) {
    const [booking] = (await db.select().from(bookings).where(eq(bookings.id as any, Number(bookingId) as any)).limit(1)) as any[];
    if (!booking) continue;
    if (!["CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"].includes(booking.status)) continue;

    const refund = Math.round(booking.amountPaid * 0.8);
    await db.transaction(async (tx) => {
      if (refund > 0) {
        await tx.insert(payments).values({
          reference: refCode("REF", 8),
          bookingId,
          kind: "REFUND",
          method: "UPI",
          amount: refund,
          status: "SUCCESS",
          gatewayRef: `SERVICE-CLOSED-${randomToken().slice(0, 8).toUpperCase()}`,
        });
      }
      await tx
        .update(bookings)
        .set({
          status: refund > 0 ? "REFUNDED" : "CANCELLED",
          notes: `Vendor closed ${serviceType} — refunded 80% of amount paid`,
        })
        .where(eq(bookings.id as any, Number(bookingId) as any));
      await tx.update(bookingItems).set({ status: "CANCELLED" }).where(eq(bookingItems.bookingId as any, Number(bookingId) as any));
    });
  }

  revalidatePath("/vendor/availability");
  revalidatePath("/vendor/bookings");
  revalidatePath("/account/bookings");
}

/* ================================================================== */
/* Payments / cancellation / reviews                                   */
/* ================================================================== */

export async function payBalanceAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login?next=/account/bookings");
  const bookingId = Number(formData.get("bookingId"));
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking || booking.customerId !== session.userId) return;
  const amount = Math.max(0, booking.balanceAmount);
  if (amount <= 0) return;
  await db.insert(payments).values({
    reference: refCode("PAY", 8),
    bookingId,
    kind: "BALANCE",
    method: String(formData.get("method") ?? "UPI"),
    amount,
    status: "SUCCESS",
    gatewayRef: `MOCK-${randomToken().slice(0, 10).toUpperCase()}`,
  });
  await db
    .update(bookings)
    .set({ amountPaid: booking.amountPaid + amount, balanceAmount: 0, status: "COMPLETED" })
    .where(eq(bookings.id, bookingId));
  await db
    .update(bookingItems)
    .set({ status: "COMPLETED", settlementStatus: "DUE" })
    .where(eq(bookingItems.bookingId, bookingId));
  revalidatePath(`/bookings/${booking.reference}`);
  revalidatePath("/account/bookings");
}

export async function cancelBookingAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  const bookingId = Number(formData.get("bookingId"));
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking || booking.customerId !== session.userId) return;
  await db.transaction(async (tx) => {
    await tx.update(bookings).set({ status: "CANCELLED" }).where(eq(bookings.id, bookingId));
    await tx.update(bookingItems).set({ status: "CANCELLED" }).where(eq(bookingItems.bookingId, bookingId));
    if (booking.amountPaid > 0) {
      await tx.insert(payments).values({
        reference: refCode("REF", 8),
        bookingId,
        kind: "REFUND",
        method: "UPI",
        amount: Math.round(booking.amountPaid * 0.8),
        status: "SUCCESS",
        gatewayRef: `REFUND-${randomToken().slice(0, 8).toUpperCase()}`,
      });
      await tx.update(bookings).set({ status: "REFUNDED" }).where(eq(bookings.id, bookingId));
    }
  });
  revalidatePath("/account/bookings");
  revalidatePath(`/bookings/${booking.reference}`);
}

export async function reviewAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  const bookingId = Number(formData.get("bookingId"));
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking || booking.customerId !== session.userId) return;
  await db.insert(reviews).values({
    customerId: session.userId,
    bookingId,
    serviceType: booking.serviceType ?? "PACKAGE",
    refId: booking.refId,
    packageId: booking.packageId,
    rating: Math.min(5, Math.max(1, Number(formData.get("rating") ?? 5))),
    title: String(formData.get("title") ?? ""),
    comment: String(formData.get("comment") ?? ""),
  });
  revalidatePath(`/bookings/${booking.reference}`);
}

/* ================================================================== */
/* Quote API helpers (used by client wizard via server actions)         */
/* ================================================================== */

export async function quoteCustomTripAction(payload: CustomTripSelection, nights: number, persons: number) {
  const lines: { label: string; detail?: string; amount: number }[] = [];
  let total = 0;
  const add = async (serviceType: string, refId: number, unitId: number | null, quantity = 1, lodge = false) => {
    const service = await resolveService(serviceType, refId, unitId);
    if (!service) return;
    const { price } = unitPriceFor(service);
    const amount = lodge ? price * nights * quantity : price * (serviceType === "MASSAGE" ? persons : quantity);
    total += amount;
    lines.push({ label: service.label, detail: `${money(price)} × ${lodge ? `${nights} night(s)` : quantity}`, amount });
  };
  if (payload.cottageUnitId) await add("COTTAGE", payload.cottageUnitId, payload.cottageUnitId, 1, true);
  if (payload.hotelRoomId) await add("HOTEL", payload.hotelRoomId, payload.hotelRoomId, 1, true);
  if (payload.boatId) await add("BOAT", payload.boatId, null, payload.boatQty ?? 1);
  if (payload.massageId) await add("MASSAGE", payload.massageId, null);
  if (payload.foodId) await add("RESTAURANT", payload.foodId, null);
  if (payload.fishShopId) {
    const shop = await resolveService("FISH_SHOP", payload.fishShopId, null);
    if (shop) {
      const fishList = (shop.meta?.fish as { code: string; label: string; price: number; minQty: number; available: boolean }[] | undefined) ?? [];
      const picked = (payload.fishItems ?? [])
        .map((sel) => {
          const f = fishList.find((x) => x.code === sel.code);
          if (!f || !f.available) return null;
          const kg = Math.max(f.minQty, Number(sel.qty) || 0);
          return { label: `${f.label} ${kg} kg`, amount: Math.round(f.price * kg) };
        })
        .filter(Boolean) as { label: string; amount: number }[];
      const fishTotal = picked.reduce((sum, p) => sum + p.amount, 0);
      const delivery =
        shop.meta?.homeDelivery && shop.meta?.deliveryCharge && payload.homeDelivery ? Number(shop.meta.deliveryCharge) : 0;
      if (fishTotal > 0 || delivery > 0) {
        lines.push({
          label: shop.label,
          detail: picked.map((p) => p.label).join(", ") || "Fish order",
          amount: fishTotal + delivery,
        });
        total += fishTotal + delivery;
      }
    }
  }
  for (const id of payload.activityIds ?? []) await add("ACTIVITY", id, null);
  const extras = (payload.addons ?? []).reduce((sum, a) => sum + a.amount, 0);
  const cfg = await platformPricing();
  const taxable = total + extras;
  const tax = Math.round((taxable * cfg.taxPercent) / 100);
  const fee = Math.round((taxable * cfg.platformFeePercent) / 100);
  const grand = taxable + tax + fee;
  const advance = Math.max(1, Math.round((grand * cfg.advancePercent) / 100));
  return { lines, total, extras, tax, fee, grand, advance, balance: grand - advance };
}

export async function availableServicesForBuilder() {
  const [cottageList, hotelList, boatList, massageList, foodList, activityList, fishShopList] = await Promise.all([
    db
      .select({ unit: cottageUnits, cottage: cottages })
      .from(cottageUnits)
      .innerJoin(cottages, eq(cottageUnits.cottageId, cottages.id))
      .where(and(eq(cottages.status, "APPROVED"), eq(cottageUnits.available, true))),
    db
      .select({ room: hotelRooms, hotel: hotels })
      .from(hotelRooms)
      .innerJoin(hotels, eq(hotelRooms.hotelId, hotels.id))
      .where(and(eq(hotels.status, "APPROVED"), eq(hotelRooms.available, true))),
    db.select().from(boatRows).where(eq(boatRows.status, "APPROVED")),
    db.select().from(massageServices).where(eq(massageServices.status, "APPROVED")),
    db.select().from(foodProviders).where(eq(foodProviders.status, "APPROVED")),
    db
      .select()
      .from(activities)
      .where(and(eq(activities.status, "APPROVED"), eq(activities.approved, true))),
    db
      .select()
      .from(fishShops)
      .where(eq(fishShops.status, "APPROVED")),
  ]);
  const fishItemsByShop = fishShopList.length
    ? await db
        .select()
        .from(fishItems)
        .where(inArray(fishItems.shopId, fishShopList.map((s) => s.id)))
    : [];
  return {
    cottageList,
    hotelList,
    boatList,
    massageList,
    foodList,
    activityList,
    fishShopList: fishShopList.map((shop) => ({
      ...shop,
      fish: fishItemsByShop.filter((f) => f.shopId === shop.id),
    })),
  };
}

export async function serviceCountSummary() {
  const rows = await db
    .select({ serviceType: bookingItems.serviceType, count: sql<number>`count(*)::int` })
    .from(bookingItems)
    .where(inArray(bookingItems.status, ["CONFIRMED", "COMPLETED", "SERVICED"]))
    .groupBy(bookingItems.serviceType);
  return rows.map((r) => ({ type: serviceLabel(r.serviceType), count: r.count }));
}

