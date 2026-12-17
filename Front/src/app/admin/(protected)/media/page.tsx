"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { Drawer, Toast } from "@/components/admin/DataTable";
import { useAuth } from "@/components/admin/AuthProvider";
import {
  MediaCollection,
  MediaFilters,
  MEDIA_TYPE_LABELS,
  TYPE_OPTIONS,
  formatBytes,
  useMediaBrowser,
} from "@/components/admin/media/MediaBrowser";
import { MediaUpload } from "@/components/admin/media/MediaUpload";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { MediaAssetDetail, MediaType, MediaUsage } from "@/lib/api/types";

/**
 * Media kutubxona.
 *
 * ── ONE COLLECTION, TWO CONSUMERS ────────────────────────────────────────
 * This page and `MediaPicker` render the same `MediaCollection`, driven by
 * the same `useMediaBrowser`. What differs is what a click does: here it
 * opens the file's record; there it selects it.
 *
 * ── DELETION IS THE BACKEND'S DECISION ───────────────────────────────────
 * Django refuses to delete an asset something still points at, answering 409
 * with the list of references. This screen does not try to predict that: it
 * asks, and when the answer is no it shows exactly what is holding the file.
 * A panel that computed "is this safe?" from its own state would eventually
 * be wrong, and being wrong here means broken images on live pages.
 */
export default function MediaPage() {
  const { can, atLeast } = useAuth();
  const [ready, setReady] = useState(false);
  const [initial, setInitial] = useState<{ search: string; type: string; page: number }>();
  const [openId, setOpenId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  /* The Phase 4A lesson: read the URL before anything writes it, or the
     writer erases the parameters the reader was about to use. */
  useEffect(() => {
    const id = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      setInitial({
        search: params.get("q") ?? "",
        type: params.get("type") ?? "",
        page: Number(params.get("page") ?? 1) || 1,
      });
      setReady(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const browser = useMediaBrowser({ initial, ready });

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const set = (key: string, value: string) =>
      value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
    set("q", browser.search);
    set("type", browser.type);
    set("page", browser.page > 1 ? String(browser.page) : "");
    window.history.replaceState(null, "", url.toString());
  }, [ready, browser.search, browser.type, browser.page]);

  const say = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const canUpload = can("can_edit_content");

  return (
    <>
      <PageHeader
        title="Media kutubxona"
        description="Saytdagi barcha rasm va logotiplar. Bu yerdan yuklangan fayl har bir tanlash oynasida ko'rinadi."
        actions={
          canUpload ? (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="a-btn a-btn-primary a-btn-sm"
            >
              + Rasm yuklash
            </button>
          ) : null
        }
      />

      <MediaFilters browser={browser} />

      <MediaCollection
        browser={browser}
        onSelect={(asset) => setOpenId(asset.id)}
        emptyAction={
          canUpload ? (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="a-btn a-btn-primary a-btn-sm"
            >
              + Rasm yuklash
            </button>
          ) : null
        }
      />

      {uploadOpen && (
        <Drawer title="Rasm yuklash" onClose={() => setUploadOpen(false)}>
          <MediaUpload
            onUploaded={(asset) => {
              browser.reload();
              say(`"${asset.title || asset.original_filename}" yuklandi.`);
            }}
          />
        </Drawer>
      )}

      {openId && (
        <MediaDetail
          id={openId}
          canEdit={canUpload}
          canDelete={atLeast("admin")}
          onClose={() => setOpenId(null)}
          onChanged={(message) => {
            browser.reload();
            say(message);
          }}
          onDeleted={() => {
            setOpenId(null);
            browser.reload();
            say("Media o'chirildi.");
          }}
        />
      )}

      <Toast message={toast} />
    </>
  );
}

/* ========================================================================= */
/* DETAIL                                                                     */
/* ========================================================================= */

function MediaDetail({
  id,
  canEdit,
  canDelete,
  onClose,
  onChanged,
  onDeleted,
}: {
  id: string;
  canEdit: boolean;
  canDelete: boolean;
  onClose: () => void;
  onChanged: (message: string) => void;
  onDeleted: () => void;
}) {
  const [asset, setAsset] = useState<MediaAssetDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [blocked, setBlocked] = useState<MediaUsage[] | null>(null);

  const [form, setForm] = useState({
    title: "",
    media_type: "image" as MediaType,
    alt_uz: "",
    alt_ru: "",
    caption_uz: "",
    caption_ru: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const detail = await adminApi.media.get(id, controller.signal);
        setAsset(detail);
        setForm({
          title: detail.title ?? "",
          media_type: detail.media_type,
          alt_uz: detail.alt_uz ?? "",
          alt_ru: detail.alt_ru ?? "",
          caption_uz: detail.caption_uz ?? "",
          caption_ru: detail.caption_ru ?? "",
        });
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(errorMessage(cause));
      }
    })();
    return () => controller.abort();
  }, [id]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await adminApi.media.update(id, form);
      setAsset(updated);
      onChanged("Media saqlandi.");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`"${asset?.title || asset?.original_filename}" o'chirilsinmi?`)) return;
    setSaving(true);
    setError(null);
    setBlocked(null);
    try {
      await adminApi.media.remove(id);
      onDeleted();
    } catch (cause) {
      // The refusal carries the reference list. Showing it is the whole point:
      // "it is in use" without saying where leaves the editor with nowhere to
      // go.
      if (cause instanceof ApiError && cause.status === 409) {
        const body = cause.body as { error?: { usages?: MediaUsage[] } };
        setBlocked(body?.error?.usages ?? []);
      } else {
        setError(errorMessage(cause));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={asset?.title || asset?.original_filename || "Media"}
      onClose={onClose}
      footer={
        canEdit && asset ? (
          <div className="flex items-center justify-between gap-3">
            {canDelete ? (
              <button
                type="button"
                onClick={() => void remove()}
                disabled={saving}
                className="a-btn a-btn-danger a-btn-sm"
              >
                O&apos;chirish
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="a-btn a-btn-primary a-btn-sm"
            >
              {saving ? "Saqlanmoqda…" : "Saqlash"}
            </button>
          </div>
        ) : null
      }
    >
      {error && <p className="a-error mb-3">{error}</p>}

      {blocked && (
        <div className="mb-4 rounded-[8px] border border-[color-mix(in_srgb,var(--color-warn)_38%,transparent)] bg-[color-mix(in_srgb,var(--color-warn)_9%,transparent)] p-3">
          <p className="text-[13px] text-[#8a6100]">
            Bu media {blocked.reduce((n, u) => n + u.count, 0)} ta joyda
            ishlatilmoqda. Avval u yerdagi bog&apos;lanishni olib tashlang yoki
            boshqa media bilan almashtiring.
          </p>
          <ul className="mt-2 space-y-1">
            {blocked.map((usage) => (
              <li key={`${usage.model_key}-${usage.field}`} className="text-[12.5px]">
                <span className="font-medium">{usage.model}</span>
                {usage.examples.length > 0 && (
                  <span className="text-[var(--a-muted)]"> — {usage.examples.join(", ")}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!asset && !error ? (
        <p className="a-hint">Yuklanmoqda…</p>
      ) : asset ? (
        <div className="space-y-5">
          <div className="grid place-items-center rounded-[8px] border border-[var(--a-line)] bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset.url} alt="" className="max-h-[220px] max-w-full object-contain" />
          </div>

          {/* Read-only facts. Deliberately text, not inputs: an editor cannot
              change a file's byte size by typing a different number. */}
          <dl className="rounded-[8px] border border-[var(--a-line)] p-3 text-[12.5px]">
            <Fact label="Fayl" value={asset.original_filename} />
            <Fact label="Format" value={asset.mime_type} />
            <Fact
              label="O'lcham"
              value={asset.width && asset.height ? `${asset.width}×${asset.height}` : "—"}
            />
            <Fact label="Hajm" value={formatBytes(asset.file_size)} />
            <Fact label="Yuklagan" value={asset.uploaded_by_name ?? "—"} />
            <Fact label="Sana" value={new Date(asset.created_at).toLocaleString("uz-UZ")} />
          </dl>

          <Text label="Nomi" value={form.title} disabled={!canEdit}
            onChange={(v) => setForm((f) => ({ ...f, title: v }))} />

          <div>
            <p className="a-label">Turi</p>
            <select
              value={form.media_type}
              disabled={!canEdit}
              onChange={(e) => setForm((f) => ({ ...f, media_type: e.target.value as MediaType }))}
              className="a-select mt-1.5 h-[34px] text-[13px]"
            >
              {TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Alt text per language: it is what a screen reader announces and
              what search engines read, so it cannot be one string for two
              audiences. */}
          <Text label="Alt (UZ)" value={form.alt_uz} disabled={!canEdit}
            onChange={(v) => setForm((f) => ({ ...f, alt_uz: v }))} />
          <Text label="Alt (RU)" value={form.alt_ru} disabled={!canEdit}
            onChange={(v) => setForm((f) => ({ ...f, alt_ru: v }))} />
          <Text label="Izoh (UZ)" value={form.caption_uz} disabled={!canEdit}
            onChange={(v) => setForm((f) => ({ ...f, caption_uz: v }))} />
          <Text label="Izoh (RU)" value={form.caption_ru} disabled={!canEdit}
            onChange={(v) => setForm((f) => ({ ...f, caption_ru: v }))} />

          <UsageList usages={asset.usages} />
        </div>
      ) : null}
    </Drawer>
  );
}

function UsageList({ usages }: { usages: MediaUsage[] }) {
  const total = usages.reduce((n, u) => n + u.count, 0);
  return (
    <div className="rounded-[8px] border border-[var(--a-line)] p-3">
      <p className="a-label">
        {total === 0 ? "Hech qayerda ishlatilmayapti" : `Ishlatilmoqda: ${total} joyda`}
      </p>
      {total === 0 ? (
        <p className="a-hint mt-1">Bu faylni xavfsiz o&apos;chirish mumkin.</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {usages.map((usage) => (
            <li key={`${usage.model_key}-${usage.field}`} className="text-[12.5px]">
              <span className="font-medium">{usage.model}</span>
              <span className="text-[var(--a-faint)]"> · {usage.count}</span>
              {usage.examples.length > 0 && (
                <span className="text-[var(--a-muted)]"> — {usage.examples.join(", ")}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3 border-b border-[var(--a-line)] py-1.5 last:border-0">
      <dt className="w-[86px] shrink-0 text-[var(--a-faint)]">{label}</dt>
      <dd className="min-w-0 flex-1 truncate">{value}</dd>
    </div>
  );
}

function Text({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="a-label">{label}</span>
      <input
        type="text"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="a-input mt-1.5 text-[13px]"
      />
    </label>
  );
}

export { MEDIA_TYPE_LABELS };
