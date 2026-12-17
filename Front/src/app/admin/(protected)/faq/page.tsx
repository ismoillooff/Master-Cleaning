"use client";

import { ContentModule, type ModuleSpec } from "@/components/admin/content/ContentModule";
import type { ContentStatus } from "@/lib/api/types";

/**
 * FAQ.
 *
 * The whole module is a spec: the list behaviour, the URL state, the publish
 * actions and the drawer all come from `ContentModule`. What is written here
 * is only what makes FAQ different from a video or a before/after pair —
 * which is four fields and two columns.
 */

type FaqRow = {
  id: string;
  status: ContentStatus;
  order: number;
  question_uz: string;
  question_ru: string;
  category: string;
  service: string | null;
};

/**
 * `common.enums.FaqCategory`, verbatim.
 *
 * Kept in step with the backend by hand because there is no generated client:
 * a value not in this list is refused by Django with a field error rather than
 * silently stored, so the two cannot drift apart unnoticed for long.
 */
const CATEGORIES = [
  { value: "general", label: "Umumiy" },
  { value: "services", label: "Xizmatlar" },
  { value: "outsourcing", label: "Outsourcing" },
  { value: "pricing", label: "Narx" },
];

const categoryLabel = (value: string) =>
  CATEGORIES.find((c) => c.value === value)?.label ?? value;

const spec: ModuleSpec<FaqRow> = {
  resource: "faqs",
  title: "FAQ",
  description:
    "Xizmatlar sahifasidagi savollar. Xizmatga biriktirilgan savol o'sha xizmat sahifasida chiqadi.",
  createLabel: "+ Savol qo'shish",
  emptyHint: "Birinchi savolni qo'shing — nashr qilingandan keyin saytda ko'rinadi.",
  columns: ["Savol", "Toifa"],
  renderRow: (row) => [
    <span key="q" className="font-medium">
      {row.question_uz}
    </span>,
    <span key="c" className="text-[var(--a-muted)]">
      {categoryLabel(row.category)}
    </span>,
  ],
  rowTitle: (row) => row.question_uz || "Savol",
  filters: [{ name: "category", label: "Toifa", options: CATEGORIES }],
  blank: {
    question_uz: "",
    question_ru: "",
    answer_uz: "",
    answer_ru: "",
    category: "general",
    service: null,
    order: 0,
    status: "draft",
    is_enabled: true,
  },
  fields: [
    { kind: "localized", name: "question", label: "Savol", required: true },
    { kind: "localized", name: "answer", label: "Javob", as: "textarea", rows: 4 },
    { kind: "select", name: "category", label: "Toifa", options: CATEGORIES },
    {
      kind: "relation",
      name: "service",
      label: "Xizmat",
      resource: "services",
      hint: "Bo'sh qoldirilsa savol umumiy ro'yxatda chiqadi.",
    },
    { kind: "number", name: "order", label: "Tartib" },
    { kind: "checkbox", name: "is_enabled", label: "Yoqilgan" },
  ],
};

export default function FaqPage() {
  return <ContentModule spec={spec} />;
}
