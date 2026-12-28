import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { PackageCard } from "@/components/package-card";
import { Empty } from "@/components/ui";
import { listPackages, listTiers } from "@/lib/queries";
import { PageVideoHero } from "@/components/video-panel";

export default async function PackagesPage() {
  const [packages, tiers] = await Promise.all([listPackages(true), listTiers()]);

  const grouped = tiers
    .map((tier) => ({ tier, items: packages.filter((p) => p.tierId === tier.id || p.tierName === tier.name) }))
    .filter((g) => g.items.length > 0);
  const others = packages.filter((p) => !tiers.some((t) => t.id === p.tierId || t.name === p.tierName));

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <PageVideoHero
        src="/images/hogenakkal-coracle-3d.mp4"
        poster="/images/hogenakkal-coracle-3d-poster.jpg"
        eyebrow="Hogenakkal · 3D"
        title="Premium Hogenakkal packages"
        subtitle="Admin-built bundles that combine cottages, boats, coracle rides, oil massage, food preparation, restaurants and approved activities — with backend-calculated pricing."
        action={
          <span className="flex flex-wrap gap-3">
            <Link href="/packages/compare" className="btn-3d rounded-full bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300">
              Compare tiers →
            </Link>
            <Link href="/" className="btn-3d btn-3d-glass rounded-full border border-white/45 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm hover:bg-white/20">
              🌊 Back to 3D home
            </Link>
          </span>
        }
      />
      <main className="mx-auto max-w-7xl space-y-12 px-4 py-10">

        {packages.length === 0 ? <Empty>No published packages yet.</Empty> : null}

        {grouped.map(({ tier, items }) => (
          <section key={tier.id} className="space-y-4">
            <div>
              <h3 className="text-xl font-bold text-slate-900">{tier.name}</h3>
              <p className="text-sm text-slate-600">{tier.description}</p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((pkg) => (
                <PackageCard key={pkg.id} pkg={pkg} />
              ))}
            </div>
          </section>
        ))}

        {others.length ? (
          <section className="space-y-4">
            <h3 className="text-xl font-bold text-slate-900">More experiences</h3>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((pkg) => (
                <PackageCard key={pkg.id} pkg={pkg} />
              ))}
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
