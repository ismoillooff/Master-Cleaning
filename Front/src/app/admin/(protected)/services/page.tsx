"use client";

import { ContentModule, type ModuleSpec } from "@/components/admin/content/ContentModule";
import type { ContentStatus, MediaRef } from "@/lib/api/types";

/**
 * Xizmatlar.
 *
 * The list is the shared shell; editing is not. A service carries an identity,
 * a gallery, an inclusions table and eleven SEO fields — see `[id]/page.tsx`
 * for why that gets a page rather than the drawer.
 */

type ServiceRow = {
  id: string;
  status: ContentStatus;
  order: number;
  slug: string;
  number: string;
  title_uz: string;
  title_ru: string;
  layout: string;
  featured: boolean;
  inclusion_count: number;
  main_image_detail: MediaRef | null;
};

/** `common.enums.ServiceLayout`, verbatim. */
export const LAYOUTS = [
  { value: "editorial", label: "Foto va ro'yxat" },
  { value: "split", label: "Ikkiga bo'lingan" },
  { value: "sticky", label: "Yopishgan matn" },
  { value: "stages", label: "Raqamlangan bosqichlar" },
  { value: "triptych", label: "Uch kadr" },
  { value: "checklist", label: "Checklist" },
  { value: "dark", label: "Qorong'i maydon" },
];

const spec: ModuleSpec<ServiceRow> = {
  resource: "services",
  title: "Xizmatlar",
  description: "Saytning butun katalogi. Tartib shu yerdagi ketma-ketlikda chiqadi.",
  createLabel: "+ Xizmat qo'shish",
  createHref: "/admin/services/new",
  editHref: (row) => `/admin/services/${row.id}`,
  emptyHint: "Birinchi xizmatni qo'shing.",
  columns: ["Xizmat", "Ko'rinish", "Tarkib"],
  renderRow: (row) => [
    <span key="s" className="flex items-center gap-2.5">
      {row.main_image_detail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={row.main_image_detail.thumbnail ?? row.main_image_detail.url}
          alt=""
          loading="lazy"
          className="h-9 w-12 shrink-0 rounded-[4px] border border-[var(--a-line)] object-cover"
        />
      ) : (
        <span className="h-9 w-12 shrink-0 rounded-[4px] border border-dashed border-[var(--a-line)]" />
      )}
      <span className="min-w-0">
        <span className="block truncate font-medium">
          {row.number ? `${row.number} · ` : ""}
          {row.title_uz}
        </span>
        <span className="block truncate text-[11.5px] text-[var(--a-faint)]">
          /{row.slug}
          {/* Russian is a market requirement, not a nice-to-have, so its
              absence is surfaced in the list rather than found later. */}
          {!row.title_ru && <span className="ml-1.5 text-[var(--color-warning,#b45309)]">RU yo&apos;q</span>}
        </span>
      </span>
    </span>,
    <span key="l" className="text-[var(--a-muted)]">
      {LAYOUTS.find((l) => l.value === row.layout)?.label ?? row.layout}
    </span>,
    <span key="i" className="text-[var(--a-muted)]">
      {row.inclusion_count} ta
    </span>,
  ],
  rowTitle: (row) => row.title_uz || "Xizmat",
  filters: [{ name: "layout", label: "Ko'rinish", options: LAYOUTS }],
  // Unused when `editHref` is set, but the type asks for them and a module
  // that later drops the dedicated page should not have to re-derive these.
  blank: { title_uz: "", status: "draft" },
  fields: [],
};

export default function ServicesPage() {
  return <ContentModule spec={spec} />;
}
