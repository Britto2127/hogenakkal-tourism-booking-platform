import { Card, Empty, SectionTitle, StatusPill, Table, Td, Button } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { vendorBookings } from "@/lib/queries";
import { db } from "@/db";
import { vendors } from "@/db/schema";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { updateItemStatusAction, verifyQrAction } from "@/lib/actions/vendor";
import { formatDate, inr, qrPayload } from "@/lib/format";

export default async function VendorBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ scan?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=/vendor");
  const [vendor] = session?.userId ? await db.select().from(vendors).where(eq(vendors.userId, session.userId)).limit(1) : [];
  const { scan } = await searchParams;
  const items = vendor ? await vendorBookings(vendor.id) : [];
  const result = scan && vendor ? await verifyQrAction(scan) : null;

  return (
    <>
      <SectionTitle
        title="Booking desk & QR verification"
        subtitle="You only see the portion relevant to your service — never the customer's hotel or massage details."
      />

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Scan / verify a ticket</h2>
        <p className="mt-1 text-sm text-slate-600">
          Enter the QR payload printed on the customer ticket (e.g. <span className="font-mono">HOGENAKKAL|ITEM|SV-XXXXXXX</span>).
        </p>
        <form className="mt-3 flex flex-wrap gap-3" method="get">
          <input
            name="scan"
            defaultValue={scan ?? ""}
            placeholder="HOGENAKKAL|ITEM|SV-ABCD123"
            className="min-w-[280px] flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
          />
          <Button type="submit">Verify</Button>
        </form>
        {result ? (
          <div
            className={`mt-4 rounded-xl p-4 text-sm ${
              result.ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-800"
            }`}
          >
            <p className="font-bold">{result.ok ? "Valid ticket" : "Invalid"}</p>
            {result.ok && "item" in result ? (
              <ul className="mt-2 space-y-1">
                <li>Service booking ID: <span className="font-mono">{result.item.reference}</span></li>
                <li>Service: {result.item.label}</li>
                {result.item.packageName ? <li>Package: {result.item.packageName}</li> : null}
                <li>
                  Date: {formatDate(result.item.serviceDate ?? result.item.checkIn)} {result.item.startTime ?? ""}
                </li>
                <li>
                  Quantity {result.item.quantity} · Guests {result.item.guests}
                </li>
                <li>Current status: {result.item.status}</li>
              </ul>
            ) : (
              <p className="mt-1">{result.message}</p>
            )}
          </div>
        ) : null}
      </Card>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Assigned services</h2>
        {items.length === 0 ? (
          <div className="p-4">
            <Empty>No bookings yet.</Empty>
          </div>
        ) : (
          <Table head={["ID", "Service", "Package", "Date / time", "Qty / Guests", "Amount", "Settlement", "Status", "Actions"]}>
            {items.map(({ item }) => (
              <tr key={item.id}>
                <Td className="font-mono text-xs">{item.reference}</Td>
                <Td>
                  <span className="font-semibold text-slate-900">{item.label}</span>
                  <span className="block text-xs text-slate-500">{qrPayload(item.reference, "ITEM")}</span>
                </Td>
                <Td>
                  <span className="text-xs">{item.packageName ?? "Direct booking"}</span>
                </Td>
                <Td>
                  <span className="text-xs">
                    {formatDate(item.serviceDate ?? item.checkIn)} {item.startTime ?? ""}
                    {item.durationMinutes ? ` · ${item.durationMinutes} min` : ""}
                  </span>
                </Td>
                <Td>
                  {item.quantity} / {item.guests}
                </Td>
                <Td>{inr(item.lineTotal)}</Td>
                <Td>
                  <span className="text-xs">
                    {inr(item.settlementAmount)} <StatusPill status={item.settlementStatus} />
                  </span>
                </Td>
                <Td>
                  <StatusPill status={item.status} />
                </Td>
                <Td>
                  <div className="flex gap-1">
                    {["CONFIRMED", "SERVICED", "COMPLETED", "NO_SHOW"].map((s) => (
                      <form key={s} action={updateItemStatusAction}>
                        <input type="hidden" name="itemId" value={item.id} />
                        <input type="hidden" name="status" value={s} />
                        <button className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100">
                          {s}
                        </button>
                      </form>
                    ))}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
