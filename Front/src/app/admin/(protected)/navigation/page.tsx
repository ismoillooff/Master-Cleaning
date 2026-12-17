"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import { Drawer, ErrorState, LoadingRow, Toast } from "@/components/admin/DataTable";
import { EmptyState, StatusPill } from "@/components/admin/ui";
import {
  CheckboxField,
  LocalizedField,
  SelectField,
  TextField,
  type Errors,
} from "@/components/admin/content/form-parts";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { NavigationItem } from "@/lib/api/types";

/**
 * Navigatsiya.
 *
 * ── WHY NOT THE SHARED LIST SHELL ────────────────────────────────────────
 * Menu items are a tree, and the thing an editor is doing here is arranging
 * it. A flat paginated table with a "parent" column shows the data and hides
 * the structure — you cannot see that "Fasad tozalash" sits under "Xizmatlar"
 * without reading two ids. So: two menus, each rendered as its own nested
 * list, in order.
 *
 * Django allows exactly one level of nesting (`NavigationItemAdminSerializer.
 * validate`), which is why this renders children and not grandchildren.
 */

const AREAS = [
  { value: "header", label: "Yuqori menyu" },
  { value: "footer", label: "Pastki menyu" },
] as const;

export default function NavigationPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<NavigationItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<NavigationItem | { area: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const page = await adminApi.navigation.list(
        { page_size: 200, ordering: "order" },
        signal,
      );
      setRows(page.results as unknown as NavigationItem[]);
      setError(null);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(errorMessage(cause));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      await load(controller.signal);
    })();
    return () => controller.abort();
  }, [load]);

  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(null), 2600);
  };

  /** Persist the order of one branch — siblings only, which is what moved. */
  const reorder = async (siblings: NavigationItem[]) => {
    setRows((current) => {
      if (!current) return current;
      const order = new Map(siblings.map((row, i) => [row.id, i]));
      return current.map((row) =>
        order.has(row.id) ? { ...row, order: order.get(row.id)! } : row,
      );
    });
    try {
      await adminApi.navigation.reorder(siblings.map((row, i) => ({ id: row.id, order: i })));
      say("Tartib saqlandi.");
    } catch (cause) {
      say(errorMessage(cause));
      await load();
    }
  };

  const canEdit = can("can_edit_content");

  return (
    <>
      <PageHeader
        title="Navigatsiya"
        description="Sayt menyusi. Faqat bitta daraja ichma-ichlik qo'llab-quvvatlanadi."
      />

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : rows === null ? (
        <LoadingRow />
      ) : (
        AREAS.map((area) => {
          const inArea = rows.filter((row) => row.area === area.value);
          const roots = inArea.filter((row) => !row.parent).sort((a, b) => a.order - b.order);

          return (
            <section key={area.value} className="mb-6">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="a-h2">{area.label}</h2>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing({ area: area.value })}
                    className="a-btn a-btn-secondary a-btn-sm"
                  >
                    + Element
                  </button>
                )}
              </div>

              {roots.length === 0 ? (
                <EmptyState title="Bo'sh" description="Bu menyuda hali element yo'q." />
              ) : (
                <ul className="a-card divide-y divide-[var(--a-line)]">
                  {roots.map((root, index) => {
                    const children = inArea
                      .filter((row) => row.parent === root.id)
                      .sort((a, b) => a.order - b.order);
                    return (
                      <li key={root.id}>
                        <ItemRow
                          item={root}
                          canEdit={canEdit}
                          onEdit={() => setEditing(root)}
                          onMove={(delta) => {
                            const next = [...roots];
                            const target = index + delta;
                            if (target < 0 || target >= next.length) return;
                            [next[index], next[target]] = [next[target], next[index]];
                            void reorder(next);
                          }}
                          first={index === 0}
                          lastRow={index === roots.length - 1}
                        />
                        {children.length > 0 && (
                          <ul className="border-t border-[var(--a-line)] bg-[var(--a-bg)]">
                            {children.map((child, childIndex) => (
                              <li key={child.id} className="pl-7">
                                <ItemRow
                                  item={child}
                                  canEdit={canEdit}
                                  onEdit={() => setEditing(child)}
                                  onMove={(delta) => {
                                    const next = [...children];
                                    const target = childIndex + delta;
                                    if (target < 0 || target >= next.length) return;
                                    [next[childIndex], next[target]] = [
                                      next[target],
                                      next[childIndex],
                                    ];
                                    void reorder(next);
                                  }}
                                  first={childIndex === 0}
                                  lastRow={childIndex === children.length - 1}
                                />
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })
      )}

      {editing && (
        <NavigationForm
          row={"id" in editing ? editing : null}
          area={"id" in editing ? editing.area : (editing.area as string)}
          candidates={(rows ?? []).filter(
            (row) =>
              !row.parent &&
              row.area === ("id" in editing ? editing.area : editing.area) &&
              (!("id" in editing) || row.id !== editing.id),
          )}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            void load();
            say(m);
          }}
        />
      )}

      <Toast message={toast} />
    </>
  );
}

function ItemRow({
  item,
  canEdit,
  onEdit,
  onMove,
  first,
  lastRow,
}: {
  item: NavigationItem;
  canEdit: boolean;
  onEdit: () => void;
  onMove: (delta: number) => void;
  first: boolean;
  lastRow: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium">{item.label_uz}</span>
        <span className="block truncate text-[11.5px] text-[var(--a-faint)]">
          {item.url}
          {item.open_new_tab && " ↗"}
          {!item.label_ru && (
            <span className="ml-1.5 text-[var(--color-warning,#b45309)]">RU yo&apos;q</span>
          )}
        </span>
      </span>
      <StatusPill status={item.status} />
      {canEdit && (
        <span className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Yuqoriga"
            disabled={first}
            onClick={() => onMove(-1)}
            className="a-btn a-btn-ghost a-btn-sm px-2 disabled:opacity-30"
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="Pastga"
            disabled={lastRow}
            onClick={() => onMove(1)}
            className="a-btn a-btn-ghost a-btn-sm px-2 disabled:opacity-30"
          >
            ↓
          </button>
          <button type="button" onClick={onEdit} className="a-btn a-btn-secondary a-btn-sm">
            Tahrirlash
          </button>
        </span>
      )}
    </div>
  );
}

function NavigationForm({
  row,
  area,
  candidates,
  onClose,
  onSaved,
}: {
  row: NavigationItem | null;
  area: string;
  candidates: NavigationItem[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(
    row
      ? { ...(row as unknown as Record<string, unknown>) }
      : {
          area,
          label_uz: "",
          label_ru: "",
          url: "",
          open_new_tab: false,
          parent: null,
          order: 0,
          is_enabled: true,
        },
  );
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));

  const save = async () => {
    setSaving(true);
    setErrors({});
    setMessage(null);
    try {
      const parent = values.parent;
      const body = {
        area: values.area,
        label_uz: values.label_uz ?? "",
        label_ru: values.label_ru ?? "",
        url: values.url ?? "",
        open_new_tab: Boolean(values.open_new_tab),
        parent:
          parent && typeof parent === "object" && "id" in parent
            ? (parent as { id: string }).id
            : (parent ?? null),
        order: values.order ?? 0,
        is_enabled: Boolean(values.is_enabled),
      };
      if (row) await adminApi.navigation.update(row.id, body);
      else await adminApi.navigation.create(body);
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
    if (!window.confirm(`"${row.label_uz}" menyudan o'chirilsinmi?`)) return;
    setSaving(true);
    try {
      await adminApi.navigation.remove(row.id);
      onSaved("O'chirildi.");
    } catch (cause) {
      setMessage(errorMessage(cause));
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={row ? row.label_uz || "Element" : "Yangi element"}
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
        <LocalizedField
          base="label"
          label="Yozuv"
          required
          values={values}
          errors={errors}
          onChange={set}
        />
        <TextField
          name="url"
          label="Havola"
          required
          values={values}
          errors={errors}
          onChange={set}
          placeholder="/xizmatlar"
          hint="Ichki yo'l yoki to'liq https havola. `javascript:` qabul qilinmaydi."
        />
        <SelectField
          name="area"
          label="Menyu"
          options={[...AREAS]}
          values={values}
          errors={errors}
          onChange={set}
        />
        <SelectField
          name="parent"
          label="Ota element"
          options={candidates.map((c) => ({ value: c.id, label: c.label_uz }))}
          values={values}
          errors={errors}
          onChange={set}
          allowEmpty
          hint="Bo'sh qoldirilsa element yuqori darajada turadi."
        />
        <CheckboxField
          name="open_new_tab"
          label="Yangi oynada ochilsin"
          values={values}
          onChange={set}
        />
        <CheckboxField name="is_enabled" label="Yoqilgan" values={values} onChange={set} />
      </div>
    </Drawer>
  );
}
