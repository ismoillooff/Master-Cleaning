"use client";

import { useId, useState, type FormEvent } from "react";
import { PUBLIC_API } from "@/lib/api/config";
import { cx } from "@/lib/cx";
import type { Dictionary, Locale } from "@/content";

type Status = "idle" | "sending" | "sent" | "error";

/**
 * The site's ONE lead form.
 *
 * Extracted the moment a second page needed it. A services page with its own
 * form would mean two validation rules, two payload shapes and two things to
 * remember when the API changes — and the second one is always the one that
 * silently stops submitting.
 *
 * Fields sit directly on the surface as underlined rows rather than inside a
 * card: the whole site avoids boxes, and introducing one at the point of
 * conversion would undo that everywhere at once.
 *
 * `tone` is the only thing a call site varies. The blue field on the homepage
 * and the light panel on the services page are the same control, coloured
 * twice — not two controls.
 */
export function LeadForm({
  t,
  locale,
  tone = "onBlue",
  defaultService,
  source,
  className,
  phone = null,
}: {
  t: Dictionary;
  locale: Locale;
  tone?: "onBlue" | "onLight";
  /**
   * The number to fall back to when the submission fails.
   *
   * From Django's site settings, threaded down as a prop — the form is a
   * client component and must not fetch. Null is a legitimate state (nobody
   * has filled the phone in yet) and the sentence simply ends earlier.
   */
  phone?: { display: string; href: string } | null;
  /** Pre-selects a service — used where the form follows one section. */
  defaultService?: string;
  /**
   * Where this instance of the form lives, e.g. `/biz-haqimizda#kontakt`.
   *
   * There is one form on this site and there will go on being one; what
   * changes is which page it was filled in on, and an operator calling the
   * lead back wants to know that. Passed as a prop rather than read from
   * `location` so it is the same string on the server and the client, and so
   * a page can name the SECTION rather than just the URL.
   */
  source?: string;
  className?: string;
}) {
  const uid = useId();
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const dark = tone === "onBlue";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    const name = String(data.get("name") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();

    const nextErrors: Record<string, string> = {};
    if (name.length < 2) nextErrors.name = t.contact.required;
    if (phone.replace(/\D/g, "").length < 9) nextErrors.phone = t.contact.invalidPhone;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setStatus("sending");
    try {
      /*
       * Straight to Django's public endpoint.
       *
       * This used to post to a Next route handler that wrote a Prisma row —
       * which is where every enquiry went, and why the admin panel's lead
       * table could only ever have been empty. One destination now: the same
       * database the panel reads, so an enquiry submitted here is visible to
       * an operator seconds later.
       *
       * No credentials and no CSRF token: this is the API's only public write,
       * it is rate-limited by Django, and `company` is the honeypot the
       * backend also knows about.
       */
      const response = await fetch(`${PUBLIC_API}/leads/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          // Snake case, because this is Django's contract rather than the
          // panel's — see the LeadSubmitSerializer.
          object_type_text: String(data.get("objectType") ?? ""),
          area: String(data.get("area") ?? "").trim(),
          service: String(data.get("service") ?? "") || undefined,
          company: String(data.get("company") ?? ""),
          locale,
          source_page: source ?? (typeof window === "undefined" ? "" : window.location.pathname),
        }),
      });
      if (!response.ok) throw new Error(String(response.status));
      setStatus("sent");
      form.reset();
    } catch {
      setStatus("error");
    }
  }

  const input = cx(
    "w-full border-b bg-transparent pb-3 pt-2 text-[1.0625rem] transition-colors duration-200 focus:outline-none",
    dark
      ? "border-white/35 text-white placeholder:text-white/60 focus:border-white"
      : "border-rule-strong text-ink placeholder:text-muted/70 focus:border-blue",
  );
  const labelTone = dark ? "text-white/60" : "text-muted";

  return (
    <form onSubmit={onSubmit} noValidate className={cx("space-y-7", className)}>
      {/* Honeypot. Named `company` because that is what a bot expects to fill. */}
      <div aria-hidden="true" className="absolute h-0 w-0 overflow-hidden">
        <label htmlFor={`${uid}-company`}>Company</label>
        <input id={`${uid}-company`} name="company" tabIndex={-1} autoComplete="off" />
      </div>

      <Field
        id={`${uid}-name`}
        name="name"
        label={t.contact.fields.name}
        autoComplete="name"
        error={errors.name}
        className={input}
        labelTone={labelTone}
        dark={dark}
      />
      <Field
        id={`${uid}-phone`}
        name="phone"
        type="tel"
        inputMode="tel"
        label={t.contact.fields.phone}
        placeholder="+998 90 123 45 67"
        autoComplete="tel"
        error={errors.phone}
        className={input}
        labelTone={labelTone}
        dark={dark}
      />

      <div className="grid grid-cols-1 gap-7 sm:grid-cols-2">
        <SelectField
          id={`${uid}-object`}
          name="objectType"
          label={t.contact.fields.objectType}
          placeholder={t.contact.fields.objectTypePlaceholder}
          options={t.contact.objectTypeOptions}
          className={input}
          labelTone={labelTone}
          dark={dark}
        />
        <Field
          id={`${uid}-area`}
          name="area"
          label={t.contact.fields.area}
          placeholder={t.contact.fields.areaPlaceholder}
          className={input}
          labelTone={labelTone}
          dark={dark}
        />
      </div>

      <SelectField
        id={`${uid}-service`}
        name="service"
        label={t.contact.fields.service}
        placeholder={t.contact.fields.servicePlaceholder}
        options={t.services.items.map((s) => s.title)}
        defaultValue={defaultService}
        className={input}
        labelTone={labelTone}
        dark={dark}
      />

      <div data-field className="pt-2">
        <button
          type="submit"
          disabled={status === "sending"}
          className={cx(
            "group inline-flex h-[54px] w-full items-center justify-center gap-2.5 rounded-xl",
            "px-6 text-[0.9375rem] font-medium tracking-[-0.01em]",
            "transition-[background-color,color,transform] duration-200",
            "[transition-timing-function:var(--ease-expo)] active:scale-[0.99]",
            "disabled:opacity-60 sm:w-auto",
            dark
              ? "bg-white text-blue hover:bg-ink hover:text-white"
              : "bg-blue text-white hover:bg-ink",
          )}
        >
          {status === "sending" ? t.contact.submitting : t.contact.submit}
          <svg
            viewBox="0 0 16 16"
            width="15"
            height="15"
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:translate-x-1"
          >
            <path
              d="M2.5 8h11M9 3.5 13.5 8 9 12.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="square"
            />
          </svg>
        </button>

        <p
          role="status"
          aria-live="polite"
          className={cx(
            "mt-4 text-[0.9375rem]",
            dark ? "text-white" : "text-ink",
            status !== "sent" && status !== "error" && "sr-only",
          )}
        >
          {status === "sent" && t.contact.success}
          {status === "error" && (
            <>
              {t.contact.error}{" "}
              {phone && (
                <a
                  href={phone.href}
                  data-contact-phone
                  className="underline underline-offset-4"
                >
                  {phone.display}
                </a>
              )}
            </>
          )}
        </p>
      </div>
    </form>
  );
}

function Field({
  id,
  name,
  label,
  error,
  className,
  labelTone,
  dark,
  ...rest
}: {
  id: string;
  name: string;
  label: string;
  error?: string;
  className: string;
  labelTone: string;
  dark: boolean;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div data-field>
      <label htmlFor={id} className={cx("t-label block", labelTone)}>
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cx(className, "mt-3", error && (dark ? "border-white" : "border-blue"))}
        {...rest}
      />
      {error && (
        <p id={`${id}-error`} className={cx("mt-2 text-[0.8125rem]", dark ? "text-white" : "text-blue")}>
          {error}
        </p>
      )}
    </div>
  );
}

function SelectField({
  id,
  name,
  label,
  placeholder,
  options,
  className,
  labelTone,
  dark,
  defaultValue,
}: {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  options: readonly string[];
  className: string;
  labelTone: string;
  dark: boolean;
  defaultValue?: string;
}) {
  return (
    <div data-field>
      <label htmlFor={id} className={cx("t-label block", labelTone)}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          name={name}
          defaultValue={defaultValue && options.includes(defaultValue) ? defaultValue : ""}
          className={cx(className, "mt-3 appearance-none pr-8 [&>option]:text-ink")}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 16 16"
          width="14"
          height="14"
          aria-hidden="true"
          className={cx(
            "pointer-events-none absolute bottom-4 right-0",
            dark ? "text-white/60" : "text-muted",
          )}
        >
          <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
}
