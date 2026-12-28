import { redirect } from "next/navigation";
import { getSession, isAdmin, isVendor } from "@/lib/auth";

/** Customers land here after signing in. */
export default async function AccountPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/account");
  if (isAdmin(session.role)) redirect("/admin");
  if (isVendor(session.role)) redirect("/vendor");
  redirect("/account/bookings");
}
