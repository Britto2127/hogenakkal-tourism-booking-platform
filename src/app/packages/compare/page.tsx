import { SiteFooter, SiteHeader } from "@/components/site";
import { ComparisonTable } from "@/components/package-card";
import { Empty, SectionTitle } from "@/components/ui";
import { listPackages } from "@/lib/queries";

export default async function ComparePage() {
  const packages = await listPackages(true);
  const usable = packages
    .filter((p) => (p.features ?? []).length > 0)
    .map((p) => ({ name: p.name, tierName: p.tierName, slug: p.slug, features: p.features ?? [] }));

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10">
        <SectionTitle
          title="Compare packages"
          subtitle="This matrix is fully configured by the admin per package — rows appear automatically from each package's feature set."
        />
        {usable.length < 2 ? (
          <Empty>Add at least two published packages with configured features to compare them.</Empty>
        ) : (
          <ComparisonTable packages={usable} />
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
