import { AdminGate } from "@/components/admin/AdminGate";

/**
 * The gate.
 *
 * A route group, so `(protected)` adds nothing to the URL — /admin,
 * /admin/partners and the rest keep their paths while /admin/login stays
 * outside it.
 *
 * ── WHAT THIS USED TO BE ─────────────────────────────────────────────────
 * A server component that read a Prisma `Session` row, checked its expiry and
 * confirmed the account was still active. That worked, and it gated the panel
 * against the WRONG database: the content it protects now lives in Django,
 * which has its own users, its own sessions and its own roles.
 *
 * Two session systems, both named `cm_session`, is not a thing to keep tidy —
 * it is a thing to remove. The Prisma session is gone from this path entirely;
 * `AdminGate` asks Django, and Django is also what refuses the API calls every
 * page inside makes, so seeing and doing are checked by the same authority
 * rather than by two that can disagree.
 */
export default function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminGate>{children}</AdminGate>;
}
