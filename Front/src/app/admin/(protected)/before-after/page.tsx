"use client";

import { ContentModule, type ModuleSpec } from "@/components/admin/content/ContentModule";
import type { ContentStatus } from "@/lib/api/types";

/**
 * Oldin / Keyin.
 *
 * The pair is the unit, so the row shows both frames next to each other: a
 * single thumbnail would tell you nothing about whether the entry is usable.
 *
 * Django refuses to PUBLISH a pair that is missing a side (and refuses two
 * copies of the same image) — see `BeforeAfterAdminSerializer.validate`. A
 * half-finished draft is allowed on purpose, so the incomplete state is
 * flagged here rather than blocked: the editor uploads one image today and
 * the other when the crew sends it.
 */

type BeforeAfterRow = {
  id: string;
  status: ContentStatus;
  order: number;
  title_uz: string;
  category: string;
  is_complete: boolean;
  before_image_detail: { thumbnail: string | null; url: string } | null;
  after_image_detail: { thumbnail: string | null; url: string } | null;
};

/** `common.enums.BeforeAfterCategory`, verbatim. */
const CATEGORIES = [
  { value: "post-construction", label: "Remontdan keyin" },
  { value: "facade", label: "Fasad" },
  { value: "marble", label: "Marmar" },
  { value: "floor", label: "Pol" },
  { value: "general", label: "Umumiy" },
];

const categoryLabel = (value: string) =>
  CATEGORIES.find((c) => c.value === value)?.label ?? value;

function Frame({
  media,
  label,
}: {
  media: { thumbnail: string | null; url: string } | null;
  label: string;
}) {
  const src = media?.thumbnail ?? media?.url ?? null;
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      title={label}
      className="h-9 w-12 shrink-0 rounded-[4px] border border-[var(--a-line)] object-cover"
    />
  ) : (
    <span
      title={`${label} — yuklanmagan`}
      className="grid h-9 w-12 shrink-0 place-items-center rounded-[4px] border border-dashed border-[var(--a-line)] text-[10px] text-[var(--a-faint)]"
    >
      {label}
    </span>
  );
}

const spec: ModuleSpec<BeforeAfterRow> = {
  resource: "beforeAfter",
  title: "Oldin / Keyin",
  description:
    "Juftlik: ikkala rasm ham yuklanmaguncha nashr qilib bo'lmaydi.",
  createLabel: "+ Juftlik qo'shish",
  emptyHint: "Bir obyektning tozalashdan oldingi va keyingi rasmini qo'shing.",
  columns: ["Juftlik", "Toifa"],
  renderRow: (row) => [
    <span key="p" className="flex items-center gap-2.5">
      <span className="flex gap-1">
        <Frame media={row.before_image_detail} label="Oldin" />
        <Frame media={row.after_image_detail} label="Keyin" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{row.title_uz || "—"}</span>
        {!row.is_complete && (
          <span className="block text-[11.5px] text-[var(--color-warning,#b45309)]">
            To&apos;liq emas
          </span>
        )}
      </span>
    </span>,
    <span key="c" className="text-[var(--a-muted)]">
      {categoryLabel(row.category)}
    </span>,
  ],
  rowTitle: (row) => row.title_uz || "Juftlik",
  filters: [{ name: "category", label: "Toifa", options: CATEGORIES }],
  blank: {
    title_uz: "",
    title_ru: "",
    description_uz: "",
    description_ru: "",
    category: "general",
    before_image: null,
    after_image: null,
    service: null,
    project: null,
    order: 0,
    status: "draft",
    is_enabled: true,
  },
  fields: [
    { kind: "localized", name: "title", label: "Sarlavha" },
    { kind: "localized", name: "description", label: "Tavsif", as: "textarea", rows: 3 },
    {
      kind: "media",
      name: "before_image",
      label: "Oldin",
      allowedTypes: ["image"],
      uploadAs: "image",
    },
    {
      kind: "media",
      name: "after_image",
      label: "Keyin",
      allowedTypes: ["image"],
      uploadAs: "image",
      hint: "Oldin bilan bir xil rasm bo'lishi mumkin emas.",
    },
    { kind: "select", name: "category", label: "Toifa", options: CATEGORIES },
    { kind: "relation", name: "service", label: "Xizmat", resource: "services" },
    { kind: "relation", name: "project", label: "Loyiha", resource: "projects" },
    { kind: "number", name: "order", label: "Tartib" },
    { kind: "checkbox", name: "is_enabled", label: "Yoqilgan" },
  ],
};

export default function BeforeAfterPage() {
  return <ContentModule spec={spec} />;
}
