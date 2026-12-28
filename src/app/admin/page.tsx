import Link from "next/link";
import { Card, Empty, SectionTitle, Stat, StatusPill, Table, Td } from "@/components/ui";
import { listAllBookings, listVendors, platformStats, reportData } from "@/lib/queries";
import { formatDate, inr, serviceLabel } from "@/lib/format";

export default async function AdminDashboard() {
  const [stats, bookings, vendors, report] = await Promise.all([
    platformStats(),
    listAllBookings(),
    listVendors(),
    reportData(),
  ]);
  const recent = bookings.slice(0, 8);

  return (
    <>
      <SectionTitle
        title="Platform control centre"
        subtitle="Business rules, pricing, vendor approvals, packages, payments and settlements."
        action={
          <Link href="/admin/packages/new" className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-900">
            + Create premium package
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Gross booking value" value={inr(stats.gross)} tone="teal" />
        <Stat label="Collected (advance + balance)" value={inr(stats.collected)} tone="amber" />
        <Stat label="Balance outstanding" value={inr(stats.balance)} tone="rose" />
        <Stat label="Platform fee revenue" value={inr(stats.commission)} tone="violet" hint="₹49 per booking" />
        <Stat label="Government / base revenue" value={inr(stats.government)} hint="Regulated portion of tickets" />
        <Stat label="Approved vendor extra revenue" value={inr(stats.vendorExtra)} />
        <Stat label="Vendor partners" value={stats.vendors} hint={`${stats.pendingVendors} awaiting verification`} />
        <Stat label="Live packages" value={stats.packages} hint={`${stats.pendingCottages} cottages to review`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-2">
          <div className="flex items-center justify-between px-3 py-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Recent bookings</h2>
            <Link href="/admin/bookings" className="text-xs font-bold text-teal-700 hover:underline">
              All bookings →
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="p-4">
              <Empty>No bookings yet.</Empty>
            </div>
          ) : (
            <Table head={["Booking", "Experience", "Type", "Date", "Total", "Advance", "Status"]}>
              {recent.map((b) => (
                <tr key={b.id}>
                  <Td className="font-mono text-xs">{b.reference}</Td>
                  <Td>
                    <span className="font-semibold text-slate-900">{b.serviceTitle ?? b.packageName}</span>
                  </Td>
                  <Td>
                    <span className="text-xs">{b.type.replaceAll("_", " ")}</span>
                  </Td>
                  <Td>
                    <span className="text-xs">{formatDate(b.serviceDate ?? b.checkIn)}</span>
                  </Td>
                  <Td>{inr(b.totalAmount)}</Td>
                  <Td>{inr(b.amountPaid)}</Td>
                  <Td>
                    <StatusPill status={b.status} />
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Service line performance</h2>
          <Table head={["Service", "Bookings", "Gross", "Commission"]}>
            {report.byType.map((row) => (
              <tr key={row.serviceType}>
                <Td>{serviceLabel(row.serviceType)}</Td>
                <Td>{row.count}</Td>
                <Td>{inr(row.gross)}</Td>
                <Td>{inr(row.fees)}</Td>
              </tr>
            ))}
            {report.byType.length === 0 ? (
              <tr>
                <Td>No service bookings yet.</Td>
                <Td>—</Td>
                <Td>—</Td>
                <Td>—</Td>
              </tr>
            ) : null}
          </Table>
          <Link href="/admin/reports" className="mt-4 inline-block text-xs font-bold text-teal-700 hover:underline">
            Open full reports & settlements →
          </Link>
        </Card>
      </div>

      <Card className="p-2">
        <div className="flex items-center justify-between px-3 py-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Vendor approvals queue</h2>
          <Link href="/admin/approvals" className="text-xs font-bold text-teal-700 hover:underline">
            Review →
          </Link>
        </div>
        <Table head={["Vendor", "Category", "Owner", "Mobile", "Commission", "Status"]}>
          {vendors.slice(0, 6).map((v) => (
            <tr key={v.id}>
              <Td className="font-semibold">{v.businessName}</Td>
              <Td>{v.serviceType.replaceAll("_", " ")}</Td>
              <Td>{v.ownerName}</Td>
              <Td>{v.mobile}</Td>
              <Td>
                <span className="text-xs font-semibold">
                  {v.billingModel === "MONTHLY" ? "₹99/mo Premium" : "₹49/booking"}
                </span>
                {v.subscriptionStatus === "ACTIVE" ? (
                  <span className="block text-[10px] text-emerald-600">Active</span>
                ) : null}
              </Td>
              <Td>
                <StatusPill status={v.status} />
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
