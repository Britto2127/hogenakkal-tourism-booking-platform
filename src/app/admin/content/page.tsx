import { Card, Field, SectionTitle, TextArea, Button, Img } from "@/components/ui";
import { getSiteContent } from "@/lib/content";
import { saveContentAction } from "@/lib/actions/admin";
import { HeroMedia } from "@/components/hero-media";

export default async function AdminContentPage() {
  const content = await getSiteContent();

  return (
    <>
      <SectionTitle
        title="Website content & images"
        subtitle="Every image, headline, contact detail and business default below is stored in the database and rendered live — nothing is hard-coded in the pages."
      />

      <form action={saveContentAction} className="space-y-6">
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Hero section</h2>
          <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <HeroMedia
                src={content.hero.image}
                alt="Hogenakkal hero preview"
                className="relative h-44 w-full rounded-2xl"
              />
              <Field
                label="Hero image or video URL"
                name="hero_image"
                defaultValue={content.hero.image}
                className="mt-3"
                hint="Use an image, MP4/WebM/Ogg file, or YouTube/Vimeo link. Default 3D hero video: /images/hogenakkal-hero-3d.mp4"
              />
              <p className="mt-3 text-xs text-slate-600">Videos play muted and loop. The 3D hero poster image shows before the video loads and for reduced-motion visitors.</p>
            </div>
            <div className="space-y-3">
              <Field label="Badge (English)" name="hero_badge_en" defaultValue={content.hero.badge.en} />
              <Field label="Badge (தமிழ்)" name="hero_badge_ta" defaultValue={content.hero.badge.ta} />
              <Field label="Headline (English)" name="hero_title_en" defaultValue={content.hero.title.en} />
              <Field label="Headline (தமிழ்)" name="hero_title_ta" defaultValue={content.hero.title.ta} />
              <TextArea label="Subtitle (English)" name="hero_subtitle_en" defaultValue={content.hero.subtitle.en} />
              <TextArea label="Subtitle (தமிழ்)" name="hero_subtitle_ta" defaultValue={content.hero.subtitle.ta} />
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="CTA 1 (EN)" name="hero_cta1_en" defaultValue={content.hero.ctaPrimary.en} />
                <Field label="CTA 2 (EN)" name="hero_cta2_en" defaultValue={content.hero.ctaSecondary.en} />
                <Field label="CTA 3 (EN)" name="hero_cta3_en" defaultValue={content.hero.ctaVendor.en} />
                <Field label="CTA 1 (TA)" name="hero_cta1_ta" defaultValue={content.hero.ctaPrimary.ta} />
                <Field label="CTA 2 (TA)" name="hero_cta2_ta" defaultValue={content.hero.ctaSecondary.ta} />
                <Field label="CTA 3 (TA)" name="hero_cta3_ta" defaultValue={content.hero.ctaVendor.ta} />
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">About section</h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <Img src={content.about.image} alt="about" className="h-40 w-full rounded-2xl" />
              <Field label="About image URL" name="about_image" defaultValue={content.about.image} />
              <Field label="Title (English)" name="about_title_en" defaultValue={content.about.title.en} />
              <Field label="Title (தமிழ்)" name="about_title_ta" defaultValue={content.about.title.ta} />
            </div>
            <div className="space-y-3">
              <TextArea label="Body (English)" name="about_body_en" rows={5} defaultValue={content.about.body.en} />
              <TextArea label="Body (தமிழ்)" name="about_body_ta" rows={5} defaultValue={content.about.body.ta} />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Homepage gallery</h2>
          <p className="mt-1 text-xs text-slate-500">
            Four thumbnails with captions — each caption can be bilingual.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => {
              const g = content.gallery[i];
              return (
                <div key={i} className="space-y-2">
                  <Img src={g?.image} alt={`gallery-${i}`} className="h-28 w-full rounded-xl" />
                  <Field label={`Image ${i + 1} URL`} name={`gallery_${i}_image`} defaultValue={g?.image ?? ""} />
                  <Field label={`Caption EN`} name={`gallery_${i}_caption_en`} defaultValue={g?.caption.en ?? ""} />
                  <Field label={`Caption TA`} name={`gallery_${i}_caption_ta`} defaultValue={g?.caption.ta ?? ""} />
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Contact details</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Phone" name="contact_phone" defaultValue={content.contact.phone} />
            <Field label="WhatsApp" name="contact_whatsapp" defaultValue={content.contact.whatsapp} />
            <Field label="Email" name="contact_email" defaultValue={content.contact.email} />
            <Field label="Address (EN)" name="contact_address_en" defaultValue={content.contact.address.en} />
            <Field label="Address (தமிழ்)" name="contact_address_ta" defaultValue={content.contact.address.ta} />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-900">Business rules &amp; defaults</h2>
          <p className="mt-1 text-xs text-slate-500">
            Applied globally unless a service or package overrides them. The advance hold window controls how long a
            booking keeps inventory reserved while awaiting the advance payment.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field
              label="Default tax %"
              name="business_tax"
              type="number"
              step="0.5"
              defaultValue={content.business.defaultTaxPercent}
            />
            <Field
              label="Default platform fee %"
              name="business_fee"
              type="number"
              step="0.5"
              defaultValue={content.business.defaultPlatformFeePercent}
            />
            <Field
              label="Default advance %"
              name="business_advance"
              type="number"
              step="1"
              defaultValue={content.business.defaultAdvancePercent}
            />
            <Field
              label="Default commission %"
              name="business_commission"
              type="number"
              step="1"
              defaultValue={content.business.defaultCommissionPercent}
            />
            <Field
              label="Advance hold window (minutes)"
              name="business_hold"
              type="number"
              step="5"
              defaultValue={content.business.advanceHoldMinutes}
            />
            <Field
              label="Cancellation refund %"
              name="business_refund"
              type="number"
              step="5"
              defaultValue={content.business.cancellationRefundPercent}
            />
            <Field label="Currency" name="business_currency" defaultValue={content.business.currency} />
          </div>
        </Card>

        <div className="sticky bottom-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
          <Button type="submit">Save all website content</Button>
          <span className="text-xs text-slate-500">
            Hero · About · Gallery · Contact · Business defaults — applied immediately across the site.
          </span>
        </div>
      </form>
    </>
  );
}

