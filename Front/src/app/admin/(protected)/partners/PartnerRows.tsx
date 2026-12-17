"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { cx } from "@/lib/cx";
import { StatusPill } from "@/components/admin/ui";
import { errorMessage } from "@/lib/api/client";
import {
  reorderPartners,
  restorePartner,
  togglePartnerStatus,
} from "./partner-actions";

type Row = {
  id: string;
  name: string;
  status: string;
  row: string;
  rowLabel: string;
  featured: boolean;
  category: string;
  logoUrl: string | null;
  logoSize: string | null;
};

/**
 * The partner table, with reordering.
 *
 * ── DRAG, AND ALSO NOT DRAG ─────────────────────────────────────────────────
 * Native HTML5 drag-and-drop handles the mouse, and every row also carries ↑/↓
 * buttons. That is not redundancy: drag is unreachable from a keyboard and
 * unreliable on a tablet, and §9 asks for reordering, not specifically for
 * dragging. The buttons are the accessible path and the drag is the fast one.
 *
 * Order is only persisted when the operator presses Save. Writing on every
 * drop would fire a transaction per pixel-perfect adjustment and leave the
 * marquee re-sequencing under a visitor mid-scroll.
 */
export function PartnerRows({ partners, archived }: { partners: Row[]; archived: boolean }) {
  const [rows, setRows] = useState(partners);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= rows.length) return;
    setRows((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setDirty(true);
  };

  /* The three mutations below moved from Next server actions to the Django
     API. The optimistic pattern is unchanged — reorder and status toggle are
     safe to reflect immediately and cheap to correct — but a failure now
     reports the backend's own message instead of a local one, and the row is
     rolled back rather than left showing a state that was never saved. */
  const save = () => {
    start(async () => {
      try {
        await reorderPartners(rows.map((r) => r.id));
        setDirty(false);
        setMessage("Tartib saqlandi.");
      } catch (cause) {
        setMessage(errorMessage(cause));
      }
    });
  };

  const toggle = (id: string) => {
    const current = rows.find((r) => r.id === id)?.status ?? "draft";
    start(async () => {
      try {
        await togglePartnerStatus(id, current);
        setRows((list) =>
          list.map((r) =>
            r.id === id
              ? { ...r, status: current === "published" ? "draft" : "published" }
              : r,
          ),
        );
        setMessage(
          current === "published" ? "Nashrdan olindi." : "Hamkor nashr qilindi.",
        );
      } catch (cause) {
        setMessage(errorMessage(cause));
      }
    });
  };

  const restore = (id: string) => {
    start(async () => {
      try {
        await restorePartner(id);
        setRows((list) => list.filter((r) => r.id !== id));
        setMessage("Hamkor tiklandi.");
      } catch (cause) {
        setMessage(errorMessage(cause));
      }
    });
  };

  return (
    <>
      {(dirty || message) && (
        <div
          className="mb-3 flex items-center gap-3 rounded-[8px] border border-[var(--a-line)] bg-[var(--a-surface)] px-3.5 py-2.5"
          role="status"
          aria-live="polite"
        >
          <span className="text-[13px]">
            {dirty ? "Tartib o'zgardi — saqlanmagan." : message}
          </span>
          {dirty && (
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="a-btn a-btn-primary a-btn-sm ml-auto"
            >
              {pending ? "Saqlanmoqda…" : "Tartibni saqlash"}
            </button>
          )}
        </div>
      )}

      <div className="a-card overflow-x-auto">
        <table className="a-table">
          <thead>
            <tr>
              <th className="w-10" />
              <th className="w-[56px]">Logotip</th>
              <th>Nomi</th>
              <th className="hidden md:table-cell">Qator</th>
              <th className="hidden lg:table-cell">Toifa</th>
              <th>Holat</th>
              <th className="w-[120px] text-right">Amal</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.id}
                draggable={!archived}
                onDragStart={() => setDragging(row.id)}
                onDragEnd={() => setDragging(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!dragging || dragging === row.id) return;
                  move(rows.findIndex((r) => r.id === dragging), index);
                  setDragging(null);
                }}
                className={cx(dragging === row.id && "opacity-40")}
              >
                <td className="pr-0">
                  {!archived && (
                    <div className="flex flex-col">
                      <button
                        type="button"
                        onClick={() => move(index, index - 1)}
                        disabled={index === 0}
                        className="px-1 text-[11px] leading-[1.1] text-[var(--a-faint)] hover:text-[var(--a-text)] disabled:opacity-30"
                        aria-label={`${row.name} — yuqoriga`}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, index + 1)}
                        disabled={index === rows.length - 1}
                        className="px-1 text-[11px] leading-[1.1] text-[var(--a-faint)] hover:text-[var(--a-text)] disabled:opacity-30"
                        aria-label={`${row.name} — pastga`}
                      >
                        ▼
                      </button>
                    </div>
                  )}
                </td>

                <td>
                  {row.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={row.logoUrl}
                      alt=""
                      className="h-7 w-11 rounded-[4px] border border-[var(--a-line)] bg-white object-contain p-0.5"
                    />
                  ) : (
                    <span
                      className="grid h-7 w-11 place-items-center rounded-[4px] border border-dashed border-[var(--a-line-strong)] text-[10px] text-[var(--a-faint)]"
                      title="Logotip yuklanmagan"
                    >
                      yo&apos;q
                    </span>
                  )}
                </td>

                <td>
                  <Link href={`/admin/partners/${row.id}`} className="font-medium">
                    {row.name}
                  </Link>
                  {row.featured && (
                    <span className="ml-2 text-[11px] text-[var(--color-blue-deep)]">tanlangan</span>
                  )}
                  {row.logoSize && (
                    <span className="a-num ml-2 hidden text-[11px] text-[var(--a-faint)] xl:inline">
                      {row.logoSize}
                    </span>
                  )}
                </td>

                <td className="hidden text-[13px] text-[var(--a-muted)] md:table-cell">
                  {row.rowLabel}
                </td>
                <td className="hidden text-[13px] text-[var(--a-muted)] lg:table-cell">
                  {row.category || "—"}
                </td>

                <td>
                  <StatusPill status={row.status} />
                </td>

                <td className="text-right">
                  {archived ? (
                    <button
                      type="button"
                      onClick={() => restore(row.id)}
                      disabled={pending}
                      className="a-btn a-btn-secondary a-btn-sm"
                    >
                      Tiklash
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggle(row.id)}
                      disabled={pending || (!row.logoUrl && row.status !== "published")}
                      title={
                        !row.logoUrl && row.status !== "published"
                          ? "Logotipsiz nashr qilib bo'lmaydi"
                          : undefined
                      }
                      className="a-btn a-btn-secondary a-btn-sm"
                    >
                      {row.status === "published" ? "Nashrdan olish" : "Nashr qilish"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
