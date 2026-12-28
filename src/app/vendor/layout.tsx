import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSession, isAdmin, isVendor } from "@/lib/auth";
import { logoutAction } from "@/lib/actions/auth";

const NAV = [
  { href: "/vendor", label: "Dashboard" },
  { href: "/vendor/onboarding", label: "Onboarding / KYC" },
  { href: "/vendor/availability", label: "Availability & refunds" },
  { href: "/vendor/cottage", label: "Cottage & units" },
  { href: "/vendor/activities", label: "Activities" },
  { href: "/vendor/cab", label: "Cab & pickup" },
  { href: "/vendor/trips", label: "Trip desk" },
  { href: "/vendor/services", label: "Services & pricing" },
  { href: "/vendor/fish-shop", label: "Fish shop" },
  { href: "/vendor/bookings", label: "Bookings & QR" },
  { href: "/vendor/billing", label: "Billing & plan" },
];

export default async function VendorLayout({ children }: { children: ReactNode }) {
  const session = await getSession();

  if (!session) {
    redirect("/login?next=/vendor/onboarding");
  }
  if (!isVendor(session.role) && !isAdmin(session.role)) {
    redirect("/account/bookings");
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-800 bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-white">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-600">🌊</span>
            <span className="text-sm font-bold">Vendor Portal</span>
          </Link>
          <nav className="flex flex-wrap gap-1 text-sm">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-xs text-slate-300">
            <span>{session.name}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase">
              {session.role.replaceAll("_", " ")}
            </span>
            <Link href="/" className="rounded-lg border border-white/20 px-3 py-1.5 font-semibold hover:bg-white/10">
              Customer site
            </Link>
            <form action={logoutAction}>
              <button className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8">{children}</main>
    </div>
  );
}
