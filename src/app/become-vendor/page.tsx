import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Card, SectionTitle } from "@/components/ui";
import { PER_BOOKING_FEE, SUBSCRIPTION_PLANS } from "@/lib/billing";
import { SERVICE_CATEGORIES } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { ExperienceVideo } from "@/components/video-panel";

export default async function BecomeVendorPage() {
  const locale = await getLocale();
  const ta = locale === "ta";

  const steps = ta
    ? [
        ["கணக்கை உருவாக்கு", "இலவச விற்பனையாளர் கணக்கு — கட்டணம் இல்லை."],
        ["விவரங்களை நிரப்பு", "6 படிகள்: வணிகம், இடம், ஆவணங்கள், வங்கி, திட்டம்."],
        ["திட்டத்தைத் தேர்வு செய்", `ரூ.${PER_BOOKING_FEE}/முன்பதிவு அல்லது ரூ.${SUBSCRIPTION_PLANS.MONTHLY.amount}/மாதம்.`],
        ["அங்கீகாரம்", "நிர்வாகம் உங்கள் ஆவணங்களை சரிபார்க்கும்."],
        ["சேவைகளை சேர்", "விலை, புகைப்படம், கிடைக்கும் தன்மை."],
        ["வருவாய் ஈட்டு", "முன்பதிவுகள் பெறுங்கள், QR ஸ்கேன் செய்யுங்கள், செட்டில்மென்ட் பெறுங்கள்."],
      ]
    : [
        ["Create your account", "Free vendor account — no signup fee."],
        ["Fill the 6-step form", "Business, location, KYC, bank, plan."],
        ["Pick your plan", `₹${PER_BOOKING_FEE}/booking or ₹${SUBSCRIPTION_PLANS.MONTHLY.amount}/month Premium.`],
        ["Get approved", "Admin verifies your documents and ID."],
        ["Add your services", "Pricing, photos and availability."],
        ["Start earning", "Receive bookings, scan QR, get settled."],
      ];

  const faqs = ta
    ? [
        ["கமிஷன் வசூலிக்கிறீர்களா?", "இல்லை. உங்கள் வருவாயில் எந்த சதவீதமும் இல்லை. நிலையான கட்டணம் மட்டுமே."],
        [
          "ரூ.49 எப்போது வசூலிக்கப்படுகிறது?",
          "ஒரு வாடிக்கையாளரின் முன்பதிவு உறுதிப்படுத்தப்பட்ட பிறகு மட்டும். ரத்து செய்யப்பட்ட முன்பதிவுகளுக்கு கட்டணம் இல்லை.",
        ],
        [
          "பிரீமியம் ரூ.99 எப்படி லாபகரம்?",
          "மாதம் 3 முன்பதிவுகளுக்கு மேல் இருந்தால் பிரீமியம் சிக்கனம். அதற்கு மேல் ஒரு முன்பதிவுக்கும் கட்டணம் இல்லை.",
        ],
        ["எப்போது தொடங்கலாம்?", "ஆவணங்கள் அங்கீகரிக்கப்பட்டவுடன் உடனடியாக."],
      ]
    : [
        ["Do you take commission?", "No. There is no percentage of your revenue — only a flat fee or a subscription."],
        [
          "When is ₹49 charged?",
          "Only after a customer's booking is confirmed. Cancelled bookings are never charged.",
        ],
        [
          "Why is ₹99 Premium better?",
          "Above 3 bookings a month Premium is cheaper, and you pay nothing per booking after that.",
        ],
        ["When can I start?", "As soon as admin approves your documents."],
      ];

  return (
    <div className="min-h-screen">
      <SiteHeader />

      {/* hero */}
      <section className="relative isolate overflow-hidden bg-slate-900">
        <div className="absolute inset-0 z-0" aria-hidden="true">
          <ExperienceVideo src="/images/hogenakkal-fish-fry-curry-3d.mp4" poster="/images/hogenakkal-fish-fry-curry-3d-poster.jpg" eager />
        </div>
        <div className="page-video-scrim pointer-events-none absolute inset-0 z-[1]" aria-hidden="true" />
        <div className="hero-copy-3d relative z-[2] mx-auto max-w-7xl px-4 py-16 sm:py-20">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-amber-300 ring-1 ring-white/20">
            {ta ? "விற்பனையாளர் கூட்டாளர் திட்டம்" : "Vendor Partner Programme"}
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-tight text-white sm:text-5xl">
            {ta
              ? "ஹோகேனக்கலில் உங்கள் வணிகத்தை பதிவு செய்யுங்கள்"
              : "List your business on Hogenakkal's official booking platform"}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-teal-50">
            {ta
              ? "குடிசை, விடுதி, படகு, மசாஜ், உணவு, மீன் கடை அல்லது சுற்றுலா சேவை — ஆன்லைனில் முன்பதிவுகளைப் பெறுங்கள். உங்கள் வருவாயில் கமிஷன் இல்லை."
              : "Cottage, hotel, boat, massage, food, fish shop or tourist activity — take bookings online with zero commission on your revenue."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/vendor/onboarding"
              className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-900 shadow-lg shadow-amber-500/25 hover:bg-amber-400"
            >
              {ta ? "இலவச பதிவு தொடங்கு" : "Start free onboarding"}
            </Link>
            <Link
              href="/login"
              className="rounded-xl bg-white/10 px-6 py-3 text-sm font-bold text-white ring-1 ring-white/30 hover:bg-white/20"
            >
              {ta ? "ஏற்கனவே கணக்கு உள்ளதா?" : "Already registered?"}
            </Link>
          </div>
          <div className="mt-10 grid max-w-3xl gap-4 sm:grid-cols-3">
            {[
              [ta ? "0% கமிஷன்" : "0% commission", ta ? "வருவாய் பங்கு இல்லை" : "No revenue share"],
              [ta ? "8 வகைகள்" : "8 categories", ta ? "எதையும் பட்டியலிடலாம்" : "List anything we support"],
              [ta ? "QR டிக்கெட்" : "QR tickets", ta ? "தானியங்கி சரிபார்ப்பு" : "Automatic verification"],
            ].map(([a, b]) => (
              <div key={a} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
                <p className="text-xl font-extrabold text-white">{a}</p>
                <p className="text-xs text-teal-100">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl space-y-16 px-4 py-14">
        {/* ---------- plans ---------- */}
        <section>
          <SectionTitle
            title={ta ? "இரண்டு தெளிவான திட்டங்கள்" : "Two clear plans"}
            subtitle={
              ta
                ? "உங்கள் வருவாயில் கமிஷன் இல்லை. நிலையான முன்பதிவு கட்டணம் அல்லது மாத பிரீமியம் — உங்களுக்கு எது சிக்கனம் என்பதைத் தேர்வு செய்யுங்கள்."
                : "We never take a share of your revenue. Choose a flat per-booking fee or a monthly Premium subscription — whichever is cheaper for your volume."
            }
          />
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Option B */}
            <Card className="p-7">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-600">
                  {ta ? "விருப்பம் B" : "Option B"}
                </span>
              </div>
              <p className="mt-4 text-4xl font-extrabold text-slate-900">₹{PER_BOOKING_FEE}</p>
              <p className="text-sm font-semibold text-slate-600">{ta ? "ஒரு முன்பதிவுக்கு" : "per booking"}</p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  ta ? "உங்கள் வருவாயில் சதவீதம் இல்லை" : "Never a percentage of your revenue",
                  ta ? "உறுதிப்படுத்தப்பட்ட முன்பதிவுகளுக்கு மட்டும்" : "Charged only on confirmed bookings",
                  ta ? "மாத கடமை இல்லை" : "No monthly commitment",
                  ta ? "எப்போது வேண்டுமானாலும் பிரீமியத்திற்கு மாறலாம்" : "Upgrade to Premium any time",
                ].map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-teal-600">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                {ta
                  ? "மாதம் 3 முன்பதிவுகளுக்குக் கீழ் இருப்பவர்களுக்கு சிறந்தது."
                  : "Best if you expect fewer than 3 bookings a month."}
              </p>
              <Link
                href="/vendor/onboarding"
                className="mt-5 block rounded-xl border-2 border-teal-700 py-3 text-center text-sm font-bold text-teal-800 hover:bg-teal-50"
              >
                {ta ? "இந்த திட்டத்துடன் தொடங்கு" : "Start with this plan"}
              </Link>
            </Card>

            {/* Option A */}
            <Card className="relative border-amber-300 p-7 ring-2 ring-amber-400">
              <span className="absolute -top-3 right-6 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-slate-900">
                {ta ? "பிரபலம்" : "MOST POPULAR"}
              </span>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-700">
                  {ta ? "விருப்பம் A · பிரீமியம்" : "Option A · Premium"}
                </span>
              </div>
              <p className="mt-4 text-4xl font-extrabold text-slate-900">₹{SUBSCRIPTION_PLANS.MONTHLY.amount}</p>
              <p className="text-sm font-semibold text-slate-600">
                {ta ? "ஒரு மாதத்திற்கு" : "per month"}
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  ta ? "வரம்பற்ற முன்பதிவுகள் — ஒரு முன்பதிவுக்கும் கட்டணம் இல்லை" : "Unlimited bookings — ₹0 per booking",
                  ta ? "பிரீமியம் பேட்ஜ் & முன்னுரிமை வரிசை" : "Premium badge & priority ranking",
                  ta ? "தொகுப்புகள் & தனிப்பயன் பயணங்களில் சேர்க்கப்படும்" : "Included in packages & custom trips",
                  ta ? "3 முன்பதிவுகளில் செலவு ஈடுகட்டும்" : `Pays for itself after ${Math.ceil(SUBSCRIPTION_PLANS.MONTHLY.amount / PER_BOOKING_FEE)} bookings`,
                ].map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-amber-600">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                {ta
                  ? "மாதம் 3 முன்பதிவுகளுக்கு மேல் இருப்பவர்களுக்கு சிறந்தது."
                  : `Best if you expect 3+ bookings a month — you'd pay ₹${3 * PER_BOOKING_FEE} on Option B versus ₹${SUBSCRIPTION_PLANS.MONTHLY.amount} here.`}
              </p>
              <Link
                href="/vendor/onboarding"
                className="mt-5 block rounded-xl bg-amber-500 py-3 text-center text-sm font-bold text-slate-900 hover:bg-amber-400"
              >
                {ta ? `ரூ.${SUBSCRIPTION_PLANS.MONTHLY.amount}/மாதம் பிரீமியத்தில் தொடங்கு` : `Start Premium at ₹${SUBSCRIPTION_PLANS.MONTHLY.amount}/mo`}
              </Link>
            </Card>
          </div>
        </section>

        {/* ---------- categories ---------- */}
        <section>
          <SectionTitle
            title={ta ? "என்ன பட்டியலிடலாம்" : "What you can list"}
            subtitle={
              ta
                ? "ஒவ்வொரு வகையும் சொந்த டாஷ்போர்டு, விலை கட்டுப்பாடு மற்றும் முன்பதிவு நிர்வாகத்துடன்."
                : "Each category gets its own dashboard, pricing controls and booking management."
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICE_CATEGORIES.map((c) => (
              <div key={c.type} className="lift rounded-2xl border border-slate-200 bg-white p-5">
                <span className="text-3xl">{c.icon}</span>
                <h3 className="mt-3 font-bold text-slate-900">{c.label}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {ta ? "சொந்த டாஷ்போர்டு & விலை கட்டுப்பாடு" : "Own dashboard & pricing controls"}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- how it works ---------- */}
        <section>
          <SectionTitle title={ta ? "எப்படி செயல்படுகிறது" : "How it works"} />
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {steps.map(([title, body], i) => (
              <li key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-3 font-bold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- faq ---------- */}
        <section>
          <SectionTitle title={ta ? "கேள்விகள்" : "Common questions"} />
          <div className="grid gap-4 lg:grid-cols-2">
            {faqs.map(([q, a]) => (
              <Card key={q} className="p-5">
                <p className="font-bold text-slate-900">{q}</p>
                <p className="mt-2 text-sm text-slate-600">{a}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* ---------- cta ---------- */}
        <section className="rounded-3xl bg-slate-900 px-8 py-12 text-center">
          <h2 className="text-3xl font-extrabold text-white">
            {ta ? "இன்றே தொடங்குங்கள்" : "Ready to start?"}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-300">
            {ta
              ? "பதிவு இலவசம். நீங்கள் தேர்வு செய்யும் திட்டத்திற்கு மட்டுமே கட்டணம்."
              : "Onboarding is free. You only pay for the plan you choose."}
          </p>
          <Link
            href="/vendor/onboarding"
            className="mt-6 inline-block rounded-xl bg-amber-500 px-8 py-3.5 text-sm font-bold text-slate-900 hover:bg-amber-400"
          >
            {ta ? "விற்பனையாளர் பதிவைத் தொடங்கு" : "Begin vendor onboarding"}
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
