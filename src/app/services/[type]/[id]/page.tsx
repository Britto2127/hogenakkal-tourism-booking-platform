import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Img, SectionTitle, StatusPill } from "@/components/ui";
import { ServiceBookingForm } from "@/components/booking-forms";
import { getCottage, getHotel, listBoats, listFood, listMassage, listActivities, pricingRows } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { getLocale, getT } from "@/lib/locale";
import { inr, serviceLabel } from "@/lib/format";
import { resolveService } from "@/lib/actions/booking";

const TYPE_MAP: Record<string, string> = {
  cottages: "COTTAGE",
  hotels: "HOTEL",
  boats: "BOAT",
  coracles: "BOAT",
  massage: "MASSAGE",
  restaurants: "RESTAURANT",
  "food-preparation": "FOOD_PREPARATION",
  activities: "ACTIVITY",
};

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;
  const serviceType = TYPE_MAP[type];
  if (!serviceType) notFound();
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  const [session, cfg, locale, tc] = await Promise.all([getSession(), pricingRows(), getLocale(), getT()]);
  const row = (t: string) => cfg.find((c) => c.serviceType === t);
  const taxPercent = row(serviceType)?.taxPercent ?? 5;
  const feePercent = row(serviceType)?.platformFeePercent ?? 3;
  const advancePercent = row(serviceType)?.advancePercent ?? 30;

  const gallery = (photos?: string[] | null) => (
    <div className="grid gap-3 sm:grid-cols-2">
      <Img src={photos?.[0]} alt="photo" className="h-72 w-full rounded-2xl sm:col-span-2" />
      {photos?.slice(1, 5).map((p, i) => (
        <Img key={i} src={p} alt={`photo-${i}`} className="h-40 w-full rounded-2xl" />
      ))}
    </div>
  );

  let title = "";
  let body: React.ReactNode = null;

  if (serviceType === "COTTAGE") {
    const data = await getCottage(numericId);
    if (!data || data.cottage.status !== "APPROVED") notFound();
    const c = data.cottage;
    title = c.name;
    body = (
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {gallery(c.photos)}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-900">Cottage details</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              {[
                ["Owner", c.ownerName],
                ["Address", c.address],
                ["Cottage type", `${c.cottageType} · ${c.cottageCount} unit(s)`],
                ["AC", c.acType],
                ["Max guests", String(c.maxGuests)],
                ["Bed configuration", c.bedConfig],
                ["Parking", c.parking],
                ["Kitchen", c.kitchen],
                ["Bathroom", c.bathroom],
                ["Check-in / out", `${c.checkInTime} / ${c.checkOutTime}`],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
                  <dd className="text-slate-800">{v || "—"}</dd>
                </div>
              ))}
            </dl>
            {c.mapsUrl ? (
              <a href={c.mapsUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-semibold text-teal-700 hover:underline">
                View on Google Maps →
              </a>
            ) : null}
            {c.amenities?.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {c.amenities.map((a) => (
                  <span key={a} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{a}</span>
                ))}
              </div>
            ) : null}
          </div>
          {data.vendor ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
              <p className="font-bold text-slate-900">Hosted by {data.vendor.businessName}</p>
              <p className="mt-1 text-slate-600">{data.vendor.address}</p>
              <p className="mt-2 text-xs text-slate-500">
                Verified partner · admin approved ·{" "}
                {data.vendor.billingModel === "MONTHLY"
                  ? "Premium subscribed vendor"
                  : "pay-per-booking vendor"}
              </p>
            </div>
          ) : null}
        </div>
        <div className="space-y-4">
          {data.units.map((unit) => {
            const price = unit.price;
            return (
              <div key={unit.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900">Cottage {unit.unitNumber}</h3>
                    <p className="text-xs text-slate-500">
                      {unit.capacity} guests · {unit.acType} · extra guest {inr(unit.extraGuestCharge)}
                    </p>
                  </div>
                  <StatusPill status={unit.available ? "APPROVED" : "TEMPORARILY_UNAVAILABLE"} />
                </div>
                <ServiceBookingForm
                  serviceType="COTTAGE"
                  refId={c.id}
                  unitId={unit.id}
                  unitPrice={price}
                  governmentPrice={unit.governmentPrice}
                  vendorExtra={unit.vendorExtra}
                  capacity={unit.capacity}
                  extraGuestCharge={unit.extraGuestCharge}
                  advancePercent={advancePercent}
                  taxPercent={taxPercent}
                  feePercent={feePercent}
                  lodging
                  loggedIn={session?.role === "CUSTOMER"}
                  locale={locale}
                  serviceLabel={`${c.name} · ${unit.unitNumber}`}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  } else if (serviceType === "HOTEL") {
    const data = await getHotel(numericId);
    if (!data || data.hotel.status !== "APPROVED") notFound();
    const h = data.hotel;
    title = h.name;
    body = (
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {gallery(h.photos)}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-900">Hotel information</h2>
            <p className="mt-2 text-sm text-slate-700">{h.description}</p>
            <p className="mt-2 text-sm text-slate-600">{h.address}</p>
            <p className="mt-2 text-xs text-slate-500">
              {h.category} · check-in {h.checkInTime} · check-out {h.checkOutTime}
            </p>
          </div>
        </div>
        <div className="space-y-4">
          {data.rooms.map((room) => (
            <div key={room.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3">
                <h3 className="font-bold text-slate-900">{room.roomType}</h3>
                <p className="text-xs text-slate-500">
                  {room.capacity} guests · {room.totalRooms} rooms · extra guest {inr(room.extraGuestCharge)}
                </p>
              </div>
              <ServiceBookingForm
                serviceType="HOTEL"
                refId={h.id}
                unitId={room.id}
                unitPrice={room.price}
                governmentPrice={room.governmentPrice}
                vendorExtra={room.vendorExtra}
                capacity={room.capacity}
                extraGuestCharge={room.extraGuestCharge}
                advancePercent={advancePercent}
                taxPercent={taxPercent}
                feePercent={feePercent}
                lodging
                loggedIn={session?.role === "CUSTOMER"}
                  locale={locale}
                serviceLabel={`${h.name} · ${room.roomType}`}
              />
            </div>
          ))}
        </div>
      </div>
    );
  } else if (serviceType === "BOAT") {
    const rows = await listBoats({});
    const b = rows.find((r) => r.id === numericId);
    if (!b) notFound();
    title = b.name;
    body = (
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {gallery(b.photos)}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="text-lg font-bold text-slate-900">Parisal (coracle) ride</h2>
            <p className="mt-2 text-slate-700">{b.description}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-4">
              {[
                ["Members", `${b.capacity} per parisal`],
                ["Duration", `${b.durationMinutes} minutes`],
                ["Price", inr(b.governmentPrice + b.vendorExtra)],
                ["Parisals", `${b.totalUnits} available`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{k}</p>
                  <p className="text-sm font-bold text-slate-900">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">Regulated pricing</p>
              <p>Government / base price: {inr(b.governmentPrice)} per boat per hour</p>
              <p>Approved vendor extra: {inr(b.vendorExtra)}</p>
              <p className="font-bold text-slate-900">Customer price: {inr(b.governmentPrice + b.vendorExtra)}</p>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <ServiceBookingForm
            serviceType="BOAT"
            refId={b.id}
            unitPrice={b.governmentPrice + b.vendorExtra}
            governmentPrice={b.governmentPrice}
            vendorExtra={b.vendorExtra}
            capacity={b.capacity}
            advancePercent={advancePercent}
            taxPercent={taxPercent}
            feePercent={feePercent}
            lodging={false}
            loggedIn={session?.role === "CUSTOMER"}
                  locale={locale}
            serviceLabel={b.name}
          />
        </div>
      </div>
    );
  } else if (serviceType === "MASSAGE") {
    const rows = await listMassage({});
    const m = rows.find((r) => r.id === numericId);
    if (!m) notFound();
    title = m.name;
    body = (
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {gallery(m.photos)}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="text-lg font-bold text-slate-900">{m.massageType}</h2>
            <p className="mt-2 text-slate-700">{m.description}</p>
            <p className="mt-3 text-slate-600">{m.durationMinutes} minutes · {m.slotsPerDay} slots per day</p>
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <p>Government / base price: {inr(m.governmentPrice)} per person</p>
              <p>Approved vendor extra: {inr(m.vendorExtra)}</p>
              <p className="font-bold text-slate-900">Customer price: {inr(m.governmentPrice + m.vendorExtra)}</p>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <ServiceBookingForm
            serviceType="MASSAGE"
            refId={m.id}
            unitPrice={m.governmentPrice + m.vendorExtra}
            governmentPrice={m.governmentPrice}
            vendorExtra={m.vendorExtra}
            capacity={m.slotsPerDay}
            advancePercent={advancePercent}
            taxPercent={taxPercent}
            feePercent={feePercent}
            lodging={false}
            loggedIn={session?.role === "CUSTOMER"}
                  locale={locale}
            serviceLabel={m.name}
          />
        </div>
      </div>
    );
  } else if (serviceType === "RESTAURANT" || serviceType === "FOOD_PREPARATION") {
    const rows = await listFood({});
    const f = rows.find((r) => r.id === numericId);
    if (!f) notFound();
    title = f.name;
    body = (
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {gallery(f.photos)}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="text-lg font-bold text-slate-900">Menu</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {f.menu.map((item) => (
                <li key={item.code} className="flex items-center justify-between py-2">
                  <span className="text-slate-800">{item.label}</span>
                  <span className="font-semibold text-slate-900">
                    {inr(item.price)} {item.perPerson ? "/ person" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <ServiceBookingForm
            serviceType={f.serviceType}
            refId={f.id}
            unitPrice={f.governmentPrice + f.vendorExtra}
            governmentPrice={f.governmentPrice}
            vendorExtra={f.vendorExtra}
            capacity={100}
            advancePercent={advancePercent}
            taxPercent={taxPercent}
            feePercent={feePercent}
            lodging={false}
            menu={f.menu}
            loggedIn={session?.role === "CUSTOMER"}
                  locale={locale}
            serviceLabel={f.name}
          />
        </div>
      </div>
    );
  } else {
    const rows = await listActivities({});
    const a = rows.find((r) => r.id === numericId);
    if (!a) notFound();
    title = a.name;
    body = (
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {gallery(a.photos)}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="text-lg font-bold text-slate-900">{a.activityType.replaceAll("_", " ")}</h2>
            <p className="mt-2 text-slate-700">{a.description}</p>
            <p className="mt-3 text-slate-600">{a.durationMinutes} minutes · up to {a.capacity} persons</p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <ServiceBookingForm
            serviceType="ACTIVITY"
            refId={a.id}
            unitPrice={a.governmentPrice + a.vendorExtra}
            governmentPrice={a.governmentPrice}
            vendorExtra={a.vendorExtra}
            capacity={a.capacity}
            advancePercent={advancePercent}
            taxPercent={taxPercent}
            feePercent={feePercent}
            lodging={false}
            loggedIn={session?.role === "CUSTOMER"}
                  locale={locale}
            serviceLabel={a.name}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <SectionTitle title={title} subtitle={serviceLabel(serviceType)} />
        {body}
      </main>
      <SiteFooter />
    </div>
  );
}
