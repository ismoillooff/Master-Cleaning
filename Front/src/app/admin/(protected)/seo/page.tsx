"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import { Drawer, ErrorState, LoadingRow, SearchInput, Toast } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/ui";
import {
  CheckboxField,
  ImageField,
  LocalizedField,
  SEO_DESCRIPTION_MAX,
  SEO_EMPTY,
  SEO_TITLE_MAX,
  TextField,
  type Errors,
} from "@/components/admin/content/form-parts";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { SeoEntry } from "@/lib/api/types";

/**
 * SEO for routes that own no content row.
 *
 * A service and a project carry their own SEO panel — this module is for the
 * pages that have no row to hang it on: "/", "/aloqa", "/biz-haqimizda". Two
 * places to write a meta description sounds like duplication until you notice
 * that the alternative is a fake Service row for the contact page.
 *
 * The path is stored WITHOUT a locale prefix. `/uz/aloqa` and `/ru/aloqa` are
 * one page in two languages, and their metadata differs only by which column
 * is read — which is why the form has one path field and two of everything
 * else.
 */

const EMPTY: Record<string, unknown> = { path: "", note: "", ...SEO_EMPTY };

export default function SeoPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<SeoEntry[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<SeoEntry | "new" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async (q: string, signal?: AbortSignal) => {
    try {
      const page = await adminApi.seo.list(
        { page_size: 100, ordering: "path", search: q || undefined },
        signal,
      );
      setRows(page.results as unknown as SeoEntry[]);
      setError(null);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(errorMessage(cause));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(search, controller.signal), search ? 300 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load, search]);

  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(null), 2600);
  };

  const canEdit = can("can_edit_content");

  return (
    <>
      <PageHeader
        title="SEO"
        description="Alohida yozuvi bo'lmagan sahifalar uchun meta ma'lumot. Yo'l tilsiz yoziladi: /aloqa."
        actions={
          canEdit && (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="a-btn a-btn-primary a-btn-sm"
            >
              + Yo&apos;l qo&apos;shish
            </button>
          )
        }
      />

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load(search)} />
      ) : rows === null ? (
        <LoadingRow />
      ) : rows.length === 0 ? (
        <EmptyState
          title={search ? "Mos yo'l topilmadi" : "Hali yozuv yo'q"}
          description={
            search
              ? "Boshqa so'z bilan qidiring."
              : "Bosh sahifa va aloqa sahifasi uchun meta ma'lumot qo'shing."
          }
        />
      ) : (
        <div className="a-card overflow-x-auto">
          <table className="a-table">
            <thead>
              <tr>
                <th>Yo&apos;l</th>
                <th>Sarlavha (UZ)</th>
                <th>Indeks</th>
                <th className="text-right">Amal</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <span className="font-medium">{row.path}</span>
                    {row.note && (
                      <span className="block text-[11.5px] text-[var(--a-faint)]">{row.note}</span>
                    )}
                  </td>
                  <td className="text-[var(--a-muted)]">
                    {row.seo_title_uz || <span className="text-[var(--a-faint)]">—</span>}
                  </td>
                  <td>
                    <span className="a-pill" data-tone={row.robots_index ? "published" : "danger"}>
                      {row.robots_index ? "Ochiq" : "Yopiq"}
                    </span>
                  </td>
                  <td className="text-right">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setEditing(row)}
                        className="a-btn a-btn-secondary a-btn-sm"
                      >
                        Tahrirlash
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <SeoForm
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            void load(search);
            say(m);
          }}
        />
      )}

      <Toast message={toast} />
    </>
  );
}

function SeoForm({
  row,
  onClose,
  onSaved,
}: {
  row: SeoEntry | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(
    row ? { ...(row as unknown as Record<string, unknown>) } : { ...EMPTY },
  );
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));

  const count = (name: string, max: number) => {
    const length = String(values[name] ?? "").length;
    return length === 0 ? null : (
      <span className={length > max ? "text-[var(--color-danger)]" : "text-[var(--a-faint)]"}>
        {length}/{max}
      </span>
    );
  };

  const save = async () => {
    setSaving(true);
    setErrors({});
    setMessage(null);
    try {
      const body: Record<string, unknown> = { path: values.path, note: values.note ?? "" };
      for (const key of Object.keys(SEO_EMPTY)) body[key] = values[key] ?? SEO_EMPTY[key];
      const raw = values.og_image;
      body.og_image =
        raw && typeof raw === "object" && "id" in raw ? (raw as { id: string }).id : (raw ?? null);

      if (row) await adminApi.seo.update(row.id, body);
      else await adminApi.seo.create(body);
      onSaved(row ? "Saqlandi." : "Qo'shildi.");
    } catch (cause) {
      setMessage(errorMessage(cause));
      if (cause instanceof ApiError) {
        setErrors(Object.fromEntries(Object.entries(cause.fields).map(([k, v]) => [k, v[0]])));
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!row) return;
    if (!window.confirm(`"${row.path}" uchun SEO yozuvi o'chirilsinmi?`)) return;
    setSaving(true);
    try {
      await adminApi.seo.remove(row.id);
      onSaved("O'chirildi.");
    } catch (cause) {
      setMessage(errorMessage(cause));
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={row ? row.path : "Yangi yo'l"}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-3">
          {row ? (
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
        <TextField
          name="path"
          label="Yo'l"
          required
          values={values}
          errors={errors}
          onChange={set}
          placeholder="/aloqa"
          hint="Til prefiksisiz. `/` bilan boshlanadi."
        />
        <TextField
          name="note"
          label="Ichki eslatma"
          values={values}
          errors={errors}
          onChange={set}
          hint="Faqat panelda ko'rinadi."
        />

        <LocalizedField
          base="seo_title"
          label="Sarlavha"
          values={values}
          errors={errors}
          onChange={set}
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
          onChange={set}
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
          onChange={set}
        />
        <LocalizedField
          base="og_description"
          label="Ijtimoiy tarmoq tavsifi"
          as="textarea"
          rows={2}
          values={values}
          errors={errors}
          onChange={set}
        />
        <ImageField
          name="og_image"
          label="Ulashish rasmi"
          values={values}
          errors={errors}
          onChange={set}
        />
        <TextField
          name="canonical_url"
          label="Kanonik havola"
          values={values}
          errors={errors}
          onChange={set}
        />
        <CheckboxField
          name="robots_index"
          label="Qidiruv tizimlariga ruxsat"
          values={values}
          onChange={set}
        />
      </div>
    </Drawer>
  );
}
