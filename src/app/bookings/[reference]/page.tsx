import { notFound, redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Card, PriceRow, StatusPill, Table, Td, Button } from "@/components/ui";
import { QrSvg } from "@/components/qr";
import { getBookingByReference } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { formatDate, inr, qrPayload } from "@/lib/format";
import { getLocale, getT } from "@/lib/locale";
import { cancelBookingAction, payBalanceAction, reviewAction } from "@/lib/actions/booking";
import Link from "next/link";

export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ confirmed?: string }>;
}) {
  const { reference } = await params;
  const { confirmed } = await searchParams;
  const session = await getSession();
  if (!session) redirect(`/login?next=/bookings/${reference}`);
  const data = await getBookingByReference(reference);
  if (!data) notFound();
  const { booking, items, payments, customer } = data;
  const [tc, locale] = await Promise.all([getT(), getLocale()]);
  if (booking.customerId !== session.userId && !["ADMIN", "SUPER_ADMIN"].includes(session.role)) notFound();

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Booking confirmed</p>
            <h1 className="text-2xl font-extrabold text-slate-900">{booking.serviceTitle ?? booking.packageName}</h1>
            <p className="text-sm text-slate-600">
              {booking.reference} · {formatDate(booking.serviceDate ?? booking.checkIn)}
              {booking.checkOut ? ` → ${formatDate(booking.checkOut)}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StatusPill status={booking.status} />
            <Link href="/account/bookings" className="text-sm font-semibold text-teal-700 hover:underline">
              My bookings →
            </Link>
          </div>
        </div>

        {booking.status === "PENDING_PAYMENT" ? (
          <div className="rounded-2xl urgency border border-amber-300 p-4 text-sm text-amber-900">
            <p className="font-bold">⏳ {tc("pay.pendingBanner")}</p>
            {booking.holdExpiresAt && booking.holdExpiresAt.getTime() > Date.now() ? (
              <p className="mt-1 text-xs font-semibold">
                {tc("pay.holdExpires")}:{" "}
                {Math.max(0, Math.round((booking.holdExpiresAt.getTime() - Date.now()) / 60000))} min
              </p>
            ) : null}
            <Link
              href={`/bookings/${booking.reference}/payment`}
              className="mt-3 inline-block rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-900 hover:bg-amber-400"
            >
              {tc("pay.payNow")} {inr(booking.advanceAmount)} →
            </Link>
          </div>
        ) : null}

        {confirmed === "1" && booking.status === "CONFIRMED" ? (
          <div className="rise rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
            ✅ {tc("pay.confirmed")} · {tc("pay.amountDue")} {inr(booking.amountPaid)} — {tc("booking.qrTitle")}{" "}
            {locale === "ta" ? "கீழே" : "below"}.
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-6">
            {booking.govTicketQty > 0 ? (
              <Card className="border-teal-300 bg-teal-50/50 p-6">
                <h2 className="text-lg font-bold text-slate-900">
                  {locale === "ta" ? "அரசு டிக்கெட் / அனுமதி" : "Government ticket / permit"}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {locale === "ta"
                    ? "முன்பதிவுடன் வழங்கப்பட்டது — காட்டுத்துறை சோதனையில் இதைக் காட்டுங்கள்."
                    : "Issued with your pre-booking — present this at the Forest Department checkpoint."}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <div className="rounded-xl border border-teal-300 bg-white px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Ticket number</p>
                    <p className="font-mono text-sm font-bold text-slate-900">{booking.govTicketNumber}</p>
                  </div>
                  <div className="rounded-xl border border-teal-300 bg-white px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Tickets</p>
                    <p className="text-sm font-bold text-slate-900">{booking.govTicketQty}</p>
                  </div>
                  <div className="rounded-xl border border-teal-300 bg-white px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Govt fee</p>
                    <p className="text-sm font-bold text-slate-900">{inr(booking.govTicketFee)}</p>
                  </div>
                  <StatusPill status={booking.govTicketStatus} />
                </div>
              </Card>
            ) : null}

            <Card className={`p-6 ${booking.status === "PENDING_PAYMENT" ? "opacity-50 grayscale" : ""}`}>
              <h2 className="text-lg font-bold text-slate-900">{tc("booking.qrTitle")}</h2>
              <p className="mt-1 text-sm text-slate-600">
                Show this at every service point. Each vendor has an individual QR for their portion of the package.
              </p>
              <div className="mt-4 flex flex-wrap items-start gap-4">
                <QrSvg value={qrPayload(booking.reference, "BOOKING")} size={140} />
                <div className="text-sm">
                  <p className="font-bold text-slate-900">{booking.reference}</p>
                  <p className="text-slate-600">{booking.type.replaceAll("_", " ")}</p>
                  <p className="mt-1 text-slate-600">
                    {booking.adults} adults {booking.children ? `+ ${booking.children} children` : ""}
                  </p>
                  <p className="mt-1 text-slate-600">
                    {booking.contactName} · {booking.contactPhone}
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-bold text-slate-900">{tc("booking.vendorItems")}</h2>
              <Table head={["Service booking ID", "Service", "Vendor", "When", "Qty / Guests", "Amount", "Status"]}>
                {items.map((item) => (
                  <tr key={item.id}>
                    <Td>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold">{item.reference}</span>
                      </div>
                    </Td>
                    <Td>
                      <span className="font-semibold text-slate-900">{item.label}</span>
                      {item.packageName ? <span className="block text-xs text-slate-500">{item.packageName}</span> : null}
                    </Td>
                    <Td>
                      <span className="text-xs">
                        {item.vendorId ? `Vendor #${item.vendorId}` : "Assigned at check-in"}
                        {item.serviceType === "COTTAGE" || item.serviceType === "HOTEL"
                          ? ` · ${formatDate(item.checkIn)} → ${formatDate(item.checkOut)}`
                          : ""}
                      </span>
                    </Td>
                    <Td>
                      <span className="text-xs">
                        {item.serviceDate ? formatDate(item.serviceDate) : formatDate(item.checkIn)} {item.startTime ?? ""}
                      </span>
                    </Td>
                    <Td>
                      {item.quantity} / {item.guests}
                    </Td>
                    <Td>{inr(item.lineTotal)}</Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <StatusPill status={item.status} />
                      </div>
                    </Td>
                  </tr>
                ))}
              </Table>
              {items.some((i) => i.serviceType === "CAB") ? (
                <div className="mt-4 space-y-3 rounded-2xl border border-sky-300 bg-sky-50 p-4">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-sky-900">Trip tracking</h3>
                  {items
                    .filter((i) => i.serviceType === "CAB")
                    .map((i) => (
                      <div key={`trip-${i.id}`} className="text-sm">
                        <p className="font-semibold text-slate-900">
                          {i.pickupLocation} → {i.dropLocation}
                        </p>
                        <p className="text-xs text-slate-600">
                          {i.distanceKm} km ·{" "}
                          {booking.tripType === "ROUND_TRIP" ? "Round trip" : "One way"}
                        </p>
                        {i.vehicleNumber ? (
                          <div className="mt-2 flex flex-wrap gap-3 text-xs">
                            <span className="rounded-lg bg-white px-2 py-1 font-bold text-slate-900">
                              {i.vehicleNumber}
                            </span>
                            <span className="rounded-lg bg-white px-2 py-1">{i.driverName}</span>
                            <span className="rounded-lg bg-white px-2 py-1">{i.driverPhone}</span>
                          </div>
                        ) : (
                          <p className="mt-1 text-xs text-slate-500">
                            Driver will be assigned shortly before your pickup.
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-bold">
                          {["NONE", "ASSIGNED", "ON_THE_WAY", "PICKED_UP", "DROPPED"].map((step) => {
                            const order = ["NONE", "ASSIGNED", "ON_THE_WAY", "PICKED_UP", "DROPPED"];
                            const active = order.indexOf(i.trackingStatus) >= order.indexOf(step) && step !== "NONE";
                            return (
                              <span
                                key={step}
                                className={`rounded-full px-2 py-0.5 ${
                                  active ? "bg-sky-600 text-white" : "bg-white text-slate-400"
                                }`}
                              >
                                {step.replaceAll("_", " ")}
                              </span>
                            );
                          })}
                        </div>
                        {i.otp && i.trackingStatus !== "DROPPED" ? (
                          <p className="mt-2 text-xs text-slate-700">
                            Trip start OTP:{" "}
                            <span className="rounded bg-white px-2 py-0.5 font-mono text-base font-bold text-slate-900">
                              {i.otp}
                            </span>
                          </p>
                        ) : null}
                      </div>
                    ))}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-3">
                {items.map((item) => (
                  <div key={`qr-${item.id}`} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2">
                    <QrSvg value={qrPayload(item.reference, "ITEM")} size={72} />
                    <span className="max-w-[150px] text-[11px] text-slate-600">
                      {item.label}
                      <span className="block font-mono">{item.reference}</span>
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {booking.itinerary?.length ? (
              <Card className="p-6">
                <h2 className="text-lg font-bold text-slate-900">{tc("booking.itinerary")}</h2>
                <div className="mt-3 space-y-4">
                  {booking.itinerary.map((day) => (
                    <div key={day.day}>
                      <p className="text-sm font-bold uppercase tracking-wide text-teal-700">{day.title}</p>
                      <ul className="mt-2 space-y-1.5">
                        {day.items.map((slot, i) => (
                          <li key={i} className="flex gap-3 text-sm">
                            <span className="w-24 shrink-0 font-semibold text-slate-900">{slot.time}</span>
                            <span className="text-slate-700">{slot.title}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            <Card className="p-6">
              <h2 className="text-lg font-bold text-slate-900">{tc("booking.receipt")}</h2>
              <Table head={["Receipt", "Type", "Method", "Amount", "Status"]}>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <Td className="font-mono text-xs">{p.reference}</Td>
                    <Td>{p.kind}</Td>
                    <Td>{p.method}</Td>
                    <Td>{inr(p.amount)}</Td>
                    <Td>{p.gatewayRef}</Td>
                  </tr>
                ))}
              </Table>
              {booking.balanceAmount > 0 ? (
                <form action={payBalanceAction} className="mt-4 flex flex-wrap items-end gap-3">
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <Button type="submit" variant="gold">
                    {tc("booking.payBalance")} {inr(booking.balanceAmount)}
                  </Button>
                  <span className="text-xs text-slate-500">Balance is collected before/at service completion.</span>
                </form>
              ) : null}
            </Card>

            {booking.status === "COMPLETED" ? (
              <Card className="p-6">
                <h2 className="text-lg font-bold text-slate-900">{tc("booking.review")}</h2>
                <form action={reviewAction} className="mt-3 grid gap-3 sm:grid-cols-[100px_1fr]">
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold uppercase text-slate-600">Rating</span>
                    <select name="rating" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>{r} ★</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold uppercase text-slate-600">Comment</span>
                    <input name="comment" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Great coracle ride!" />
                  </label>
                  <div className="sm:col-span-2">
                    <Button type="submit">Publish review</Button>
                  </div>
                </form>
              </Card>
            ) : null}
          </div>

          <aside className="space-y-4">
            <Card className="p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{tc("form.priceBreakdown")}</h2>
              <div className="mt-2">
                <PriceRow label="Regular value of services" amount={booking.regularValue} />
                {booking.discount ? <PriceRow label="Package discount" amount={-booking.discount} tone="discount" /> : null}
                {booking.couponDiscount ? (
                  <PriceRow label={`Coupon ${booking.couponCode}`} amount={-booking.couponDiscount} tone="discount" />
                ) : null}
                <PriceRow label="Taxable amount" amount={booking.taxableAmount} />
                <PriceRow label="GST / taxes" amount={booking.taxAmount} />
                <PriceRow label="Platform fee" amount={booking.platformFee} />
                <div className="mt-2 border-t border-slate-200 pt-2">
                  <PriceRow label="Total amount" amount={booking.totalAmount} bold />
                  <PriceRow label="Advance paid" amount={booking.amountPaid} bold />
                  <PriceRow label="Balance" amount={booking.balanceAmount} />
                </div>
              </div>
            </Card>

            <Card className="p-6 text-sm">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{tc("booking.guest")}</h2>
              <p className="mt-2 font-semibold text-slate-900">{customer?.name}</p>
              <p className="text-slate-600">{customer?.email}</p>
              <p className="text-slate-600">{customer?.phone}</p>
            </Card>

            {booking.status !== "CANCELLED" && booking.status !== "REFUNDED" ? (
              <form action={cancelBookingAction}>
                <input type="hidden" name="bookingId" value={booking.id} />
                <Button type="submit" variant="danger" className="w-full">
                  {tc("booking.cancel")} · {tc("booking.refundNote")}
                </Button>
              </form>
            ) : null}
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
