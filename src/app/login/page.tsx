import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { LoginForm, RegisterForm } from "@/components/auth-forms";
import { getSession, homePathForRole } from "@/lib/auth";
import { ExperienceVideo } from "@/components/video-panel";

const DEMO = [
  ["Admin", "admin@hogenakkal.travel", "admin123"],
  ["Admin (alias)", "admin@hogenakkal.in", "admin123"],
  ["Cottage vendor", "cottage@hogenakkal.travel", "vendor123"],
  ["Boat operator", "boat@hogenakkal.travel", "vendor123"],
  ["Customer", "customer@hogenakkal.travel", "customer123"],
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; tab?: string; role?: string }>;
}) {
  const session = await getSession();
  const { next, tab, role } = await searchParams;
  if (session) redirect(next && next.startsWith("/") ? next : homePathForRole(session.role));
  const register = tab === "register";

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-2">
        <div className="experience-panel relative min-h-[300px] overflow-hidden rounded-[2rem] bg-[#173c3b] lg:min-h-full">
          <ExperienceVideo
            src={register ? "/images/hogenakkal-massage-3d.mp4" : "/images/hogenakkal-cottage-3d.mp4"}
            poster={register ? "/images/hogenakkal-massage-3d-poster.jpg" : "/images/hogenakkal-cottage-3d-poster.jpg"}
            className="absolute inset-0"
            eager
          />
          <div className="page-video-scrim pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="hero-copy-3d absolute bottom-0 left-0 p-7 text-white">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">Hogenakkal · 3D</p>
            <p className="mt-2 max-w-sm text-2xl font-extrabold leading-tight">
              {register ? "Your Hogenakkal business, beautifully booked." : "Falls, coracles, fish fry & riverside stays."}
            </p>
          </div>
        </div>
        <div className="auth-3d-card rounded-[2rem] border border-slate-200 bg-white p-7">
          <h1 className="text-2xl font-extrabold text-slate-900">{register ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {register
              ? "Book as a customer or register your cottage, hotel, boat, massage, food or activity business."
              : "Sign in to manage bookings, QR tickets and vendor services."}
          </p>
          <div className="mt-6">
            {register ? <RegisterForm role={role ?? (tab === "register" ? "CUSTOMER" : undefined)} next={next} /> : <LoginForm next={next} />}
          </div>
        </div>

        <div className="grid gap-4 lg:col-span-2 sm:grid-cols-2">
          {process.env.NODE_ENV !== "production" ? (
            <div className="rounded-3xl bg-slate-900 p-7 text-slate-200">
              <h2 className="text-lg font-bold text-white">Demo accounts</h2>
              <p className="mt-1 text-sm text-slate-400">Seeded for quick evaluation of every role.</p>
              <ul className="mt-4 space-y-2 text-sm">
                {DEMO.map(([role, email, pass]) => (
                  <li key={email} className="rounded-xl bg-white/5 px-3 py-2">
                    <span className="font-semibold text-amber-300">{role}</span>
                    <span className="block text-slate-300">{email}</span>
                    <span className="block text-xs text-slate-500">password: {pass}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            <p className="font-bold">Vendor onboarding</p>
            <p className="mt-1">
              Register as a vendor to submit cottage details, photos, documents, ID proof and bank details. Admin
              verifies and approves before your inventory goes live.
            </p>
            <a href="/become-vendor" className="mt-3 inline-block font-bold underline">
              See plans &amp; become a vendor →
            </a>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
