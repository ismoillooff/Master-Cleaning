"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { adminApi, type Reorder } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { ContentStatus, ListQuery, Paginated } from "@/lib/api/types";
import { EmptyState, StatusPill } from "@/components/admin/ui";
import { useAuth } from "@/components/admin/AuthProvider";
import { MediaField, RelationField } from "./RelationField";
import {
  Drawer,
  ErrorState,
  FilterBar,
  FilterSelect,
  LoadingRow,
  Pager,
  SearchInput,
  Toast,
} from "@/components/admin/DataTable";

/**
 * The shape every content module shares.
 * ─────────────────────────────────────────────────────────────────────────
 * Django exposes the SAME twelve routes for every content type — list,
 * create, detail, update, delete, publish, unpublish, archive, restore,
 * reorder, bulk-status, trash — which `adminApi.resource()` already reflects.
 * This is the matching half on the interface: one list shell and one form
 * drawer, configured per module.
 *
 * The alternative, measured against the two modules built by hand before it,
 * is roughly three hundred lines apiece of search debouncing, URL state,
 * pagination, publish buttons, error banners and empty states — five more
 * times, each an opportunity to get the `ready` boundary or the abort
 * handling subtly wrong, in a way that only shows up as a filter silently
 * clearing itself.
 *
 * A module now declares its columns and its fields. Everything about HOW a
 * list behaves lives here.
 */

/* ========================================================================= */
/* FIELD SPEC                                                                 */
/* ========================================================================= */

export type FieldSpec =
  | { kind: "text"; name: string; label: string; required?: boolean; hint?: string }
  | { kind: "textarea"; name: string; label: string; rows?: number; hint?: string }
  | { kind: "number"; name: string; label: string; hint?: string }
  | { kind: "checkbox"; name: string; label: string; hint?: string }
  | { kind: "select"; name: string; label: string; options: { value: string; label: string }[] }
  | {
      kind: "media";
      name: string;
      label: string;
      allowedTypes?: ("image" | "logo" | "poster" | "other")[];
      uploadAs?: "image" | "logo" | "poster" | "other";
      hint?: string;
    }
  | {
      kind: "relation";
      name: string;
      label: string;
      /** Which `adminApi` resource to list. */
      resource: "services" | "projects";
      hint?: string;
    }
  /** A UZ/RU pair rendered as two inputs under one heading. */
  | {
      kind: "localized";
      name: string;
      label: string;
      as?: "text" | "textarea";
      rows?: number;
      required?: boolean;
    };

export type ModuleSpec<Row> = {
  /** `adminApi` key — the resource this module edits. */
  resource: "videos" | "faqs" | "beforeAfter" | "projects" | "services";
  title: string;
  description?: string;
  /** Table head cells. */
  columns: string[];
  /** One row's cells, in the same order. */
  renderRow: (row: Row) => ReactNode[];
  /** What names an entry in the drawer title and the delete confirmation. */
  rowTitle: (row: Row) => string;
  fields: FieldSpec[];
  /** Values a new record starts with. */
  blank: Record<string, unknown>;
  /** Extra filters beside search and status. */
  filters?: { name: string; label: string; options: { value: string; label: string }[] }[];
  /** Shown when the list is empty and nothing is filtered. */
  emptyHint?: string;
  createLabel: string;
  /**
   * Edit on a page of its own instead of in the drawer.
   *
   * A drawer suits a record whose whole form fits beside the list — a question
   * and its answer. A service has an identity, a gallery, an inclusions table
   * and eleven SEO fields; putting that in a 480px panel is how an editor
   * loses their place. When this is set, `fields` and `blank` go unused.
   */
  editHref?: (row: Row) => string;
  /** Where "+ Add" goes when editing happens on its own page. */
  createHref?: string;
};

const STATUS_OPTIONS: { value: ContentStatus; label: string }[] = [
  { value: "draft", label: "Qoralama" },
  { value: "published", label: "Nashr qilingan" },
  { value: "archived", label: "Arxiv" },
];

/* ========================================================================= */
/* MODULE                                                                     */
/* ========================================================================= */

export function ContentModule<Row extends { id: string; status: ContentStatus; order?: number }>({
  spec,
}: {
  spec: ModuleSpec<Row>;
}) {
  const { can, atLeast } = useAuth();
  const api = adminApi[spec.resource];

  const [ready, setReady] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);

  const [data, setData] = useState<Paginated<Row> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /* The URL is read before anything writes it — the Phase 4A bug, avoided by
     construction rather than by remembering. */
  useEffect(() => {
    const id = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      setSearch(params.get("q") ?? "");
      setStatus(params.get("status") ?? "");
      setPage(Number(params.get("page") ?? 1) || 1);
      setReady(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const set = (k: string, v: string) =>
      v ? url.searchParams.set(k, v) : url.searchParams.delete(k);
    set("q", search);
    set("status", status);
    set("page", page > 1 ? String(page) : "");
    window.history.replaceState(null, "", url.toString());
  }, [ready, search, status, page]);

  const query: ListQuery & Record<string, unknown> = {
    page,
    page_size: 25,
    search: search || undefined,
    status: (status || undefined) as ContentStatus | undefined,
    ordering: "order",
    ...extra,
  };

  const load = useCallback(
    async (q: typeof query, signal?: AbortSignal) => {
      try {
        setError(null);
        setData((await api.list(q, signal)) as Paginated<Row>);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(errorMessage(cause));
      }
    },
    [api],
  );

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
  }, [ready, load, page, search, status, JSON.stringify(extra)]);

  const say = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  const refresh = () => void load(query);

  /** Publish / unpublish / archive / restore — one path, four verbs. */
  const act = async (row: Row, verb: "publish" | "unpublish" | "archive" | "restore") => {
    setBusy(true);
    try {
      await api[verb](row.id);
      refresh();
      say(
        verb === "publish"
          ? "Nashr qilindi."
          : verb === "unpublish"
            ? "Nashrdan olindi."
            : verb === "archive"
              ? "Arxivlandi."
              : "Tiklandi.",
      );
    } catch (cause) {
      // Publishing is gated server-side — an incomplete before/after pair, a
      // partner with no logo. Those refusals arrive as field errors, and the
      // generic "Ma'lumotlar to'g'ri emas." tells an editor nothing they can
      // act on, so the actual reason is what gets shown.
      const reason =
        cause instanceof ApiError ? Object.values(cause.fields)[0]?.[0] : undefined;
      say(reason ?? errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  /** Move a row one place and persist the whole visible order. */
  const move = async (index: number, delta: number) => {
    if (!data) return;
    const next = [...data.results];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setData({ ...data, results: next });
    try {
      const items: Reorder = next.map((row, i) => ({ id: row.id, order: i }));
      await api.reorder(items);
      say("Tartib saqlandi.");
    } catch (cause) {
      say(errorMessage(cause));
      refresh();
    }
  };

  const canEdit = can("can_edit_content");
  const canPublish = can("can_publish");

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="a-h1">{spec.title}</h1>
          {spec.description && (
            <p className="mt-1 max-w-2xl text-[13.5px] text-[var(--a-muted)]">
              {spec.description}
            </p>
          )}
        </div>
        {canEdit && <CreateButton spec={spec} onDrawer={() => setEditing("new")} />}
      </div>

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
        />
        <FilterSelect
          label="Holat"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={STATUS_OPTIONS}
        />
        {spec.filters?.map((filter) => (
          <FilterSelect
            key={filter.name}
            label={filter.label}
            value={extra[filter.name] ?? ""}
            onChange={(v) => {
              setExtra((e) => ({ ...e, [filter.name]: v }));
              setPage(1);
            }}
            options={filter.options}
          />
        ))}
      </FilterBar>

      {error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data === null ? (
        <LoadingRow />
      ) : data.results.length === 0 ? (
        <EmptyState
          title={search || status ? "Mos yozuv topilmadi" : "Hali yozuv yo'q"}
          description={search || status ? "Filtrlarni o'zgartirib ko'ring." : spec.emptyHint}
          action={
            canEdit && !search && !status ? (
              <CreateButton spec={spec} onDrawer={() => setEditing("new")} />
            ) : null
          }
        />
      ) : (
        <>
          <div className="a-card overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  {spec.columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                  <th>Holat</th>
                  <th className="text-right">Amal</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((row, index) => (
                  <tr key={row.id}>
                    {spec.renderRow(row).map((cell, i) => (
                      <td key={i}>{cell}</td>
                    ))}
                    <td>
                      <StatusPill status={row.status} />
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {canEdit && (
                          <>
                            <OrderButton label="↑" onClick={() => void move(index, -1)} disabled={index === 0} />
                            <OrderButton
                              label="↓"
                              onClick={() => void move(index, 1)}
                              disabled={index === data.results.length - 1}
                            />
                          </>
                        )}
                        {canPublish && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void act(row, row.status === "published" ? "unpublish" : "publish")
                            }
                            className="a-btn a-btn-ghost a-btn-sm"
                          >
                            {row.status === "published" ? "Nashrdan olish" : "Nashr qilish"}
                          </button>
                        )}
                        {canEdit &&
                          (spec.editHref ? (
                            <Link
                              href={spec.editHref(row)}
                              className="a-btn a-btn-secondary a-btn-sm"
                            >
                              Tahrirlash
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditing(row)}
                              className="a-btn a-btn-secondary a-btn-sm"
                            >
                              Tahrirlash
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data} onPage={setPage} />
        </>
      )}

      {editing && !spec.editHref && (
        <ContentForm
          spec={spec}
          row={editing === "new" ? null : editing}
          canDelete={atLeast("admin")}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            refresh();
            say(message);
          }}
        />
      )}

      <Toast message={toast} />
    </>
  );
}

function CreateButton<Row extends { id: string; status: ContentStatus }>({
  spec,
  onDrawer,
}: {
  spec: ModuleSpec<Row>;
  onDrawer: () => void;
}) {
  if (spec.createHref) {
    return (
      <Link href={spec.createHref} className="a-btn a-btn-primary a-btn-sm">
        {spec.createLabel}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onDrawer} className="a-btn a-btn-primary a-btn-sm">
      {spec.createLabel}
    </button>
  );
}

function OrderButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label === "↑" ? "Yuqoriga" : "Pastga"}
      className="a-btn a-btn-ghost a-btn-sm px-2 disabled:opacity-30"
    >
      {label}
    </button>
  );
}

/* ========================================================================= */
/* FORM                                                                       */
/* ========================================================================= */

function ContentForm<Row extends { id: string }>({
  spec,
  row,
  canDelete,
  onClose,
  onSaved,
}: {
  spec: ModuleSpec<Row>;
  row: Row | null;
  canDelete: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const api = adminApi[spec.resource];
  const [values, setValues] = useState<Record<string, unknown>>(
    row ? { ...(row as Record<string, unknown>) } : { ...spec.blank },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (name: string, value: unknown) =>
    setValues((v) => ({ ...v, [name]: value }));

  const save = async () => {
    setSaving(true);
    setErrors({});
    setMessage(null);
    try {
      // Only the fields this module declares are sent. Posting the whole row
      // back would include read-only values Django derives — `platform`,
      // `external_id`, `is_complete` — and a serializer that ignores them
      // today may validate them tomorrow.
      const body: Record<string, unknown> = {};
      for (const field of spec.fields) {
        if (field.kind === "localized") {
          body[`${field.name}_uz`] = values[`${field.name}_uz`] ?? "";
          body[`${field.name}_ru`] = values[`${field.name}_ru`] ?? "";
        } else {
          body[field.name] = values[field.name] ?? null;
        }
      }
      if (row) await api.update(row.id, body);
      else await api.create(body);
      onSaved(row ? "Saqlandi." : "Yaratildi.");
    } catch (cause) {
      setMessage(errorMessage(cause));
      if (cause instanceof ApiError) {
        setErrors(
          Object.fromEntries(Object.entries(cause.fields).map(([k, v]) => [k, v[0]])),
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!row) return;
    if (!window.confirm(`"${spec.rowTitle(row)}" arxivlansinmi?`)) return;
    setSaving(true);
    try {
      await api.archive(row.id);
      onSaved("Arxivlandi.");
    } catch (cause) {
      setMessage(errorMessage(cause));
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={row ? spec.rowTitle(row) : spec.createLabel}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-3">
          {row && canDelete ? (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={saving}
              className="a-btn a-btn-danger a-btn-sm"
            >
              Arxivlash
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="a-btn a-btn-ghost a-btn-sm">
              Bekor qilish
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="a-btn a-btn-primary a-btn-sm"
            >
              {saving ? "Saqlanmoqda…" : "Saqlash"}
            </button>
          </div>
        </div>
      }
    >
      {message && <p className="a-error mb-3">{message}</p>}

      <div className="space-y-4">
        {spec.fields.map((field) => (
          <Field
            key={field.kind === "localized" ? field.name : field.name}
            field={field}
            values={values}
            errors={errors}
            onChange={set}
          />
        ))}
      </div>
    </Drawer>
  );
}

/* Rendering one field is deliberately a switch rather than a component per
   kind: the whole point of the spec is that a module author reads one list
   and sees every input it will produce. */
function Field({
  field,
  values,
  errors,
  onChange,
}: {
  field: FieldSpec;
  values: Record<string, unknown>;
  errors: Record<string, string>;
  onChange: (name: string, value: unknown) => void;
}) {
  const err = (name: string) => errors[name];

  if (field.kind === "localized") {
    return (
      <fieldset>
        <legend className="a-label">{field.label}</legend>
        <div className="mt-1.5 space-y-2">
          {(["uz", "ru"] as const).map((locale) => {
            const name = `${field.name}_${locale}`;
            const common = {
              value: String(values[name] ?? ""),
              onChange: (
                e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
              ) => onChange(name, e.target.value),
              "aria-invalid": Boolean(err(name)),
              placeholder: locale === "uz" ? "O'zbekcha" : "Ruscha",
            };
            return (
              <div key={locale}>
                {field.as === "textarea" ? (
                  <textarea {...common} rows={field.rows ?? 3} className="a-textarea text-[13px]" />
                ) : (
                  <input {...common} type="text" className="a-input text-[13px]" />
                )}
                {err(name) && <p className="a-error">{err(name)}</p>}
              </div>
            );
          })}
        </div>
      </fieldset>
    );
  }

  const label = (
    <span className="a-label">
      {field.label}
      {"required" in field && field.required && <span className="text-[var(--color-danger)]"> *</span>}
    </span>
  );

  switch (field.kind) {
    case "text":
      return (
        <label className="block">
          {label}
          <input
            type="text"
            value={String(values[field.name] ?? "")}
            onChange={(e) => onChange(field.name, e.target.value)}
            aria-invalid={Boolean(err(field.name))}
            className="a-input mt-1.5 text-[13px]"
          />
          {field.hint && <p className="a-hint">{field.hint}</p>}
          {err(field.name) && <p className="a-error">{err(field.name)}</p>}
        </label>
      );

    case "textarea":
      return (
        <label className="block">
          {label}
          <textarea
            value={String(values[field.name] ?? "")}
            onChange={(e) => onChange(field.name, e.target.value)}
            rows={field.rows ?? 3}
            className="a-textarea mt-1.5 text-[13px]"
          />
          {err(field.name) && <p className="a-error">{err(field.name)}</p>}
        </label>
      );

    case "number":
      return (
        <label className="block">
          {label}
          <input
            type="number"
            value={String(values[field.name] ?? 0)}
            onChange={(e) => onChange(field.name, Number(e.target.value))}
            className="a-input mt-1.5 max-w-[120px] text-[13px]"
          />
          {err(field.name) && <p className="a-error">{err(field.name)}</p>}
        </label>
      );

    case "checkbox":
      return (
        <label className="flex cursor-pointer items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            checked={Boolean(values[field.name])}
            onChange={(e) => onChange(field.name, e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--color-blue)]"
          />
          {field.label}
        </label>
      );

    case "select":
      return (
        <label className="block">
          {label}
          <select
            value={String(values[field.name] ?? "")}
            onChange={(e) => onChange(field.name, e.target.value)}
            className="a-select mt-1.5 text-[13px]"
          >
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {err(field.name) && <p className="a-error">{err(field.name)}</p>}
        </label>
      );

    case "media":
      return (
        <div>
          <MediaField field={field} values={values} onChange={onChange} />
          {err(field.name) && <p className="a-error">{err(field.name)}</p>}
        </div>
      );

    case "relation":
      return (
        <div>
          <RelationField field={field} values={values} onChange={onChange} />
          {err(field.name) && <p className="a-error">{err(field.name)}</p>}
        </div>
      );
  }
}
