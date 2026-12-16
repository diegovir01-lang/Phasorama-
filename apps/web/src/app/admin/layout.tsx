import "../site-fonts.css";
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
