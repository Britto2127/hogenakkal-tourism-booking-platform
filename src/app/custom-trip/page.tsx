import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { CustomTripWizard, type BuilderOption } from "@/components/booking-forms";
import { availableServicesForBuilder } from "@/lib/actions/booking";
import { getSession } from "@/lib/auth";
import { getLocale, getT } from "@/lib/locale";
import { pricingRows } from "@/lib/queries";
import { inr } from "@/lib/format";
import { PageVideoHero } from "@/components/video-panel";

export default async function CustomTripPage() {
  const [session, services, cfg, locale, tc] = await Promise.all([
    getSession(),
    availableServicesForBuilder(),
    pricingRows(),
    getLocale(),
    getT(),
  ]);
  const row = (t: string) => cfg.find((c) => c.serviceType === t);
  const tax = row("PLATFORM")?.taxPercent ?? 5;
  const fee = row("PLATFORM")?.platformFeePercent ?? 3;
  const advance = row("PLATFORM")?.advancePercent ?? 30;

  const cottages: BuilderOption[] = services.cottageList.map(({ unit, cottage }) => ({
    id: unit.id,
    label: `Cottage ${unit.unitNumber} · ${cottage.name}`,
    sublabel: `${unit.capacity} guests · ${unit.acType}`,
    price: unit.price,
    governmentPrice: unit.governmentPrice,
    vendorExtra: unit.vendorExtra,
    capacity: unit.capacity,
    extraGuestCharge: unit.extraGuestCharge,
  }));
  const hotelRooms: BuilderOption[] = services.hotelList.map(({ room, hotel }) => ({
    id: room.id,
    label: `${hotel.name} · ${room.roomType}`,
    sublabel: `${room.capacity} guests`,
    price: room.price,
    governmentPrice: room.governmentPrice,
    vendorExtra: room.vendorExtra,
    capacity: room.capacity,
    extraGuestCharge: room.extraGuestCharge,
  }));
  const boats: BuilderOption[] = services.boatList.map((b) => ({
    id: b.id,
    label: `${b.name} · ${b.boatType}`,
    sublabel: `${b.capacity} seats · ${b.durationMinutes} min`,
    price: b.governmentPrice + b.vendorExtra,
    governmentPrice: b.governmentPrice,
    vendorExtra: b.vendorExtra,
  }));
  const massages: BuilderOption[] = services.massageList.map((m) => ({
    id: m.id,
    label: `${m.name} · ${m.durationMinutes} min`,
    sublabel: m.massageType,
    price: m.governmentPrice + m.vendorExtra,
    governmentPrice: m.governmentPrice,
    vendorExtra: m.vendorExtra,
  }));
  const food = services.foodList.map((f) => ({
    id: f.id,
    label: f.name,
    sublabel: f.serviceType.replaceAll("_", " "),
    price: f.governmentPrice + f.vendorExtra,
    governmentPrice: f.governmentPrice,
    vendorExtra: f.vendorExtra,
    menu: f.menu,
  }));
  const fishShops: BuilderOption[] = services.fishShopList.map((shop) => ({
    id: shop.id,
    label: shop.name,
    sublabel: `${shop.fish.filter((f) => f.available).length} fish · ${shop.cleaningService ? "cleaned" : "as caught"}${shop.homeDelivery ? " · delivery" : ""}`,
    price: shop.fish.length
      ? Math.min(...shop.fish.filter((f) => f.available).map((f) => f.governmentPrice + f.vendorExtra))
      : shop.governmentPrice + shop.vendorExtra,
    governmentPrice: shop.governmentPrice,
    vendorExtra: shop.vendorExtra,
  }));
  const activities: BuilderOption[] = services.activityList.map((a) => ({
    id: a.id,
    label: a.name,
    sublabel: `${a.durationMinutes} min`,
    price: a.governmentPrice + a.vendorExtra,
    governmentPrice: a.governmentPrice,
    vendorExtra: a.vendorExtra,
  }));

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <PageVideoHero
        src="/images/hogenakkal-cottage-3d.mp4"
        poster="/images/hogenakkal-cottage-3d-poster.jpg"
        eyebrow="Hogenakkal · 3D"
        title={tc("nav.customTrip")}
        subtitle={
          locale === "ta"
            ? "படி 1 தங்குமிடம் → படி 2 படகு/பரிசல் → படி 3 மசாஜ் → படி 4 உணவு → படி 5 மீன் → படி 6 செயல்பாடுகள் → படி 7 கூடுதல் சேவைகள் → படி 8 மதிப்பாய்வு & முன்பணம். ஒரே முன்பதிவு, ஒரே QR டிக்கெட்."
            : "Step 1 stay → Step 2 boat/coracle → Step 3 massage → Step 4 food → Step 5 fish → Step 6 activities → Step 7 add-ons → Step 8 review & pay advance. One booking, one QR ticket."
        }
        action={
          <Link href="/" className="btn-3d btn-3d-glass rounded-full border border-white/45 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm hover:bg-white/20">
            🌊 {locale === "ta" ? "3D முகப்புக்குத் திரும்பு" : "Back to 3D home"}
          </Link>
        }
      />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10">
        <div className="section-depth rounded-2xl bg-slate-900 px-5 py-4 text-sm text-slate-200">
          {locale === "ta"
            ? `படகு ${inr(1500)}/படகு/மணி · மசாஜ் ${inr(400)}/நபர்/15 நிமிடம் · ஒழுங்குபடுத்தப்பட்ட அடிப்படை விலைகள் நிர்வாகத்தால் கட்டுப்படுத்தப்படுகின்றன.`
            : `Boat ${inr(1500)}/boat/hour · Massage ${inr(400)}/person/15 min · regulated base prices are admin controlled and shown on every line.`}
        </div>
        <CustomTripWizard
          loggedIn={session?.role === "CUSTOMER"}
          fishShops={fishShops}
          fishCatalog={services.fishShopList.map((shop) => ({
            shopId: shop.id,
            minOrderKg: shop.minOrderKg,
            items: shop.fish
              .filter((f) => f.available)
              .map((f) => ({
                code: String(f.id),
                label: f.localName ? `${f.name} (${f.localName})` : f.name,
                price: f.governmentPrice + f.vendorExtra,
                minQty: f.minQty,
                photos: f.photos ?? [],
              })),
          }))}
          cottages={cottages}
          hotelRooms={hotelRooms}
          boats={boats}
          massages={massages}
          food={food}
          activities={activities}
          taxPercent={tax}
          feePercent={fee}
          advancePercent={advance}
          locale={locale}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
