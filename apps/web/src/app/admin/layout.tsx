import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/dm-mono/400.css";
import "@fontsource/unbounded/600.css";
import "../globals.css";

import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Panel · Phasorama",
  robots: { index: false, follow: false, nocache: true },
};

/** The owner's panel lives outside the localized site: Spanish only, no analytics, never indexed. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
