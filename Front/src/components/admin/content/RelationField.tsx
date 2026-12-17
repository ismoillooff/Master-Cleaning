"use client";

import { useEffect, useState } from "react";

import { adminApi } from "@/lib/api/admin";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import type { MediaType } from "@/lib/api/types";

/**
 * The two field kinds that need to fetch something.
 *
 * Split out of `ContentModule` because both own state and an effect, and a
 * switch statement that also holds hooks is a switch statement that breaks
 * the rules of hooks the first time somebody reorders a case.
 */

/** Wraps the shared picker so a spec can name an image field and stop there. */
export function MediaField({
  field,
  values,
  onChange,
}: {
  field: {
    name: string;
    label: string;
    allowedTypes?: MediaType[];
    uploadAs?: MediaType;
    hint?: string;
  };
  values: Record<string, unknown>;
  onChange: (name: string, value: unknown) => void;
}) {
  const raw = values[field.name];
  // The serializer takes an id and returns one; the `*_detail` sibling is what
  // carries the URL. Either may be what a row arrived with.
  const id =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && "id" in raw
        ? String((raw as { id: string }).id)
        : null;

  return (
    <MediaPicker
      label={field.label}
      value={id}
      allowedTypes={field.allowedTypes}
      uploadAs={field.uploadAs}
      hint={field.hint}
      onChange={(asset) => onChange(field.name, asset?.id ?? null)}
    />
  );
}

/**
 * A foreign key, chosen from the resource it points at.
 *
 * A plain select, not a search-as-you-type combobox: there are seven services
 * and a handful of projects, and a picker with its own drawer for a list that
 * fits on screen is ceremony. It fetches once, at a page size that covers the
 * realistic maximum, and says so when it cannot.
 */
export function RelationField({
  field,
  values,
  onChange,
}: {
  field: { name: string; label: string; resource: "services" | "projects"; hint?: string };
  values: Record<string, unknown>;
  onChange: (name: string, value: unknown) => void;
}) {
  const [options, setOptions] = useState<{ value: string; label: string }[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const page = await adminApi[field.resource].list(
          { page_size: 100, ordering: "order" },
          controller.signal,
        );
        const rows = page.results as unknown as Record<string, unknown>[];
        setOptions(
          rows.map((row) => ({
            value: String(row.id),
            // The admin serializers do not agree on one label field across
            // resources, so the first that exists wins rather than a mapping
            // table that has to be kept in step with the backend.
            label: String(
              row.title_uz ?? row.title ?? row.name ?? row.slug ?? row.id,
            ),
          })),
        );
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [field.resource]);

  const raw = values[field.name];
  const current =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && "id" in raw
        ? String((raw as { id: string }).id)
        : "";

  return (
    <label className="block">
      <span className="a-label">{field.label}</span>
      <select
        value={current}
        disabled={options === null && !failed}
        onChange={(e) => onChange(field.name, e.target.value || null)}
        className="a-select mt-1.5 text-[13px]"
      >
        <option value="">— tanlanmagan —</option>
        {(options ?? []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {field.hint && <p className="a-hint">{field.hint}</p>}
      {failed && <p className="a-error">Ro&apos;yxatni yuklab bo&apos;lmadi.</p>}
    </label>
  );
}
