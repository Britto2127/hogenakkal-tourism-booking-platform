import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Img, SectionTitle, Empty } from "@/components/ui";
import {
  listActivities,
  listBoats,
  listCabProviders,
  listCottages,
  listFishShops,
  listFood,
  listHotels,
  listMassage,
} from "@/lib/queries";
import { inr } from "@/lib/format";
import { getLocale } from "@/lib/locale";

const TYPE_MAP: Record<string, string> = {
  cottages: "COTTAGE",
  hotels: "HOTEL",
  boats: "BOAT",
  coracles: "BOAT",
  massage: "MASSAGE",
  restaurants: "RESTAURANT",
  "fish-shops": "FISH_SHOP",
  cabs: "CAB",
  "food-preparation": "FOOD_PREPARATION",
  activities: "ACTIVITY",
};

const TITLES: Record<string, { title: string; subtitle: string }> = {
  cottages: { title: "Cottages in Hogenakkal", subtitle: "Admin-approved cottages with multiple bookable units." },
  hotels: { title: "Hotels", subtitle: "Budget to premium hotels with per-night room inventory." },
  boats: {
    title: "Parisal (coracle) rides",
    subtitle:
      "Traditional woven bamboo parisal rowed by a local boatman. Fixed ride: 4 members · 45 minutes · ₹1,500 per parisal. No motor boats operate at Hogenakkal.",
  },
  coracles: {
    title: "Parisal (coracle) rides",
    subtitle:
      "Traditional woven bamboo parisal rowed by a local boatman. Fixed ride: 4 members · 45 minutes · ₹1,500 per parisal.",
  },
  massage: { title: "Oil massage", subtitle: "The signature Hogenakkal massage by certified therapists." },
  restaurants: { title: "Restaurants & food", subtitle: "River-fresh fish curries, meals and family dining." },
  cabs: {
    title: "Cab & pickup-drop",
    subtitle:
      "Tracked pickup and drop from Dharmapuri, Salem and Bengaluru. Choose a vehicle, enter your route and pay the advance — the driver's details appear on your ticket.",
  },
  "fish-shops": {
    title: "Fish shops",
    subtitle:
      "Fresh Kaveri river fish sold by the kilo — browse each shop's fish with photos and per-kg pricing, then order cleaned, cut and delivered.",
  },
  "food-preparation": { title: "Food preparation", subtitle: "Live riverside cooking by local food providers." },
  activities: { title: "Tourist activities", subtitle: "Sightseeing, photography and approved local activities." },
};

export default async function ServiceListPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const locale = await getLocale();
  const serviceType = TYPE_MAP[type];
  if (!serviceType) notFound();
  const meta = TITLES[type];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-10">
        <SectionTitle title={meta.title} subtitle={meta.subtitle} />
        <ServiceGrid serviceType={serviceType} type={type} />
      </main>
      <SiteFooter />
    </div>
  );
}

async function ServiceGrid({ serviceType, type }: { serviceType: string; type: string }) {
  if (serviceType === "COTTAGE") {
    const rows = await listCottages({ approvedOnly: true });
    if (!rows.length) return <Empty>No approved cottages yet. Vendors can apply from the vendor portal.</Empty>;
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((c) => (
          <Link key={c.id} href={`/services/${type}/${c.id}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm hover:shadow-md">
            <Img src={c.photos?.[0]} alt={c.name} className="h-44 w-full" />
            <div className="space-y-2 p-4">
              <h3 className="font-bold text-slate-900">{c.name}</h3>
              <p className="text-sm text-slate-600">{c.address}</p>
              <p className="text-xs text-slate-500">
                {c.cottageType} · {c.acType} · max {c.maxGuests} guests · {c.units.length} unit(s) · check-in {c.checkInTime}
              </p>
              <p className="text-sm font-bold text-slate-900">
                from {inr(Number.isFinite(c.minPrice) ? Number(c.minPrice) : 0)} / night
              </p>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  if (serviceType === "HOTEL") {
    const rows = await listHotels({ approvedOnly: true });
    if (!rows.length) return <Empty>No approved hotels yet.</Empty>;
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((h) => (
          <Link key={h.id} href={`/services/${type}/${h.id}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm hover:shadow-md">
            <Img src={h.photos?.[0]} alt={h.name} className="h-44 w-full" />
            <div className="space-y-2 p-4">
              <h3 className="font-bold text-slate-900">{h.name}</h3>
              <p className="text-sm text-slate-600">{h.address}</p>
              <p className="text-xs text-slate-500">{h.category} · {h.rooms.length} room type(s)</p>
              <p className="text-sm font-bold text-slate-900">from {inr(Number.isFinite(h.minPrice) ? Number(h.minPrice) : 0)} / night</p>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  if (serviceType === "BOAT") {
    const list = await listBoats({ approvedOnly: true });
    if (!list.length) return <Empty>No approved boat operators yet.</Empty>;
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((b) => (
          <Link key={b.id} href={`/services/boats/${b.id}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm hover:shadow-md">
            <Img src={b.photos?.[0]} alt={b.name} className="h-40 w-full" />
            <div className="space-y-2 p-4">
              <h3 className="font-bold text-slate-900">{b.name}</h3>
              <p className="text-xs text-slate-500">
                {b.boatType} · {b.capacity} seats · {b.durationMinutes} min ride · {b.totalUnits} boats
              </p>
              <p className="text-sm font-bold text-slate-900">
                {inr(b.governmentPrice)} <span className="text-xs font-normal text-slate-500">+ {inr(b.vendorExtra)} vendor extra</span>
              </p>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  if (serviceType === "MASSAGE") {
    const rows = await listMassage({ approvedOnly: true });
    if (!rows.length) return <Empty>No approved massage providers yet.</Empty>;
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((m) => (
          <Link key={m.id} href={`/services/massage/${m.id}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm hover:shadow-md">
            <Img src={m.photos?.[0]} alt={m.name} className="h-40 w-full" />
            <div className="space-y-2 p-4">
              <h3 className="font-bold text-slate-900">{m.name}</h3>
              <p className="text-xs text-slate-500">{m.massageType} · {m.durationMinutes} min · {m.slotsPerDay} slots/day</p>
              <p className="text-sm font-bold text-slate-900">
                {inr(m.governmentPrice)}/person <span className="text-xs font-normal text-slate-500">+ {inr(m.vendorExtra)} extra</span>
              </p>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  if (serviceType === "RESTAURANT" || serviceType === "FOOD_PREPARATION") {
    const rows = await listFood({ approvedOnly: true, serviceType });
    const list = rows.length ? rows : await listFood({ approvedOnly: true });
    if (!list.length) return <Empty>No approved food partners yet.</Empty>;
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((f) => (
          <Link key={f.id} href={`/services/restaurants/${f.id}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm hover:shadow-md">
            <Img src={f.photos?.[0]} alt={f.name} className="h-40 w-full" />
            <div className="space-y-2 p-4">
              <h3 className="font-bold text-slate-900">{f.name}</h3>
              <p className="text-xs text-slate-500">{f.serviceType.replaceAll("_", " ")} · {f.menu.length} menu items</p>
              <p className="text-sm text-slate-700">
                {f.menu.slice(0, 3).map((m) => `${m.label} ${inr(m.price)}`).join(" · ")}
              </p>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  const rows = await listActivities({ approvedOnly: true });
  if (!rows.length) return <Empty>No approved activities yet.</Empty>;
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((a) => (
        <Link key={a.id} href={`/services/activities/${a.id}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm hover:shadow-md">
          <Img src={a.photos?.[0]} alt={a.name} className="h-40 w-full" />
          <div className="space-y-2 p-4">
            <h3 className="font-bold text-slate-900">{a.name}</h3>
            <p className="text-xs text-slate-500">{a.activityType.replaceAll("_", " ")} · {a.durationMinutes} min · {a.capacity} pax</p>
            <p className="text-sm font-bold text-slate-900">{inr(a.governmentPrice + a.vendorExtra)}/person</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
