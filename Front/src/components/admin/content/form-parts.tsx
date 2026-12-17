"use client";

import { useEffect, useState, type ReactNode } from "react";

import { adminApi } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import { MediaPicker, MediaPickerDrawer } from "@/components/admin/media/MediaPicker";
import type { GalleryItem, MediaRef, ObjectTypeRow, ProjectMediaItem } from "@/lib/api/types";

/**
 * The pieces a full-page content editor is built from.
 *
 * `ContentModule` renders a form from a spec, which is right for a record with
 * eight fields. A service or a project has thirty, in groups, with a gallery
 * and a nested table — and a spec expressive enough to describe THAT is just a
 * worse version of writing the form. So these are components, and the pages
 * compose them.
 *
 * All of them take `errors` keyed by the Django field name, so a 400 lands on
 * the input it belongs to rather than in a banner at the top.
 */

export type Errors = Record<string, string>;

/* ========================================================================= */
/* LAYOUT                                                                     */
/* ========================================================================= */

export function Section({
  title,
  description,
  children,
  defaultOpen = true,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen} className="a-card mb-4">
      <summary className="cursor-pointer list-none px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center justify-between gap-3">
          <span>
            <span className="block text-[13.5px] font-semibold tracking-[-0.01em]">{title}</span>
            {description && (
              <span className="mt-0.5 block text-[12px] text-[var(--a-muted)]">{description}</span>
            )}
          </span>
          <span aria-hidden="true" className="text-[var(--a-faint)]">
            ▾
          </span>
        </span>
      </summary>
      <div className="space-y-4 border-t border-[var(--a-line)] px-4 py-4">{children}</div>
    </details>
  );
}

/** Two columns from `sm` up — for fields that are read together. */
export function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

/* ========================================================================= */
/* FIELDS                                                                     */
/* ========================================================================= */

function Wrap({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="a-label">
        {label}
        {required && <span className="text-[var(--color-danger)]"> *</span>}
      </span>
      {children}
      {hint && <p className="a-hint">{hint}</p>}
      {error && <p className="a-error">{error}</p>}
    </label>
  );
}

export function TextField({
  name,
  label,
  values,
  errors,
  onChange,
  hint,
  required,
  placeholder,
}: {
  name: string;
  label: string;
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <Wrap label={label} hint={hint} error={errors[name]} required={required}>
      <input
        type="text"
        value={String(values[name] ?? "")}
        placeholder={placeholder}
        onChange={(e) => onChange(name, e.target.value)}
        aria-invalid={Boolean(errors[name])}
        className="a-input mt-1.5 text-[13px]"
      />
    </Wrap>
  );
}

export function NumberField({
  name,
  label,
  values,
  errors,
  onChange,
  hint,
}: {
  name: string;
  label: string;
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
}) {
  return (
    <Wrap label={label} hint={hint} error={errors[name]}>
      <input
        type="number"
        value={String(values[name] ?? 0)}
        onChange={(e) => onChange(name, Number(e.target.value))}
        className="a-input mt-1.5 max-w-[140px] text-[13px]"
      />
    </Wrap>
  );
}

/**
 * A number that may be absent.
 *
 * `NumberField` coerces an empty box to 0, which is right for `order` and
 * wrong for everything with a minimum: Django validates `area_sqm >= 1`, so
 * clearing the field would send 0 and come back a 400 that reads like the
 * editor typed something invalid. Empty means null here.
 */
export function OptionalNumberField({
  name,
  label,
  values,
  errors,
  onChange,
  hint,
  suffix,
}: {
  name: string;
  label: string;
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
  suffix?: string;
}) {
  const raw = values[name];
  return (
    <Wrap label={label} hint={hint} error={errors[name]}>
      <span className="mt-1.5 flex items-center gap-2">
        <input
          type="number"
          value={raw === null || raw === undefined ? "" : String(raw)}
          onChange={(e) => onChange(name, e.target.value === "" ? null : Number(e.target.value))}
          aria-invalid={Boolean(errors[name])}
          className="a-input max-w-[140px] text-[13px]"
        />
        {suffix && <span className="text-[12.5px] text-[var(--a-muted)]">{suffix}</span>}
      </span>
    </Wrap>
  );
}

/** An ISO date, or nothing. Django stores `null`, not `""`. */
export function DateField({
  name,
  label,
  values,
  errors,
  onChange,
  hint,
}: {
  name: string;
  label: string;
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
}) {
  return (
    <Wrap label={label} hint={hint} error={errors[name]}>
      <input
        type="date"
        value={String(values[name] ?? "")}
        onChange={(e) => onChange(name, e.target.value || null)}
        aria-invalid={Boolean(errors[name])}
        className="a-input mt-1.5 max-w-[200px] text-[13px]"
      />
    </Wrap>
  );
}

/**
 * A foreign key, chosen from whichever resource it points at.
 *
 * Fetches once at a page size that covers the realistic maximum — there are
 * seven services and a handful of object types, and a search-as-you-type
 * combobox for a list that fits on screen is ceremony.
 */
export function RelationSelect({
  name,
  label,
  resource,
  values,
  errors,
  onChange,
  hint,
}: {
  name: string;
  label: string;
  resource: "services" | "projects" | "objectTypes";
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
}) {
  const [options, setOptions] = useState<{ value: string; label: string }[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const page = await adminApi[resource].list(
          { page_size: 100, ordering: "order" },
          controller.signal,
        );
        const rows = page.results as unknown as Record<string, unknown>[];
        setOptions(rows.map((row) => ({ value: String(row.id), label: String(row.title_uz ?? row.id) })));
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [resource]);

  return (
    <div>
      <SelectField
        name={name}
        label={label}
        options={options}
        values={values}
        errors={errors}
        onChange={onChange}
        hint={hint}
        allowEmpty
      />
      {failed && <p className="a-error">Ro&apos;yxatni yuklab bo&apos;lmadi.</p>}
    </div>
  );
}

export function SelectField({
  name,
  label,
  options,
  values,
  errors,
  onChange,
  hint,
  allowEmpty,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
  allowEmpty?: boolean;
}) {
  const raw = values[name];
  const current =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && "id" in raw
        ? String((raw as { id: string }).id)
        : "";
  return (
    <Wrap label={label} hint={hint} error={errors[name]}>
      <select
        value={current}
        onChange={(e) => onChange(name, e.target.value || (allowEmpty ? null : ""))}
        className="a-select mt-1.5 text-[13px]"
      >
        {allowEmpty && <option value="">— tanlanmagan —</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

export function CheckboxField({
  name,
  label,
  values,
  onChange,
  hint,
}: {
  name: string;
  label: string;
  values: Record<string, unknown>;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
}) {
  return (
    <div>
      <label className="flex cursor-pointer items-center gap-2 text-[13px]">
        <input
          type="checkbox"
          checked={Boolean(values[name])}
          onChange={(e) => onChange(name, e.target.checked)}
          className="h-3.5 w-3.5 accent-[var(--color-blue)]"
        />
        {label}
      </label>
      {hint && <p className="a-hint">{hint}</p>}
    </div>
  );
}

/** A UZ/RU pair. Both languages side by side, because they are written together. */
export function LocalizedField({
  base,
  label,
  values,
  errors,
  onChange,
  as = "text",
  rows = 3,
  required,
  hint,
}: {
  base: string;
  label: string;
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  as?: "text" | "textarea";
  rows?: number;
  required?: boolean;
  hint?: string;
}) {
  return (
    <fieldset>
      <legend className="a-label">
        {label}
        {required && <span className="text-[var(--color-danger)]"> *</span>}
      </legend>
      <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
        {(["uz", "ru"] as const).map((locale) => {
          const name = `${base}_${locale}`;
          const common = {
            value: String(values[name] ?? ""),
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              onChange(name, e.target.value),
            "aria-invalid": Boolean(errors[name]),
            placeholder: locale === "uz" ? "O'zbekcha" : "Ruscha",
          };
          return (
            <div key={locale}>
              {as === "textarea" ? (
                <textarea {...common} rows={rows} className="a-textarea text-[13px]" />
              ) : (
                <input {...common} type="text" className="a-input text-[13px]" />
              )}
              {errors[name] && <p className="a-error">{errors[name]}</p>}
            </div>
          );
        })}
      </div>
      {hint && <p className="a-hint">{hint}</p>}
    </fieldset>
  );
}

/** A single image relation, via the shared picker. */
export function ImageField({
  name,
  label,
  values,
  errors,
  onChange,
  hint,
}: {
  name: string;
  label: string;
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
  hint?: string;
}) {
  const raw = values[name];
  const id =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && "id" in raw
        ? String((raw as { id: string }).id)
        : null;
  return (
    <div>
      <MediaPicker
        label={label}
        value={id}
        hint={hint}
        allowedTypes={["image", "poster"]}
        uploadAs="image"
        onChange={(asset) => onChange(name, asset?.id ?? null)}
      />
      {errors[name] && <p className="a-error">{errors[name]}</p>}
    </div>
  );
}

/* ========================================================================= */
/* SEO                                                                        */
/* ========================================================================= */

/** Django's own limits — `apps/seo/models.py`. Counted here so an editor sees
 *  the overflow while typing rather than as a 400 after saving. */
export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 180;

/**
 * What an empty SEO panel sends.
 *
 * Every text field here is `blank=True` and NOT `null=True` on the Django
 * model, so an untouched panel has to post `""`. Posting `null` — which is
 * what a missing key falls back to — is eight validation errors on fields the
 * editor never opened. Shared so a new editor page cannot rediscover that.
 */
export const SEO_EMPTY: Record<string, unknown> = {
  seo_title_uz: "",
  seo_title_ru: "",
  meta_description_uz: "",
  meta_description_ru: "",
  og_title_uz: "",
  og_title_ru: "",
  og_description_uz: "",
  og_description_ru: "",
  og_image: null,
  canonical_url: "",
  robots_index: true,
};

export function SeoSection({
  values,
  errors,
  onChange,
}: {
  values: Record<string, unknown>;
  errors: Errors;
  onChange: (name: string, value: unknown) => void;
}) {
  const count = (name: string, max: number) => {
    const length = String(values[name] ?? "").length;
    return length === 0 ? null : (
      <span className={length > max ? "text-[var(--color-danger)]" : "text-[var(--a-faint)]"}>
        {length}/{max}
      </span>
    );
  };

  return (
    <Section
      title="SEO"
      description="Bo'sh qoldirilgan maydon sahifaning o'z sarlavhasidan olinadi."
      defaultOpen={false}
    >
      <LocalizedField
        base="seo_title"
        label="SEO sarlavha"
        values={values}
        errors={errors}
        onChange={onChange}
      />
      <p className="a-hint">
        UZ {count("seo_title_uz", SEO_TITLE_MAX)} · RU {count("seo_title_ru", SEO_TITLE_MAX)}
      </p>

      <LocalizedField
        base="meta_description"
        label="Meta tavsif"
        as="textarea"
        rows={2}
        values={values}
        errors={errors}
        onChange={onChange}
      />
      <p className="a-hint">
        UZ {count("meta_description_uz", SEO_DESCRIPTION_MAX)} · RU{" "}
        {count("meta_description_ru", SEO_DESCRIPTION_MAX)}
      </p>

      <LocalizedField
        base="og_title"
        label="Ijtimoiy tarmoq sarlavhasi"
        values={values}
        errors={errors}
        onChange={onChange}
      />
      <LocalizedField
        base="og_description"
        label="Ijtimoiy tarmoq tavsifi"
        as="textarea"
        rows={2}
        values={values}
        errors={errors}
        onChange={onChange}
      />
      <ImageField
        name="og_image"
        label="Ulashish rasmi"
        values={values}
        errors={errors}
        onChange={onChange}
        hint="Havola ulashilganda ko'rinadigan rasm."
      />
      <TextField
        name="canonical_url"
        label="Kanonik havola"
        values={values}
        errors={errors}
        onChange={onChange}
        hint="Faqat bu sahifa boshqa manzilning nusxasi bo'lsa to'ldiriladi."
      />
      <CheckboxField
        name="robots_index"
        label="Qidiruv tizimlariga ruxsat"
        values={values}
        onChange={onChange}
        hint="O'chirilsa sahifa Google natijalaridan chiqariladi."
      />
    </Section>
  );
}

/* ========================================================================= */
/* OBJECT TYPES                                                               */
/* ========================================================================= */

/** The shared building-kind vocabulary, as checkboxes — it is a short list. */
export function ObjectTypesField({
  value,
  onChange,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [rows, setRows] = useState<ObjectTypeRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const page = await adminApi.objectTypes.list(
          { page_size: 100, ordering: "order" },
          controller.signal,
        );
        setRows(page.results);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setFailed(true);
      }
    })();
    return () => controller.abort();
  }, []);

  if (failed) return <p className="a-error">Obyekt turlarini yuklab bo&apos;lmadi.</p>;
  if (rows === null) return <p className="a-hint">Yuklanmoqda…</p>;
  if (rows.length === 0) return <p className="a-hint">Hali obyekt turi qo&apos;shilmagan.</p>;

  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <fieldset>
      <legend className="a-label">Obyekt turlari</legend>
      <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-2">
        {rows.map((row) => (
          <label key={row.id} className="flex cursor-pointer items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={value.includes(row.id)}
              onChange={() => toggle(row.id)}
              className="h-3.5 w-3.5 accent-[var(--color-blue)]"
            />
            {row.title_uz}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ========================================================================= */
/* INCLUSIONS — a nested, reorderable table                                   */
/* ========================================================================= */

export type InclusionRow = {
  id?: string;
  title_uz: string;
  title_ru: string;
  order: number;
  is_enabled: boolean;
};

/**
 * "Nimalar kiradi", edited in place.
 *
 * Sent nested with the service, so nothing here talks to the API: the whole
 * list is one field of one PATCH, which is what makes reordering three rows
 * and renaming a fourth a single undoable save.
 */
export function InclusionsField({
  rows,
  onChange,
}: {
  rows: InclusionRow[];
  onChange: (rows: InclusionRow[]) => void;
}) {
  const update = (index: number, patch: Partial<InclusionRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    // `order` is what the backend stores; the array position is only what the
    // editor sees. Rewriting it here keeps the two from disagreeing.
    onChange(next.map((row, i) => ({ ...row, order: i })));
  };

  return (
    <div>
      <span className="a-label">Nimalar kiradi</span>
      <div className="mt-1.5 space-y-2">
        {rows.map((row, index) => (
          <div
            key={row.id ?? `new-${index}`}
            className="grid grid-cols-[1fr_1fr_auto] items-start gap-2"
          >
            {/* Each row is named. A column of inputs whose only label is a
                placeholder reads as "edit text, edit text, edit text" to a
                screen reader, and the placeholder disappears the moment
                anything is typed. */}
            <input
              type="text"
              value={row.title_uz}
              placeholder="O'zbekcha"
              aria-label={`${index + 1}-qator, o'zbekcha`}
              onChange={(e) => update(index, { title_uz: e.target.value })}
              className="a-input text-[13px]"
            />
            <input
              type="text"
              value={row.title_ru}
              placeholder="Ruscha"
              aria-label={`${index + 1}-qator, ruscha`}
              onChange={(e) => update(index, { title_ru: e.target.value })}
              className="a-input text-[13px]"
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Yuqoriga"
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className="a-btn a-btn-ghost a-btn-sm px-2 disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Pastga"
                disabled={index === rows.length - 1}
                onClick={() => move(index, 1)}
                className="a-btn a-btn-ghost a-btn-sm px-2 disabled:opacity-30"
              >
                ↓
              </button>
              <button
                type="button"
                aria-label="O'chirish"
                onClick={() =>
                  onChange(rows.filter((_, i) => i !== index).map((r, i) => ({ ...r, order: i })))
                }
                className="a-btn a-btn-ghost a-btn-sm px-2"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() =>
          onChange([
            ...rows,
            { title_uz: "", title_ru: "", order: rows.length, is_enabled: true },
          ])
        }
        className="a-btn a-btn-secondary a-btn-sm mt-2.5"
      >
        + Qator
      </button>
    </div>
  );
}

/* ========================================================================= */
/* GALLERY — a child collection with its own endpoint                         */
/* ========================================================================= */

type GalleryRow = GalleryItem | ProjectMediaItem;

/**
 * Gallery membership.
 *
 * Unlike inclusions, these are separate rows on their own endpoint, so every
 * change here is an immediate request — there is no "save" to batch them into.
 * That is why each action reports for itself instead of relying on the page's
 * save banner, and why the editor cannot attach anything until the parent
 * exists (a join row needs something to join to).
 */
export function GalleryField({
  kind,
  parentId,
  cover,
}: {
  kind: "service" | "project";
  parentId: string | null;
  /** Projects mark one image as the cover; services do not. */
  cover?: boolean;
}) {
  const api = kind === "service" ? adminApi.serviceImages : adminApi.projectMedia;
  const parentField = kind === "service" ? "service" : "project";

  const [rows, setRows] = useState<GalleryRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  const load = async () => {
    if (!parentId) return;
    try {
      const list = (await api.list({ [parentField]: parentId })) as GalleryRow[];
      setRows([...list].sort((a, b) => a.order - b.order));
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  useEffect(() => {
    void (async () => {
      await load();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parentId]);

  if (!parentId) {
    return (
      <p className="a-hint">
        Galereyani xizmat saqlangandan keyin to&apos;ldirasiz.
      </p>
    );
  }

  const attach = async (asset: { id: string } | null) => {
    setPicking(false);
    if (!asset) return;
    try {
      await api.create({
        [parentField]: parentId,
        media: asset.id,
        order: rows?.length ?? 0,
      });
      setMessage(null);
      await load();
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  const detach = async (id: string) => {
    try {
      await api.remove(id);
      await load();
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  const move = async (index: number, delta: number) => {
    if (!rows) return;
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    setRows(next);
    try {
      await api.reorder(next.map((row, i) => ({ id: row.id, order: i })));
    } catch (cause) {
      setMessage(errorMessage(cause));
      await load();
    }
  };

  const makeCover = async (id: string) => {
    try {
      await adminApi.projectMedia.update(id, { is_cover: true });
      await load();
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  return (
    <div>
      {message && <p className="a-error mb-2">{message}</p>}

      {rows === null ? (
        <p className="a-hint">Yuklanmoqda…</p>
      ) : rows.length === 0 ? (
        <p className="a-hint">Hali rasm biriktirilmagan.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rows.map((row, index) => {
            const detail = row.media_detail as MediaRef | null;
            const isCover = cover && "is_cover" in row && row.is_cover;
            return (
              <li
                key={row.id}
                className="overflow-hidden rounded-[8px] border border-[var(--a-line)]"
              >
                {detail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={detail.thumbnail ?? detail.url}
                    alt={detail.alt || ""}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <span className="block aspect-[4/3] w-full bg-[var(--a-bg)]" />
                )}
                <div className="flex items-center justify-between gap-1 px-1.5 py-1.5">
                  <div className="flex gap-0.5">
                    <button
                      type="button"
                      aria-label="Chapga"
                      disabled={index === 0}
                      onClick={() => void move(index, -1)}
                      className="a-btn a-btn-ghost a-btn-sm px-1.5 disabled:opacity-30"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      aria-label="O'ngga"
                      disabled={index === rows.length - 1}
                      onClick={() => void move(index, 1)}
                      className="a-btn a-btn-ghost a-btn-sm px-1.5 disabled:opacity-30"
                    >
                      →
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {cover &&
                      (isCover ? (
                        <span className="a-pill" data-tone="info">
                          Muqova
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void makeCover(row.id)}
                          className="a-btn a-btn-ghost a-btn-sm px-1.5 text-[11px]"
                        >
                          Muqova
                        </button>
                      ))}
                    <button
                      type="button"
                      aria-label="Ajratish"
                      onClick={() => void detach(row.id)}
                      className="a-btn a-btn-ghost a-btn-sm px-1.5"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="a-btn a-btn-secondary a-btn-sm"
        >
          + Rasm biriktirish
        </button>
      </div>

      {picking && (
        <MediaPickerDrawer
          allowedTypes={["image"]}
          uploadAs="image"
          onClose={() => setPicking(false)}
          onConfirm={(asset) => void attach(asset)}
        />
      )}
    </div>
  );
}
