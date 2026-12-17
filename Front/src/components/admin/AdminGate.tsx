"use client";

import type { ReactNode } from "react";

import { useAuth } from "./AuthProvider";
import { AdminShell } from "./AdminShell";

/**
 * The door.
 * ─────────────────────────────────────────────────────────────────────────
 * What used to be a server component that read a Prisma session row is now a
 * client component that asks Django. The change is not cosmetic: the panel and
 * the API now agree on who is signed in, because there is only one place that
 * knows — `GET /api/v1/admin/auth/me/`.
 *
 * ── WHY THE GATE MOVED TO THE CLIENT ─────────────────────────────────────
 * The session is a cookie scoped to Django's host. A Next server component
 * cannot read it: on the server the request carries the browser's cookies for
 * the SITE's origin, not the API's, so a server-side check would either see
 * nothing or need the panel to proxy every call and forward headers by hand.
 * Asking from the browser, where the cookie lives, is the architecture the
 * backend was configured for — credentialed CORS, a JS-readable CSRF token,
 * SameSite=Lax.
 *
 * ── NO FLASH OF PROTECTED UI ─────────────────────────────────────────────
 * Nothing under the gate renders until `auth/me/` has settled. That is the
 * whole reason this is a gate and not a redirect sprinkled through pages: a
 * dashboard that paints for 200ms before bouncing has already shown an
 * unauthenticated visitor the shape of the business.
 *
 * ── AND IT IS STILL NOT THE SECURITY BOUNDARY ────────────────────────────
 * Django refuses every request from an unauthenticated client regardless of
 * what this renders. Someone who deletes this component from their own bundle
 * gets an empty shell and a wall of 403s.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const { user, loading, offline, refresh } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <p className="text-[13px] text-[var(--a-faint)]">Yuklanmoqda…</p>
      </div>
    );
  }

  /* Unreachable is not unauthenticated (§106). Bouncing an operator to the
     login screen because the API restarted would lose their place and teach
     them the panel is unreliable — so this offers a retry instead. */
  if (offline) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="a-card a-card-pad w-full max-w-[380px] text-center">
          <p className="text-[14px] font-medium">Server bilan bog&apos;lanib bo&apos;lmadi.</p>
          <p className="a-hint mt-1.5">
            Backend ishlayotganini tekshiring va qayta urinib ko&apos;ring.
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="a-btn a-btn-primary a-btn-sm mt-4"
          >
            Qayta urinish
          </button>
        </div>
      </div>
    );
  }

  // `AuthProvider` is already redirecting to the login screen; rendering the
  // shell for the frame in between would be the flash this gate prevents.
  if (!user) return null;

  return (
    <AdminShell role={user.role} userName={user.full_name} roleLabel={user.role_label}>
      {children}
    </AdminShell>
  );
}
