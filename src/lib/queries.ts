import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  cabProviders,
  cabVehicles,
  bookingItems,
  bookings,
  boats as boatList,
  foodProviders,
  hotelRooms,
  hotels,
  massageServices,
  packageAddons,
  packageComponents,
  packageTiers,
  packages,
  payments,
  reviews,
  servicePricing,
  settlements,
  users,
  vendors,
  cottages,
  cottageUnits,
  coupons,

  fishItems,
  fishShops,
} from "@/db/schema";

export const APPROVED = "APPROVED";

export async function listPackages(onlyPublished = true) {
  const rows = await db
    .select()
    .from(packages)
    .where(onlyPublished ? inArray(packages.status, ["PUBLISHED"]) : sql`true`)
    .orderBy(desc(packages.packagePrice));
  return rows;
}

export async function getPackageBySlug(slug: string) {
  const [pkg] = await db.select().from(packages).where(eq(packages.slug, slug)).limit(1);
  if (!pkg) return null;
  const [components, addons, tier, pkgReviews] = await Promise.all([
    db.select().from(packageComponents).where(eq(packageComponents.packageId, pkg.id)).orderBy(packageComponents.sortOrder),
    db.select().from(packageAddons).where(eq(packageAddons.packageId, pkg.id)).orderBy(packageAddons.sortOrder),
    pkg.tierId ? db.select().from(packageTiers).where(eq(packageTiers.id, pkg.tierId)).limit(1) : Promise.resolve([]),
    db.select().from(reviews).where(eq(reviews.packageId, pkg.id)).limit(5),
  ]);
  return { pkg, components, addons, tier: tier[0] ?? null, reviews: pkgReviews };
}

export async function getPackageById(id: number) {
  const [pkg] = await db.select().from(packages).where(eq(packages.id, id)).limit(1);
  if (!pkg) return null;
  const [components, addons] = await Promise.all([
    db.select().from(packageComponents).where(eq(packageComponents.packageId, id)).orderBy(packageComponents.sortOrder),
    db.select().from(packageAddons).where(eq(packageAddons.packageId, id)).orderBy(packageAddons.sortOrder),
  ]);
  return { pkg, components, addons };
}

export async function listTiers() {
  return db.select().from(packageTiers).orderBy(packageTiers.sortOrder);
}

/** Cottage list with unit summary, approved only for customers. */
export async function listCottages(
  opts: { approvedOnly?: boolean; vendorId?: number; includeUnavailable?: boolean } = {},
) {
  const conditions = [];
  if (opts.approvedOnly) conditions.push(eq(cottages.status, APPROVED));
  if (opts.approvedOnly && !opts.vendorId && !opts.includeUnavailable) {
    conditions.push(eq(cottages.adminUnavailable, false));
  }
  if (opts.vendorId) conditions.push(eq(cottages.vendorId, opts.vendorId));
  const rows = await db
    .select()
    .from(cottages)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(cottages.id));
  const units = rows.length
    ? await db
        .select()
        .from(cottageUnits)
        .where(inArray(cottageUnits.cottageId, rows.map((r) => r.id)))
    : [];
  return rows.map((cottage) => ({
    ...cottage,
    units: units.filter((u) => u.cottageId === cottage.id),
    minPrice: units.filter((u) => u.cottageId === cottage.id).reduce((min, u) => Math.min(min, u.price || Infinity), Infinity),
  }));
}

export async function getCottage(id: number) {
  const [cottage] = await db.select().from(cottages).where(eq(cottages.id, id)).limit(1);
  if (!cottage) return null;
  const units = await db.select().from(cottageUnits).where(eq(cottageUnits.cottageId, id));
  const [vendor] = cottage.vendorId ? await db.select().from(vendors).where(eq(vendors.id, cottage.vendorId)).limit(1) : [];
  return { cottage, units, vendor: vendor ?? null };
}

export async function listHotels(opts: { approvedOnly?: boolean; vendorId?: number } = {}) {
  const conditions = [];
  if (opts.approvedOnly) conditions.push(eq(hotels.status, APPROVED));
  if (opts.vendorId) conditions.push(eq(hotels.vendorId, opts.vendorId));
  const rows = await db
    .select()
    .from(hotels)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(hotels.id));
  const rooms = rows.length ? await db.select().from(hotelRooms).where(inArray(hotelRooms.hotelId, rows.map((r) => r.id))) : [];
  return rows.map((hotel) => ({
    ...hotel,
    rooms: rooms.filter((r) => r.hotelId === hotel.id),
    minPrice: rooms.filter((r) => r.hotelId === hotel.id).reduce((min, r) => Math.min(min, r.price || Infinity), Infinity),
  }));
}

export async function getHotel(id: number) {
  const [hotel] = await db.select().from(hotels).where(eq(hotels.id, id)).limit(1);
  if (!hotel) return null;
  const rooms = await db.select().from(hotelRooms).where(eq(hotelRooms.hotelId, id));
  return { hotel, rooms };
}

export async function listBoats(
  opts: { serviceType?: string; approvedOnly?: boolean; vendorId?: number; boatType?: string } = {},
) {
  const conditions = [];
  if (opts.serviceType) conditions.push(eq(boatList.serviceType, opts.serviceType));
  if (opts.boatType) conditions.push(eq(boatList.boatType, opts.boatType));
  if (opts.approvedOnly) conditions.push(eq(boatList.status, APPROVED));
  if (opts.vendorId) conditions.push(eq(boatList.vendorId, opts.vendorId));
  return db
    .select()
    .from(boatList)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(boatList.id));
}

export async function listMassage(opts: { approvedOnly?: boolean; vendorId?: number } = {}) {
  const conditions = [];
  if (opts.approvedOnly) conditions.push(eq(massageServices.status, APPROVED));
  if (opts.vendorId) conditions.push(eq(massageServices.vendorId, opts.vendorId));
  return db
    .select()
    .from(massageServices)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(massageServices.id));
}

export async function listFood(opts: { serviceType?: string; approvedOnly?: boolean; vendorId?: number } = {}) {
  const conditions = [];
  if (opts.serviceType) conditions.push(eq(foodProviders.serviceType, opts.serviceType));
  if (opts.approvedOnly) conditions.push(eq(foodProviders.status, APPROVED));
  if (opts.vendorId) conditions.push(eq(foodProviders.vendorId, opts.vendorId));
  return db
    .select()
    .from(foodProviders)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(foodProviders.id));
}

export async function listActivities(
  opts: { approvedOnly?: boolean; vendorId?: number; includeUnavailable?: boolean } = {},
) {
  const conditions = [];
  if (opts.approvedOnly) conditions.push(and(eq(activities.status, APPROVED), eq(activities.approved, true))!);
  // Vendors/admin can see their own switched-off activities; customers cannot.
  if (!opts.vendorId && !opts.includeUnavailable) {
    conditions.push(eq(activities.temporarilyUnavailable, false));
    conditions.push(eq(activities.adminUnavailable, false));
  }
  if (opts.vendorId) conditions.push(eq(activities.vendorId, opts.vendorId));
  return db
    .select()
    .from(activities)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(activities.id));
}

export async function listFishShops(
  opts: { approvedOnly?: boolean; vendorId?: number } = {},
) {
  const conditions = [];
  if (opts.approvedOnly) conditions.push(eq(fishShops.status, APPROVED));
  if (opts.vendorId) conditions.push(eq(fishShops.vendorId, opts.vendorId));
  const shops = await db
    .select()
    .from(fishShops)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(fishShops.id));
  if (shops.length === 0) return [];
  const items = await db
    .select()
    .from(fishItems)
    .where(inArray(fishItems.shopId, shops.map((s) => s.id)))
    .orderBy(fishItems.id);
  return shops.map((shop) => ({
    ...shop,
    fish: items.filter((f) => f.shopId === shop.id),
    minFishPrice: items
      .filter((f) => f.shopId === shop.id && f.available)
      .reduce((min, f) => Math.min(min, f.governmentPrice + f.vendorExtra || Infinity), Infinity),
  }));
}

export async function getFishShop(id: number) {
  const [shop] = await db.select().from(fishShops).where(eq(fishShops.id, id)).limit(1);
  if (!shop) return null;
  const fish = await db.select().from(fishItems).where(eq(fishItems.shopId, id)).orderBy(fishItems.id);
  const [vendor] = await db.select().from(vendors).where(eq(vendors.id, shop.vendorId)).limit(1);
  return { shop, fish, vendor: vendor ?? null };
}

export async function listCabProviders(opts: { approvedOnly?: boolean; vendorId?: number } = {}) {
  const conditions = [];
  if (opts.approvedOnly) conditions.push(eq(cabProviders.status, APPROVED));
  if (opts.vendorId) conditions.push(eq(cabProviders.vendorId, opts.vendorId));
  const providers = await db
    .select()
    .from(cabProviders)
    .where(conditions.length ? and(...conditions) : sql`true`)
    .orderBy(desc(cabProviders.id));
  if (providers.length === 0) return [];
  const vehicles = await db
    .select()
    .from(cabVehicles)
    .where(inArray(cabVehicles.providerId, providers.map((p) => p.id)))
    .orderBy(cabVehicles.id);
  return providers.map((provider) => ({
    ...provider,
    vehicles: vehicles.filter((v) => v.providerId === provider.id),
    minFare: vehicles
      .filter((v) => v.providerId === provider.id && v.available && !v.temporarilyUnavailable)
      .reduce((min, v) => Math.min(min, v.baseFare || Infinity), Infinity),
  }));
}

export async function getCabProvider(id: number) {
  const [provider] = await db.select().from(cabProviders).where(eq(cabProviders.id, id)).limit(1);
  if (!provider) return null;
  const vehicles = await db
    .select()
    .from(cabVehicles)
    .where(eq(cabVehicles.providerId, id))
    .orderBy(cabVehicles.id);
  const [vendor] = await db.select().from(vendors).where(eq(vendors.id, provider.vendorId)).limit(1);
  return { provider, vehicles, vendor: vendor ?? null };
}

/** Effective commission % for an activity (per-activity overrides the global default). */
export async function activityCommissionMap() {
  const rows = await db.select({ id: activities.id, pct: activities.commissionPercent }).from(activities);
  return new Map(rows.map((r) => [r.id, r.pct]));
}

export async function pricingRows() {
  return db.select().from(servicePricing).orderBy(servicePricing.serviceType);
}

export async function platformStats() {
  const [bookingAgg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${bookings.amountPaid}), 0)::int`,
      gross: sql<number>`coalesce(sum(${bookings.totalAmount}), 0)::int`,
      advance: sql<number>`coalesce(sum(${bookings.advanceAmount}), 0)::int`,
      balance: sql<number>`coalesce(sum(${bookings.balanceAmount}), 0)::int`,
    })
    .from(bookings);
  const [vendorAgg] = await db.select({ count: sql<number>`count(*)::int` }).from(vendors);
  const [pendingVendors] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(vendors)
    .where(inArray(vendors.status, ["PENDING", "UNDER_REVIEW"]));
  const [pendingCottages] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(cottages)
    .where(inArray(cottages.status, ["PENDING", "UNDER_REVIEW"]));
  const [pkgCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(packages)
    .where(eq(packages.status, "PUBLISHED"));
  const [commission] = await db
    .select({
      fees: sql<number>`coalesce(sum(${bookingItems.feeAmount}), 0)::int`,
      gov: sql<number>`coalesce(sum(${bookingItems.governmentBaseAmount}), 0)::int`,
      extra: sql<number>`coalesce(sum(${bookingItems.vendorExtraAmount}), 0)::int`,
    })
    .from(bookingItems);
  return {
    bookings: bookingAgg?.count ?? 0,
    collected: bookingAgg?.revenue ?? 0,
    gross: bookingAgg?.gross ?? 0,
    advance: bookingAgg?.advance ?? 0,
    balance: bookingAgg?.balance ?? 0,
    vendors: vendorAgg?.count ?? 0,
    pendingVendors: pendingVendors?.count ?? 0,
    pendingCottages: pendingCottages?.count ?? 0,
    packages: pkgCount?.count ?? 0,
    commission: commission?.fees ?? 0,
    government: commission?.gov ?? 0,
    vendorExtra: commission?.extra ?? 0,
  };
}

export async function listBookingsForCustomer(customerId: number) {
  return db.select().from(bookings).where(eq(bookings.customerId, customerId)).orderBy(desc(bookings.id));
}

export async function getBookingByReference(reference: string) {
  const [booking] = await db.select().from(bookings).where(eq(bookings.reference, reference)).limit(1);
  if (!booking) return null;
  const [items, pays, customer] = await Promise.all([
    db.select().from(bookingItems).where(eq(bookingItems.bookingId, booking.id)),
    db.select().from(payments).where(eq(payments.bookingId, booking.id)),
    db.select().from(users).where(eq(users.id, booking.customerId)).limit(1),
  ]);
  return { booking, items, payments: pays, customer: customer[0] ?? null };
}

export async function vendorBookings(vendorId: number) {
  return db
    .select({
      item: bookingItems,
      bookingReference: bookings.reference,
      type: bookings.type,
      adults: bookings.adults,
      children: bookings.children,
    })
    .from(bookingItems)
    .innerJoin(bookings, eq(bookingItems.bookingId, bookings.id))
    .where(eq(bookingItems.vendorId, vendorId))
    .orderBy(desc(bookingItems.id));
}

export async function listVendors() {
  return db.select().from(vendors).orderBy(desc(vendors.id));
}

export async function listAllBookings() {
  return db.select().from(bookings).orderBy(desc(bookings.id));
}

export async function listPayments() {
  return db
    .select({ payment: payments, reference: bookings.reference, customer: users.name })
    .from(payments)
    .innerJoin(bookings, eq(payments.bookingId, bookings.id))
    .innerJoin(users, eq(bookings.customerId, users.id))
    .orderBy(desc(payments.id));
}

export async function listSettlements() {
  return db
    .select({ settlement: settlements, vendorName: vendors.businessName })
    .from(settlements)
    .innerJoin(vendors, eq(settlements.vendorId, vendors.id))
    .orderBy(desc(settlements.id));
}

export async function listCoupons() {
  return db.select().from(coupons).orderBy(desc(coupons.id));
}

/** Aggregated admin report numbers used by /admin/reports. */
export async function reportData() {
  const byType = await db
    .select({
      serviceType: bookingItems.serviceType,
      count: sql<number>`count(*)::int`,
      gross: sql<number>`coalesce(sum(${bookingItems.lineTotal}), 0)::int`,
      government: sql<number>`coalesce(sum(${bookingItems.governmentBaseAmount}), 0)::int`,
      extra: sql<number>`coalesce(sum(${bookingItems.vendorExtraAmount}), 0)::int`,
      fees: sql<number>`coalesce(sum(${bookingItems.feeAmount}), 0)::int`,
      settlement: sql<number>`coalesce(sum(${bookingItems.settlementAmount}), 0)::int`,
    })
    .from(bookingItems)
    .groupBy(bookingItems.serviceType);

  const byVendor = await db
    .select({
      vendorId: bookingItems.vendorId,
      vendorName: vendors.businessName,
      count: sql<number>`count(*)::int`,
      gross: sql<number>`coalesce(sum(${bookingItems.lineTotal}), 0)::int`,
      fees: sql<number>`coalesce(sum(${bookingItems.feeAmount}), 0)::int`,
      settlement: sql<number>`coalesce(sum(${bookingItems.settlementAmount}), 0)::int`,
    })
    .from(bookingItems)
    .innerJoin(vendors, eq(bookingItems.vendorId, vendors.id))
    .groupBy(bookingItems.vendorId, vendors.businessName);

  const byStatus = await db
    .select({ status: bookings.status, count: sql<number>`count(*)::int`, amount: sql<number>`coalesce(sum(${bookings.totalAmount}),0)::int` })
    .from(bookings)
    .groupBy(bookings.status);

  const packageSales = await db
    .select({
      packageName: bookings.packageName,
      count: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(${bookings.amountPaid}),0)::int`,
      discount: sql<number>`coalesce(sum(${bookings.discount}),0)::int`,
    })
    .from(bookings)
    .where(eq(bookings.type, "PACKAGE"))
    .groupBy(bookings.packageName);

  const occupancy = await db
    .select({
      serviceType: bookingItems.serviceType,
      nights: sql<number>`coalesce(sum(greatest(0, (${bookingItems.checkOut}::date - ${bookingItems.checkIn}::date))), 0)::int`,
    })
    .from(bookingItems)
    .where(inArray(bookingItems.serviceType, ["COTTAGE", "HOTEL"]))
    .groupBy(bookingItems.serviceType);

  return { byType, byVendor, byStatus, packageSales, occupancy };
}
