import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";

import "./admin.css";
import { AuthProvider } from "@/components/admin/AuthProvider";

/**
 * Admin root.
 *
 * This is a SECOND root layout: the public site's <html> lives under
 * `[locale]` and never runs for /admin. The admin therefore gets its own
 * document, its own stylesheet and none of the public motion system — which is
 * the structural reason the CMS cannot restyle the website by accident
 * (§69, §83).
 *
 * Deliberately does NOT check authentication. The login page is a child of
 * this layout, and a gate here would redirect the login page to itself. The
 * gate lives one level down in `(protected)/layout.tsx`, which covers every
 * route except login (§112).
 *
 * `AuthProvider` sits here rather than in the protected group because the
 * login page needs it too — it is what redirects an operator who is already
 * signed in, and what performs the sign-in itself. One `auth/me/` call for
 * the whole panel, made once, on mount.
 */

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

const techMono = JetBrains_Mono({
  variable: "--font-tech-mono",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Clean Master — Boshqaruv paneli",
  // An admin panel has no business in a search index.
  robots: { index: false, follow: false, nocache: true },
};

/**
 * There is no configuration gate here any more.
 *
 * It used to refuse to start the panel when the local database or the file
 * storage was misconfigured — both of which the panel no longer has. Django
 * owns storage and data, and it fails its own startup checks loudly; a second
 * copy of those checks here could only ever be out of date.
 */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={`${geistSans.variable} ${techMono.variable}`}>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
