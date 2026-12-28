import Link from "next/link";
import { Button, Card, Empty, Field, SectionTitle, StatusPill, Table, Td } from "@/components/ui";
import { listPackages, listTiers } from "@/lib/queries";
import { saveTierAction, setPackageStatusAction } from "@/lib/actions/admin";
import { inr } from "@/lib/format";

export default async function AdminPackagesPage() {
  const [packages, tiers] = await Promise.all([listPackages(false), listTiers()]);

  return (
    <>
      <SectionTitle
        title="Package management"
        subtitle="Create, publish, pause or archive premium packages. Package categories (Standard / Premium / Luxury / Family / Couple / Group) are configurable tiers."
        action={
          <Link href="/admin/packages/new" className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-900">
            + Create package
          </Link>
        }
      />

      <Card className="p-2">
        <h2 className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-slate-500">Packages</h2>
        {packages.length === 0 ? (
          <div className="p-4">
            <Empty>No packages yet. Use the package builder to create your first premium experience.</Empty>
          </div>
        ) : (
          <Table head={["Package", "Tier", "Model", "Regular value", "Price", "Discount", "Advance", "Status", "Actions"]}>
            {packages.map((p) => (
              <tr key={p.id}>
                <Td>
                  <Link href={`/admin/packages/${p.id}`} className="font-semibold text-slate-900 hover:underline">
                    {p.name}
                  </Link>
                  <span className="block text-xs text-slate-500">{p.code} · {p.durationDays}D/{p.durationNights}N · {p.maxAdults}+{p.maxChildren}</span>
                </Td>
                <Td>{p.tierName}</Td>
                <Td>
                  <span className="text-xs">{p.pricingModel.replaceAll("_", " ")}</span>
                </Td>
                <Td>{inr(p.componentsValue)}</Td>
                <Td className="font-semibold">{inr(p.packagePrice)}</Td>
                <Td className="text-emerald-700">{inr(Math.max(0, p.componentsValue - p.packagePrice))}</Td>
                <Td>
                  <span className="text-xs">
                    {p.advanceMode === "FULL" ? "Full" : p.advanceMode === "FIXED" ? inr(p.advanceValue) : `${p.advanceValue}%`}
                  </span>
                </Td>
                <Td>
                  <StatusPill status={p.status} />
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {["PUBLISHED", "PAUSED", "EXPIRED", "ARCHIVED", "DRAFT"].map((s) => (
                      <form key={s} action={setPackageStatusAction}>
                        <input type="hidden" name="packageId" value={p.id} />
                        <input type="hidden" name="status" value={s} />
                        <button className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100">
                          {s}
                        </button>
                      </form>
                    ))}
                    <Link href={`/packages/${p.slug}`} className="rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-bold text-white">
                      View
                    </Link>
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Package tiers / categories</h2>
        <p className="mt-1 text-sm text-slate-600">Unlimited tiers — used for grouping and the comparison matrix.</p>
        <form action={saveTierAction} className="mt-4 grid gap-3 sm:grid-cols-4">
          <Field label="Tier name" name="name" defaultValue="Luxury" required />
          <Field label="Description" name="description" defaultValue="Premium cottage + private boat + full meals" />
          <Field label="Sort order" name="sortOrder" type="number" defaultValue={3} />
          <div className="flex items-end">
            <Button type="submit" size="sm">
              Add tier
            </Button>
          </div>
        </form>
        <div className="mt-4">
          <Table head={["Tier", "Slug", "Description", "Order", "Active"]}>
            {tiers.map((t) => (
              <tr key={t.id}>
                <Td className="font-semibold">{t.name}</Td>
                <Td>
                  <span className="text-xs">{t.slug}</span>
                </Td>
                <Td>
                  <span className="text-xs">{t.description}</span>
                </Td>
                <Td>{t.sortOrder}</Td>
                <Td>{t.active ? "Yes" : "No"}</Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>
    </>
  );
}
