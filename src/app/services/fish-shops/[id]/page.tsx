import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Img, SectionTitle, StatusPill } from "@/components/ui";
import { FishOrderForm } from "@/components/booking-forms";
import { getFishShop, pricingRows } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { getLocale, getT } from "@/lib/locale";
import { inr } from "@/lib/format";

export default async function FishShopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();
  const data = await getFishShop(numericId);
  if (!data || data.shop.status !== "APPROVED") notFound();
  const { shop, fish, vendor } = data;
  const [session, cfg, locale, tc] = await Promise.all([getSession(), pricingRows(), getLocale(), getT()]);
  const row = cfg.find((c) => c.serviceType === "FISH_SHOP");
  const taxPercent = row?.taxPercent ?? 5;
  const feePercent = row?.platformFeePercent ?? 4;
  const advancePercent = row?.advancePercent ?? 20;

  const photos = [
    ...shop.photos,
    ...fish.flatMap((f) => f.photos).slice(0, 6),
  ].slice(0, 5);

  const available = fish.filter((f) => f.available);
  const priceRange = available.length
    ? [
        Math.min(...available.map((f) => f.governmentPrice + f.vendorExtra)),
        Math.max(...available.map((f) => f.governmentPrice + f.vendorExtra)),
      ]
    : [0, 0];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <SectionTitle
          title={shop.name}
          subtitle={`${shop.shopType} · ${shop.address ?? "Hogenakkal"} · ${available.length} ${tc("home.fish.available")}`}
          action={<StatusPill status={shop.status} />}
        />

        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <Img src={photos[0]} alt={shop.name} className="h-72 w-full rounded-2xl sm:col-span-2" />
              {photos.slice(1, 5).map((p, i) => (
                <Img key={i} src={p} alt={`fish-${i}`} className="h-40 w-full rounded-2xl" />
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">
                {locale === "ta" ? "கடை விவரங்கள்" : "Shop information"}
              </h2>
              {shop.description ? <p className="mt-2 text-sm text-slate-700">{shop.description}</p> : null}
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                {[
                  [locale === "ta" ? "உரிமையாளர்" : "Owner", shop.ownerName],
                  [locale === "ta" ? "கைபேசி" : "Mobile", shop.mobile],
                  [locale === "ta" ? "கடை வகை" : "Shop type", shop.shopType],
                  [locale === "ta" ? "குறைந்தபட்ச ஆர்டர்" : "Minimum order", `${shop.minOrderKg} kg`],
                  [
                    locale === "ta" ? "சுத்தம் செய்யும் சேவை" : "Cleaning service",
                    shop.cleaningService ? tc("common.available") : tc("common.unavailable"),
                  ],
                  [
                    locale === "ta" ? "கத்தரிக்கும் சேவை" : "Cutting service",
                    shop.cuttingService ? tc("common.available") : tc("common.unavailable"),
                  ],
                  [
                    locale === "ta" ? "வீட்டுக்கு வழங்கல்" : "Home delivery",
                    shop.homeDelivery ? inr(shop.deliveryCharge) : tc("common.unavailable"),
                  ],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
                    <dd className="text-slate-800">{v || "—"}</dd>
                  </div>
                ))}
              </dl>
              {shop.mapsUrl ? (
                <a href={shop.mapsUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-semibold text-teal-700 hover:underline">
                  {locale === "ta" ? "கூகுள் வரைபடத்தில் பார்க்க →" : "View on Google Maps →"}
                </a>
              ) : null}
              {shop.amenities?.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {shop.amenities.map((a) => (
                    <span key={a} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{a}</span>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">
                {locale === "ta" ? "இன்றைய மீன்கள்" : "Today's fish"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {priceRange[0] === priceRange[1]
                  ? `${inr(priceRange[0])} ${tc("svc.perKg")}`
                  : `${inr(priceRange[0])} – ${inr(priceRange[1])} ${tc("svc.perKg")}`}{" "}
                · {tc("form.regulatedNote")}
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {fish.map((f) => (
                  <div key={f.id} className="overflow-hidden rounded-2xl border border-slate-200">
                    <Img src={f.photos?.[0]} alt={f.name} className="h-36 w-full" />
                    <div className="space-y-1.5 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{f.name}</p>
                          {f.localName ? <p className="text-xs text-slate-500">Local: {f.localName}</p> : null}
                        </div>
                        <StatusPill status={f.available ? "APPROVED" : "TEMPORARILY_UNAVAILABLE"} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {f.fishType} · {f.unit} · min {f.minQty} kg
                        {f.seasonal ? " · seasonal catch" : ""}
                      </p>
                      <p className="text-sm text-slate-600">
                        Base {inr(f.governmentPrice)} + extra {inr(f.vendorExtra)} ={" "}
                        <strong className="text-slate-900">{inr(f.governmentPrice + f.vendorExtra)}</strong>/kg
                      </p>
                      <p className="text-xs text-slate-500">
                        ~{Math.round(f.availableKg)} kg {locale === "ta" ? "சரக்கு" : "in stock"}
                      </p>
                      {f.description ? <p className="text-xs text-slate-600">{f.description}</p> : null}
                    </div>
                  </div>
                ))}
                {fish.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {locale === "ta" ? "இந்த கடை இன்னும் மீன்களை பட்டியலிடவில்லை." : "This shop has not listed any fish yet."}
                  </p>
                ) : null}
              </div>
            </div>

            {vendor ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
                <p className="font-bold text-slate-900">{vendor.businessName}</p>
                <p className="mt-1 text-slate-600">{vendor.address}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {locale === "ta"
                    ? "சரிபார்க்கப்பட்ட மீன் கடை · நிர்வாக அங்கீகாரம் · ஒழுங்குபடுத்தப்பட்ட கிலோ விலை"
                    : "Verified fish shop partner · admin approved · regulated per-kg pricing"}
                </p>
              </div>
            ) : null}
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">
                {locale === "ta" ? "புதிய மீன் ஆர்டர் செய்யுங்கள்" : "Order fresh fish"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {locale === "ta"
                  ? "உங்கள் மீன் மற்றும் கிலோ எடையைத் தேர்வு செய்யுங்கள் — மொத்தம் பின்புலத்தில் கணக்கிடப்படுகிறது."
                  : "Choose your fish and weight in kilograms — the total is calculated on the backend."}
              </p>
              <div className="mt-4">
                <FishOrderForm
                  refId={shop.id}
                  fish={fish
                    .filter((f) => f.available)
                    .map((f) => ({
                      code: String(f.id),
                      label: f.localName ? `${f.name} (${f.localName})` : f.name,
                      price: f.governmentPrice + f.vendorExtra,
                      minQty: f.minQty,
                      availableKg: f.availableKg,
                      photos: f.photos ?? [],
                    }))}
                  minOrderKg={shop.minOrderKg}
                  cleaningService={shop.cleaningService}
                  cuttingService={shop.cuttingService}
                  homeDelivery={shop.homeDelivery}
                  deliveryCharge={shop.deliveryCharge}
                  advancePercent={advancePercent}
                  taxPercent={taxPercent}
                  feePercent={feePercent}
                  loggedIn={session?.role === "CUSTOMER"}
                  locale={locale}
                />
              </div>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
