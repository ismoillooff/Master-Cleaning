"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cx } from "@/lib/cx";
import type { Paginated } from "@/lib/api/types";

/**
 * The list-screen primitives every Phase 4 module shares.
 * ─────────────────────────────────────────────────────────────────────────
 * Twelve modules with twelve hand-written tables is twelve places to get the
 * empty state, the error state and the pager subtly different — and the
 * difference is always noticed by the operator, never by the developer who
 * wrote the second one.
 *
 * These are deliberately thin. They own the STATES a list can be in, not the
 * columns: every module still writes its own cells, because a lead row and a
 * media tile have nothing in common except that both can be loading.
 *
 * The styling is the panel's existing `.a-*` vocabulary. Nothing here
 * introduces a new visual idea.
 */

/* ========================================================================= */
/* STATES                                                                     */
/* ========================================================================= */

export function LoadingRow({ label = "Yuklanmoqda…" }: { label?: string }) {
  return <p className="a-hint py-6">{label}</p>;
}

/**
 * A failure an operator can act on: what went wrong, and a way to try again.
 *
 * Never a bare message — a list that fails and offers nothing leaves the only
 * recovery as a browser refresh, which also loses their filters.
 */
export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="a-card a-card-pad">
      <p className="text-[13.5px] text-[var(--color-danger)]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="a-btn a-btn-secondary a-btn-sm mt-3"
        >
          Qayta urinish
        </button>
      )}
    </div>
  );
}

/* ========================================================================= */
/* SEARCH + FILTERS                                                           */
/* ========================================================================= */

export function SearchInput({
  value,
  onChange,
  placeholder = "Qidirish…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      // `search` rather than `text` so the browser offers its own clear
      // control; an operator scanning a list clears a query constantly.
      className="a-input h-[34px] w-full max-w-[260px] text-[13px]"
    />
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "Barchasi",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  allLabel?: string;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="a-sr">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="a-select h-[34px] text-[13px]"
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">{children}</div>
  );
}

/* ========================================================================= */
/* PAGINATION                                                                 */
/* ========================================================================= */

/**
 * Driven entirely by the response envelope.
 *
 * `count`, `page` and `pages` come from Django, so the pager cannot disagree
 * with the data — the alternative, deriving page counts on the client, is
 * wrong the moment a row is added between two requests.
 */
export function Pager({
  page,
  onPage,
}: {
  page: Pick<Paginated<unknown>, "count" | "page" | "pages" | "page_size">;
  onPage: (page: number) => void;
}) {
  if (page.pages <= 1) return null;

  const from = (page.page - 1) * page.page_size + 1;
  const to = Math.min(page.page * page.page_size, page.count);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="a-num text-[12px] text-[var(--a-faint)]">
        {from}–{to} / {page.count}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page.page <= 1}
          onClick={() => onPage(page.page - 1)}
          className="a-btn a-btn-secondary a-btn-sm disabled:opacity-40"
        >
          ← Oldingi
        </button>
        <span className="a-num px-2 text-[12.5px] text-[var(--a-muted)]">
          {page.page} / {page.pages}
        </span>
        <button
          type="button"
          disabled={page.page >= page.pages}
          onClick={() => onPage(page.page + 1)}
          className="a-btn a-btn-secondary a-btn-sm disabled:opacity-40"
        >
          Keyingi →
        </button>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* DRAWER                                                                     */
/* ========================================================================= */

/**
 * A detail panel that slides over the list.
 *
 * A drawer rather than a route for records an operator opens, glances at and
 * closes in sequence: keeping the list mounted behind it means the scroll
 * position, the page and the filters survive, which a navigation would throw
 * away twenty times an afternoon.
 *
 * Escape closes it, focus moves into it on open and returns to the trigger on
 * close, and the backdrop is inert to assistive technology — the same
 * contract as the public site's media lightbox.
 */
export function Drawer({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  /*
   * Escape is bound to the DOCUMENT, not to the dialog element.
   *
   * A React `onKeyDown` on the panel only fires while focus is inside it, and
   * an operator who has clicked a button, dismissed a browser confirm, or
   * simply scrolled is very often focused on the body — so the drawer would
   * refuse to close and the backdrop would swallow every click behind it. That
   * is a trap, not a dialog; this closes from wherever focus happens to be.
   */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey, true);

    // Focus moves in on open and back to the trigger on close, so a keyboard
    // operator is not dropped at the top of the document afterwards.
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });

    return () => {
      document.removeEventListener("keydown", onKey, true);
      opener?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex justify-end"
    >
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(7,16,27,0.35)]"
      />
      <div
        ref={panel}
        tabIndex={-1}
        className={cx(
          "relative z-10 flex h-full w-full max-w-[480px] flex-col outline-none",
          "border-l border-[var(--a-line)] bg-[var(--a-surface)] shadow-xl",
        )}
      >
        <div className="flex h-[var(--a-topbar)] shrink-0 items-center justify-between gap-3 border-b border-[var(--a-line)] px-4">
          <h2 className="truncate text-[14px] font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="a-btn a-btn-ghost a-btn-sm"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>

        {footer && (
          <div className="shrink-0 border-t border-[var(--a-line)] px-4 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ========================================================================= */
/* TOAST                                                                      */
/* ========================================================================= */

/** One short confirmation, announced. Not a notification centre. */
export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-[8px] border border-[var(--a-line)] bg-[var(--a-surface)] px-4 py-2.5 text-[13px] shadow-lg"
    >
      {message}
    </div>
  );
}
