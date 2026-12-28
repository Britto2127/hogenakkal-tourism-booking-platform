import Link from "next/link";
import { Card, Empty, SectionTitle, StatusPill, Table, Td, Button } from "@/components/ui";
import { listAllBookings, listPayments } from "@/lib/queries";
import { refundAction } from "@/lib/actions/admin";
import { formatDate, inr } from "@/lib/format";

const FILTERS = ["ALL", "CONFIRMED", "COMPLETED", "PENDING_PAYMENT", "CANCELLED", "REFUNDED"];

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const all = await listAllBookings();
  const payments = await listPayments();
  const rows = status && status !== "ALL" ? all.filter((b) => b.status === status) : all;

  return (
    <>
      <SectionTitle
        title="Bookings, payments & refunds"
        subtitle="Every booking with its advance, balance, coupon and payment trail. Refunds are recorded against the original booking."
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={`/admin/bookings?status=${f}`}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
              (status ?? "ALL") === f ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            {f.replaceAll("_", " ")}
          </Link>
        ))}
      </div>

      <Card className="p-2">
        {rows.length === 0 ? (
          <div className="p-4">
            <Empty>No bookings in this view.</Empty>
          </div>
        ) : (
          <Table head={["Booking", "Customer exp.", "Type", "Dates", "Guests", "Total", "Advance", "Balance", "Status", "Refund"]}>
            {rows.map((b) => (
              <tr key={b.id}>
                <Td>
                  <Link href={`/bookings/${b.reference}`} className="font-mono text-xs font-bold text-teal-700 hover:underline">
                    {b.reference}
                  </Link>
                </Td>
                <Td>
                  <span className="font-semibold text-slate-900">{b.serviceTitle ?? b.packageName}</span>
                  {b.couponCode ? <span className="block text-xs text-slate-500">Coupon {b.couponCode} − {inr(b.couponDiscount)}</span> : null}
                </Td>
                <Td>
                  <span className="text-xs">{b.type.replaceAll("_", " ")}</span>
                </Td>
                <Td>
                  <span className="text-xs">
                    {formatDate(b.serviceDate ?? b.checkIn)}
                    {b.checkOut ? ` → ${formatDate(b.checkOut)}` : ""}
                  </span>
                </Td>
                <Td>{b.adults + b.children}</Td>
                <Td>{inr(b.totalAmount)}</Td>
                <Td>{inr(b.amountPaid)}</Td>
                <Td>{inr(b.balanceAmount)}</Td>
                <Td>
                  <StatusPill status={b.status} />
                </Td>
                <Td>
                  {b.status !== "REFUNDED" && b.amountPaid > 0 ? (
                    <form action={refundAction} className="flex items-end gap-1">
                      <input type="hidden" name="bookingId" value={b.id} />
                      <input type="hidden" name="amount" value={Math.round(b.amountPaid * 0.8)} />
                      <Button type="submit" size="sm" variant="danger">
                        Refund 80%
                      </Button>
                    </form>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Payment ledger</h2>
        <Table head={["Receipt", "Booking", "Customer", "Type", "Method", "Amount", "Gateway ref"]}>
          {payments.map((p) => (
            <tr key={p.payment.id}>
              <Td className="font-mono text-xs">{p.payment.reference}</Td>
              <Td>
                <span className="font-mono text-xs">{p.reference}</span>
              </Td>
              <Td>{p.customer}</Td>
              <Td>{p.payment.kind}</Td>
              <Td>{p.payment.method}</Td>
              <Td className="font-semibold">{inr(p.payment.amount)}</Td>
              <Td>
                <span className="text-xs text-slate-500">{p.payment.gatewayRef}</span>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
