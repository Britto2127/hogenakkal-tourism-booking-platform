import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { packageComponents, packages } from "@/db/schema";

export type Tx = any;
export type DbLike = any;

/** Physical inventory tables – allow-list used for dynamic SQL. */
const INVENTORY_TABLES = {
  cottage_units: "cottage_units",
  hotel_rooms: "hotel_rooms",
  boats: "boats",
  massage_services: "massage_services",
  activities: "activities",
} as const;
export type InventoryTable = keyof typeof INVENTORY_TABLES;

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "IN_PROGRESS", "SERVICED"] as const;

export function inventoryTableFor(serviceType: string): InventoryTable {
  switch (serviceType) {
    case "COTTAGE":
      return "cottage_units";
    case "HOTEL":
      return "hotel_rooms";
    case "BOAT":
    case "CORACLE":
      return "boats";
    case "MASSAGE":
      return "massage_services";
    default:
      return "activities";
  }
}

export type AvailabilityResult = {
  available: boolean;
  capacity: number;
  booked: number;
  remaining: number;
  required: number;
  label?: string;
  serviceType?: string;
  reason?: string;
};

async function rawRows(client: DbLike, query: SQL): Promise<Record<string, unknown>[]> {
  const result = (await client.execute(query)) as unknown as { rows?: Record<string, unknown>[] };
  return (result.rows ?? (result as unknown as Record<string, unknown>[])) as Record<string, unknown>[];
}

function num(value: unknown): number {
  return Number(value ?? 0);
}

/**
 * Locks the inventory row inside the caller's transaction so two customers
 * cannot book the last unit at the same time (serialised availability check).
 */
export async function lockInventory(client: DbLike, table: InventoryTable, id: number) {
  await client.execute(
    sql.raw(`SELECT id FROM ${INVENTORY_TABLES[table]} WHERE id = ${Number(id)} FOR UPDATE`),
  );
}

export async function countBooked(
  client: DbLike,
  input: {
    serviceType: string;
    refId: number;
    unitId?: number | null;
    mode: "LODGE" | "DAY";
    aggregate: "quantity" | "guests";
    date?: string | null;
    checkIn?: string | null;
    checkOut?: string | null;
    excludeBookingId?: number | null;
  },
): Promise<number> {
  const conditions: SQL[] = [
    sql`service_type = ${input.serviceType}`,
    sql`ref_id = ${input.refId}`,
    sql`status IN ('PENDING','CONFIRMED','IN_PROGRESS','SERVICED')`,
  ];
  if (input.unitId) conditions.push(sql`unit_id = ${input.unitId}`);
  if (input.excludeBookingId) conditions.push(sql`booking_id <> ${input.excludeBookingId}`);
  if (input.mode === "LODGE" && input.checkIn && input.checkOut) {
    conditions.push(sql`check_in < ${input.checkOut}::date`);
    conditions.push(sql`check_out > ${input.checkIn}::date`);
  }
  if (input.mode === "DAY" && input.date) {
    conditions.push(sql`service_date = ${input.date}::date`);
  }
  const agg = input.aggregate === "guests" ? sql`guests` : sql`quantity`;
  const rows = await rawRows(
    client,
    sql`SELECT COALESCE(SUM(${agg}), 0) AS booked FROM booking_items WHERE ${sql.join(conditions, sql` AND `)}`,
  );
  return num(rows[0]?.booked);
}

/* ------------------------------------------------------------------ */
/* Individual service availability                                     */
/* ------------------------------------------------------------------ */

export async function checkLodgingAvailability(
  client: DbLike,
  input: {
    table: "cottage_units" | "hotel_rooms";
    refId: number;
    unitId: number;
    capacity: number;
    checkIn: string;
    checkOut: string;
    required: number;
  },
): Promise<AvailabilityResult> {
  await lockInventory(client, input.table, input.unitId);
  const booked = await countBooked(client, {
    serviceType: input.table === "cottage_units" ? "COTTAGE" : "HOTEL",
    refId: input.refId,
    unitId: input.unitId,
    mode: "LODGE",
    aggregate: "quantity",
    checkIn: input.checkIn,
    checkOut: input.checkOut,
  });
  const rows = await rawRows(
    client,
    sql`SELECT available FROM ${sql.raw(INVENTORY_TABLES[input.table])} WHERE id = ${input.unitId}`,
  );
  const open = rows.length > 0 ? Boolean(rows[0].available) : false;
  const remaining = Math.max(0, 1 - booked);
  return {
    available: open && remaining >= input.required,
    capacity: 1,
    booked,
    remaining,
    required: input.required,
    reason: !open ? "Unit closed for sale" : remaining < input.required ? "Sold out for selected dates" : undefined,
  };
}

export async function checkDayAvailability(
  client: DbLike,
  input: {
    serviceType: string;
    refId: number;
    date: string;
    required: number;
    aggregate: "quantity" | "guests";
    capacity: number;
    label: string;
  },
): Promise<AvailabilityResult> {
  await lockInventory(client, inventoryTableFor(input.serviceType), input.refId);
  const booked = await countBooked(client, {
    serviceType: input.serviceType,
    refId: input.refId,
    mode: "DAY",
    aggregate: input.aggregate,
    date: input.date,
  });
  const remaining = Math.max(0, input.capacity - booked);
  return {
    available: remaining >= input.required,
    capacity: input.capacity,
    booked,
    remaining,
    required: input.required,
    label: input.label,
    serviceType: input.serviceType,
    reason: remaining < input.required ? `Only ${remaining} slot(s) left on ${input.date}` : undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Package availability – depends on EVERY included service            */
/* ------------------------------------------------------------------ */

export type PackageComponentAvailability = AvailabilityResult & {
  componentId: number;
  componentLabel: string;
  group: string;
  serviceType: string;
};

export async function checkPackageAvailability(
  client: DbLike,
  input: {
    packageId: number;
    date: string;
    checkIn?: string | null;
    checkOut?: string | null;
    persons: number;
  },
): Promise<{
  available: boolean;
  blocked: PackageComponentAvailability[];
  components: PackageComponentAvailability[];
}> {
  const [pkg] = await client
    .select()
    .from(packages)
    .where(and(eq(packages.id, input.packageId), inArray(packages.status, ["PUBLISHED", "PAUSED"])))
    .limit(1);
  if (!pkg) {
    return { available: false, blocked: [], components: [] };
  }
  if ((pkg.blockedDates ?? []).includes(input.date)) {
    return { available: false, blocked: [], components: [] };
  }

  const comps = await client
    .select()
    .from(packageComponents)
    .where(eq(packageComponents.packageId, input.packageId));

  const results: PackageComponentAvailability[] = [];
  const checkIn = input.checkIn ?? input.date;
  const checkOut = input.checkOut ?? input.date;

  for (const comp of comps) {
    const base: PackageComponentAvailability = {
      componentId: comp.id,
      componentLabel: comp.label,
      group: comp.groupName,
      serviceType: comp.serviceType,
      available: true,
      capacity: 0,
      booked: 0,
      remaining: 0,
      required: comp.quantity,
    };
    if (!comp.required || !comp.refId) {
      results.push({ ...base, reason: comp.refId ? undefined : "Open component (assigned at booking)" });
      continue;
    }
    if (comp.serviceType === "COTTAGE" || comp.serviceType === "HOTEL") {
      const table = comp.serviceType === "COTTAGE" ? "cottage_units" : "hotel_rooms";
      const res = await checkLodgingAvailability(client, {
        table,
        refId: comp.refId,
        unitId: comp.refId,
        capacity: comp.quantity,
        checkIn,
        checkOut,
        required: comp.quantity,
      });
      results.push({ ...base, ...res });
    } else if (comp.serviceType === "BOAT" || comp.serviceType === "CORACLE") {
      const res = await checkDayAvailability(client, {
        serviceType: comp.serviceType,
        refId: comp.refId,
        date: input.date,
        required: comp.quantity,
        aggregate: "quantity",
        capacity: 20,
        label: comp.label,
      });
      results.push({ ...base, ...res });
    } else if (comp.serviceType === "MASSAGE") {
      const res = await checkDayAvailability(client, {
        serviceType: "MASSAGE",
        refId: comp.refId,
        date: input.date,
        required: input.persons,
        aggregate: "guests",
        capacity: 40,
        label: comp.label,
      });
      results.push({ ...base, ...res });
    } else {
      const res = await checkDayAvailability(client, {
        serviceType: comp.serviceType,
        refId: comp.refId,
        date: input.date,
        required: input.persons,
        aggregate: "guests",
        capacity: 60,
        label: comp.label,
      });
      results.push({ ...base, ...res });
    }
  }

  return {
    available: results.every((r) => r.available),
    blocked: results.filter((r) => !r.available),
    components: results,
  };
}
