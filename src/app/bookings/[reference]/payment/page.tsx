import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Button, Card, PriceRow, StatusPill } from "@/components/ui";
import { getBookingByReference } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { getLocale, getT } from "@/lib/locale";
import { formatDate, inr } from "@/lib/format";
import { payAdvanceAction, releaseHoldAction } from "@/lib/actions/booking";

const METHODS = ["UPI", "Card", "Net banking", "Pay at venue"];

export default async function PaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { reference } = await params;
  const { error } = await searchParams;
  const session = await getSession();
  if (!session) redirect(`/login?next=/bookings/${reference}/payment`);

  const data = await getBookingByReference(reference);
  if (!data) notFound();
  const { booking, items } = data;
  if (booking.customerId !== session.userId) notFound();
  if (booking.status !== "PENDING_PAYMENT") redirect(`/bookings/${reference}`);

  const tc = await getT();
  const expired = booking.holdExpiresAt ? booking.holdExpiresAt.getTime() < Date.now() : false;
  const minsLeft = booking.holdExpiresAt
    ? Math.max(0, Math.round((booking.holdExpiresAt.getTime() - Date.now()) / 60000))
    : 0;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
        <div className="rounded-2xl urgency border border-amber-200 p-4 text-sm text-amber-900">
          <p className="font-bold">⏳ {tc("pay.pendingBanner")}</p>
          {!expired ? (
            <p className="mt-1 text-xs font-semibold">
              {tc("pay.holdExpires")}: {minsLeft} min · {booking.holdExpiresAt?.toLocaleString("en-IN")}
            </p>
          ) : (
            <p className="mt-1 text-xs font-semibold">{tc("pay.expiredBanner")}</p>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{tc("pay.title")}</p>
          <h1 className="text-2xl font-extrabold text-slate-900">{booking.serviceTitle ?? booking.packageName}</h1>
          <p className="text-sm text-slate-600">
            {booking.reference} · {formatDate(booking.serviceDate ?? booking.checkIn)}
            {booking.checkOut ? ` → ${formatDate(booking.checkOut)}` : ""}
          </p>
        </div>

        {error ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-900">{tc("booking.vendorItems")}</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500">
                      {item.serviceDate ? formatDate(item.serviceDate) : formatDate(item.checkIn)} {item.startTime ?? ""}
                      {item.quantity > 1 ? ` · ×${item.quantity}` : ""}
                    </p>
                  </div>
                  <StatusPill status={item.status} />
                </li>
              ))}
            </ul>
            {booking.govTicketQty > 0 ? (
              <div className="mt-3 rounded-xl border border-teal-300 bg-teal-50 p-3 text-sm">
                <p className="font-bold text-slate-900">
                  🎫 {tc("booking.guest") === "Guest" ? "Government ticket issued" : "அரசு டிக்கெட் வழங்கப்பட்டது"}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-mono">{booking.govTicketNumber}</span> · {booking.govTicketQty} ticket(s) ·{" "}
                  {inr(booking.govTicketFee)}
                </p>
              </div>
            ) : null}
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              🔒 {tc("form.availabilityNote")}
            </p>
          </Card>

          <div className="space-y-4">
            <Card className="p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{tc("form.priceBreakdown")}</h2>
              <div className="mt-2">
                <PriceRow label={tc("form.regularValue")} amount={booking.regularValue} />
                {booking.discount ? (
                  <PriceRow label={tc("form.youSave")} amount={-booking.discount} tone="discount" />
                ) : null}
                <PriceRow label={tc("form.gst")} amount={booking.taxAmount} />
                <PriceRow label={tc("form.platformFee")} amount={booking.platformFee} />
                <div className="mt-2 border-t border-slate-200 pt-2">
                  <PriceRow label={tc("form.total")} amount={booking.totalAmount} bold />
                  <PriceRow label={tc("pay.amountDue")} amount={booking.advanceAmount} bold />
                  <PriceRow label={tc("form.balance")} amount={booking.balanceAmount} />
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <form action={payAdvanceAction} className="space-y-3">
                <input type="hidden" name="bookingId" value={booking.id} />
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {tc("pay.method")}
                  </span>
                  <select
                    name="method"
                    defaultValue="UPI"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  >
                    {METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m === "UPI"
                          ? tc("pay.upi")
                          : m === "Card"
                            ? tc("pay.card")
                            : m === "Net banking"
                              ? tc("pay.netbanking")
                              : tc("pay.venue")}
                      </option>
                    ))}
                  </select>
                </label>
                <Button type="submit" className="w-full">
                  {tc("pay.payNow")} {inr(booking.advanceAmount)}
                </Button>
                <p className="text-center text-xs text-slate-500">{tc("pay.secureNote")}</p>
              </form>

              <form action={releaseHoldAction} className="mt-3">
                <input type="hidden" name="bookingId" value={booking.id} />
                <button className="w-full text-xs font-semibold text-slate-500 hover:text-rose-600">
                  {tc("booking.cancel")}
                </button>
              </form>
            </Card>

            <Link href="/account/bookings" className="block text-center text-xs font-semibold text-teal-700 hover:underline">
              {tc("nav.myBookings")} →
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
