"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { AuthState } from "@/lib/actions/auth";
import { PER_BOOKING_FEE, SUBSCRIPTION_PLANS } from "@/lib/billing";

const input =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600";

export const SERVICE_CATEGORIES = [
  { value: "COTTAGE", label: "Cottage / Homestay", role: "COTTAGE_VENDOR", icon: "🏡" },
  { value: "HOTEL", label: "Hotel / Rooms", role: "HOTEL_VENDOR", icon: "🏨" },
  { value: "BOAT", label: "Boat & Coracle Operator", role: "BOAT_OPERATOR", icon: "🛶" },
  { value: "MASSAGE", label: "Massage / Wellness", role: "MASSAGE_PROVIDER", icon: "💆" },
  { value: "RESTAURANT", label: "Restaurant", role: "RESTAURANT_VENDOR", icon: "🍽️" },
  { value: "FOOD_PREPARATION", label: "Food Preparation / Catering", role: "FOOD_PROVIDER", icon: "🍛" },
  { value: "FISH_SHOP", label: "Fish Shop", role: "FISH_SHOP_VENDOR", icon: "🐟" },
  { value: "ACTIVITY", label: "Tourist Activities / Guide", role: "FOOD_PROVIDER", icon: "📸" },
  { value: "CAB", label: "Cab / Pickup & Drop", role: "CAB_VENDOR", icon: "🚕" },
];

const STEPS = [
  { id: 1, title: "Business", ta: "வணிகம்" },
  { id: 2, title: "Location & media", ta: "இடம் & ஊடகம்" },
  { id: 3, title: "KYC documents", ta: "ஆவணங்கள்" },
  { id: 4, title: "Bank / payouts", ta: "வங்கி" },
  { id: 5, title: "Choose plan", ta: "திட்டம்" },
  { id: 6, title: "Review", ta: "சரிபார்ப்பு" },
];

export type OnboardingDefaults = {
  businessName?: string;
  ownerName?: string;
  mobile?: string;
  email?: string;
  serviceType?: string;
  address?: string;
  mapsUrl?: string;
  photos?: string;
  videos?: string;
  documents?: string;
  idProof?: string;
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  ifsc?: string;
  tradeLicence?: string;
};

function SubmitButton({ label: text }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-xl bg-teal-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
    >
      {pending ? "Submitting…" : text}
    </button>
  );
}

export function VendorOnboardingWizard({
  defaults = {},
  loggedIn,
  loginHref = "/login?next=/vendor/onboarding",
  action,
}: {
  defaults?: OnboardingDefaults;
  loggedIn: boolean;
  loginHref?: string;
  action: (formData: FormData) => void;
}) {
  const submitAction = action;
  const [step, setStep] = useState(1);
  const [serviceType, setServiceType] = useState(defaults.serviceType ?? "COTTAGE");
  const [plan, setPlan] = useState<"PER_BOOKING" | "MONTHLY">("PER_BOOKING");
  const [businessName, setBusinessName] = useState(defaults.businessName ?? "");
  const [ownerName, setOwnerName] = useState(defaults.ownerName ?? "");
  const [mobile, setMobile] = useState(defaults.mobile ?? "");
  const [email, setEmail] = useState(defaults.email ?? "");
  const [address, setAddress] = useState(defaults.address ?? "");

  const chosen = SERVICE_CATEGORIES.find((c) => c.value === serviceType);

  const canNext = () => {
    if (step === 1) return businessName.trim() !== "" && ownerName.trim() !== "" && mobile.trim() !== "";
    if (step === 2) return address.trim() !== "";
    if (step === 3) return true;
    if (step === 4) return true;
    return true;
  };

  const field = (
    name: string,
    labelText: string,
    value: string,
    setter: ((v: string) => void) | undefined,
    opts: { type?: string; required?: boolean; placeholder?: string; hint?: string } = {},
  ) => (
    <label className="block">
      <span className={label}>{labelText}</span>
      <input
        name={name}
        type={opts.type ?? "text"}
        required={opts.required}
        value={setter ? value : undefined}
        defaultValue={setter ? undefined : value}
        onChange={setter ? (e) => setter(e.target.value) : undefined}
        placeholder={opts.placeholder}
        className={input}
      />
      {opts.hint ? <span className="mt-1 block text-xs text-slate-500">{opts.hint}</span> : null}
    </label>
  );

  const area = (
    name: string,
    labelText: string,
    defaultValue?: string,
    opts: { rows?: number; hint?: string; placeholder?: string; onChange?: (value: string) => void } = {},
  ) => (
    <label className="block">
      <span className={label}>{labelText}</span>
      <textarea
        name={name}
        rows={opts.rows ?? 3}
        defaultValue={defaultValue}
        onChange={opts.onChange ? (e) => opts.onChange?.(e.target.value) : undefined}
        placeholder={opts.placeholder}
        className={input}
      />
      {opts.hint ? <span className="mt-1 block text-xs text-slate-500">{opts.hint}</span> : null}
    </label>
  );

  return (
    <form action={submitAction} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      {/* ---------------- progress rail ---------------- */}
      <div className="space-y-5">
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((s) => {
            const state = step === s.id ? "current" : step > s.id ? "done" : "todo";
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setStep(s.id)}
                  disabled={s.id > step}
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    state === "current"
                      ? "bg-teal-700 text-white"
                      : state === "done"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <span
                    className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${
                      state === "current" ? "bg-white/25" : state === "done" ? "bg-emerald-600 text-white" : "bg-slate-300"
                    }`}
                  >
                    {state === "done" ? "✓" : s.id}
                  </span>
                  {s.title}
                </button>
              </li>
            );
          })}
        </ol>

        {/* ---------------- step panels ---------------- */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <section hidden={step !== 1} className="space-y-4">
              <header>
                <h2 className="text-xl font-bold text-slate-900">1. Business identity</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Tell us who you are and what you offer. This appears on your public listing.
                </p>
              </header>

              <div>
                <span className={label}>What service do you offer?</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SERVICE_CATEGORIES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setServiceType(c.value)}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                        serviceType === c.value
                          ? "border-teal-600 bg-teal-50 ring-1 ring-teal-600"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <span className="text-xl">{c.icon}</span>
                      <span className="font-semibold text-slate-800">{c.label}</span>
                    </button>
                  ))}
                </div>
                <input type="hidden" name="serviceType" value={serviceType} />
              </div>

              {field("businessName", "Business / listing name", businessName, setBusinessName, {
                required: true,
                placeholder: chosen ? `e.g. ${chosen.label} — Hogenakkal` : "Business name",
              })}
              {field("ownerName", "Owner full name", ownerName, setOwnerName, { required: true })}
              <div className="grid gap-4 sm:grid-cols-2">
                {field("mobile", "Mobile number", mobile, setMobile, {
                  required: true,
                  placeholder: "+91 90000 00000",
                })}
                {field("email", "Email", email, setEmail, { type: "email" })}
              </div>
          </section>

          <section hidden={step !== 2} className="space-y-4">
              <header>
                <h2 className="text-xl font-bold text-slate-900">2. Location &amp; media</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Customers book what they can see. Add your exact location and real photos.
                </p>
              </header>
              {area("address", "Full address", defaults.address, { rows: 3, placeholder: "Street, Hogenakkal, Dharmapuri 636857", onChange: setAddress })}
              {field("mapsUrl", "Google Maps link", defaults.mapsUrl ?? "", undefined, {
                placeholder: "https://maps.app.goo.gl/…",
                hint: "Paste your Google Maps share link so customers can navigate to you.",
              })}
              {area("photos", "Photo URLs (one per line)", defaults.photos, {
                rows: 4,
                hint: "Exterior, rooms, boats, food, staff — minimum 3 photos recommended.",
              })}
              {area("videos", "Video URLs (optional, one per line)", defaults.videos, { rows: 2 })}
          </section>

          <section hidden={step !== 3} className="space-y-4">
              <header>
                <h2 className="text-xl font-bold text-slate-900">3. KYC documents</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Required by admin before your listing goes live. Your data stays private.
                </p>
              </header>
              <div className="grid gap-4 sm:grid-cols-2">
                {field("tradeLicence", "Trade / GST licence number", defaults.tradeLicence ?? "", undefined, {
                  placeholder: "33ABCDE1234F1Z5",
                })}
                {field("idProof", "ID proof (Aadhaar / DL / PAN)", defaults.idProof ?? "", undefined, {
                  placeholder: "Aadhaar XXXX XXXX 1234",
                })}
              </div>
              {area("documents", "Other documents (one per line)", defaults.documents, {
                rows: 4,
                hint: "FSSAI licence, boat registration, life-jacket compliance, tourism registration…",
              })}
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                Admin verifies every document. Listings stay hidden from customers until approval.
              </div>
          </section>

          <section hidden={step !== 4} className="space-y-4">
              <header>
                <h2 className="text-xl font-bold text-slate-900">4. Bank &amp; payouts</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Where we send your settlement after each completed service.
                </p>
              </header>
              <div className="grid gap-4 sm:grid-cols-2">
                {field("bankName", "Bank name", defaults.bankName ?? "", undefined, { placeholder: "Indian Bank" })}
                {field("accountName", "Account holder name", defaults.accountName ?? "", undefined)}
                {field("accountNumber", "Account number", defaults.accountNumber ?? "", undefined)}
                {field("ifsc", "IFSC code", defaults.ifsc ?? "", undefined, { placeholder: "IDIB000D012" })}
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                Settlements are released by admin after service completion. Details are visible only to you and admin.
              </div>
          </section>

          <section hidden={step !== 5} className="space-y-4">
              <header>
                <h2 className="text-xl font-bold text-slate-900">5. Choose your plan</h2>
                <p className="mt-1 text-sm text-slate-600">
                  No commission on your revenue. Pick flat per-booking, or go Premium for unlimited bookings.
                </p>
              </header>

              <div className="grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPlan("PER_BOOKING")}
                  className={`rounded-2xl border-2 p-5 text-left transition ${
                    plan === "PER_BOOKING" ? "border-teal-600 bg-teal-50" : "border-slate-200 bg-white"
                  }`}
                >
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Option B</p>
                  <p className="mt-1 text-3xl font-extrabold text-slate-900">₹{PER_BOOKING_FEE}</p>
                  <p className="text-sm font-semibold text-slate-600">per booking</p>
                  <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <li>✓ Flat fee — never a % of your revenue</li>
                    <li>✓ Charged only on confirmed bookings</li>
                    <li>✓ No monthly commitment</li>
                    <li className="text-slate-500">Best under 3 bookings/month</li>
                  </ul>
                </button>

                <button
                  type="button"
                  onClick={() => setPlan("MONTHLY")}
                  className={`relative rounded-2xl border-2 p-5 text-left transition ${
                    plan === "MONTHLY" ? "border-amber-500 bg-amber-50" : "border-slate-200 bg-white"
                  }`}
                >
                  <span className="absolute right-4 top-4 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-900">
                    POPULAR
                  </span>
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-600">Option A · Premium</p>
                  <p className="mt-1 text-3xl font-extrabold text-slate-900">₹{SUBSCRIPTION_PLANS.MONTHLY.amount}</p>
                  <p className="text-sm font-semibold text-slate-600">per month</p>
                  <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <li>✓ Unlimited bookings — ₹0 per booking</li>
                    <li>✓ Premium badge &amp; priority ranking</li>
                    <li>✓ Included in packages &amp; custom trips</li>
                    <li className="font-semibold text-emerald-700">Pays for itself after 3 bookings</li>
                  </ul>
                </button>
              </div>
              <input type="hidden" name="billingModel" value={plan} />

              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                {plan === "MONTHLY" ? (
                  <>
                    You selected <strong>Premium Monthly — ₹{SUBSCRIPTION_PLANS.MONTHLY.amount}/month</strong>. We&apos;ll
                    activate it immediately after admin approval and you can start taking unlimited bookings with no
                    per-booking fee.
                  </>
                ) : (
                  <>
                    You selected <strong>Pay per booking — ₹{PER_BOOKING_FEE}/booking</strong>. Nothing is charged until a
                    customer&apos;s booking is confirmed. You can upgrade to Premium any time from your dashboard.
                  </>
                )}
              </div>
          </section>

          <section hidden={step !== 6} className="space-y-4">
              <header>
                <h2 className="text-xl font-bold text-slate-900">6. Review &amp; submit</h2>
                <p className="mt-1 text-sm text-slate-600">Check everything, then submit for admin verification.</p>
              </header>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {[
                  ["Service", chosen ? `${chosen.icon} ${chosen.label}` : "—"],
                  ["Business", businessName || "—"],
                  ["Owner", ownerName || "—"],
                  ["Mobile", mobile || "—"],
                  ["Email", email || "—"],
                  ["Address", address || "—"],
                  [
                    "Plan",
                    plan === "MONTHLY"
                      ? `Premium Monthly · ₹${SUBSCRIPTION_PLANS.MONTHLY.amount}/month`
                      : `Pay per booking · ₹${PER_BOOKING_FEE}/booking`,
                  ],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{k}</dt>
                    <dd className="font-semibold text-slate-900">{v}</dd>
                  </div>
                ))}
              </dl>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" name="agree" required className="mt-0.5" />
                <span>
                  I confirm the details are accurate and I agree to honour the government/base prices configured by the
                  admin, and to the platform fee for my chosen plan.
                </span>
              </label>

              {!loggedIn ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-bold">You&apos;re not signed in</p>
                  <p className="mt-1">
                    Create a free vendor account or sign in first — your answers are kept and you&apos;ll continue from
                    here.
                  </p>
                  <a
                    href={loginHref}
                    className="mt-3 inline-block rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
                  >
                    Sign in / create account
                  </a>
                </div>
              ) : null}
          </section>

          {/* ---------------- nav buttons ---------------- */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => setStep(Math.max(1, step - 1))}
              disabled={step === 1}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              ← Back
            </button>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-500">
                Step {step} of {STEPS.length}
              </span>
              {step < STEPS.length ? (
                <button
                  type="button"
                  onClick={() => canNext() && setStep(step + 1)}
                  disabled={!canNext()}
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                >
                  Next →
                </button>
              ) : (
                <SubmitButton label="Submit for verification" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- live summary rail ---------------- */}
      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Your application</p>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Service</span>
              <span className="text-right font-semibold text-slate-900">
                {chosen ? `${chosen.icon} ${chosen.label}` : "—"}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Business</span>
              <span className="text-right font-semibold text-slate-900">{businessName || "—"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Contact</span>
              <span className="text-right font-semibold text-slate-900">{mobile || "—"}</span>
            </div>
            <div className="border-t border-slate-100 pt-2">
              <span className="text-slate-500">Plan</span>
              <p className="mt-1 font-bold text-slate-900">
                {plan === "MONTHLY"
                  ? `Premium · ₹${SUBSCRIPTION_PLANS.MONTHLY.amount}/month`
                  : `Per booking · ₹${PER_BOOKING_FEE}`}
              </p>
              <p className="text-xs text-slate-500">
                {plan === "MONTHLY" ? "Unlimited bookings, no per-booking fee" : "Flat fee on confirmed bookings only"}
              </p>
            </div>
          </div>
          <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
            ✓ Zero commission on your revenue
          </div>
        </div>

        <div className="rounded-3xl bg-slate-900 p-5 text-sm text-slate-300">
          <p className="font-bold text-white">What happens next</p>
          <ol className="mt-3 space-y-2">
            <li>1. Admin verifies your documents &amp; ID</li>
            <li>2. Your plan activates on approval</li>
            <li>3. Add your services &amp; pricing</li>
            <li>4. Receive bookings and scan QR tickets</li>
            <li>5. Get settled after each service</li>
          </ol>
        </div>
      </aside>
    </form>
  );
}
