import { notFound } from "next/navigation";
import { db } from "@/db";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Img, PriceRow, SectionTitle } from "@/components/ui";
import { PackageBookingForm } from "@/components/booking-forms";
import { getPackageBySlug } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { getLocale, getT } from "@/lib/locale";
import { inr } from "@/lib/format";
import { unitsForModel } from "@/lib/pricing";
import { checkPackageAvailability } from "@/lib/availability";

export default async function PackageDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPackageBySlug(slug);
  if (!data || data.pkg.status !== "PUBLISHED") notFound();
  const { pkg, components, addons, reviews } = data;
  const [session, locale] = await Promise.all([getSession(), getLocale()]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const availability = await checkPackageAvailability(db, {
    packageId: pkg.id,
    date: todayStr,
    checkIn: todayStr,
    checkOut: todayStr,
    persons: pkg.maxAdults,
  });

  const groups = Array.from(
    new Set<string>(components.map((c) => String((c as { groupName?: unknown }).groupName ?? "General"))),
  );
  const units = unitsForModel(pkg.pricingModel, pkg.maxAdults, pkg.maxChildren, 1);
  const save = Math.max(0, pkg.componentsValue - pkg.packagePrice);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-6">
            <div className="overflow-hidden rounded-3xl">
              <Img src={pkg.coverImage} alt={pkg.name} className="h-80 w-full" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-amber-500 px-3 py-1 font-bold uppercase tracking-wide text-slate-900">
                  {pkg.tierName}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">{pkg.category}</span>
                <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                  🕒 {pkg.durationDays} days / {pkg.durationNights} nights
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                  👥 up to {pkg.maxAdults} adults + {pkg.maxChildren} children
                </span>
              </div>
              <h1 className="mt-4 text-3xl font-extrabold text-slate-900">{pkg.name}</h1>
              <p className="mt-2 text-slate-700">{pkg.shortDescription}</p>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">{pkg.fullDescription}</p>
            </div>

            {pkg.gallery?.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {pkg.gallery.slice(0, 4).map((g, i) => (
                  <Img key={i} src={g} alt={`gallery-${i}`} className="h-28 w-full rounded-2xl" />
                ))}
              </div>
            ) : null}

            <div className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold text-slate-900">What is included</h2>
              <div className="mt-4 space-y-5">
                {groups.map((group) => (
                  <div key={group}>
                    <p className="text-xs font-bold uppercase tracking-wide text-teal-700">{group}</p>
                    <ul className="mt-2 divide-y divide-slate-100">
                      {components
                        .filter((c) => c.groupName === group)
                        .map((c) => (
                          <li key={c.id} className="flex items-start justify-between gap-4 py-2.5">
                            <div>
                              <p className="font-semibold text-slate-800">{c.label}</p>
                              <p className="text-xs text-slate-500">
                                {c.quantity > 1 ? `${c.quantity} × ` : ""}
                                {c.timeSlot ? `${c.timeSlot} · ` : ""}
                                {c.durationMinutes ? `${c.durationMinutes} min · ` : ""}Day {c.dayNumber}
                                {c.required ? "" : " · optional"}
                              </p>
                            </div>
                            <p className="whitespace-nowrap text-sm font-semibold text-slate-700">
                              {inr(c.unitPrice * c.quantity * units)}
                            </p>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-slate-900">Cancellation policy</h2>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-600">
                  {pkg.cancellationPolicy || "Free cancellation up to 48 hours before check-in. 20% retention applies after that."}
                </p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-slate-900">Terms &amp; conditions</h2>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{pkg.terms || "Advance payment confirms the booking. Carry a valid government ID."}</p>
              </div>
            </div>

            {reviews.length ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-slate-900">Traveller reviews</h2>
                <ul className="mt-3 space-y-3">
                  {reviews.map((r) => (
                    <li key={r.id} className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-sm font-bold text-slate-900">{"★".repeat(r.rating)} · {r.title}</p>
                      <p className="mt-1 text-sm text-slate-600">{r.comment}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-3xl border border-slate-200 bg-white p-6">
              <div className="mb-4">
                {pkg.componentsValue > pkg.packagePrice ? (
                  <p className="text-sm text-slate-500 line-through">Regular value {inr(pkg.componentsValue)}</p>
                ) : null}
                <p className="text-3xl font-extrabold text-slate-900">
                  {inr(pkg.packagePrice)}
                  <span className="ml-1 text-xs font-medium text-slate-500">
                    {pkg.pricingModel.replaceAll("_", " ").toLowerCase()}
                  </span>
                </p>
                {save > 0 ? <p className="text-sm font-bold text-emerald-700">You save {inr(save)}</p> : null}
              </div>
              <PackageBookingForm
                packageId={pkg.id}
                packageName={pkg.name}
                packagePrice={pkg.packagePrice}
                pricingModel={pkg.pricingModel}
                componentsValue={pkg.componentsValue}
                discount={pkg.discount}
                taxPercent={pkg.taxPercent}
                feePercent={pkg.platformFeePercent}
                advanceMode={pkg.advanceMode}
                advanceValue={pkg.advanceValue}
                maxAdults={pkg.maxAdults}
                maxChildren={pkg.maxChildren}
                durationDays={pkg.durationDays}
                addons={addons.filter((a) => a.active).map((a) => ({
                  id: a.id,
                  label: a.label,
                  price: a.price,
                  priceModel: a.priceModel,
                  maxQuantity: a.maxQuantity,
                  serviceType: a.serviceType,
                }))}
                components={components.map((c) => ({
                  id: c.id,
                  label: c.label,
                  groupName: c.groupName,
                  quantity: c.quantity,
                  unitPrice: c.unitPrice,
                  serviceType: c.serviceType,
                }))}
                loggedIn={session?.role === "CUSTOMER"}
                locale={locale}
              />
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Live component availability · {todayStr}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {availability.components.map((c) => (
                  <li key={c.componentId} className="flex items-center justify-between gap-3">
                    <span className="text-slate-700">{c.componentLabel}</span>
                    <span className={c.available ? "font-semibold text-emerald-700" : "font-semibold text-rose-600"}>
                      {c.available ? "Available" : (c.reason ?? "Unavailable")}
                    </span>
                  </li>
                ))}
                {availability.components.length === 0 ? (
                  <li className="text-slate-500">No concrete inventory mapped — components are assigned per booking.</li>
                ) : null}
              </ul>
            </div>

            {pkg.customizable ? (
              <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                <p className="font-bold">Customisable package</p>
                <p className="mt-1">Add extra boat hours, additional massage, dinner, photography or extra cottage nights from the add-on list above — totals recalculate instantly.</p>
              </div>
            ) : null}

            <Link href="/packages/compare" className="block rounded-3xl border border-slate-200 bg-white p-5 text-sm font-semibold text-teal-700 hover:underline">
              Compare with Standard / Luxury tiers →
            </Link>
          </aside>
        </div>

        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          <SectionTitle title="Transparent price breakdown" subtitle="Calculated entirely on the backend at booking time." />
          <div className="max-w-2xl">
            <PriceRow label="Accommodation + services (regular value)" amount={pkg.componentsValue} />
            <PriceRow label="Package discount" amount={-Math.max(0, pkg.componentsValue - pkg.packagePrice)} tone="discount" />
            <PriceRow label="Package price" amount={pkg.packagePrice} bold />
            <PriceRow label={`GST (${pkg.taxPercent}%)`} detail="Added on the payable amount" amount={0} />
            <PriceRow label="Minimum advance" detail={`${pkg.advanceMode === "FULL" ? "Full payment" : pkg.advanceMode === "FIXED" ? "Fixed" : `${pkg.advanceValue}%`}`} amount={0} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

