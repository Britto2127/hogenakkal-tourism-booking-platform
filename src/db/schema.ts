import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Shared literal types                                                */
/* ------------------------------------------------------------------ */

export const ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "HOTEL_VENDOR",
  "COTTAGE_VENDOR",
  "BOAT_OPERATOR",
  "MASSAGE_PROVIDER",
  "FOOD_PROVIDER",
  "RESTAURANT_VENDOR",
  "FISH_SHOP_VENDOR",
  "CAB_VENDOR",
  "CUSTOMER",
] as const;
export type Role = (typeof ROLES)[number];

export const SERVICE_TYPES = [
  "HOTEL",
  "COTTAGE",
  "BOAT",
  "CORACLE",
  "MASSAGE",
  "FOOD_PREPARATION",
  "RESTAURANT",
  "FISH_SHOP",
  "ACTIVITY",
  "CAB",
] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const VENDOR_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
  "TEMPORARILY_UNAVAILABLE",
] as const;
export type VendorStatus = (typeof VENDOR_STATUSES)[number];

export const PACKAGE_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "PUBLISHED",
  "PAUSED",
  "EXPIRED",
  "ARCHIVED",
] as const;
export type PackageStatus = (typeof PACKAGE_STATUSES)[number];

export const PRICING_MODELS = [
  "FIXED",
  "PER_PERSON",
  "PER_COUPLE",
  "PER_FAMILY",
  "PER_GROUP",
] as const;
export type PricingModel = (typeof PRICING_MODELS)[number];

export const ADVANCE_MODES = ["FIXED", "PERCENT", "FULL"] as const;
export type AdvanceMode = (typeof ADVANCE_MODES)[number];

export const BOOKING_TYPES = ["SERVICE", "PACKAGE", "CUSTOM_TRIP"] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export const BOOKING_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const ITEM_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "SERVICED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("CUSTOMER"),
    status: text("status").notNull().default("ACTIVE"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email)],
);

export const vendors = pgTable(
  "vendors",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id),
    businessName: text("business_name").notNull(),
    ownerName: text("owner_name").notNull(),
    mobile: text("mobile").notNull(),
    email: text("email").notNull(),
    serviceType: text("service_type").notNull(),
    address: text("address"),
    mapsUrl: text("maps_url"),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    videos: jsonb("videos").$type<string[]>().notNull().default([]),
    documents: jsonb("documents").$type<{ label: string; url: string }[]>().notNull().default([]),
    idProof: jsonb("id_proof").$type<{ label: string; url: string }[]>().notNull().default([]),
    bank: jsonb("bank")
      .$type<{ accountName?: string; accountNumber?: string; ifsc?: string; bank?: string }>()
      .notNull()
      .default({}),
    status: text("status").notNull().default("PENDING"),
    reviewNotes: text("review_notes"),
    /** Billing model: per-booking fee or monthly premium subscription */
    billingModel: text("billing_model").notNull().default("PER_BOOKING"),
    subscriptionStatus: text("subscription_status").notNull().default("INACTIVE"),
    subscriptionPlan: text("subscription_plan"),
    subscriptionStartedAt: timestamp("subscription_started_at", { withTimezone: true }),
    subscriptionExpiresAt: timestamp("subscription_expires_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("vendors_service_idx").on(t.serviceType)],
);

/* ------------------------------------------------------------------ */
/* Admin price engine                                                  */
/* ------------------------------------------------------------------ */

export const servicePricing = pgTable(
  "service_pricing",
  {
    id: serial("id").primaryKey(),
    serviceType: text("service_type").notNull(),
    label: text("label").notNull(),
    unit: text("unit").notNull().default("per booking"),
    /** Government / regulated base price – cannot be silently replaced by vendor */
    governmentPrice: integer("government_price").notNull().default(0),
    /** Maximum approved vendor extra on top of the government price */
    maxVendorExtra: integer("max_vendor_extra").notNull().default(0),
    capacity: integer("capacity").notNull().default(1),
    taxPercent: doublePrecision("tax_percent").notNull().default(5),
    platformFeePercent: doublePrecision("platform_fee_percent").notNull().default(5),
    advancePercent: doublePrecision("advance_percent").notNull().default(30),
    vendorCanAddExtra: boolean("vendor_can_add_extra").notNull().default(true),
    active: boolean("active").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("service_pricing_type_uq").on(t.serviceType)],
);

export const settings = pgTable(
  "settings",
  {
    key: text("key").primaryKey(),
    value: jsonb("value").$type<Record<string, unknown>>().notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

/* ------------------------------------------------------------------ */
/* Packages                                                            */
/* ------------------------------------------------------------------ */

export const packageTiers = pgTable("package_tiers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const packages = pgTable(
  "packages",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    shortDescription: text("short_description"),
    fullDescription: text("full_description"),
    coverImage: text("cover_image"),
    gallery: jsonb("gallery").$type<string[]>().notNull().default([]),
    tierId: integer("tier_id").references(() => packageTiers.id),
    tierName: text("tier_name").notNull().default("Premium"),
    category: text("category").notNull().default("Premium"),
    durationDays: integer("duration_days").notNull().default(1),
    durationNights: integer("duration_nights").notNull().default(1),
    maxAdults: integer("max_adults").notNull().default(4),
    maxChildren: integer("max_children").notNull().default(0),
    pricingModel: text("pricing_model").notNull().default("FIXED"),
    componentsValue: integer("components_value").notNull().default(0),
    packagePrice: integer("package_price").notNull().default(0),
    discount: integer("discount").notNull().default(0),
    taxPercent: doublePrecision("tax_percent").notNull().default(5),
    platformFeePercent: doublePrecision("platform_fee_percent").notNull().default(3),
    advanceMode: text("advance_mode").notNull().default("PERCENT"),
    advanceValue: doublePrecision("advance_value").notNull().default(30),
    cancellationPolicy: text("cancellation_policy"),
    terms: text("terms"),
    customizable: boolean("customizable").notNull().default(true),
    features: jsonb("features").$type<{ label: string; value: string }[]>().notNull().default([]),
    includes: jsonb("includes").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("DRAFT"),
    blockedDates: jsonb("blocked_dates").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("packages_slug_uq").on(t.slug)],
);

export const packageComponents = pgTable(
  "package_components",
  {
    id: serial("id").primaryKey(),
    packageId: integer("package_id").notNull(),
    serviceType: text("service_type").notNull(),
    refId: integer("ref_id"),
    vendorId: integer("vendor_id"),
    label: text("label").notNull(),
    groupName: text("group_name").notNull().default("Activities"),
    quantity: integer("quantity").notNull().default(1),
    durationMinutes: integer("duration_minutes").notNull().default(0),
    dayNumber: integer("day_number").notNull().default(1),
    timeSlot: text("time_slot"),
    unitPrice: integer("unit_price").notNull().default(0),
    unitPriceModel: text("unit_price_model").notNull().default("PER_BOOKING"),
    required: boolean("required").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("pkg_comp_pkg_idx").on(t.packageId)],
);

export const packageAddons = pgTable(
  "package_addons",
  {
    id: serial("id").primaryKey(),
    packageId: integer("package_id").notNull(),
    serviceType: text("service_type").notNull(),
    refId: integer("ref_id"),
    vendorId: integer("vendor_id"),
    label: text("label").notNull(),
    price: integer("price").notNull().default(0),
    priceModel: text("price_model").notNull().default("PER_BOOKING"),
    maxQuantity: integer("max_quantity").notNull().default(5),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("pkg_addon_pkg_idx").on(t.packageId)],
);

/* ------------------------------------------------------------------ */
/* Vendor supplied inventory                                           */
/* ------------------------------------------------------------------ */

export const cottages = pgTable(
  "cottages",
  {
    id: serial("id").primaryKey(),
    vendorId: integer("vendor_id").notNull(),
    name: text("name").notNull(),
    ownerName: text("owner_name"),
    mobile: text("mobile"),
    email: text("email"),
    address: text("address"),
    mapsUrl: text("maps_url"),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    videos: jsonb("videos").$type<string[]>().notNull().default([]),
    cottageCount: integer("cottage_count").notNull().default(1),
    cottageType: text("cottage_type").notNull().default("Independent"),
    acType: text("ac_type").notNull().default("AC"),
    maxGuests: integer("max_guests").notNull().default(4),
    bedConfig: text("bed_config"),
    amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
    parking: text("parking"),
    kitchen: text("kitchen"),
    bathroom: text("bathroom"),
    checkInTime: text("check_in_time").notNull().default("12:00 PM"),
    checkOutTime: text("check_out_time").notNull().default("11:00 AM"),
    governmentPrice: integer("government_price").notNull().default(0),
    vendorExtra: integer("vendor_extra").notNull().default(0),
    description: text("description"),
    status: text("status").notNull().default("PENDING"),
    reviewNotes: text("review_notes"),
    adminUnavailable: boolean("admin_unavailable").notNull().default(false),
    adminNote: text("admin_note"),
    adminNoteAt: timestamp("admin_note_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cottages_vendor_idx").on(t.vendorId)],
);

export const cottageUnits = pgTable(
  "cottage_units",
  {
    id: serial("id").primaryKey(),
    cottageId: integer("cottage_id").notNull(),
    unitNumber: text("unit_number").notNull(),
    capacity: integer("capacity").notNull().default(4),
    price: integer("price").notNull().default(0),
    governmentPrice: integer("government_price").notNull().default(0),
    vendorExtra: integer("vendor_extra").notNull().default(0),
    weekendPrice: integer("weekend_price").notNull().default(0),
    seasonalPrice: integer("seasonal_price").notNull().default(0),
    extraGuestCharge: integer("extra_guest_charge").notNull().default(0),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
    acType: text("ac_type").notNull().default("AC"),
    available: boolean("available").notNull().default(true),
    temporarilyUnavailable: boolean("temporarily_unavailable").notNull().default(false),
    unavailableNote: text("unavailable_note"),
  },
  (t) => [index("cottage_units_cottage_idx").on(t.cottageId)],
);

export const hotels = pgTable("hotels", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  name: text("name").notNull(),
  address: text("address"),
  mapsUrl: text("maps_url"),
  category: text("category").notNull().default("Budget"),
  amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  checkInTime: text("check_in_time").notNull().default("12:00 PM"),
  checkOutTime: text("check_out_time").notNull().default("11:00 AM"),
  description: text("description"),
  status: text("status").notNull().default("PENDING"),
});

export const hotelRooms = pgTable(
  "hotel_rooms",
  {
    id: serial("id").primaryKey(),
    hotelId: integer("hotel_id").notNull(),
    roomType: text("room_type").notNull(),
    capacity: integer("capacity").notNull().default(2),
    totalRooms: integer("total_rooms").notNull().default(1),
    price: integer("price").notNull().default(0),
    governmentPrice: integer("government_price").notNull().default(0),
    vendorExtra: integer("vendor_extra").notNull().default(0),
    weekendPrice: integer("weekend_price").notNull().default(0),
    extraGuestCharge: integer("extra_guest_charge").notNull().default(0),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
    available: boolean("available").notNull().default(true),
  },
  (t) => [index("hotel_rooms_hotel_idx").on(t.hotelId)],
);

export const boats = pgTable("boats", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  name: text("name").notNull(),
  serviceType: text("service_type").notNull().default("BOAT"),
  boatType: text("boat_type").notNull().default("Coracle"),
  capacity: integer("capacity").notNull().default(4),
  totalUnits: integer("total_units").notNull().default(4),
  governmentPrice: integer("government_price").notNull().default(1500),
  vendorExtra: integer("vendor_extra").notNull().default(0),
  durationMinutes: integer("duration_minutes").notNull().default(60),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  description: text("description"),
  status: text("status").notNull().default("PENDING"),
  temporarilyUnavailable: boolean("temporarily_unavailable").notNull().default(false),
  unavailableNote: text("unavailable_note"),
  adminUnavailable: boolean("admin_unavailable").notNull().default(false),
  adminNote: text("admin_note"),
  adminNoteAt: timestamp("admin_note_at", { withTimezone: true }),
});

export const massageServices = pgTable("massage_services", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  name: text("name").notNull(),
  massageType: text("massage_type").notNull().default("Oil Massage"),
  durationMinutes: integer("duration_minutes").notNull().default(30),
  governmentPrice: integer("government_price").notNull().default(400),
  vendorExtra: integer("vendor_extra").notNull().default(0),
  slotsPerDay: integer("slots_per_day").notNull().default(8),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  description: text("description"),
  status: text("status").notNull().default("PENDING"),
});

export const foodProviders = pgTable("food_providers", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  name: text("name").notNull(),
  serviceType: text("service_type").notNull().default("RESTAURANT"),
  governmentPrice: integer("government_price").notNull().default(0),
  vendorExtra: integer("vendor_extra").notNull().default(0),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  menu: jsonb("menu")
    .$type<{ code: string; label: string; price: number; perPerson: boolean }[]>()
    .notNull()
    .default([]),
  description: text("description"),
  status: text("status").notNull().default("PENDING"),
});

export const fishShops = pgTable("fish_shops", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  name: text("name").notNull(),
  ownerName: text("owner_name"),
  mobile: text("mobile"),
  address: text("address"),
  mapsUrl: text("maps_url"),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  videos: jsonb("videos").$type<string[]>().notNull().default([]),
  shopType: text("shop_type").notNull().default("Fresh fish stall"),
  governmentPrice: integer("government_price").notNull().default(0),
  vendorExtra: integer("vendor_extra").notNull().default(0),
  cleaningService: boolean("cleaning_service").notNull().default(true),
  cuttingService: boolean("cutting_service").notNull().default(true),
  homeDelivery: boolean("home_delivery").notNull().default(false),
  deliveryCharge: integer("delivery_charge").notNull().default(0),
  minOrderKg: doublePrecision("min_order_kg").notNull().default(0.5),
  amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
  description: text("description"),
  status: text("status").notNull().default("PENDING"),
  reviewNotes: text("review_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Fish catalogue sold by a fish shop – each fish is individually bookable. */
export const fishItems = pgTable(
  "fish_items",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id").notNull(),
    name: text("name").notNull(),
    localName: text("local_name"),
    fishType: text("fish_type").notNull().default("River fish"),
    /** Regulated government / base price per kg */
    governmentPrice: integer("government_price").notNull().default(0),
    /** Admin-approved vendor extra on top of the base price */
    vendorExtra: integer("vendor_extra").notNull().default(0),
    unit: text("unit").notNull().default("per kg"),
    minQty: doublePrecision("min_qty").notNull().default(0.5),
    availableKg: doublePrecision("available_kg").notNull().default(50),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    description: text("description"),
    available: boolean("available").notNull().default(true),
    seasonal: boolean("seasonal").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("fish_items_shop_idx").on(t.shopId)],
);

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  name: text("name").notNull(),
  activityType: text("activity_type").notNull().default("SIGHTSEEING"),
  governmentPrice: integer("government_price").notNull().default(0),
  vendorExtra: integer("vendor_extra").notNull().default(0),
  durationMinutes: integer("duration_minutes").notNull().default(60),
  capacity: integer("capacity").notNull().default(10),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  description: text("description"),
  approved: boolean("approved").notNull().default(false),
  status: text("status").notNull().default("PENDING"),
  /** Vendor can flip this to hide the activity from customers instantly */
  temporarilyUnavailable: boolean("temporarily_unavailable").notNull().default(false),
  unavailableNote: text("unavailable_note"),
  unavailableUntil: timestamp("unavailable_until", { withTimezone: true }),
  /** Platform commission % taken on this activity – admin configurable */
  commissionPercent: doublePrecision("commission_percent").notNull().default(10),
  /** Admin can force-close independently of the vendor's own switch */
  adminUnavailable: boolean("admin_unavailable").notNull().default(false),
  adminNote: text("admin_note"),
  adminNoteAt: timestamp("admin_note_at", { withTimezone: true }),
});

/** Cab / taxi operator offering pickup & drop. */
export const cabProviders = pgTable(
  "cab_providers",
  {
    id: serial("id").primaryKey(),
    vendorId: integer("vendor_id").notNull(),
    businessName: text("business_name").notNull(),
    ownerName: text("owner_name"),
    mobile: text("mobile"),
    address: text("address"),
    mapsUrl: text("maps_url"),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    serviceArea: text("service_area"),
    governmentPricePerKm: integer("government_price_per_km").notNull().default(0),
    vendorExtraPerKm: integer("vendor_extra_per_km").notNull().default(0),
    status: text("status").notNull().default("PENDING"),
    reviewNotes: text("review_notes"),
    temporarilyUnavailable: boolean("temporarily_unavailable").notNull().default(false),
    unavailableNote: text("unavailable_note"),
    adminUnavailable: boolean("admin_unavailable").notNull().default(false),
    adminNote: text("admin_note"),
    adminNoteAt: timestamp("admin_note_at", { withTimezone: true }),
    commissionPercent: doublePrecision("commission_percent").notNull().default(10),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cab_providers_vendor_idx").on(t.vendorId)],
);

/** Individual vehicle registered by a cab operator. */
export const cabVehicles = pgTable(
  "cab_vehicles",
  {
    id: serial("id").primaryKey(),
    providerId: integer("provider_id").notNull(),
    vehicleType: text("vehicle_type").notNull().default("Sedan"),
    model: text("model").notNull(),
    registrationNumber: text("registration_number").notNull(),
    seats: integer("seats").notNull().default(4),
    ac: boolean("ac").notNull().default(true),
    baseFare: integer("base_fare").notNull().default(0),
    perKmRate: integer("per_km_rate").notNull().default(0),
    driverAllowance: integer("driver_allowance").notNull().default(0),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    available: boolean("available").notNull().default(true),
    temporarilyUnavailable: boolean("temporarily_unavailable").notNull().default(false),
    unavailableNote: text("unavailable_note"),
    adminUnavailable: boolean("admin_unavailable").notNull().default(false),
    adminNote: text("admin_note"),
    adminNoteAt: timestamp("admin_note_at", { withTimezone: true }),
    /** Commission % for this vehicle – overrides the provider default */
    commissionPercent: doublePrecision("commission_percent").notNull().default(10),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cab_vehicles_provider_idx").on(t.providerId)],
);

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

export const bookings = pgTable(
  "bookings",
  {
    id: serial("id").primaryKey(),
    reference: text("reference").notNull(),
    type: text("type").notNull().default("SERVICE"),
    parentBookingId: integer("parent_booking_id"),
    customerId: integer("customer_id").notNull(),
    packageId: integer("package_id"),
    packageName: text("package_name"),
    serviceType: text("service_type"),
    refId: integer("ref_id"),
    serviceTitle: text("service_title"),
    checkIn: date("check_in"),
    checkOut: date("check_out"),
    serviceDate: date("service_date"),
    startTime: text("start_time"),
    adults: integer("adults").notNull().default(1),
    children: integer("children").notNull().default(0),
    quantity: integer("quantity").notNull().default(1),
    regularValue: integer("regular_value").notNull().default(0),
    componentsTotal: integer("components_total").notNull().default(0),
    addonsTotal: integer("addons_total").notNull().default(0),
    discount: integer("discount").notNull().default(0),
    couponCode: text("coupon_code"),
    couponDiscount: integer("coupon_discount").notNull().default(0),
    taxableAmount: integer("taxable_amount").notNull().default(0),
    taxAmount: integer("tax_amount").notNull().default(0),
    platformFee: integer("platform_fee").notNull().default(0),
    totalAmount: integer("total_amount").notNull().default(0),
    advanceAmount: integer("advance_amount").notNull().default(0),
    balanceAmount: integer("balance_amount").notNull().default(0),
    amountPaid: integer("amount_paid").notNull().default(0),
    status: text("status").notNull().default("PENDING_PAYMENT"),
    breakdown: jsonb("breakdown").$type<Record<string, unknown>>().notNull().default({}),
    itinerary: jsonb("itinerary")
      .$type<{ day: number; title: string; items: { time: string; title: string }[] }[]>()
      .notNull()
      .default([]),
    /** Pickup & drop (cab bookings) */
    pickupLocation: text("pickup_location"),
    dropLocation: text("drop_location"),
    distanceKm: doublePrecision("distance_km").notNull().default(0),
    tripType: text("trip_type"),
    /** Government ticket / permit details issued at pre-booking */
    govTicketNumber: text("gov_ticket_number"),
    govTicketQty: integer("gov_ticket_qty").notNull().default(0),
    govTicketFee: integer("gov_ticket_fee").notNull().default(0),
    govTicketStatus: text("gov_ticket_status").notNull().default("NOT_REQUIRED"),
    contactName: text("contact_name"),
    contactPhone: text("contact_phone"),
    notes: text("notes"),
    /** Advance payment window – inventory is held until this moment */
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    locale: text("locale").notNull().default("en"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("bookings_reference_uq").on(t.reference),
    index("bookings_customer_idx").on(t.customerId),
  ],
);

export const bookingItems = pgTable(
  "booking_items",
  {
    id: serial("id").primaryKey(),
    bookingId: integer("booking_id").notNull(),
    reference: text("reference").notNull(),
    vendorId: integer("vendor_id"),
    serviceType: text("service_type").notNull(),
    refId: integer("ref_id"),
    unitId: integer("unit_id"),
    label: text("label").notNull(),
    packageName: text("package_name"),
    serviceDate: date("service_date"),
    checkIn: date("check_in"),
    checkOut: date("check_out"),
    startTime: text("start_time"),
    durationMinutes: integer("duration_minutes").notNull().default(0),
    quantity: integer("quantity").notNull().default(1),
    guests: integer("guests").notNull().default(0),
    governmentBaseAmount: integer("government_base_amount").notNull().default(0),
    vendorExtraAmount: integer("vendor_extra_amount").notNull().default(0),
    unitPrice: integer("unit_price").notNull().default(0),
    lineTotal: integer("line_total").notNull().default(0),
    /** Platform fee charged per booking (replaces revenue share) */
    feeAmount: integer("fee_amount").notNull().default(0),
    /** Commission % taken on the line amount – configurable per activity/vehicle */
    commissionPercent: doublePrecision("commission_percent").notNull().default(0),
    commissionAmount: integer("commission_amount").notNull().default(0),
    settlementAmount: integer("settlement_amount").notNull().default(0),
    settlementStatus: text("settlement_status").notNull().default("PENDING"),
    /** Vehicle assigned for cab trips */
    vehicleId: integer("vehicle_id"),
    providerId: integer("provider_id"),
    pickupLocation: text("pickup_location"),
    dropLocation: text("drop_location"),
    distanceKm: doublePrecision("distance_km").notNull().default(0),
    /** Trip tracking: NONE -> ASSIGNED -> ON_THE_WAY -> PICKED_UP -> DROPPED */
    trackingStatus: text("tracking_status").notNull().default("NONE"),
    driverName: text("driver_name"),
    driverPhone: text("driver_phone"),
    vehicleNumber: text("vehicle_number"),
    /** Start-of-trip verification code given to the customer */
    otp: integer("otp"),
    status: text("status").notNull().default("CONFIRMED"),
    qrToken: text("qr_token").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("booking_items_reference_uq").on(t.reference),
    index("booking_items_vendor_idx").on(t.vendorId),
    index("booking_items_service_idx").on(t.serviceType, t.refId),
  ],
);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  reference: text("reference").notNull(),
  bookingId: integer("booking_id").notNull(),
  kind: text("kind").notNull().default("ADVANCE"),
  method: text("method").notNull().default("UPI"),
  amount: integer("amount").notNull().default(0),
  status: text("status").notNull().default("SUCCESS"),
  gatewayRef: text("gateway_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const coupons = pgTable(
  "coupons",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    type: text("type").notNull().default("PERCENT"),
    value: doublePrecision("value").notNull().default(0),
    maxDiscount: integer("max_discount").notNull().default(0),
    minAmount: integer("min_amount").notNull().default(0),
    usageLimit: integer("usage_limit").notNull().default(100),
    usedCount: integer("used_count").notNull().default(0),
    active: boolean("active").notNull().default(true),
    validTo: date("valid_to"),
  },
  (t) => [uniqueIndex("coupons_code_uq").on(t.code)],
);

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  bookingId: integer("booking_id"),
  serviceType: text("service_type"),
  refId: integer("ref_id"),
  packageId: integer("package_id"),
  rating: integer("rating").notNull().default(5),
  title: text("title"),
  comment: text("comment"),
  status: text("status").notNull().default("PUBLISHED"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    vendorId: integer("vendor_id").notNull(),
    plan: text("plan").notNull().default("MONTHLY"),
    amount: integer("amount").notNull().default(0),
    status: text("status").notNull().default("ACTIVE"),
    method: text("method").notNull().default("UPI"),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull().defaultNow(),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    reference: text("reference").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("subscriptions_vendor_idx").on(t.vendorId)],
);

/** Government ticket / permit configuration per service type */
export const govTickets = pgTable(
  "gov_tickets",
  {
    id: serial("id").primaryKey(),
    serviceType: text("service_type").notNull(),
    label: text("label").notNull(),
    /** Fee charged by the department per ticket */
    feePerTicket: integer("fee_per_ticket").notNull().default(0),
    /** How many tickets are needed per unit booked */
    ticketsPerUnit: integer("tickets_per_unit").notNull().default(1),
    /** Auto-include in pre-booking for this service */
    mandatory: boolean("mandatory").notNull().default(true),
    issuingAuthority: text("issuing_authority").notNull().default("Forest Department"),
    active: boolean("active").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("gov_tickets_type_uq").on(t.serviceType)],
);

export const settlements = pgTable("settlements", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").notNull(),
  bookingItemId: integer("booking_item_id").notNull(),
  grossAmount: integer("gross_amount").notNull().default(0),
  /** Per-booking platform fee */
  feeAmount: integer("fee_amount").notNull().default(0),
  tdsAmount: integer("tds_amount").notNull().default(0),
  netAmount: integer("net_amount").notNull().default(0),
  status: text("status").notNull().default("PENDING"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
