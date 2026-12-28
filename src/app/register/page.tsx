import { redirect } from "next/navigation";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; next?: string }>;
}) {
  const { role, next } = await searchParams;
  redirect(`/login?tab=register${role ? `&role=${role}` : ""}${next ? `&next=${encodeURIComponent(next)}` : ""}`);
}
