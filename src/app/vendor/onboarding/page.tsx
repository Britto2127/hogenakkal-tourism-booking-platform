import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { vendors } from "@/db/schema";
import { Card, SectionTitle, StatusPill } from "@/components/ui";
import { VendorOnboardingWizard, type OnboardingDefaults } from "@/components/vendor-onboarding";
import { getSession, isVendor } from "@/lib/auth";
import { vendorOnboardingAction } from "@/lib/actions/auth";
import { PER_BOOKING_FEE, SUBSCRIPTION_PLANS, isSubscriptionActive } from "@/lib/billing";
import { formatDate } from "@/lib/format";

export default async function VendorOnboardingPage() {
  const session = await getSession();
  const rows = session?.userId ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1) : [];
  const v = rows[0];
  const active = v ? isSubscriptionActive(v) : false;

  const defaults: OnboardingDefaults = v
    ? {
        businessName: v.businessName,
        ownerName: v.ownerName,
        mobile: v.mobile,
        email: v.email,
        serviceType: v.serviceType,
        address: v.address ?? "",
        mapsUrl: v.mapsUrl ?? "",
        photos: (v.photos ?? []).join("\n"),
        videos: (v.videos ?? []).join("\n"),
        documents: (v.documents ?? []).map((d) => d.label).join("\n"),
        idProof: (v.idProof ?? [])[0]?.label ?? "",
        bankName: v.bank?.bank ?? "",
        accountName: v.bank?.accountName ?? "",
        accountNumber: v.bank?.accountNumber ?? "",
        ifsc: v.bank?.ifsc ?? "",
      }
    : {};

  return (
    <>
      <SectionTitle
        title="Vendor onboarding"
        subtitle="Six structured steps. Your progress is summarised live on the right, and nothing goes live until admin verifies your documents."
        action={v ? <StatusPill status={v.status} /> : <StatusPill status="NOT_STARTED" />}
      />

      {/* status strip for returning vendors */}
      {v ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Verification status</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{v.status.replaceAll("_", " ")}</p>
            {v.reviewNotes ? <p className="mt-1 text-xs text-slate-500">Admin note: {v.reviewNotes}</p> : null}
          </Card>
          <Card className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Current plan</p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {v.billingModel === "MONTHLY" ? `Premium ₹${SUBSCRIPTION_PLANS.MONTHLY.amount}/mo` : `₹${PER_BOOKING_FEE}/booking`}
            </p>
            {active ? (
              <p className="mt-1 text-xs text-emerald-700">
                Active until {v.subscriptionExpiresAt ? formatDate(v.subscriptionExpiresAt) : "—"}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Charged per confirmed booking</p>
            )}
          </Card>
          <Card className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Need to change plan?</p>
            <p className="mt-1 text-xs text-slate-600">
              Switch any time from Billing without re-submitting documents.
            </p>
            <Link href="/vendor/billing" className="mt-2 inline-block text-xs font-bold text-teal-700 hover:underline">
              Go to billing →
            </Link>
          </Card>
        </div>
      ) : null}

      {!isVendor(session?.role) ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">
            {session ? "You're signed in as a customer account" : "You're not signed in"}
          </p>
          <p className="mt-1">
            {session
              ? "Submit this form and your account will be converted to a vendor account automatically."
              : "Create a free account or sign in first — you'll be brought back here to continue."}
          </p>
          {!session ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/login?next=/vendor/onboarding" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">
                Sign in
              </Link>
              <Link
                href="/register?role=VENDOR"
                className="rounded-xl border border-slate-900 px-4 py-2 text-xs font-bold text-slate-900"
              >
                Create vendor account
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <VendorOnboardingWizard
        defaults={defaults}
        loggedIn={Boolean(session)}
        loginHref="/login?next=/vendor/onboarding"
        action={vendorOnboardingAction}
      />

      <Card className="p-5 text-xs text-slate-600">
        <p className="font-bold text-slate-800">Your data &amp; payouts</p>
        <p className="mt-1">
          Documents, ID proof and bank details are visible only to you and the platform admin. Settlements are released
          after each completed service, minus your plan&apos;s platform fee — we never take a percentage of your revenue.
        </p>
      </Card>
    </>
  );
}
