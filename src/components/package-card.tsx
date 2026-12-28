import Link from "next/link";
import { inr } from "@/lib/format";
import { Img } from "./ui";
import { TiltCard } from "./tilt-card";

export type PackageCardData = {
  id: number;
  slug: string;
  name: string;
  shortDescription: string | null;
  coverImage: string | null;
  tierName: string;
  category: string;
  durationDays: number;
  durationNights: number;
  maxAdults: number;
  maxChildren: number;
  pricingModel: string;
  componentsValue: number;
  packagePrice: number;
  includes: string[];
};

export function PackageCard({ pkg }: { pkg: PackageCardData }) {
  const save = Math.max(0, pkg.componentsValue - pkg.packagePrice);
  const perUnit =
    pkg.pricingModel === "PER_PERSON"
      ? "per person"
      : pkg.pricingModel === "PER_COUPLE"
        ? "per couple"
        : pkg.pricingModel === "PER_FAMILY"
          ? "per family"
          : pkg.pricingModel === "PER_GROUP"
            ? "per group"
            : "per package";
  return (
    <TiltCard className="h-full rounded-3xl">
    <div className="group h-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:shadow-lg">
      <div className="relative h-52 w-full overflow-hidden">
        <Img src={pkg.coverImage} alt={pkg.name} className="h-52 w-full transition duration-500 group-hover:scale-105" />
        <span className="tilt-layer-md absolute left-3 top-3 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-900">
          {pkg.tierName}
        </span>
        {save > 0 ? (
          <span className="tilt-layer-md absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-emerald-700">
            Save {inr(save)}
          </span>
        ) : null}
      </div>
      <div className="tilt-layer-sm space-y-3 p-5">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{pkg.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{pkg.shortDescription}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-slate-600">
          <span className="rounded-full bg-slate-100 px-2.5 py-1">🕒 {pkg.durationDays}D / {pkg.durationNights}N</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1">👥 {pkg.maxAdults} adults{pkg.maxChildren ? ` + ${pkg.maxChildren} kids` : ""}</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1">{pkg.category}</span>
        </div>
        <ul className="space-y-1 text-sm text-slate-700">
          {(pkg.includes ?? []).slice(0, 4).map((item) => (
            <li key={item} className="flex gap-2">
              <span className="text-teal-600">✓</span>
              <span>{item}</span>
            </li>
          ))}
          {(pkg.includes ?? []).length > 4 ? (
            <li className="text-xs text-slate-500">+{(pkg.includes ?? []).length - 4} more inclusions</li>
          ) : null}
        </ul>
        <div className="flex items-end justify-between border-t border-slate-100 pt-3">
          <div>
            {pkg.componentsValue > pkg.packagePrice ? (
              <p className="text-xs text-slate-500 line-through">Regular value {inr(pkg.componentsValue)}</p>
            ) : null}
            <p className="text-xl font-extrabold text-slate-900">
              {inr(pkg.packagePrice)} <span className="text-xs font-medium text-slate-500">{perUnit}</span>
            </p>
            <p className="text-[11px] text-teal-700">Starting from · taxes as applicable</p>
          </div>
          <Link
            href={`/packages/${pkg.slug}`}
            className="btn-3d rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
          >
            Book Now
          </Link>
        </div>
      </div>
    </div>
    </TiltCard>
  );
}

export function ComparisonTable({
  packages,
}: {
  packages: { name: string; tierName: string; slug: string; features: { label: string; value: string }[] }[];
}) {
  const labels = Array.from(new Set(packages.flatMap((p) => p.features.map((f) => f.label))));
  return (
    <div className="section-depth overflow-x-auto rounded-3xl border border-slate-200 bg-white">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-slate-900 text-white">
          <tr>
            <th className="px-4 py-3 font-semibold">Feature</th>
            {packages.map((p) => (
              <th key={p.slug} className="px-4 py-3 font-semibold">
                <Link href={`/packages/${p.slug}`} className="hover:text-amber-300">
                  {p.name}
                  <span className="block text-xs font-normal text-slate-300">{p.tierName}</span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {labels.map((label) => (
            <tr key={label}>
              <td className="px-4 py-3 font-semibold text-slate-700">{label}</td>
              {packages.map((p) => {
                const value = p.features.find((f) => f.label === label)?.value ?? "—";
                const positive = ["✓", "yes", "included", "premium", "private", "multiple", "basic"].includes(
                  value.toLowerCase(),
                );
                return (
                  <td key={p.slug} className="px-4 py-3">
                    <span className={positive ? "font-semibold text-teal-700" : "text-slate-600"}>{value}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
