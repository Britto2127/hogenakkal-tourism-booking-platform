import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppearanceControls } from "@/components/appearance-controls";
import { TourCursor } from "@/components/tour-cursor";
import { getLocale } from "@/lib/locale";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hogenakkal Tourism · Premium Booking Platform",
  description:
    "Book Hogenakkal cottages, hotels, coracle & boat rides, oil massage, riverside food and premium curated packages with transparent government base pricing.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body className="bg-slate-50 text-slate-900 antialiased">
        <TourCursor />
        <AppearanceControls />
        {children}
      </body>
    </html>
  );
}
