import Link from "next/link";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { activities, boats as boatsTable, cottageUnits, cottages, foodProviders, hotels, hotelRooms, massageServices, vendors } from "@/db/schema";
import { PackageBuilder, type BuilderService } from "@/components/package-builder";
import { SectionTitle } from "@/components/ui";
import { getPackageById, listTiers } from "@/lib/queries";
import { inr } from "@/lib/format";

export default async function AdminPackageEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "new";
  const numericId = Number(id);
  const data = !Number.isNaN(numericId) && numericId > 0 ? await getPackageById(numericId) : null;
  const tiers = await listTiers();

  const [cottageRows, roomRows, boatRows, massageRows, foodRows, activityRows, vendorRows] = await Promise.all([
    db
      .select({ unit: cottageUnits, cottage: cottages })
      .from(cottageUnits)
      .innerJoin(cottages, eq(cottageUnits.cottageId, cottages.id))
      .where(eq(cottages.status, "APPROVED")),
    db
      .select({ room: hotelRooms, hotel: hotels })
      .from(hotelRooms)
      .innerJoin(hotels, eq(hotelRooms.hotelId, hotels.id))
      .where(eq(hotels.status, "APPROVED")),
    db.select().from(boatsTable).where(or(eq(boatsTable.status, "APPROVED"), eq(boatsTable.status, "UNDER_REVIEW"))!),
    db.select().from(massageServices).where(or(eq(massageServices.status, "APPROVED"), eq(massageServices.status, "UNDER_REVIEW"))!),
    db.select().from(foodProviders).where(or(eq(foodProviders.status, "APPROVED"), eq(foodProviders.status, "UNDER_REVIEW"))!),
    db.select().from(activities).where(and(eq(activities.approved, true), eq(activities.status, "APPROVED"))),
    db.select().from(vendors),
  ]);

  const vendorName = (vendorId: number | null) =>
    vendorId ? (vendorRows.find((v) => v.id === vendorId)?.businessName ?? `Vendor #${vendorId}`) : "Unassigned";

  const services: BuilderService[] = [
    ...cottageRows.map(({ unit, cottage }) => ({
      serviceType: "COTTAGE",
      refId: unit.id,
      label: `${cottage.name} · Unit ${unit.unitNumber}`,
      vendorId: cottage.vendorId,
      vendorName: vendorName(cottage.vendorId),
      price: unit.price,
      durationMinutes: 0,
    })),
    ...roomRows.map(({ room, hotel }) => ({
      serviceType: "HOTEL",
      refId: room.id,
      label: `${hotel.name} · ${room.roomType}`,
      vendorId: hotel.vendorId,
      vendorName: vendorName(hotel.vendorId),
      price: room.price,
      durationMinutes: 0,
    })),
    ...boatRows.map((b) => ({
      serviceType: b.serviceType,
      refId: b.id,
      label: `${b.name} · ${b.boatType} (${b.durationMinutes} min)`,
      vendorId: b.vendorId,
      vendorName: vendorName(b.vendorId),
      price: b.governmentPrice + b.vendorExtra,
      durationMinutes: b.durationMinutes,
    })),
    ...massageRows.map((m) => ({
      serviceType: "MASSAGE",
      refId: m.id,
      label: `${m.name} · ${m.durationMinutes} min`,
      vendorId: m.vendorId,
      vendorName: vendorName(m.vendorId),
      price: m.governmentPrice + m.vendorExtra,
      durationMinutes: m.durationMinutes,
    })),
    ...foodRows.map((f) => ({
      serviceType: f.serviceType,
      refId: f.id,
      label: `${f.name} (${f.menu?.length ?? 0} menu items)`,
      vendorId: f.vendorId,
      vendorName: vendorName(f.vendorId),
      price: f.governmentPrice + f.vendorExtra,
      durationMinutes: 0,
    })),
    ...activityRows.map((a) => ({
      serviceType: "ACTIVITY",
      refId: a.id,
      label: a.name,
      vendorId: a.vendorId,
      vendorName: vendorName(a.vendorId),
      price: a.governmentPrice + a.vendorExtra,
      durationMinutes: a.durationMinutes,
    })),
  ];

  return (
    <>
      <SectionTitle
        title={isNew ? "Create premium package" : `Edit package${data ? ` · ${data.pkg.name}` : ""}`}
        subtitle="Combine ANY approved services into one package, assign vendors, configure pricing models, advance rules, add-ons and the comparison feature matrix."
        action={
          <Link href="/admin/packages" className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700">
            Back to packages
          </Link>
        }
      />

      {!isNew && !data ? (
        <p className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">Package not found.</p>
      ) : (
        <PackageBuilder
          services={services}
          tiers={tiers.map((t) => ({ id: t.id, name: t.name }))}
          initial={
            data
              ? {
                  id: data.pkg.id,
                  name: data.pkg.name,
                  slug: data.pkg.slug,
                  code: data.pkg.code,
                  shortDescription: data.pkg.shortDescription,
                  fullDescription: data.pkg.fullDescription,
                  coverImage: data.pkg.coverImage,
                  gallery: data.pkg.gallery ?? [],
                  tierId: data.pkg.tierId,
                  tierName: data.pkg.tierName,
                  category: data.pkg.category,
                  durationDays: data.pkg.durationDays,
                  durationNights: data.pkg.durationNights,
                  maxAdults: data.pkg.maxAdults,
                  maxChildren: data.pkg.maxChildren,
                  pricingModel: data.pkg.pricingModel,
                  packagePrice: data.pkg.packagePrice,
                  taxPercent: data.pkg.taxPercent,
                  platformFeePercent: data.pkg.platformFeePercent,
                  advanceMode: data.pkg.advanceMode,
                  advanceValue: data.pkg.advanceValue,
                  cancellationPolicy: data.pkg.cancellationPolicy,
                  terms: data.pkg.terms,
                  customizable: data.pkg.customizable,
                  features: data.pkg.features ?? [],
                  includes: data.pkg.includes ?? [],
                  status: data.pkg.status,
                }
              : null
          }
        />
      )}

      {data ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Saved service components &amp; vendor assignment</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Components</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                {data.components.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span>
                      {c.label} <span className="text-xs text-slate-500">· {c.groupName} · day {c.dayNumber}</span>
                    </span>
                    <span className="whitespace-nowrap font-semibold">
                      {inr(c.unitPrice * c.quantity)} · {vendorName(c.vendorId)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700">Add-ons</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                {data.addons.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3">
                    <span>
                      {a.label} <span className="text-xs text-slate-500">· {a.priceModel.replaceAll("_", " ")}</span>
                    </span>
                    <span className="font-semibold">{inr(a.price)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
