"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { cx } from "@/lib/cx";
import { adminApi, type MediaQuery } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { MediaAsset, MediaType, Paginated } from "@/lib/api/types";
import { EmptyState } from "@/components/admin/ui";
import {
  ErrorState,
  FilterBar,
  FilterSelect,
  LoadingRow,
  Pager,
  SearchInput,
} from "@/components/admin/DataTable";

/**
 * The media collection, once.
 * ─────────────────────────────────────────────────────────────────────────
 * Both the library page and the picker render THIS component. That is the
 * point of building it: a picker with its own fetching, its own search
 * debounce and its own pagination is a second implementation that drifts —
 * and the drift always shows up as "the picker doesn't find the file I just
 * uploaded".
 *
 * It owns fetching, search, the type filter, pagination and the tile. It does
 * NOT own what a click means: the library opens a detail drawer, the picker
 * selects. That is the one thing the two genuinely disagree about, so it is
 * the one thing passed in.
 */

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  image: "Rasm",
  logo: "Logo",
  poster: "Poster",
  other: "Boshqa",
};

const TYPE_OPTIONS = (Object.keys(MEDIA_TYPE_LABELS) as MediaType[]).map((value) => ({
  value,
  label: MEDIA_TYPE_LABELS[value],
}));

export function formatBytes(bytes: number): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type MediaBrowserState = {
  search: string;
  type: string;
  page: number;
};

export function useMediaBrowser({
  initial,
  allowedTypes,
  ready = true,
}: {
  initial?: Partial<MediaBrowserState>;
  /** Restricts the collection — a poster picker should not offer logos. */
  allowedTypes?: MediaType[];
  /** Held false while a page reads its filters out of the URL. */
  ready?: boolean;
}) {
  const [search, setSearch] = useState(initial?.search ?? "");
  const [type, setType] = useState(initial?.type ?? "");
  const [page, setPage] = useState(initial?.page ?? 1);
  const [data, setData] = useState<Paginated<MediaAsset> | null>(null);
  const [error, setError] = useState<string | null>(null);

  /* A monotonic token, so a slow response from an old query can never
     overwrite a newer one. Aborting handles most of it; this closes the race
     where a request completed just before its controller was aborted. */
  const latest = useRef(0);

  const load = useCallback(
    async (query: MediaQuery, signal?: AbortSignal) => {
      const token = ++latest.current;
      try {
        setError(null);
        const page = await adminApi.media.list(query, signal);
        if (token === latest.current) setData(page);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        if (token === latest.current) setError(errorMessage(cause));
      }
    },
    [],
  );

  const query: MediaQuery = {
    page,
    page_size: 24,
    search: search || undefined,
    media_type: type || (allowedTypes?.length === 1 ? allowedTypes[0] : undefined),
    ordering: "-created_at",
  };

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => void load(query, controller.signal),
      search ? 300 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, load, page, search, type]);

  return {
    search,
    setSearch,
    type,
    setType,
    page,
    setPage,
    data,
    error,
    reload: () => void load(query),
    query,
  };
}

/* ========================================================================= */
/* TILE                                                                       */
/* ========================================================================= */

export function MediaTile({
  asset,
  selected,
  onClick,
}: {
  asset: MediaAsset;
  selected?: boolean;
  onClick: (asset: MediaAsset) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(asset)}
      aria-pressed={selected}
      className={cx(
        "group flex flex-col overflow-hidden rounded-[8px] border text-left transition-colors",
        selected
          ? "border-[var(--color-blue)] ring-1 ring-[var(--color-blue)]"
          : "border-[var(--a-line)] hover:border-[var(--a-line-strong)]",
      )}
    >
      <span className="grid h-[104px] place-items-center overflow-hidden bg-white p-2">
        {/* The thumbnail Django generated, never the original. A library of
            fifty 4000px photographs rendered at full size is a page that
            downloads a hundred megabytes to show a grid. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset.thumbnail_url ?? asset.url}
          alt=""
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full object-contain"
        />
      </span>
      <span className="border-t border-[var(--a-line)] p-2">
        <span className="block truncate text-[12.5px] font-medium">
          {asset.title || asset.original_filename}
        </span>
        <span className="a-num mt-0.5 block truncate text-[11px] text-[var(--a-faint)]">
          {MEDIA_TYPE_LABELS[asset.media_type]}
          {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""}
          {` · ${formatBytes(asset.file_size)}`}
        </span>
      </span>
    </button>
  );
}

/* ========================================================================= */
/* COLLECTION                                                                 */
/* ========================================================================= */

export function MediaCollection({
  browser,
  selectedId,
  onSelect,
  emptyAction,
  compact = false,
}: {
  browser: ReturnType<typeof useMediaBrowser>;
  selectedId?: string | null;
  onSelect: (asset: MediaAsset) => void;
  emptyAction?: React.ReactNode;
  /** The picker's grid is denser — it sits inside a drawer. */
  compact?: boolean;
}) {
  const { data, error, reload } = browser;

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (data === null) return <LoadingRow />;

  if (data.results.length === 0) {
    return (
      <EmptyState
        title={
          browser.search || browser.type
            ? "Mos media topilmadi"
            : "Hali media yuklanmagan"
        }
        description={
          browser.search || browser.type
            ? "Qidiruv yoki filtrni o'zgartirib ko'ring."
            : "Rasm yuklang — u shu yerda va barcha tanlash oynalarida paydo bo'ladi."
        }
        action={emptyAction}
      />
    );
  }

  return (
    <>
      <div
        className={cx(
          "grid gap-3",
          compact
            ? "grid-cols-2 sm:grid-cols-3"
            : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6",
        )}
      >
        {data.results.map((asset) => (
          <MediaTile
            key={asset.id}
            asset={asset}
            selected={selectedId === asset.id}
            onClick={onSelect}
          />
        ))}
      </div>
      <Pager page={data} onPage={browser.setPage} />
    </>
  );
}

export function MediaFilters({
  browser,
  hideType = false,
}: {
  browser: ReturnType<typeof useMediaBrowser>;
  hideType?: boolean;
}) {
  return (
    <FilterBar>
      <SearchInput
        value={browser.search}
        onChange={(v) => {
          browser.setSearch(v);
          browser.setPage(1);
        }}
        placeholder="Nom yoki fayl…"
      />
      {!hideType && (
        <FilterSelect
          label="Turi"
          value={browser.type}
          onChange={(v) => {
            browser.setType(v);
            browser.setPage(1);
          }}
          options={TYPE_OPTIONS}
        />
      )}
    </FilterBar>
  );
}

export { TYPE_OPTIONS };
