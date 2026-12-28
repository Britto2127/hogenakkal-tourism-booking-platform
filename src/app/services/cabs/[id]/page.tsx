import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Img, SectionTitle, StatusPill } from "@/components/ui";
import { CabBookingForm } from "@/components/booking-forms";
import { getCabProvider, pricingRows } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { inr, PICKUP_POINTS } from "@/lib/format";

export default async function CabDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getCabProvider(Number(id));
  if (!data || data.provider.status !== "APPROVED") notFound();
  const { provider, vehicles, vendor } = data;
  const session = await getSession();
  const locale = await getLocale();
  const cfg = await pricingRows();
  const row = cfg.find((c) => c.serviceType === "CAB");
  const live = vehicles.filter((v) => v.available && !v.temporarilyUnavailable);
  const photos = [...provider.photos, ...vehicles.flatMap((v) => v.photos)].slice(0, 5);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <SectionTitle
          title={provider.businessName}
          subtitle={`${provider.serviceArea ?? "Hogenakkal & nearby"} · ${live.length} vehicle(s) available`}
          action={<StatusPill status={provider.temporarilyUnavailable ? "TEMPORARILY_UNAVAILABLE" : provider.status} />}
        />

        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <Img src={photos[0]} alt={provider.businessName} className="h-72 w-full rounded-2xl sm:col-span-2" />
              {photos.slice(1, 5).map((p, i) => (
                <Img key={i} src={p} alt={`cab-${i}`} className="h-40 w-full rounded-2xl" />
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">Fleet</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {vehicles.map((v) => (
                  <div key={v.id} className="overflow-hidden rounded-2xl border border-slate-200">
                    <Img src={v.photos?.[0]} alt={v.model} className="h-36 w-full" />
                    <div className="space-y-1.5 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{v.model}</p>
                          <p className="text-xs text-slate-500">{v.vehicleType} · {v.seats} seats · {v.ac ? "AC" : "Non-AC"}</p>
                        </div>
                        <StatusPill status={v.temporarilyUnavailable ? "TEMPORARILY_UNAVAILABLE" : "APPROVED"} />
                      </div>
                      <p className="font-mono text-xs text-slate-600">{v.registrationNumber}</p>
                      <p className="text-sm text-slate-700">
                        Base {inr(v.baseFare)} + ₹{v.perKmRate}/km
                        {v.driverAllowance ? ` · driver ${inr(v.driverAllowance)}` : ""}
                      </p>
                      {v.temporarilyUnavailable ? (
                        <p className="text-xs text-amber-700">⚠ {v.unavailableNote ?? "Unavailable"}</p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="text-lg font-bold text-slate-900">How pickup works</h2>
              <ol className="mt-3 space-y-2 text-slate-700">
                <li>1. Choose your vehicle and enter pickup &amp; drop points with the distance.</li>
                <li>2. Pay the advance — the trip is reserved and tracked.</li>
                <li>3. Your operator assigns a driver; the driver name, phone and vehicle number appear on your ticket.</li>
                <li>4. Share the 4-digit OTP from your ticket when the driver arrives.</li>
                <li>5. Trip status updates live: Assigned → On the way → Picked up → Dropped.</li>
              </ol>
              {provider.mapsUrl ? (
                <a href={provider.mapsUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block font-semibold text-teal-700 hover:underline">
                  View on Google Maps →
                </a>
              ) : null}
            </div>

            {vendor ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
                <p className="font-bold text-slate-900">{vendor.businessName}</p>
                <p className="mt-1 text-slate-600">{vendor.address}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {locale === "ta" ? "சரிபார்க்கப்பட்ட கேப் கூட்டாளர்" : "Verified cab partner · admin approved · government per-km pricing"}
                </p>
              </div>
            ) : null}
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">
                {locale === "ta" ? "ஊர்தி முன்பதிவு" : "Book a cab"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {locale === "ta"
                  ? "வாகனம், பயண இடங்கள் மற்றும் தூரத்தை உள்ளிடுங்கள்."
                  : "Pick a vehicle, then enter your route and distance."}
              </p>
              <div className="mt-4">
                {live.length === 0 ? (
                  <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    All vehicles are currently unavailable. Please check back soon.
                  </p>
                ) : (
                  <CabBookingForm
                    providerId={provider.id}
                    vehicles={live.map((v) => ({
                      id: v.id,
                      model: v.model,
                      vehicleType: v.vehicleType,
                      seats: v.seats,
                      ac: v.ac,
                      baseFare: v.baseFare,
                      perKmRate: v.perKmRate,
                      driverAllowance: v.driverAllowance,
                      registrationNumber: v.registrationNumber,
                      photos: v.photos ?? [],
                    }))}
                    governmentPricePerKm={provider.governmentPricePerKm}
                    advancePercent={row?.advancePercent ?? 20}
                    taxPercent={row?.taxPercent ?? 5}
                    feePercent={row?.platformFeePercent ?? 4}
                    pickupPoints={PICKUP_POINTS}
                    loggedIn={session?.role === "CUSTOMER"}
                    locale={locale}
                  />
                )}
              </div>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
