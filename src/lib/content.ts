import { db } from "@/db";
import { settings } from "@/db/schema";
import { eq } from "drizzle-orm";

/** Bilingual text value */
export type Bi = { en: string; ta: string };

export type SiteContent = {
  hero: {
    image: string;
    badge: Bi;
    title: Bi;
    subtitle: Bi;
    ctaPrimary: Bi;
    ctaSecondary: Bi;
    ctaVendor: Bi;
    showFallsAnimation: boolean;
  };
  about: {
    image: string;
    title: Bi;
    body: Bi;
  };
  gallery: { image: string; caption: Bi }[];
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    address: Bi;
  };
  business: {
    defaultTaxPercent: number;
    defaultPlatformFeePercent: number;
    defaultAdvancePercent: number;
    defaultCommissionPercent: number;
    /** Minutes a booking is held while awaiting advance payment */
    advanceHoldMinutes: number;
    cancellationRefundPercent: number;
    currency: string;
  };
};

export const CONTENT_KEY = "site_content";

const b = (en: string, ta: string): Bi => ({ en, ta });

/** Defaults are only used until an admin saves content – everything is editable. */
export const DEFAULT_CONTENT: SiteContent = {
  hero: {
    // Cinematic 3D hero video (muted, looping); poster is
    // /images/hogenakkal-hero-3d-poster.jpg. Admin can override with any
    // image / MP4 / WebM / YouTube / Vimeo URL in Admin > Content.
    image: "/images/hogenakkal-hero-3d.mp4",
    badge: b("Niagara of India · Dharmapuri, Tamil Nadu", "இந்தியாவின் நயாகரா · தர்மபுரி, தமிழ்நாடு"),
    title: b(
      "Book your Hogenakkal escape",
      "உங்கள் ஹோகேனக்கல் பயணத்தை முன்பதிவு செய்யுங்கள்",
    ),
    subtitle: b(
      "Choose a coracle ride, a riverside stay and local meals, then reserve them all in one place.",
      "பரிசல் பயணம், ஆற்றங்கரை தங்குமிடம், உள்ளூர் உணவு என அனைத்தையும் ஒரே இடத்தில் தேர்ந்தெடுத்து முன்பதிவு செய்யுங்கள்.",
    ),
    ctaPrimary: b("Explore packages", "தொகுப்புகளைப் பாருங்கள்"),
    ctaSecondary: b("Plan your trip", "பயணத்தைத் திட்டமிடுங்கள்"),
    ctaVendor: b("List your cottage / boat", "உங்கள் குடிசை / படகு பட்டியலிடுங்கள்"),
    showFallsAnimation: true,
  },
  about: {
    image: "/images/hogenakkal-river-view.jpg",
    title: b("Why book with us", "எங்களுடன் ஏன் முன்பதிவு செய்ய வேண்டும்"),
    body: b(
      "Hogenakkal Tourism is the official marketplace connecting verified local vendors with travellers. Every cottage, boat, massage counter, food stall and fish shop is approved by our admin team before it goes live, and every price is shown as regulated government base price plus approved vendor extra.",
      "ஹோகேனக்கல் சுற்றுலா என்பது சரிபார்க்கப்பட்ட உள்ளூர் விற்பனையாளர்களையும் பயணிகளையும் இணைக்கும் அதிகாரப்பூர்வ சந்தை. ஒவ்வொரு குடிசை, படகு, மசாஜ் மையம், உணவுக் கடை மற்றும் மீன் கடையும் நிர்வாகக் குழுவால் அங்கீகரிக்கப்பட்ட பின்னரே காட்டப்படும்; ஒவ்வொரு விலையும் அரசு அடிப்படை விலை + அங்கீகரிக்கப்பட்ட கூடுதல் என காட்டப்படும்.",
    ),
  },
  gallery: [
    { image: "/images/hogenakkal-falls-panorama.jpg", caption: b("The Hogenakkal falls", "ஹோகேனக்கல் அருவி") },
    { image: "/images/hogenakkal-coracle.jpg", caption: b("Coracle rides on the Kaveri", "காவிரியில் பரிசல் பயணம்") },
    { image: "/images/hogenakkal-river-view.jpg", caption: b("The Kaveri at Hogenakkal", "ஹோகேனக்கல்லில் காவிரி") },
  ],
  contact: {
    phone: "+91 90000 12345",
    whatsapp: "+91 90000 12345",
    email: "bookings@hogenakkal.travel",
    address: b(
      "Hogenakkal Falls Rd, Dharmapuri, Tamil Nadu 636857",
      "ஹோகேனக்கல் அருவி சாலை, தர்மபுரி, தமிழ்நாடு 636857",
    ),
  },
  business: {
    defaultTaxPercent: 5,
    defaultPlatformFeePercent: 3,
    defaultAdvancePercent: 30,
    defaultCommissionPercent: 10,
    advanceHoldMinutes: 30,
    cancellationRefundPercent: 80,
    currency: "INR",
  },
};

function merge<T>(base: T, patch: unknown): T {
  if (patch === null || patch === undefined) return base;
  if (typeof base !== "object" || Array.isArray(base)) return (patch as T) ?? base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    const current = out[k];
    if (
      current !== null &&
      typeof current === "object" &&
      !Array.isArray(current) &&
      v !== null &&
      typeof v === "object" &&
      !Array.isArray(v)
    ) {
      out[k] = merge(current, v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

export async function getSiteContent(): Promise<SiteContent> {
  try {
    const [row] = await db.select().from(settings).where(eq(settings.key, CONTENT_KEY)).limit(1);
    if (!row?.value) return DEFAULT_CONTENT;
    return merge(DEFAULT_CONTENT, row.value);
  } catch {
    return DEFAULT_CONTENT;
  }
}

export async function saveSiteContent(patch: Partial<SiteContent>): Promise<SiteContent> {
  const current = await getSiteContent();
  const next = merge(current, patch);
  await db
    .insert(settings)
    .values({ key: CONTENT_KEY, value: next as unknown as Record<string, unknown>, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: next as unknown as Record<string, unknown>, updatedAt: new Date() },
    });
  return next;
}

/** Deep-merge upload that strips empty strings so partial saves never blank content. */
export function sanitizeContentPatch(patch: Record<string, unknown>): Record<string, unknown> {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (v === "" || v === undefined) continue;
        out[k] = walk(v);
      }
      return out;
    }
    return node;
  };
  return walk(patch) as Record<string, unknown>;
}
