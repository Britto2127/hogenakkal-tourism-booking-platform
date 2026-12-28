import { listAllBookings, listSettlements, reportData } from "@/lib/queries";
import { serviceLabel } from "@/lib/format";
import { getSession, isAdmin } from "@/lib/auth";

function toCsv(headers: string[], rows: (string | number)[][]) {
  const escape = (value: string | number) => {
    const s = String(value ?? "");
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !isAdmin(session.role)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "services";
  const format = url.searchParams.get("format") ?? "csv";
  const report = await reportData();

  let title = "Report";
  let headers: string[] = [];
  let rows: (string | number)[][] = [];

  if (type === "services") {
    title = "Individual service sales";
    headers = ["Service", "Bookings", "Gross", "Government base", "Vendor extra", "Platform fee", "Settlement"];
    rows = report.byType.map((r) => [serviceLabel(r.serviceType), r.count, r.gross, r.government, r.extra, r.fees, r.settlement]);
  } else if (type === "vendors") {
    title = "Vendor revenue";
    headers = ["Vendor", "Bookings", "Gross", "Platform fee", "Net payable"];
    rows = report.byVendor.map((r) => [r.vendorName, r.count, r.gross, r.fees, r.settlement]);
  } else if (type === "bookings") {
    title = "Bookings & payments";
    headers = ["Reference", "Type", "Experience", "Total", "Advance", "Balance", "Status"];
    rows = (await listAllBookings()).map((b) => [b.reference, b.type, b.serviceTitle ?? b.packageName ?? "", b.totalAmount, b.amountPaid, b.balanceAmount, b.status]);
  } else if (type === "settlements") {
    title = "Vendor settlements";
    headers = ["Vendor", "Gross", "Platform fee", "TDS", "Net", "Status"];
    rows = (await listSettlements()).map((s) => [s.vendorName, s.settlement.grossAmount, s.settlement.feeAmount, s.settlement.tdsAmount, s.settlement.netAmount, s.settlement.status]);
  } else if (type === "packages") {
    title = "Package sales";
    headers = ["Package", "Bookings", "Revenue", "Discounts"];
    rows = report.packageSales.map((r) => [r.packageName ?? "Custom trip", r.count, r.revenue, r.discount]);
  }

  if (format === "print") {
    const html = `<!doctype html><html><head><title>${title}</title>
      <style>body{font-family:system-ui,sans-serif;padding:32px;color:#0f172a}h1{font-size:20px}table{border-collapse:collapse;width:100%;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:6px 10px;font-size:13px;text-align:left}th{background:#f1f5f9}</style>
      </head><body><h1>Hogenakkal Tourism · ${title}</h1><p>Generated ${new Date().toLocaleString("en-IN")}</p>
      <table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <script>window.onload = () => window.print()</script></body></html>`;
    return new Response(html, { headers: { "content-type": "text/html" } });
  }

  return new Response(toCsv(headers, rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="hogenakkal-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

export const dynamic = "force-dynamic";