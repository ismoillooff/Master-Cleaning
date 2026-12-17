"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";
import type { UserRole } from "@/lib/api/types";
import { useAuth } from "./AuthProvider";
import { Sidebar, SidebarToggle } from "./Sidebar";

/**
 * The admin chrome: fixed sidebar, thin topbar, scrolling content.
 *
 * Client-side only because of the mobile drawer; every page rendered inside it
 * is a server component, so the shell costs one small bundle and no page does.
 */
export function AdminShell({
  role,
  userName,
  roleLabel,
  children,
}: {
  role: UserRole;
  userName: string;
  /** Django sends the human label with the user; it is not derived here. */
  roleLabel: string;
  children: ReactNode;
}) {
  const [drawer, setDrawer] = useState(false);
  const { logout } = useAuth();

  return (
    <div className="a-shell">
      {/* Sidebar. A column from `lg`, an overlay drawer below it — an editor
          fixing a typo from a phone is a real case (§74). */}
      <aside
        id="admin-sidebar"
        className={cx(
          "z-40 border-r border-[var(--a-line)] bg-[var(--a-surface)]",
          "lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto",
          drawer
            ? "fixed inset-y-0 left-0 w-[248px] overflow-y-auto shadow-[0_0_0_100vmax_rgba(7,16,27,0.35)]"
            : "hidden",
        )}
      >
        <div className="flex h-[var(--a-topbar)] items-center gap-2 border-b border-[var(--a-line)] px-4">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-[var(--color-blue)] text-[11px] font-semibold text-white">
            CM
          </span>
          <span className="text-[13.5px] font-semibold tracking-[-0.01em]">Clean Master</span>
        </div>

        <Sidebar role={role} onNavigate={() => setDrawer(false)} />
      </aside>

      {/* Closing the drawer by clicking away. Not a nav landmark, so it is
          hidden from assistive tech — Escape and the toggle already work. */}
      {drawer && (
        <button
          type="button"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setDrawer(false)}
          className="fixed inset-0 z-30 lg:hidden"
        />
      )}

      <div className="a-main">
        <header className="sticky top-0 z-20 flex h-[var(--a-topbar)] items-center gap-3 border-b border-[var(--a-line)] bg-[color-mix(in_srgb,var(--a-surface)_88%,transparent)] px-3 backdrop-blur-md sm:px-5">
          <SidebarToggle open={drawer} onToggle={() => setDrawer((v) => !v)} />

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/uz"
              target="_blank"
              rel="noopener"
              className="a-btn a-btn-secondary a-btn-sm"
            >
              Saytni ko&apos;rish
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M6.5 3.5H3.4A1.4 1.4 0 0 0 2 4.9v7.7a1.4 1.4 0 0 0 1.4 1.4h7.7a1.4 1.4 0 0 0 1.4-1.4V9.5" />
                <path d="M9.5 2.5H14v4.5M14 2.5 7.5 9" strokeLinecap="round" />
              </svg>
            </Link>

            <div className="flex items-center gap-2 border-l border-[var(--a-line)] pl-3">
              <div className="hidden text-right sm:block">
                <p className="text-[13px] font-medium leading-tight">{userName}</p>
                <p className="text-[11.5px] leading-tight text-[var(--a-faint)]">
                  {roleLabel}
                </p>
              </div>
              {/* Django ends the session and clears its own cookie; there is
                  no Next-side session left to destroy. */}
              <button
                type="button"
                onClick={() => void logout()}
                className="a-btn a-btn-ghost a-btn-sm"
              >
                Chiqish
              </button>
            </div>
          </div>
        </header>

        <div className="a-body">{children}</div>
      </div>
    </div>
  );
}

/** Page header: title, optional description, actions on the right. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="a-h1">{title}</h1>
        {description && (
          <p className="mt-1 max-w-2xl text-[13.5px] text-[var(--a-muted)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
