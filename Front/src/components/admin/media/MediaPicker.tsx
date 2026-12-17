"use client";

import { useEffect, useState } from "react";

import { Drawer } from "@/components/admin/DataTable";
import { adminApi } from "@/lib/api/admin";
import type { MediaAsset, MediaType } from "@/lib/api/types";
import {
  MediaCollection,
  MediaFilters,
  useMediaBrowser,
} from "./MediaBrowser";
import { MediaUpload } from "./MediaUpload";

/**
 * Pick an image. The one way, everywhere.
 * ─────────────────────────────────────────────────────────────────────────
 * Video posters, before/after pairs, service and project images, partner
 * logos and SEO cards all need the same thing: choose an existing asset or
 * upload a new one. Six modules with six file inputs is six upload
 * implementations, six sets of validation handling, and a library that fills
 * with duplicates because nobody could find what was already there.
 *
 * ── IT REUSES THE LIBRARY, IT DOES NOT COPY IT ───────────────────────────
 * The grid, the search, the type filter, the pager and the uploader are the
 * same components the library page renders. This file adds only the two
 * things a picker has that a library does not: a current value, and a
 * confirm.
 *
 * ── UPLOAD SELECTS IMMEDIATELY ───────────────────────────────────────────
 * A file uploaded from inside the picker becomes the pending selection right
 * away. Requiring the editor to close, reopen and hunt for the file they just
 * added is the exact friction that makes people give up and paste a URL.
 */
export function MediaPicker({
  value,
  onChange,
  label,
  allowedTypes,
  /** Tags what the picker uploads, so a poster lands as a poster. */
  uploadAs,
  disabled = false,
  hint,
}: {
  value?: string | null;
  onChange: (asset: MediaAsset | null) => void;
  label: string;
  allowedTypes?: MediaType[];
  uploadAs?: MediaType;
  disabled?: boolean;
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<MediaAsset | null>(null);
  const [loadingCurrent, setLoadingCurrent] = useState(false);

  /* Resolve the id the form holds into something showable. The form owns an
     id — that is what Django wants back — so the preview has to be fetched
     rather than assumed to be in hand. */
  useEffect(() => {
    if (current?.id === value) return;

    const controller = new AbortController();
    // Every write happens after an await, so nothing is set synchronously
    // during the effect — including the cleared case, which used to return
    // early and set state on the way past.
    void (async () => {
      if (!value) {
        setCurrent(null);
        return;
      }
      setLoadingCurrent(true);
      try {
        const asset = await adminApi.media.get(value, controller.signal);
        if (!controller.signal.aborted) setCurrent(asset);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setCurrent(null);
      } finally {
        if (!controller.signal.aborted) setLoadingCurrent(false);
      }
    })();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div>
      <p className="a-label">{label}</p>

      <div className="mt-1.5 flex items-start gap-3">
        <div className="grid h-[76px] w-[110px] shrink-0 place-items-center overflow-hidden rounded-[8px] border border-[var(--a-line)] bg-white">
          {current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.thumbnail_url ?? current.url}
              alt=""
              className="max-h-full max-w-full object-contain p-1.5"
            />
          ) : (
            <span className="text-[11.5px] text-[var(--a-faint)]">
              {loadingCurrent ? "…" : "Tanlanmagan"}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          {current && (
            <p className="truncate text-[12.5px] font-medium">
              {current.title || current.original_filename}
            </p>
          )}
          {hint && <p className="a-hint">{hint}</p>}

          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => setOpen(true)}
              className="a-btn a-btn-secondary a-btn-sm"
            >
              {current ? "O'zgartirish" : "Tanlash"}
            </button>
            {current && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setCurrent(null);
                  onChange(null);
                }}
                className="a-btn a-btn-ghost a-btn-sm"
              >
                Olib tashlash
              </button>
            )}
          </div>
        </div>
      </div>

      {open && (
        <MediaPickerDrawer
          allowedTypes={allowedTypes}
          uploadAs={uploadAs ?? allowedTypes?.[0]}
          selectedId={current?.id ?? null}
          onClose={() => setOpen(false)}
          onConfirm={(asset) => {
            setCurrent(asset);
            onChange(asset);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

/**
 * The picker without a field around it.
 *
 * A gallery does not have "a current value" to display — it attaches an image
 * and moves on — so it opens this directly rather than rendering a preview
 * tile it would immediately ignore.
 */
export function MediaPickerDrawer({
  allowedTypes,
  uploadAs,
  selectedId = null,
  onClose,
  onConfirm,
}: {
  allowedTypes?: MediaType[];
  uploadAs?: MediaType;
  selectedId?: string | null;
  onClose: () => void;
  onConfirm: (asset: MediaAsset) => void;
}) {
  const browser = useMediaBrowser({ allowedTypes });
  const [pending, setPending] = useState<MediaAsset | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Drawer
      title="Media tanlash"
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-[12.5px] text-[var(--a-muted)]">
            {pending ? (pending.title || pending.original_filename) : "Hech narsa tanlanmagan"}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="a-btn a-btn-ghost a-btn-sm">
              Bekor qilish
            </button>
            <button
              type="button"
              disabled={!pending}
              onClick={() => pending && onConfirm(pending)}
              className="a-btn a-btn-primary a-btn-sm disabled:opacity-40"
            >
              Tanlash
            </button>
          </div>
        </div>
      }
    >
      <MediaUpload
        compact
        defaultType={uploadAs}
        onUploaded={(asset) => {
          // Selected at once, and the grid refreshed behind it so the file is
          // also where the editor would look for it next time.
          setPending(asset);
          setNotice(`"${asset.title || asset.original_filename}" yuklandi va tanlandi.`);
          browser.reload();
        }}
      />

      {notice && <p className="a-hint mt-2 text-[#0a7d3f]">{notice}</p>}

      <div className="mt-4">
        <MediaFilters browser={browser} hideType={allowedTypes?.length === 1} />
        <MediaCollection
          browser={browser}
          compact
          selectedId={pending?.id ?? selectedId}
          onSelect={setPending}
        />
      </div>
    </Drawer>
  );
}
