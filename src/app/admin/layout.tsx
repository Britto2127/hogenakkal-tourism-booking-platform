import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSession, isAdmin } from "@/lib/auth";
import { logoutAction } from "@/lib/actions/auth";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/packages", label: "Packages" },
  { href: "/admin/approvals", label: "Vendors & approvals" },
  { href: "/admin/pricing", label: "Price engine" },
  { href: "/admin/billing", label: "Billing & tickets" },
  { href: "/admin/commission", label: "Commission" },
  { href: "/admin/availability", label: "Availability" },
  { href: "/admin/content", label: "Content & images" },
  { href: "/admin/bookings", label: "Bookings & payments" },
  { href: "/admin/reports", label: "Reports & settlements" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin");
  if (!isAdmin(session.role)) redirect("/account/bookings");

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-800 bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-white">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500 text-slate-900">⚙️</span>
            <span className="text-sm font-bold">Admin Panel</span>
          </Link>
          <nav className="flex flex-wrap gap-1 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/10 hover:text-white">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-xs text-slate-300">
            <span>{session.name}</span>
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
