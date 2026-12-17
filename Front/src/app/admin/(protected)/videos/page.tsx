"use client";

import { ContentModule, type ModuleSpec } from "@/components/admin/content/ContentModule";
import type { ContentStatus } from "@/lib/api/types";

/**
 * Video kutubxona.
 *
 * ── THE URL IS THE ONLY THING TYPED ──────────────────────────────────────
 * `platform`, `external_id`, `canonical_url` and `embed_url` are all read-only
 * on the serializer: Django parses the link on save and derives them. So the
 * form offers one URL field, and an unsupported host comes back as an inline
 * error on it from the backend's own parser — the same one the public library
 * trusts. There is deliberately no second opinion here.
 *
 * ── POSTER-FIRST ─────────────────────────────────────────────────────────
 * The list shows the derived thumbnail and the title. It mounts no players:
 * twenty iframes in an admin table is twenty third-party connections and a
 * tab that stops responding.
 */

type VideoRow = {
  id: string;
  status: ContentStatus;
  order: number;
  title_uz: string;
  platform: string;
  detected_label: string;
  derived_thumbnail: string | null;
  poster_detail: { thumbnail: string | null; url: string } | null;
  url: string;
};

const spec: ModuleSpec<VideoRow> = {
  resource: "videos",
  title: "Video kutubxona",
  description:
    "YouTube va Instagram havolalari. Platforma havoladan avtomatik aniqlanadi.",
  createLabel: "+ Video qo'shish",
  emptyHint: "YouTube yoki Instagram havolasini qo'shing — qolganini backend aniqlaydi.",
  columns: ["Video", "Platforma"],
  renderRow: (row) => [
    <span key="v" className="flex items-center gap-2.5">
      {/* Custom poster first, then whatever the platform derived. Never an
          embed. */}
      {(row.poster_detail?.thumbnail ?? row.poster_detail?.url ?? row.derived_thumbnail) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={row.poster_detail?.thumbnail ?? row.poster_detail?.url ?? row.derived_thumbnail!}
          alt=""
          loading="lazy"
          className="h-9 w-16 shrink-0 rounded-[4px] border border-[var(--a-line)] object-cover"
        />
      ) : (
        <span className="h-9 w-16 shrink-0 rounded-[4px] border border-[var(--a-line)] bg-[var(--a-bg)]" />
      )}
      <span className="min-w-0">
        <span className="block truncate font-medium">{row.title_uz || "—"}</span>
        <span className="block truncate text-[11.5px] text-[var(--a-faint)]">{row.url}</span>
      </span>
    </span>,
    <span key="p" className="text-[var(--a-muted)]">
      {row.detected_label || row.platform || "—"}
    </span>,
  ],
  rowTitle: (row) => row.title_uz || row.url || "Video",
  filters: [
    {
      name: "platform",
      label: "Platforma",
      options: [
        { value: "youtube", label: "YouTube" },
        { value: "instagram", label: "Instagram" },
      ],
    },
  ],
  blank: {
    url: "",
    title_uz: "",
    title_ru: "",
    description_uz: "",
    description_ru: "",
    service: null,
    project: null,
    poster: null,
    featured: false,
    order: 0,
    status: "draft",
    is_enabled: true,
  },
  fields: [
    {
      kind: "text",
      name: "url",
      label: "Havola",
      required: true,
      hint: "YouTube yoki Instagram. Platforma va ID saqlashda aniqlanadi.",
    },
    { kind: "localized", name: "title", label: "Sarlavha" },
    { kind: "localized", name: "description", label: "Tavsif", as: "textarea", rows: 3 },
    {
      kind: "media",
      name: "poster",
      label: "Poster",
      allowedTypes: ["poster", "image"],
      uploadAs: "poster",
      hint: "Bo'sh qoldirilsa platformaning o'z rasmi ishlatiladi.",
    },
    { kind: "relation", name: "service", label: "Xizmat", resource: "services" },
    { kind: "relation", name: "project", label: "Loyiha", resource: "projects" },
    { kind: "checkbox", name: "featured", label: "Tanlangan" },
    { kind: "number", name: "order", label: "Tartib" },
    { kind: "checkbox", name: "is_enabled", label: "Yoqilgan" },
  ],
};

export default function VideosPage() {
  return <ContentModule spec={spec} />;
}
