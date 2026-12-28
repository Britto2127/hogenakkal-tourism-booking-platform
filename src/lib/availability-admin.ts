import { db } from "@/db";
import { activities, boats, cabProviders, cabVehicles, cottages } from "@/db/schema";
import { eq } from "drizzle-orm";

export type AvailabilityState = {
  /** Vendor flipped it off (Option A and Option B both can) */
  vendorUnavailable: boolean;
  vendorNote: string | null;
  vendorUntil: Date | string | null;
  /** Admin force-closed it */
  adminUnavailable: boolean;
  adminNote: string | null;
  adminNoteAt: Date | string | null;
  /** Bookable by customers right now? */
  bookable: boolean;
  reason: string | null;
  /** Who closed it */
  closedBy: "VENDOR" | "ADMIN" | "BOTH" | null;
};

const OPEN = (): AvailabilityState => ({
  vendorUnavailable: false,
  vendorNote: null,
  vendorUntil: null,
  adminUnavailable: false,
  adminNote: null,
  adminNoteAt: null,
  bookable: true,
  reason: null,
  closedBy: null,
});

function combine(
  vendorUnavailable: boolean,
  vendorNote: string | null,
  vendorUntil: Date | string | null,
  adminUnavailable: boolean,
  adminNote: string | null,
  adminNoteAt: Date | string | null,
): AvailabilityState {
  const vendorActive =
    vendorUnavailable && (!vendorUntil || new Date(vendorUntil).getTime() > Date.now());
  const closed = vendorActive || adminUnavailable;
  const closedBy = vendorActive && adminUnavailable ? "BOTH" : vendorActive ? "VENDOR" : adminUnavailable ? "ADMIN" : null;
  return {
    vendorUnavailable: vendorActive,
    vendorNote,
    vendorUntil,
    adminUnavailable,
    adminNote,
    adminNoteAt,
    bookable: !closed,
    reason: adminUnavailable
      ? adminNote ?? "Closed by admin"
      : vendorActive
        ? vendorNote ?? "Temporarily unavailable"
        : null,
    closedBy,
  };
}

/** Every service with its combined vendor + admin availability state. */
export async function availabilityOverview() {
  const [activityRows, boatRows, providerRows, vehicleRows, cottageRows] = await Promise.all([
    db.select().from(activities).orderBy(activities.id),
    db.select().from(boats).orderBy(boats.id),
    db.select().from(cabProviders).orderBy(cabProviders.id),
    db.select().from(cabVehicles).orderBy(cabVehicles.id),
    db.select().from(cottages).orderBy(cottages.id),
  ]);

  return [
    ...activityRows.map((a) => ({
      kind: "ACTIVITY" as const,
      id: a.id,
      table: "activities" as const,
      name: a.name,
      vendorId: a.vendorId,
      detail: `${a.durationMinutes} min · ${a.capacity} pax · ${a.activityType.replaceAll("_", " ")}`,
      state: combine(
        a.temporarilyUnavailable,
        a.unavailableNote,
        a.unavailableUntil,
        a.adminUnavailable,
        a.adminNote,
        a.adminNoteAt,
      ),
    })),
    ...boatRows.map((b) => ({
      kind: "PARISAL" as const,
      id: b.id,
      table: "boats" as const,
      name: b.name,
      vendorId: b.vendorId,
      detail: `${b.boatType} · ${b.capacity} members · ${b.durationMinutes} min`,
      state: combine(
        b.temporarilyUnavailable,
        b.unavailableNote,
        null,
        b.adminUnavailable,
        b.adminNote,
        b.adminNoteAt,
      ),
    })),
    ...vehicleRows.map((v) => {
      const provider = providerRows.find((p) => p.id === v.providerId);
      const own = combine(
        v.temporarilyUnavailable,
        v.unavailableNote,
        null,
        v.adminUnavailable,
        v.adminNote,
        v.adminNoteAt,
      );
      const opClosed = provider
        ? combine(
            provider.temporarilyUnavailable,
            provider.unavailableNote,
            null,
            provider.adminUnavailable,
            provider.adminNote,
            provider.adminNoteAt,
          )
        : OPEN();
      return {
        kind: "CAB_VEHICLE" as const,
        id: v.id,
        table: "cab_vehicles" as const,
        name: `${v.model} (${v.registrationNumber})`,
        vendorId: provider?.vendorId ?? null,
        detail: `${v.vehicleType} · ${v.seats} seats · ${provider?.businessName ?? ""}`,
        state: own.bookable && opClosed.bookable ? own : { ...own, bookable: false, closedBy: opClosed.closedBy ?? own.closedBy, reason: opClosed.reason ?? own.reason },
      };
    }),
    ...cottageRows.map((c) => ({
      kind: "COTTAGE" as const,
      id: c.id,
      table: "cottages" as const,
      name: c.name,
      vendorId: c.vendorId,
      detail: `${c.cottageType} · ${c.acType} · ${c.maxGuests} guests`,
      state: combine(false, null, null, c.adminUnavailable, c.adminNote, c.adminNoteAt),
    })),
  ];
}

/** Load a single activity's combined availability. */
export async function activityAvailability(id: number): Promise<AvailabilityState> {
  const [a] = await db.select().from(activities).where(eq(activities.id, id)).limit(1);
  if (!a) return OPEN();
  return combine(
    a.temporarilyUnavailable,
    a.unavailableNote,
    a.unavailableUntil,
    a.adminUnavailable,
    a.adminNote,
    a.adminNoteAt,
  );
}
