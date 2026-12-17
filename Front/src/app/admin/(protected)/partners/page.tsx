"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { EmptyState, StatusPill } from "@/components/admin/ui";
import { adminApi } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import { PartnerRows } from "./PartnerRows";

/**
 * Partner list.
 *
 * Sorted by the order the marquee will use, not by date, because the order IS
 * the thing being edited here — a list that does not match the strip it
 * controls makes reordering guesswork.
 *
 * ── DJANGO, NOT PRISMA ───────────────────────────────────────────────────
 * This was a server component running `db.partner.findMany`. It now reads
 * `GET /api/v1/admin/partners/`, which already returns the rows in `order`
 * and resolves each logo to an absolute URL — so the page no longer builds a
 * media path from a storage key, and will not need changing on the day those
 * files move to object storage.
 *
 * The archive view is a separate endpoint (`/partners/trash/`) rather than a
 * query flag, which is why the two are fetched by different calls below.
 */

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

/** Django's `row` values, as an operator should read them. */
const ROW_LABELS: Record<string, string> = {
  auto: "Avtomatik",
  top: "Yuqori qator",
  bottom: "Quyi qator",
  first: "Birinchi qator",
  second: "Ikkinchi qator",
};

/** The admin serializer's shape — see `apps/partners/serializers.py`. */
type AdminPartner = {
  id: string;
  name: string;
  status: string;
  row: string;
  featured: boolean;
  category_uz: string;
  logo_detail: { url: string; width: number | null; height: number | null } | null;
};

export default function PartnersPage() {
  const [showArchived, setShowArchived] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (archived: boolean, signal?: AbortSignal) => {
      setRows(null);
      setError(null);
      try {
        const source = archived ? adminApi.partners.trash : adminApi.partners.list;
        const page = await source({ page_size: 100, ordering: "order" }, signal);
        setRows(
          (page.results as unknown as AdminPartner[]).map((partner) => ({
            id: partner.id,
            name: partner.name,
            status: partner.status,
            row: partner.row,
            rowLabel: ROW_LABELS[partner.row] ?? partner.row,
            featured: partner.featured,
            category: partner.category_uz,
            logoUrl: partner.logo_detail?.url ?? null,
            logoSize:
              partner.logo_detail?.width && partner.logo_detail?.height
                ? `${partner.logo_detail.width}×${partner.logo_detail.height}`
                : null,
          })),
        );
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(errorMessage(cause));
      }
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      await load(showArchived, controller.signal);
    })();
    return () => controller.abort();
  }, [load, showArchived]);

  const missingLogos = rows?.filter((r) => !r.logoUrl).length ?? 0;

  return (
    <>
      <PageHeader
        title="Hamkorlar"
        description="Bosh sahifadagi ikki qatorli lentada ko'rinadi. Tartib shu yerdagi tartib bilan bir xil."
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="a-btn a-btn-ghost a-btn-sm"
            >
              {showArchived ? "Faol hamkorlar" : "Arxiv"}
            </button>
            <Link href="/admin/partners/new" className="a-btn a-btn-primary a-btn-sm">
              + Hamkor qo&apos;shish
            </Link>
          </>
        }
      />

      {error && (
        <div className="a-card a-card-pad mb-4">
          <p className="text-[13.5px] text-[var(--color-danger)]">{error}</p>
          <button
            type="button"
            onClick={() => void load(showArchived)}
            className="a-btn a-btn-secondary a-btn-sm mt-3"
          >
            Qayta urinish
          </button>
        </div>
      )}

      {missingLogos > 0 && !showArchived && (
        <p className="mb-4 rounded-[8px] border border-[color-mix(in_srgb,var(--color-warn)_38%,transparent)] bg-[color-mix(in_srgb,var(--color-warn)_9%,transparent)] px-3.5 py-2.5 text-[13px] text-[#8a6100]">
          {missingLogos} ta hamkorda logotip yo&apos;q. Logotipsiz hamkor nashr
          qilinmaydi va saytda ko&apos;rinmaydi.
        </p>
      )}

      {rows === null && !error ? (
        <p className="a-hint">Yuklanmoqda…</p>
      ) : rows && rows.length === 0 ? (
        <EmptyState
          title={showArchived ? "Arxiv bo'sh" : "Hali hamkor yo'q"}
          description={
            showArchived
              ? undefined
              : "Hamkor qo'shing va logotipini yuklang — u darhol bosh sahifadagi lentada paydo bo'ladi."
          }
          action={
            !showArchived && (
              <Link href="/admin/partners/new" className="a-btn a-btn-primary a-btn-sm">
                + Hamkor qo&apos;shish
              </Link>
            )
          }
        />
      ) : rows ? (
        <PartnerRows archived={showArchived} partners={rows} />
      ) : null}
    </>
  );
}

export { StatusPill };
