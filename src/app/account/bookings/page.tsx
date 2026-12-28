import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Card, Empty, SectionTitle, StatusPill, Table, Td } from "@/components/ui";
import { listBookingsForCustomer } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { formatDate, inr } from "@/lib/format";

export default async function MyBookingsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/account/bookings");
  const bookings = await listBookingsForCustomer(session.userId);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10">
        <SectionTitle
          title="My bookings"
          subtitle={`Signed in as ${session.name} · ${session.email}`}
          action={
            <Link href="/packages" className="text-sm font-bold text-teal-700 hover:underline">
              Book another experience →
            </Link>
          }
        />

        {bookings.length === 0 ? (
          <Empty>
            No bookings yet.{" "}
            <Link href="/packages" className="font-semibold text-teal-700 hover:underline">
              Explore premium packages
            </Link>
          </Empty>
        ) : (
          <Card className="p-2">
            <Table head={["Booking ID", "Experience", "Type", "Dates", "Guests", "Total", "Paid", "Balance", "Status", ""]}>
              {bookings.map((b) => (
                <tr key={b.id}>
                  <Td className="font-mono text-xs font-semibold">{b.reference}</Td>
                  <Td>
                    <span className="font-semibold text-slate-900">{b.serviceTitle ?? b.packageName}</span>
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
                  <Td>
                    {b.adults + b.children}
                  </Td>
                  <Td>{inr(b.totalAmount)}</Td>
                  <Td>{inr(b.amountPaid)}</Td>
                  <Td>{inr(b.balanceAmount)}</Td>
                  <Td>
                    <StatusPill status={b.status} />
                  </Td>
                  <Td>
                    <Link href={`/bookings/${b.reference}`} className="text-xs font-bold text-teal-700 hover:underline">
                      QR / itinerary →
                    </Link>
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
