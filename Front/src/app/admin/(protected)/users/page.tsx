"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import {
  Drawer,
  ErrorState,
  FilterBar,
  FilterSelect,
  LoadingRow,
  SearchInput,
  Toast,
} from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/ui";
import { CheckboxField, SelectField, TextField, type Errors } from "@/components/admin/content/form-parts";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { UserRole } from "@/lib/api/types";

/**
 * Foydalanuvchilar. Super admin only.
 *
 * ── WHAT IS NOT HERE ─────────────────────────────────────────────────────
 * No password is ever displayed, because none is ever sent: `password` is
 * write-only on the serializer and the list shape has no such field. Setting
 * one is a write, and reading one is not a thing this panel can do even if
 * somebody asked.
 *
 * ── THE TWO LOCKOUTS DJANGO REFUSES ──────────────────────────────────────
 * Changing your own role, and deactivating your own account. Both are refused
 * server-side; the form additionally does not draw those controls for your own
 * row — not as the safeguard, but so the safeguard never has to fire.
 *
 * ── DEACTIVATE, NOT DELETE ───────────────────────────────────────────────
 * A removed account turns every audit entry and every `created_by` it wrote
 * into an anonymous row. The button says what actually happens.
 */

const ROLES: { value: UserRole; label: string; hint: string }[] = [
  { value: "viewer", label: "Kuzatuvchi", hint: "Faqat ko'radi." },
  { value: "editor", label: "Muharrir", hint: "Kontent yozadi, nashr qila olmaydi." },
  { value: "admin", label: "Administrator", hint: "Nashr qiladi, so'rovlarni ko'radi, sozlaydi." },
  { value: "super_admin", label: "Super admin", hint: "Hammasi, jumladan foydalanuvchilar." },
];

const roleLabel = (role: string) => ROLES.find((r) => r.value === role)?.label ?? role;

type UserRow = {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  role_label: string;
  is_active: boolean;
  last_login_at: string | null;
};

export default function UsersPage() {
  const { user: me } = useAuth();
  const [rows, setRows] = useState<UserRow[] | null>(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(
    async (q: string, r: string, signal?: AbortSignal) => {
      try {
        const page = await adminApi.users.list(
          { page_size: 100, ordering: "full_name", search: q || undefined, role: r || undefined },
          signal,
        );
        setRows(page.results as unknown as UserRow[]);
        setError(null);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(errorMessage(cause));
      }
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => void load(search, role, controller.signal),
      search ? 300 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load, search, role]);

  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(null), 2600);
  };

  const deactivate = async (row: UserRow) => {
    if (
      !window.confirm(
        `${row.full_name} hisobi o'chiriladi (faolsizlantiriladi). Yozuvlari va tarixi saqlanadi.`,
      )
    ) {
      return;
    }
    try {
      await adminApi.users.remove(row.id);
      await load(search, role);
      say("Hisob faolsizlantirildi.");
    } catch (cause) {
      const reason = cause instanceof ApiError ? cause.detail : null;
      say(reason ?? errorMessage(cause));
    }
  };

  return (
    <>
      <PageHeader
        title="Foydalanuvchilar"
        description="Panelga kirish huquqi. Hisob o'chirilmaydi — faolsizlantiriladi, shunda tarix saqlanadi."
        actions={
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="a-btn a-btn-primary a-btn-sm"
          >
            + Foydalanuvchi
          </button>
        }
      />

      <FilterBar>
        <SearchInput value={search} onChange={setSearch} />
        <FilterSelect
          label="Rol"
          value={role}
          onChange={setRole}
          options={ROLES.map((r) => ({ value: r.value, label: r.label }))}
        />
      </FilterBar>

      {error ? (
        <ErrorState message={error} onRetry={() => void load(search, role)} />
      ) : rows === null ? (
        <LoadingRow />
      ) : rows.length === 0 ? (
        <EmptyState title="Mos hisob topilmadi" description="Filtrlarni o'zgartirib ko'ring." />
      ) : (
        <div className="a-card overflow-x-auto">
          <table className="a-table">
            <thead>
              <tr>
                <th>Foydalanuvchi</th>
                <th>Rol</th>
                <th>Oxirgi kirish</th>
                <th className="text-right">Amal</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isSelf = row.id === me?.id;
                return (
                  <tr key={row.id}>
                    <td>
                      <span className="font-medium">
                        {row.full_name}
                        {isSelf && <span className="ml-1.5 text-[var(--a-faint)]">(siz)</span>}
                      </span>
                      <span className="block text-[11.5px] text-[var(--a-faint)]">{row.email}</span>
                    </td>
                    <td>{roleLabel(row.role)}</td>
                    <td className="text-[var(--a-muted)]">
                      {row.last_login_at ? row.last_login_at.slice(0, 10) : "—"}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <span className="a-pill" data-tone={row.is_active ? "published" : "danger"}>
                          {row.is_active ? "Faol" : "O'chirilgan"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditing(row)}
                          className="a-btn a-btn-secondary a-btn-sm"
                        >
                          Tahrirlash
                        </button>
                        {/* Not drawn for your own row: Django refuses it, and
                            a button whose only outcome is an error is worse
                            than no button. */}
                        {row.is_active && !isSelf && (
                          <button
                            type="button"
                            onClick={() => void deactivate(row)}
                            className="a-btn a-btn-danger a-btn-sm"
                          >
                            O&apos;chirish
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <UserForm
          row={editing === "new" ? null : editing}
          isSelf={editing !== "new" && editing.id === me?.id}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            void load(search, role);
            say(m);
          }}
        />
      )}

      <Toast message={toast} />
    </>
  );
}

function UserForm({
  row,
  isSelf,
  onClose,
  onSaved,
}: {
  row: UserRow | null;
  isSelf: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(
    row
      ? { email: row.email, full_name: row.full_name, role: row.role, is_active: row.is_active }
      : { email: "", full_name: "", role: "editor", is_active: true },
  );
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));

  const save = async () => {
    setSaving(true);
    setErrors({});
    setMessage(null);
    try {
      const body: Record<string, unknown> = {
        email: values.email,
        full_name: values.full_name,
      };
      // Your own role and your own active flag are simply not sent. Django
      // rejects them anyway; not sending them means an editor changing their
      // own name does not get a role error they never asked for.
      if (!isSelf) {
        body.role = values.role;
        body.is_active = Boolean(values.is_active);
      }
      // Blank on edit means "leave it alone" — the field is write-only, so the
      // form never had the old value to send back.
      if (password) body.password = password;

      if (row) await adminApi.users.update(row.id, body);
      else await adminApi.users.create(body);
      onSaved(row ? "Saqlandi." : "Foydalanuvchi qo'shildi.");
    } catch (cause) {
      setMessage(errorMessage(cause));
      if (cause instanceof ApiError) {
        setErrors(Object.fromEntries(Object.entries(cause.fields).map(([k, v]) => [k, v[0]])));
      }
    } finally {
      setSaving(false);
    }
  };

  const hint = ROLES.find((r) => r.value === values.role)?.hint;

  return (
    <Drawer
      title={row ? row.full_name : "Yangi foydalanuvchi"}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-end gap-2">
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
      }
    >
      {message && <p className="a-error mb-3">{message}</p>}

      <div className="space-y-4">
        <TextField
          name="full_name"
          label="To'liq ism"
          required
          values={values}
          errors={errors}
          onChange={set}
        />
        <TextField name="email" label="E-pochta" required values={values} errors={errors} onChange={set} />

        <label className="block">
          <span className="a-label">
            Parol
            {!row && <span className="text-[var(--color-danger)]"> *</span>}
          </span>
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors.password)}
            className="a-input mt-1.5 text-[13px]"
          />
          <p className="a-hint">
            {row
              ? "Bo'sh qoldirilsa parol o'zgarmaydi. Mavjud parolni ko'rish mumkin emas."
              : "Django parol talablariga mos bo'lishi kerak."}
          </p>
          {errors.password && <p className="a-error">{errors.password}</p>}
        </label>

        {isSelf ? (
          <p className="a-hint">
            O&apos;z rolingizni va faollik holatingizni o&apos;zgartira olmaysiz — bu panelga
            kirishni butunlay yo&apos;qotib qo&apos;yish yo&apos;li.
          </p>
        ) : (
          <>
            <SelectField
              name="role"
              label="Rol"
              options={ROLES.map((r) => ({ value: r.value, label: r.label }))}
              values={values}
              errors={errors}
              onChange={set}
              hint={hint}
            />
            <CheckboxField name="is_active" label="Faol" values={values} onChange={set} />
          </>
        )}
      </div>
    </Drawer>
  );
}
