import { Button, Card, SectionTitle, Stat, StatusPill, Table, Td } from "@/components/ui";
import { listSettlements, platformStats, reportData } from "@/lib/queries";
import { generateSettlementsAction, settleVendorAction } from "@/lib/actions/admin";
import { inr, serviceLabel } from "@/lib/format";

const EXPORTS = [
  ["services", "Service sales"],
  ["vendors", "Vendor revenue"],
  ["bookings", "Bookings & payments"],
  ["settlements", "Settlements"],
  ["packages", "Package sales"],
];

export default async function AdminReportsPage() {
  const [report, stats, settlements] = await Promise.all([reportData(), platformStats(), listSettlements()]);
  const vendorTotals = new Map<string, { gross: number; fees: number; settlement: number }>();
  for (const s of settlements) {
    const key = s.vendorName;
    const cur = vendorTotals.get(key) ?? { gross: 0, fees: 0, settlement: 0 };
    cur.gross += s.settlement.grossAmount;
    cur.fees += s.settlement.feeAmount;
    cur.settlement += s.settlement.status === "PAID" ? 0 : s.settlement.netAmount;
    vendorTotals.set(key, cur);
  }
  const pendingPayout = settlements.filter((s) => s.settlement.status !== "PAID").reduce((sum, s) => sum + s.settlement.netAmount, 0);

  return (
    <>
      <SectionTitle
        title="Reports, platform fees & settlements"
        subtitle="Package sales, individual service sales, occupancy, boat usage, massage appointments, food orders, government/base revenue, vendor extra revenue, discounts, advances, balances, refunds, commission and payouts."
        action={
          <form action={generateSettlementsAction}>
            <Button type="submit" size="sm">
              Generate settlement invoices
            </Button>
          </form>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Gross booking value" value={inr(stats.gross)} tone="teal" />
        <Stat label="Platform fee revenue" value={inr(stats.commission)} tone="violet" hint="₹49 per booking" />
        <Stat label="Government / base revenue" value={inr(stats.government)} />
        <Stat label="Vendor extra revenue" value={inr(stats.vendorExtra)} tone="amber" />
        <Stat label="Advance collected" value={inr(stats.advance)} />
        <Stat label="Balance outstanding" value={inr(stats.balance)} tone="rose" />
        <Stat label="Package discounts given" value={inr(report.byStatus.reduce((s, r) => s + 0, 0))} hint="See package table below" />
        <Stat label="Pending vendor payout" value={inr(pendingPayout)} tone="violet" />
      </div>

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Export</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXPORTS.map(([type, label]) => (
            <a
              key={type}
              href={`/api/reports/export?type=${type}`}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              ⬇ {label} (CSV / Excel)
            </a>
          ))}
          <a
            href="/api/reports/export?type=services&format=print"
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white"
          >
            🖨 PDF / print view
          </a>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-2">
          <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Individual service sales</h2>
          <Table head={["Service", "Bookings", "Gross", "Gov/base", "Vendor extra", "Platform fee", "Settlement"]}>
            {report.byType.map((r) => (
              <tr key={r.serviceType}>
                <Td>{serviceLabel(r.serviceType)}</Td>
                <Td>{r.count}</Td>
                <Td>{inr(r.gross)}</Td>
                <Td>{inr(r.government)}</Td>
                <Td>{inr(r.extra)}</Td>
                <Td>{inr(r.fees)}</Td>
                <Td>{inr(r.settlement)}</Td>
              </tr>
            ))}
          </Table>
        </Card>

        <Card className="p-2">
          <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Package sales</h2>
          <Table head={["Package", "Bookings", "Revenue", "Discounts"]}>
            {report.packageSales.map((r) => (
              <tr key={r.packageName ?? "custom"}>
                <Td>{r.packageName ?? "Custom trip"}</Td>
                <Td>{r.count}</Td>
                <Td>{inr(r.revenue)}</Td>
                <Td>{inr(r.discount)}</Td>
              </tr>
            ))}
          </Table>
          <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Occupancy (room-nights)</h2>
          <Table head={["Inventory", "Room / cottage nights"]}>
            {report.occupancy.map((r) => (
              <tr key={r.serviceType}>
                <Td>{serviceLabel(r.serviceType)}</Td>
                <Td>{r.nights}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Vendor revenue &amp; platform fees</h2>
        <Table head={["Vendor", "Bookings", "Gross", "Platform fee", "Net payable"]}>
          {report.byVendor.map((v) => (
            <tr key={v.vendorId}>
              <Td className="font-semibold">{v.vendorName}</Td>
              <Td>{v.count}</Td>
              <Td>{inr(v.gross)}</Td>
              <Td>{inr(v.fees)}</Td>
              <Td>{inr(v.settlement)}</Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Settlement invoices</h2>
        <Table head={["Vendor", "Gross", "Platform fee", "TDS", "Net", "Status", "Action"]}>
          {settlements.map((s) => (
            <tr key={s.settlement.id}>
              <Td className="font-semibold">{s.vendorName}</Td>
              <Td>{inr(s.settlement.grossAmount)}</Td>
              <Td>{inr(s.settlement.feeAmount)}</Td>
              <Td>{inr(s.settlement.tdsAmount)}</Td>
              <Td className="font-semibold">{inr(s.settlement.netAmount)}</Td>
              <Td>
                <StatusPill status={s.settlement.status} />
              </Td>
              <Td>
                {s.settlement.status !== "PAID" ? (
                  <form action={settleVendorAction}>
                    <input type="hidden" name="settlementId" value={s.settlement.id} />
                    <input type="hidden" name="vendorId" value={s.settlement.vendorId} />
                    <Button type="submit" size="sm" variant="outline">
                      Mark paid
                    </Button>
                  </form>
                ) : (
                  <span className="text-xs text-slate-400">Paid</span>
                )}
              </Td>
            </tr>
          ))}
        </Table>
        {settlements.length ? (
          <div className="flex flex-wrap gap-2 p-4">
            {(Array.from(new Set(settlements.map((s) => Number(s.settlement.vendorId)))) as number[]).map((vendorId: number) => (
              <form key={String(vendorId)} action={settleVendorAction}>
                <input type="hidden" name="vendorId" value={String(vendorId)} />
                <input type="hidden" name="settleAll" value="true" />
                <Button type="submit" size="sm">
                  {`Pay all pending · Vendor #${vendorId}`}
                </Button>
              </form>
            ))}
          </div>
        ) : null}
      </Card>
    </>
  );
}
