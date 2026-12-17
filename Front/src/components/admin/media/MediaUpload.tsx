"use client";

import { useRef, useState, type DragEvent } from "react";

import { cx } from "@/lib/cx";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { MediaAsset, MediaType } from "@/lib/api/types";

/**
 * Upload — a queue, because the backend takes one file per request.
 * ─────────────────────────────────────────────────────────────────────────
 * `POST /media/` accepts a single `file`. There is no batch endpoint, so
 * "multi-upload" is a queue on this side rather than a call that does not
 * exist. Files go one at a time, deliberately: ten parallel uploads of
 * several megabytes each on an office connection is how a browser tab stops
 * responding, and the throttle would start refusing them anyway.
 *
 * ── NO INVENTED PERCENTAGES ──────────────────────────────────────────────
 * `fetch` reports no upload progress, and the client is built on it. So each
 * file shows a state — waiting, uploading, done, failed — and never a
 * number. A progress bar that moves at a rate unrelated to the transfer is
 * worse than none: it teaches the operator to distrust the one signal they
 * have.
 *
 * ── THE BROWSER DECIDES NOTHING ──────────────────────────────────────────
 * `accept` is a hint for the file dialog. Django validates the MIME type, the
 * extension, the size and the dimensions, and its message — not a guess made
 * here — is what appears against the failed row.
 */

type QueueItem = {
  id: string;
  file: File;
  state: "waiting" | "uploading" | "done" | "error";
  message?: string;
};

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/svg+xml";

export function MediaUpload({
  defaultType,
  onUploaded,
  compact = false,
}: {
  defaultType?: MediaType;
  /** Fired per successful file, so a picker can select the first at once. */
  onUploaded: (asset: MediaAsset) => void;
  compact?: boolean;
}) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const update = (id: string, patch: Partial<QueueItem>) =>
    setQueue((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  async function run(files: File[]) {
    if (!files.length) return;
    const items: QueueItem[] = files.map((file, i) => ({
      id: `${Date.now()}-${i}-${file.name}`,
      file,
      state: "waiting",
    }));
    setQueue((list) => [...list, ...items]);
    setBusy(true);

    for (const item of items) {
      update(item.id, { state: "uploading" });
      try {
        const asset = await adminApi.media.upload(item.file, {
          media_type: defaultType,
          title: item.file.name.replace(/\.[^.]+$/, ""),
        });
        update(item.id, { state: "done" });
        onUploaded(asset);
      } catch (cause) {
        // Django's per-field message where there is one — "Fayl hajmi
        // 8 MB dan oshmasligi kerak" beats "Yuklab bo'lmadi".
        const field =
          cause instanceof ApiError
            ? (cause.fields.file?.[0] ?? cause.fields.non_field_errors?.[0])
            : undefined;
        update(item.id, { state: "error", message: field ?? errorMessage(cause) });
      }
    }

    setBusy(false);
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void run([...event.dataTransfer.files]);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cx(
          "rounded-[8px] border border-dashed text-center transition-colors",
          compact ? "px-3 py-4" : "px-4 py-7",
          dragging
            ? "border-[var(--color-blue)] bg-[color-mix(in_srgb,var(--color-blue)_5%,transparent)]"
            : "border-[var(--a-line-strong)]",
        )}
      >
        <p className="text-[13px]">
          Fayllarni shu yerga tashlang yoki{" "}
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="font-medium text-[var(--color-blue)] underline"
          >
            tanlang
          </button>
        </p>
        <p className="a-hint mt-1">
          SVG, PNG, WebP, AVIF yoki JPEG. Cheklovlarni server tekshiradi.
        </p>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            void run([...(e.target.files ?? [])]);
            // Reset, so re-choosing the same file fires `change` again.
            e.target.value = "";
          }}
        />
      </div>

      {queue.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {queue.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-[6px] border border-[var(--a-line)] px-2.5 py-1.5 text-[12.5px]"
            >
              <span className="min-w-0 flex-1 truncate">{item.file.name}</span>
              <span
                className={cx(
                  "shrink-0 text-[11.5px]",
                  item.state === "error"
                    ? "text-[var(--color-danger)]"
                    : item.state === "done"
                      ? "text-[#0a7d3f]"
                      : "text-[var(--a-faint)]",
                )}
              >
                {item.state === "waiting" && "Kutilmoqda"}
                {item.state === "uploading" && "Yuklanmoqda…"}
                {item.state === "done" && "Tayyor"}
                {item.state === "error" && (item.message ?? "Xato")}
              </span>
            </li>
          ))}
        </ul>
      )}

      {queue.some((i) => i.state === "done" || i.state === "error") && !busy && (
        <button
          type="button"
          onClick={() => setQueue([])}
          className="a-btn a-btn-ghost a-btn-sm mt-2"
        >
          Ro&apos;yxatni tozalash
        </button>
      )}
    </div>
  );
}
