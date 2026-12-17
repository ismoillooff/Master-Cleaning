"use client";

import { adminApi } from "@/lib/api/admin";
import type { Reorder } from "@/lib/api/admin";

/**
 * Partner mutations, against Django.
 * ─────────────────────────────────────────────────────────────────────────
 * These replace the Next server actions in `actions.ts`, which validated with
 * Zod, wrote to Prisma and recorded their own audit entries. All three now
 * happen on the backend — one validation path, one audit trail, one database.
 *
 * ── NO DUAL WRITE, NO FALLBACK ───────────────────────────────────────────
 * Nothing here writes to Prisma as well, and nothing catches a Django failure
 * to read stale rows out of the old database instead. A failure surfaces as a
 * failure: two stores that disagree is a class of bug that cannot be debugged
 * from the outside, and "it still showed the old value" is how it presents.
 *
 * They are plain async functions rather than server actions because the
 * session cookie belongs to Django's origin and only the browser holds it.
 */

export async function togglePartnerStatus(
  id: string,
  current: string,
): Promise<void> {
  // Publish and unpublish are separate endpoints rather than a status field
  // write, because the backend does more than set a column: it stamps the
  // publish time and writes the audit entry.
  if (current === "published") {
    await adminApi.partners.unpublish(id);
  } else {
    await adminApi.partners.publish(id);
  }
}

export async function restorePartner(id: string): Promise<void> {
  await adminApi.partners.restore(id);
}

export async function archivePartner(id: string): Promise<void> {
  await adminApi.partners.archive(id);
}

/**
 * Persist a new order.
 *
 * The whole visible list is sent, not just the row that moved: order is
 * relative, and a single changed index is only meaningful against the set it
 * was computed in.
 */
export async function reorderPartners(ids: string[]): Promise<void> {
  const items: Reorder = ids.map((id, index) => ({ id, order: index }));
  await adminApi.partners.reorder(items);
}
