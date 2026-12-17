/**
 * The panel's own vocabulary.
 * ─────────────────────────────────────────────────────────────────────────
 * These are LABELS and OPTION LISTS — the Uzbek word for "draft", the three
 * marquee rows a partner can sit in. They are interface copy, not content:
 * Django owns which status a row has, this file owns what that status is
 * called on screen.
 *
 * They used to live in `lib/cms/enums.ts` beside the Prisma schema. That
 * module is gone, and importing UI strings from a deleted database layer was
 * the last thing keeping it alive.
 */

export const CONTENT_STATUSES = ["draft", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const STATUS_LABELS: Record<string, string> = {
  draft: "Qoralama",
  published: "Nashr qilingan",
  archived: "Arxivlangan",
  unavailable: "Mavjud emas",
  disabled: "O'chirilgan",
};

/** Which marquee row a partner is pinned to. `auto` lets the split decide. */
export const MARQUEE_ROWS = ["auto", "1", "2"] as const;
export type MarqueeRow = (typeof MARQUEE_ROWS)[number];

export const MARQUEE_ROW_LABELS: Record<MarqueeRow, string> = {
  auto: "Avtomatik",
  "1": "1-qator",
  "2": "2-qator",
};

/** What a form action reports back to the component that submitted it. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  /** Set on create, so the caller can redirect to the new record. */
  id?: string;
};
