"use client";

import { useFormStatus } from "react-dom";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";
import { STATUS_LABELS } from "@/components/admin/enums";

/**
 * The admin's shared controls.
 *
 * Small on purpose: an operations panel needs a handful of primitives used
 * consistently far more than it needs a component library. Every one of these
 * exists because the alternative was repeating the same markup — and the same
 * accessibility mistake — in fifteen places.
 */

/* -------------------------------------------------------------------------- */
/* FORM STATE                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * A submit button that knows the form is in flight.
 *
 * `useFormStatus` reads the pending state of the nearest form, so no page has
 * to hold an `isSaving` boolean, and no page can forget to turn it off in a
 * catch block. The label changes as well as the disabled state, because a
 * greyed-out button alone does not tell an editor whether anything happened
 * (§59, §76).
 */
export function SubmitButton({
  children,
  pendingLabel = "Saqlanmoqda…",
  variant = "primary",
  className,
  pending: pendingProp,
  ...rest
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
  /**
   * Explicit busy state, for forms that submit through the API client rather
   * than through a server action.
   *
   * `useFormStatus` only reports on a `<form action={…}>`; inside a plain
   * `onSubmit` handler it is permanently false, so a button that relied on it
   * alone would never show that anything was happening — and an operator who
   * cannot tell whether a save started clicks again.
   */
  pending?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cx("a-btn", `a-btn-${variant}`, className)}
      {...rest}
    >
      {pending ? <Spinner /> : null}
      {pending ? pendingLabel : children}
    </button>
  );
}

function Spinner() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="animate-spin">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.25" />
      <path d="M14 8a6 6 0 0 0-6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* FIELDS                                                                     */
/* -------------------------------------------------------------------------- */

type FieldShell = {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
};

function Shell({
  label,
  name,
  hint,
  error,
  required,
  className,
  children,
}: FieldShell & { children: ReactNode }) {
  return (
    <div className={className}>
      <label className="a-label" htmlFor={name}>
        {label}
        {required && <span className="text-[var(--color-danger)]"> *</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="a-hint" id={`${name}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="a-error" id={`${name}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  name,
  hint,
  error,
  required,
  className,
  ...rest
}: FieldShell & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Shell {...{ label, name, hint, error, required, className }}>
      <input
        id={name}
        name={name}
        className="a-input"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        {...rest}
      />
    </Shell>
  );
}

export function TextareaField({
  label,
  name,
  hint,
  error,
  required,
  className,
  ...rest
}: FieldShell & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Shell {...{ label, name, hint, error, required, className }}>
      <textarea
        id={name}
        name={name}
        className="a-textarea"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        {...rest}
      />
    </Shell>
  );
}

export function SelectField({
  label,
  name,
  hint,
  error,
  required,
  className,
  options,
  ...rest
}: FieldShell & {
  options: ReadonlyArray<{ value: string; label: string }>;
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Shell {...{ label, name, hint, error, required, className }}>
      <select id={name} name={name} className="a-select" {...rest}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Shell>
  );
}

export function CheckboxField({
  label,
  name,
  hint,
  defaultChecked,
  className,
}: {
  label: string;
  name: string;
  hint?: string;
  defaultChecked?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          id={name}
          name={name}
          type="checkbox"
          defaultChecked={defaultChecked}
          value="on"
          className="mt-0.5 h-4 w-4 accent-[var(--color-blue)]"
        />
        <span>
          <span className="text-[13.5px]">{label}</span>
          {hint && <span className="a-hint mt-0.5 block">{hint}</span>}
        </span>
      </label>
    </div>
  );
}

/**
 * A list of short strings — service inclusions, object types.
 *
 * Serialised into one hidden field as JSON on submit, because these map to a
 * single portable JSON column and because a translated list has to move as one
 * unit: six rows that can fall out of step with their Russian counterparts is
 * the bug this avoids.
 */
export function StringListField({
  label,
  name,
  hint,
  defaultValue = [],
  placeholder,
}: {
  label: string;
  name: string;
  hint?: string;
  defaultValue?: string[];
  placeholder?: string;
}) {
  const [items, setItems] = useState<string[]>(defaultValue.length ? defaultValue : [""]);

  const update = (index: number, value: string) =>
    setItems((list) => list.map((item, i) => (i === index ? value : item)));

  const move = (index: number, delta: number) =>
    setItems((list) => {
      const next = [...list];
      const target = index + delta;
      if (target < 0 || target >= next.length) return next;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const clean = items.map((i) => i.trim()).filter(Boolean);

  return (
    <div>
      <span className="a-label">{label}</span>
      <input type="hidden" name={name} value={JSON.stringify(clean)} />

      <ul className="space-y-1.5">
        {items.map((item, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <span className="a-num w-6 shrink-0 text-center text-[12px] text-[var(--a-faint)]">
              {String(index + 1).padStart(2, "0")}
            </span>
            <input
              className="a-input"
              value={item}
              placeholder={placeholder}
              onChange={(e) => update(index, e.target.value)}
            />
            {/* Buttons rather than drag alone: reordering must be reachable
                from the keyboard, and on a tablet a 4px drag handle is not. */}
            <button
              type="button"
              className="a-btn a-btn-ghost a-btn-sm px-2"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              aria-label={`${index + 1}-qatorni yuqoriga`}
            >
              ↑
            </button>
            <button
              type="button"
              className="a-btn a-btn-ghost a-btn-sm px-2"
              onClick={() => move(index, 1)}
              disabled={index === items.length - 1}
              aria-label={`${index + 1}-qatorni pastga`}
            >
              ↓
            </button>
            <button
              type="button"
              className="a-btn a-btn-ghost a-btn-sm px-2 text-[var(--color-danger)]"
              onClick={() => setItems((list) => list.filter((_, i) => i !== index))}
              aria-label={`${index + 1}-qatorni o'chirish`}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="a-btn a-btn-secondary a-btn-sm mt-2"
        onClick={() => setItems((list) => [...list, ""])}
      >
        + Qator qo&apos;shish
      </button>
      {hint && <p className="a-hint">{hint}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* STATUS, EMPTY, CONFIRM                                                     */
/* -------------------------------------------------------------------------- */

const TONE: Record<string, string> = {
  published: "published",
  draft: "draft",
  archived: "danger",
  unavailable: "danger",
  disabled: "danger",
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return (
    <span className="a-pill" data-tone={TONE[status] ?? "info"}>
      {label ?? STATUS_LABELS[status] ?? status}
    </span>
  );
}

/** Never a blank page — an empty list says what to do next (§75). */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="a-card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <p className="a-h2">{title}</p>
      {description && (
        <p className="max-w-sm text-[13.5px] text-[var(--a-muted)]">{description}</p>
      )}
      {action}
    </div>
  );
}

/**
 * Destructive confirmation (§77).
 *
 * A native `confirm()` cannot say what else the deletion affects, and that
 * detail is the whole reason to ask: "this logo is used by 2 partners" is a
 * different decision from "this logo is unused".
 */
export function ConfirmButton({
  children,
  title,
  description,
  confirmLabel = "O'chirish",
  action,
  hiddenFields,
}: {
  children: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  /** Any server action. Its return value is discarded before React sees it —
      these redirect or revalidate, and a dialog that has already closed has
      nowhere to put a message; failures surface on the page it lands on. */
  action: (formData: FormData) => unknown;
  hiddenFields?: Record<string, string>;
}) {
  const submit = async (formData: FormData) => {
    await action(formData);
  };

  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <>
      <button type="button" className="a-btn a-btn-danger a-btn-sm" onClick={() => setOpen(true)}>
        {children}
      </button>

      {/* <dialog> gives focus trapping, Escape and the backdrop for free —
          all things a hand-rolled overlay gets wrong (§97). */}
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        className="w-[min(420px,calc(100vw-32px))] rounded-[12px] border border-[var(--a-line)] p-0 backdrop:bg-[rgba(7,16,27,0.4)]"
      >
        <form action={submit} className="p-5">
          {Object.entries(hiddenFields ?? {}).map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
          <p className="a-h2">{title}</p>
          {description && (
            <p className="mt-2 text-[13.5px] leading-[1.5] text-[var(--a-muted)]">{description}</p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="a-btn a-btn-secondary a-btn-sm"
              onClick={() => setOpen(false)}
            >
              Bekor qilish
            </button>
            <SubmitButton variant="danger" className="a-btn-sm" pendingLabel="O'chirilmoqda…">
              {confirmLabel}
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* UNSAVED CHANGES                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Warns before leaving a form with edits in it (§60).
 *
 * Watches the form's own `input` event rather than tracking every field in
 * React state — one listener, no per-field wiring, and it cannot drift out of
 * sync with the fields it is supposed to be watching.
 */
export function UnsavedGuard({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;

    let dirty = false;
    const markDirty = () => {
      dirty = true;
    };
    const clear = () => {
      dirty = false;
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };

    form.addEventListener("input", markDirty);
    form.addEventListener("submit", clear);
    window.addEventListener("beforeunload", onLeave);

    return () => {
      form.removeEventListener("input", markDirty);
      form.removeEventListener("submit", clear);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [formId]);

  return null;
}
