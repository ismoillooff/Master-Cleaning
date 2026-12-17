"use client";

import { ContentModule, type ModuleSpec } from "@/components/admin/content/ContentModule";
import type { ContentStatus, MediaRef } from "@/lib/api/types";

/**
 * Loyihalar.
 *
 * Same shape as Services: shared list shell, dedicated editor page. A project
 * carries a gallery with a cover, four measured facts and a full SEO panel.
 */

type ProjectRow = {
  id: string;
  status: ContentStatus;
  order: number;
  slug: string;
  title_uz: string;
  title_ru: string;
  location_uz: string;
  project_date: string | null;
  service_title: string;
  main_image_detail: MediaRef | null;
};

const spec: ModuleSpec<ProjectRow> = {
  resource: "projects",
  title: "Loyihalar",
  description: "Bajarilgan ishlar portfoliosi.",
  createLabel: "+ Loyiha qo'shish",
  createHref: "/admin/projects/new",
  editHref: (row) => `/admin/projects/${row.id}`,
  emptyHint: "Birinchi loyihani qo'shing.",
  columns: ["Loyiha", "Xizmat", "Sana"],
  renderRow: (row) => [
    <span key="p" className="flex items-center gap-2.5">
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
        <span className="block truncate font-medium">{row.title_uz}</span>
        <span className="block truncate text-[11.5px] text-[var(--a-faint)]">
          {row.location_uz || `/${row.slug}`}
          {!row.title_ru && (
            <span className="ml-1.5 text-[var(--color-warning,#b45309)]">RU yo&apos;q</span>
          )}
        </span>
      </span>
    </span>,
    <span key="s" className="text-[var(--a-muted)]">
      {row.service_title || "—"}
    </span>,
    <span key="d" className="text-[var(--a-muted)]">
      {row.project_date ?? "—"}
    </span>,
  ],
  rowTitle: (row) => row.title_uz || "Loyiha",
  blank: { title_uz: "", status: "draft" },
  fields: [],
};

export default function ProjectsPage() {
  return <ContentModule spec={spec} />;
}
