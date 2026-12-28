import Link from "next/link";
import { getLocale, getT } from "@/lib/locale";
import { getSession, homePathForRole, isAdmin, isVendor } from "@/lib/auth";
import { logoutAction } from "@/lib/actions/auth";
import { SERVICE_CATEGORIES } from "@/lib/format";
import { getSiteContent } from "@/lib/content";
import { LanguageToggle } from "./language-toggle";

export async function SiteHeader({ overlay = false }: { overlay?: boolean } = {}) {
  const [session, locale, tc, content] = await Promise.all([getSession(), getLocale(), getT(), getSiteContent()]);

  const links: { href: string; key: Parameters<typeof tc>[0] }[] = [
    { href: "/packages", key: "nav.packages" },
    { href: "/services/cottages", key: "nav.cottages" },
    { href: "/services/hotels", key: "nav.hotels" },
    { href: "/services/boats", key: "nav.boats" },
    { href: "/services/massage", key: "nav.massage" },
    { href: "/services/restaurants", key: "nav.food" },
    { href: "/services/fish-shops", key: "nav.fish" },
    { href: "/services/activities", key: "nav.activities" },
  ];

  return (
    <header className={overlay ? "site-header-overlay absolute inset-x-0 top-0 z-40 border-b border-white/10 bg-slate-950/30 text-white backdrop-blur-md" : "sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur"}>
      <div className="mx-auto flex max-w-[1500px] items-center gap-2 px-3 py-3 sm:px-4 xl:gap-2 2xl:gap-3">
        <Link href="/" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-700 text-lg text-white">🌊</span>
          <span className="leading-tight">
            <span className="block text-sm font-extrabold tracking-tight text-slate-900">{tc("brand.name")}</span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-700 sm:block">
              {tc("brand.tagline")}
            </span>
          </span>
        </Link>

        <nav className="ml-2 hidden items-center gap-0 whitespace-nowrap text-[13px] font-medium text-slate-700 xl:flex 2xl:ml-3 2xl:text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-lg px-1.5 py-2 hover:bg-slate-100 2xl:px-2.5">
              {tc(l.key)}
            </Link>
          ))}
          <Link href="/custom-trip" className="whitespace-nowrap rounded-lg px-1.5 py-2 font-semibold text-amber-700 hover:bg-amber-50 2xl:px-2.5">
            {tc("nav.customTrip")}
          </Link>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap text-sm sm:gap-1.5 2xl:gap-2">
          <LanguageToggle current={locale} />
          {session ? (
            <>
              <Link
                href={isAdmin(session.role) ? "/admin" : isVendor(session.role) ? "/vendor" : "/account/bookings"}
                className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {isAdmin(session.role)
                  ? tc("nav.admin")
                  : isVendor(session.role)
                    ? tc("nav.vendor")
                    : tc("nav.myBookings")}
              </Link>
              <span className="hidden text-xs text-slate-500 sm:inline">{session.name}</span>
              <form action={logoutAction}>
                <button className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  {tc("nav.signOut")}
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="whitespace-nowrap rounded-xl px-1.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 2xl:px-3">
                {tc("nav.signIn")}
              </Link>
              <Link
                href="/become-vendor"
                className="hidden whitespace-nowrap rounded-xl border border-teal-700 px-2.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 min-[1400px]:inline 2xl:px-3"
              >
                {tc("nav.becomeVendor")}
              </Link>
              <Link
                href="/packages"
                className="whitespace-nowrap rounded-xl bg-amber-500 px-2.5 py-2 text-xs font-bold text-slate-900 hover:bg-amber-400 2xl:px-3"
              >
                {tc("nav.bookNow")}
              </Link>
            </>
          )}
        </div>
      </div>

      {/* mobile category strip */}
      <div className="flex gap-2 overflow-x-auto border-t border-slate-100 px-4 py-2 text-xs font-semibold text-slate-600 xl:hidden">
        <Link href="/packages" className="whitespace-nowrap rounded-full bg-amber-100 px-3.5 py-2.5 text-amber-800">
          {tc("nav.packages")}
        </Link>
        {SERVICE_CATEGORIES.map((s) => (
          <Link key={s.label} href={s.href} className="whitespace-nowrap rounded-full bg-slate-100 px-3.5 py-2.5">
            {s.icon} {s.label}
          </Link>
        ))}
        <Link href="/custom-trip" className="whitespace-nowrap rounded-full bg-teal-100 px-3.5 py-2.5 text-teal-800">
          {tc("nav.customTrip")}
        </Link>
      </div>
      {content.business.advanceHoldMinutes > 0 ? null : null}
    </header>
  );
}

export async function SiteFooter() {
  const [locale, tc, content] = await Promise.all([getLocale(), getT(), getSiteContent()]);
  const pickBi = (v: { en: string; ta: string }) => (locale === "ta" ? v.ta || v.en : v.en || v.ta);

  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-bold text-white">{tc("brand.platform")}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{pickBi(content.about.body)}</p>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-white">{tc("home.explore.title")}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {SERVICE_CATEGORIES.map((s) => (
              <li key={s.label}>
                <Link href={s.href} className="hover:text-white">
                  {s.icon} {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-white">Partners / கூட்டாளர்கள்</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/become-vendor" className="hover:text-white">{tc("nav.becomeVendor")}</Link></li>
            <li><Link href="/vendor/onboarding" className="hover:text-white">{tc("vendor.onboarding")}</Link></li>
            <li><Link href="/vendor/billing" className="hover:text-white">Billing &amp; plans</Link></li>
            <li><Link href="/vendor" className="hover:text-white">{tc("nav.vendor")}</Link></li>
            <li><Link href="/admin" className="hover:text-white">{tc("nav.admin")}</Link></li>
            <li><Link href="/packages/compare" className="hover:text-white">{tc("nav.compare")}</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-white">Support / உதவி</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li>{pickBi(content.contact.address)}</li>
            <li>
              <a href={`tel:${content.contact.phone}`} className="hover:text-white">{content.contact.phone}</a>
            </li>
            <li>
              <a href={`mailto:${content.contact.email}`} className="hover:text-white">{content.contact.email}</a>
            </li>
            <li>{tc("home.trust2.title")}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {tc("brand.platform")}
      </div>
    </footer>
  );
}
