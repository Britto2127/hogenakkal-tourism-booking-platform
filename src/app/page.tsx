import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { PackageCard, ComparisonTable } from "@/components/package-card";
import { CountUp, Reveal } from "@/components/reveal";
import { Img, SectionTitle, Stat } from "@/components/ui";
import { listCottages, listFishShops, listPackages, platformStats } from "@/lib/queries";
import { SERVICE_CATEGORIES, inr } from "@/lib/format";
import { getLocale, getT } from "@/lib/locale";
import { getSiteContent } from "@/lib/content";
import { TiltCard } from "@/components/tilt-card";
import { Explore3D } from "@/components/explore-3d";
import { ExperiencePanel } from "@/components/video-panel";

export default async function HomePage() {
  const [packages, cottages, stats, locale, tc, content] = await Promise.all([
    listPackages(true),
    listCottages({ approvedOnly: true }),
    platformStats(),
    getLocale(),
    getT(),
    getSiteContent(),
  ]);
  const bi = (v: { en: string; ta: string }) => (locale === "ta" ? v.ta || v.en : v.en || v.ta);

  const featured = packages.slice(0, 6);
  const comparePackages = packages
    .filter((p) => (p.features ?? []).length > 0)
    .slice(0, 3)
    .map((p) => ({ name: p.name, tierName: p.tierName, slug: p.slug, features: p.features ?? [] }));

  return (
    <div className="home-page relative min-h-screen">
      <SiteHeader overlay />

      {/* ===== FULL-SCREEN 3D OPENING (Tideline-style) =====
          Real-time Three.js Hogenakkal world fills the first screen:
          drag to look around, Morning/Sunset/Night relights the scene,
          hotspots jump to experiences, Watch film swaps in the hero
          video. Poster shows until WebGL is ready / if it fails. */}
      <section id="top" aria-label={tc("explore3d.title")} className="relative scroll-mt-0">
        <Explore3D
          variant="hero"
          filmSrc={content.hero.image.endsWith(".mp4") ? content.hero.image : "/images/hogenakkal-hero-3d.mp4"}
          labels={{
            drag: tc("explore3d.drag"),
            morning: tc("explore3d.morning"),
            sunset: tc("explore3d.sunset"),
            night: tc("explore3d.night"),
            coracle: tc("exp.coracle.title"),
            food: tc("exp.food.title"),
            massage: tc("exp.massage.title"),
            stay: tc("exp.stay.title"),
            watchFilm: tc("explore3d.watchFilm"),
            explore3d: tc("explore3d.explore3d"),
            scroll: tc("hero.scroll"),
          }}
        >
          <div className="pointer-events-none relative z-[3] mx-auto flex h-full w-full max-w-7xl items-center px-5 pb-24 pt-36 sm:px-8 lg:px-10">
            <div className="hero-copy-3d hero-title-rise max-w-3xl text-white">
              <span className="inline-flex border-l-2 border-amber-300 pl-3 text-xs font-semibold uppercase tracking-wide text-white">
                {bi(content.hero.badge)}
              </span>
              <h1 className="mt-5 text-5xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl">
                {bi(content.hero.title)}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
                {bi(content.hero.subtitle)}
              </p>
              <div className="pointer-events-auto mt-8 flex flex-wrap gap-3">
                <Link
                  href="/packages"
                  data-cursor-label="BOOK"
                  className="home-cta home-cta-primary btn-3d inline-flex items-center rounded-full bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 transition hover:-translate-y-0.5 hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <span>{bi(content.hero.ctaPrimary)}</span>
                  <span className="home-cta-icon" aria-hidden="true">↗</span>
                </Link>
                <Link
                  href="/custom-trip"
                  data-cursor-label="PLAN"
                  className="home-cta home-cta-secondary btn-3d btn-3d-glass inline-flex items-center rounded-full border border-white/45 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <span>{bi(content.hero.ctaSecondary)}</span>
                  <span className="home-cta-arrow" aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </Explore3D>
      </section>

      <section className="stats-slab bg-white" aria-label={tc("home.trust1.title")}>
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-px border-x border-b border-slate-200 bg-slate-200 sm:grid-cols-4">
          {[
            [tc("hero.statPackages"), stats.packages],
            [tc("hero.statCottages"), cottages.length],
            [tc("hero.statVendors"), stats.vendors],
            [tc("hero.statBookings"), stats.bookings],
          ].map(([label, value]) => (
            <div key={String(label)} className="bg-white px-5 py-5 sm:px-6">
              <dt className="text-xs font-semibold uppercase text-slate-500">{String(label)}</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                <CountUp value={Number(value)} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <main className="mx-auto max-w-7xl space-y-16 px-4 py-14">

        {/* ============ GUIDED JOURNEY: explore -> choose -> see -> book ============ */}
        <Reveal>
          <section id="journey" aria-label={tc("journey.title")} className="scroll-mt-24">
            <SectionTitle title={tc("journey.title")} subtitle={tc("journey.subtitle")} />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { n: "1", icon: "🌊", title: tc("journey.step1.title"), body: tc("journey.step1.body"), href: "#top" },
                { n: "2", icon: "🚣", title: tc("journey.step2.title"), body: tc("journey.step2.body"), href: "#experience-coracle" },
                { n: "3", icon: "🎬", title: tc("journey.step3.title"), body: tc("journey.step3.body"), href: "#experiences" },
                { n: "4", icon: "🎟️", title: tc("journey.step4.title"), body: tc("journey.step4.body"), href: "/packages" },
              ].map((step) => (
                <li key={step.n}>
                  <TiltCard className="h-full rounded-3xl">
                    <Link
                      href={step.href}
                      className="depth-card group block h-full rounded-3xl border border-slate-200 bg-white p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                      <span className="tilt-layer-md inline-grid h-11 w-11 place-items-center rounded-2xl bg-teal-700 text-lg text-white" aria-hidden="true">
                        {step.icon}
                      </span>
                      <span className="ml-3 text-xs font-extrabold uppercase tracking-[0.2em] text-amber-600">{step.n} / 4</span>
                      <h3 className="tilt-layer-sm mt-4 font-bold text-slate-900">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.body}</p>
                      <span className="mt-3 inline-block text-xs font-bold uppercase tracking-wide text-teal-700 group-hover:underline">→</span>
                    </Link>
                  </TiltCard>
                </li>
              ))}
            </ol>
          </section>
        </Reveal>

        {/* ================= 3D VIDEO EXPERIENCES ================= */}
        <Reveal>
          <section id="experiences" className="scroll-mt-24 space-y-8">
            <SectionTitle title={tc("exp.title")} subtitle={tc("exp.subtitle")} />
            <ExperiencePanel
              id="experience-coracle"
              src="/images/hogenakkal-coracle-3d.mp4"
              poster="/images/hogenakkal-coracle-3d-poster.jpg"
              icon="🚣"
              title={tc("exp.coracle.title")}
              body={tc("exp.coracle.body")}
              ctaLabel={tc("exp.book")}
              ctaHref="/services/boats"
            />
            <ExperiencePanel
              id="experience-food"
              src="/images/hogenakkal-fish-fry-curry-3d.mp4"
              poster="/images/hogenakkal-fish-fry-curry-3d-poster.jpg"
              icon="🍽️"
              title={tc("exp.food.title")}
              body={tc("exp.food.body")}
              ctaLabel={tc("exp.book")}
              ctaHref="/services/restaurants"
              flip
            />
            <ExperiencePanel
              id="experience-stay"
              src="/images/hogenakkal-cottage-3d.mp4"
              poster="/images/hogenakkal-cottage-3d-poster.jpg"
              icon="🏠"
              title={tc("exp.stay.title")}
              body={tc("exp.stay.body")}
              ctaLabel={tc("exp.book")}
              ctaHref="/services/cottages"
            />
            <ExperiencePanel
              id="experience-massage"
              src="/images/hogenakkal-massage-3d.mp4"
              poster="/images/hogenakkal-massage-3d-poster.jpg"
              icon="💆"
              title={tc("exp.massage.title")}
              body={tc("exp.massage.body")}
              ctaLabel={tc("exp.book")}
              ctaHref="/services/massage"
              flip
            />
          </section>
        </Reveal>
        {/* ========================= EXPLORE ========================= */}
        <Reveal>
          <section>
            <SectionTitle title={tc("home.explore.title")} subtitle={tc("home.explore.subtitle")} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {SERVICE_CATEGORIES.map((s) => (
                <TiltCard key={s.label} className="h-full rounded-2xl">
                  <Link
                    href={s.href}
                    className="group block h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-300"
                  >
                    <span className="tilt-layer-md text-3xl transition group-hover:scale-110" style={{ display: "inline-block" }}>
                      {s.icon}
                    </span>
                    <h3 className="tilt-layer-sm mt-3 font-bold text-slate-900">{s.label}</h3>
                    <p className="mt-1 text-sm text-slate-600">{s.blurb}</p>
                    <span className="mt-3 inline-block text-xs font-bold uppercase tracking-wide text-teal-700 group-hover:underline">
                      {tc("home.browse")} →
                    </span>
                  </Link>
                </TiltCard>
              ))}
            </div>
          </section>
        </Reveal>

        {/* ====================== PREMIUM PACKAGES ==================== */}
        <Reveal>
          <section>
            <SectionTitle
              title={tc("home.premium.title")}
              subtitle={tc("home.premium.subtitle")}
              action={
                <Link href="/packages" className="text-sm font-bold text-teal-700 hover:underline">
                  {tc("home.premium.viewAll")}
                </Link>
              }
            />
            {featured.length === 0 ? (
              <p className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">{tc("home.empty.packages")}</p>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {featured.map((pkg, i) => (
                  <Reveal key={pkg.id} delay={i * 70}>
                    <PackageCard pkg={pkg} />
                  </Reveal>
                ))}
              </div>
            )}
          </section>
        </Reveal>

        {/* ========================= COMPARISON ======================= */}
        {comparePackages.length >= 2 ? (
          <Reveal>
            <section>
              <SectionTitle
                title={tc("home.compare.title")}
                subtitle={tc("home.compare.subtitle")}
                action={
                  <Link href="/packages/compare" className="text-sm font-bold text-teal-700 hover:underline">
                    {tc("home.compare.all")}
                  </Link>
                }
              />
              <ComparisonTable packages={comparePackages} />
            </section>
          </Reveal>
        ) : null}

        {/* ========================== COTTAGES ======================== */}
        <Reveal>
          <section>
            <SectionTitle
              title={tc("home.cottages.title")}
              subtitle={tc("home.cottages.subtitle")}
              action={
                <Link href="/services/cottages" className="text-sm font-bold text-teal-700 hover:underline">
                  {tc("home.cottages.all")}
                </Link>
              }
            />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {cottages.slice(0, 3).map((c, i) => (
                <Reveal key={c.id} delay={i * 70}>
                  <TiltCard className="h-full rounded-3xl">
                  <Link
                    href={`/services/cottages/${c.id}`}
                    className="block h-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
                  >
                    <Img src={c.photos?.[0]} alt={c.name} className="h-44 w-full" />
                    <div className="tilt-layer-sm p-4">
                      <h3 className="font-bold text-slate-900">{c.name}</h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {c.cottageType} · {c.acType} · {tc("svc.units")} {c.units.length}
                      </p>
                      <p className="mt-3 text-sm font-bold text-slate-900">
                        {tc("svc.from")} {inr(Number.isFinite(c.minPrice) ? Number(c.minPrice) : 0)} {tc("svc.perNight")}
                      </p>
                    </div>
                  </Link>
                  </TiltCard>
                </Reveal>
              ))}
            </div>
          </section>
        </Reveal>

        {/* ========================= FISH SHOPS ======================= */}
        <FishShopSection />

        {/* =========================== ABOUT ========================== */}
        <Reveal>
          <section className="section-depth grid items-center gap-8 rounded-3xl border border-slate-200 bg-white p-8 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <h2 className="shimmer-text text-3xl font-extrabold">{bi(content.about.title)}</h2>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">{bi(content.about.body)}</p>
              <div className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">
                  <span className="pulse-dot" /> {tc("common.liveAvailability")}
                </span>
                <Link href="/packages" className="btn-3d rounded-xl bg-teal-700 px-4 py-2 text-white hover:bg-teal-800">
                  {tc("nav.bookNow")}
                </Link>
              </div>
            </div>
            <div className="gallery-3d grid grid-cols-2 gap-3">
              {content.gallery.slice(0, 4).map((g, i) => (
                <div key={i} className="overflow-hidden rounded-2xl">
                  <Img src={g.image} alt={bi(g.caption)} className="h-32 w-full" />
                  <p className="mt-1 text-center text-[11px] text-slate-500">{bi(g.caption)}</p>
                </div>
              ))}
            </div>
          </section>
        </Reveal>

        {/* =========================== TRUST ========================== */}
        <Reveal>
          <section className="trust-depth section-depth grid gap-6 rounded-3xl bg-slate-900 p-8 text-white sm:grid-cols-3">
            <div>
              <h3 className="text-lg font-bold text-amber-300">{tc("home.trust1.title")}</h3>
              <p className="mt-2 text-sm text-slate-300">{tc("home.trust1.body")}</p>
            </div>
            <div>
              <h3 className="text-lg font-bold text-amber-300">{tc("home.trust2.title")}</h3>
              <p className="mt-2 text-sm text-slate-300">{tc("home.trust2.body")}</p>
            </div>
            <div>
              <h3 className="text-lg font-bold text-amber-300">{tc("home.trust3.title")}</h3>
              <p className="mt-2 text-sm text-slate-300">{tc("home.trust3.body")}</p>
            </div>
          </section>
        </Reveal>
      </main>

      <SiteFooter />
    </div>
  );
}

async function FishShopSection() {
  const [shops, tc] = await Promise.all([listFishShops({ approvedOnly: true }), getT()]);
  if (shops.length === 0) return null;
  return (
    <Reveal>
      <section>
        <SectionTitle
          title={tc("home.fish.title")}
          subtitle={tc("home.fish.subtitle")}
          action={
            <Link href="/services/fish-shops" className="text-sm font-bold text-teal-700 hover:underline">
              {tc("home.fish.all")}
            </Link>
          }
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shops.slice(0, 3).map((shop, i) => (
            <Reveal key={shop.id} delay={i * 70}>
              <TiltCard className="h-full rounded-3xl">
              <Link
                href={`/services/fish-shops/${shop.id}`}
                className="block h-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
              >
                <Img src={shop.photos?.[0]} alt={shop.name} className="h-44 w-full" />
                <div className="tilt-layer-sm space-y-2 p-4">
                  <h3 className="font-bold text-slate-900">{shop.name}</h3>
                  <p className="text-xs text-slate-500">
                    {shop.shopType} · min {shop.minOrderKg} kg{shop.homeDelivery ? " · delivery" : ""}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {shop.fish.slice(0, 4).map((f) => (
                      <span key={f.id} className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                        {f.localName || f.name} {inr(f.governmentPrice + f.vendorExtra)}/kg
                      </span>
                    ))}
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {shop.fish.filter((f) => f.available).length} {tc("home.fish.available")}
                  </p>
                </div>
              </Link>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>
    </Reveal>
  );
}

export const _unusedStat = Stat;
