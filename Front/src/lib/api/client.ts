"use client";

import {
  ADMIN_API,
  CSRF_COOKIE,
  CSRF_HEADER,
  PUBLIC_API,
} from "@/lib/api/config";

/**
 * The one way this codebase talks to Django.
 * ─────────────────────────────────────────────────────────────────────────
 * Every admin screen calls through here, so authentication, CSRF, error
 * shape and cancellation are decided once. The alternative — `fetch` in fifty
 * components — is not a style problem: it is fifty chances to forget
 * `credentials: "include"`, and each one is a screen that silently logs the
 * operator out.
 *
 * ── ERRORS ARE VALUES, NOT STRINGS ───────────────────────────────────────
 * A failed request throws an `ApiError` carrying the status AND the parsed
 * DRF body. That is what lets a form put "Bu slug band" under the slug input
 * instead of showing "Xatolik yuz berdi" — the requirement in §50 that a
 * generic message must never replace field errors the backend actually sent.
 *
 * ── WHAT IT DELIBERATELY DOES NOT DO ─────────────────────────────────────
 * No retries on anything but GET, and none on 4xx. Retrying a POST that timed
 * out is how one partner becomes three. No response caching either: this is a
 * control panel, and showing an operator a stale row they just edited is
 * worse than a spinner.
 */

/* ========================================================================= */
/* ERRORS                                                                     */
/* ========================================================================= */

/**
 * Per-field messages, keyed by the serializer field name.
 *
 * ── THIS BACKEND DOES NOT USE DRF'S DEFAULT SHAPE ────────────────────────
 * `common/exceptions.py` installs a custom handler, so every failure — 400,
 * 401, 403, 404, 429, 500 — arrives as:
 *
 *   { "success": false,
 *     "error": { "code": "validation_error",
 *                "message": "Ma'lumotlar to'g'ri emas.",
 *                "fields": { "website": ["Havola http:// bilan boshlanishi kerak."] } } }
 *
 * An earlier draft of this client parsed DRF's flat `{field: [msg]}` instead
 * and quietly produced `{ success: …, error: … }` as the "field errors" — so
 * no form would ever have shown a message next to an input, which is the one
 * thing §50 is about. The live contract check caught it; this is the shape
 * that was actually verified.
 */
export type FieldErrors = Record<string, string[]>;

/** The machine-readable half of the envelope. Stable across endpoints. */
export type ApiErrorCode =
  | "parse_error"
  | "authentication_failed"
  | "not_authenticated"
  | "permission_denied"
  | "not_found"
  | "method_not_allowed"
  | "not_acceptable"
  | "unsupported_media_type"
  | "throttled"
  | "validation_error"
  | "server_error"
  | (string & {});

type ErrorEnvelope = {
  success?: false;
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, unknown>;
  };
};

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Per-field messages, ready to hand to a form. Empty for non-400s. */
  readonly fields: FieldErrors;
  /** `error.code` — branch on this, never on the human message. */
  readonly code: ApiErrorCode | null;
  /** `error.message` — already written in Uzbek by the backend. */
  readonly detail: string | null;

  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;

    const envelope = (body ?? {}) as ErrorEnvelope;
    this.code = envelope.error?.code ?? null;
    this.detail = envelope.error?.message ?? null;
    this.fields = extractFieldErrors(body);
  }

  /** The session is gone; the caller should send the operator to the login. */
  get isAuth() {
    return this.status === 401;
  }
  get isForbidden() {
    return this.status === 403;
  }
  get isValidation() {
    return this.status === 400 || this.status === 422;
  }
  /** Django is unreachable — a different message from "Django said no". */
  get isOffline() {
    return this.status === 0;
  }
}

function collect(source: Record<string, unknown>): FieldErrors {
  const out: FieldErrors = {};
  for (const [key, value] of Object.entries(source)) {
    if (Array.isArray(value)) {
      const messages = value.filter((v): v is string => typeof v === "string");
      if (messages.length) out[key] = messages;
    } else if (typeof value === "string") {
      out[key] = [value];
    }
  }
  return out;
}

function extractFieldErrors(body: unknown): FieldErrors {
  if (typeof body !== "object" || body === null) return {};
  const envelope = body as ErrorEnvelope;

  // The real contract.
  if (envelope.error?.fields) return collect(envelope.error.fields);

  // Fallback for anything that bypasses the custom handler — a plain DRF
  // response, or a view that returns its own 400. Keys that belong to the
  // envelope are excluded so they can never be mistaken for field names.
  const rest = Object.fromEntries(
    Object.entries(body as Record<string, unknown>).filter(
      ([key]) => key !== "detail" && key !== "success" && key !== "error",
    ),
  );
  return collect(rest);
}

/**
 * One sentence an operator can act on, in Uzbek. Django's own English
 * messages and its debug HTML never reach the screen (§51).
 */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Kutilmagan xatolik yuz berdi.";
  }
  if (error.isOffline) return "Server bilan bog'lanib bo'lmadi.";

  // Keyed on the CODE, not the status and not the message.
  //
  // The backend writes its own Uzbek text for most failures, but not all of
  // them reach it: a 404 raised by DRF itself arrives as the English "Not
  // found.", because the handler keeps DRF's detail when there is one. So the
  // known codes are answered from here and anything unrecognised falls
  // through to whatever the server said — which is right for endpoint-specific
  // messages this file has no business restating.
  const BY_CODE: Partial<Record<string, string>> = {
    validation_error: "Ma'lumotlar to'g'ri emas.",
    not_authenticated: "Avval tizimga kiring.",
    authentication_failed: "Login yoki parol noto'g'ri.",
    permission_denied: "Bu amalni bajarish uchun ruxsatingiz yo'q.",
    not_found: "So'ralgan ma'lumot topilmadi.",
    throttled: "Juda ko'p so'rov yuborildi. Biroz kuting.",
    server_error: "Serverda kutilmagan xatolik yuz berdi.",
    method_not_allowed: "Bu amal qo'llab-quvvatlanmaydi.",
    parse_error: "So'rov formati noto'g'ri.",
  };

  if (error.code && BY_CODE[error.code]) return BY_CODE[error.code]!;
  if (error.detail) return error.detail;

  switch (error.status) {
    case 400:
    case 422:
      return "Kiritilgan ma'lumotda xatolik bor.";
    case 401:
      return "Sessiya tugadi. Qaytadan kiring.";
    case 403:
      return "Bu amal uchun ruxsat yo'q.";
    case 404:
      return "So'ralgan ma'lumot topilmadi.";
    case 409:
      return "Bu yozuv boshqa joyda ishlatilmoqda.";
    case 429:
      return "Juda ko'p so'rov. Biroz kutib qayta urinib ko'ring.";
    default:
      return error.status >= 500
        ? "Serverda xatolik. Qayta urinib ko'ring."
        : "Xatolik yuz berdi.";
  }
}

/* ========================================================================= */
/* CSRF                                                                       */
/* ========================================================================= */

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${name}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Django will not accept an unsafe request without the token, and the token
 * only exists once something has touched a CSRF-bearing view. `auth/csrf/` is
 * that view; it is called on demand rather than on every request, so the
 * common case costs nothing.
 *
 * ── WHY THE COOKIE IS NOT THE ONLY SOURCE ────────────────────────────────
 * In development the panel and Django share the host `localhost`, so
 * `cm_csrftoken` is in `document.cookie` and reading it is enough. In
 * production they do not: the cookie is set by `api.master-cleaning.uz` with
 * no Domain attribute, which makes it host-only, and script running on
 * `master-cleaning.uz` cannot see another host's cookies no matter how
 * same-site the two are. Reading the cookie there returns null forever, the
 * header is never sent, and every POST comes back 403 "CSRF token missing".
 *
 * So the token is taken from the `auth/csrf/` response body — the view returns
 * it for exactly this reason — and kept in memory. Validation still works
 * because Django compares the header against the CSRF *cookie the browser
 * sends to the API host*, which it does automatically; only reading it back in
 * JavaScript was ever the problem.
 *
 * Widening the cookie to `.master-cleaning.uz` would also work and is not done
 * on purpose: it would hand the token to every current and future subdomain to
 * fix something one fetch already fixes.
 */
let csrfToken: string | null = null;
let csrfPrimed: Promise<string | null> | null = null;

/** Drops the cached token. Django rotates it on login, so the old one dies. */
export function resetCsrf() {
  csrfToken = null;
}

async function ensureCsrf(): Promise<string | null> {
  // The cookie first: same-host deployments (development) skip the round trip.
  const fromCookie = readCookie(CSRF_COOKIE);
  if (fromCookie) return fromCookie;
  if (csrfToken) return csrfToken;

  // One in-flight priming request, however many callers arrive at once.
  csrfPrimed ??= fetch(`${ADMIN_API}/auth/csrf/`, {
    credentials: "include",
  }).then(
    async (response) => {
      if (!response.ok) return null;
      const data = (await response.json()) as { csrf_token?: string };
      return data.csrf_token ?? null;
    },
    () => null,
  );
  const primed = await csrfPrimed;
  csrfPrimed = null;
  csrfToken = primed ?? readCookie(CSRF_COOKIE);
  return csrfToken;
}

/* ========================================================================= */
/* REQUEST                                                                    */
/* ========================================================================= */

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type RequestOptions = {
  method?: Method;
  /** Serialised as JSON. Use `form` for uploads instead. */
  body?: unknown;
  /** Multipart payload — the browser sets its own Content-Type boundary. */
  form?: FormData;
  query?: Record<string, string | number | boolean | null | undefined>;
  signal?: AbortSignal;
  /** Defaults to the admin API; public reads pass "public". */
  scope?: "admin" | "public";
};

const SAFE: Method[] = ["GET"];

function buildUrl(path: string, options: RequestOptions): string {
  const base = options.scope === "public" ? PUBLIC_API : ADMIN_API;
  const url = new URL(`${base}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value === null || value === undefined || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/**
 * Called when any request comes back 401, so the shell can send the operator
 * to the login screen from wherever they were. Set once by the admin provider.
 */
let onUnauthorised: (() => void) | null = null;
export function setUnauthorisedHandler(handler: (() => void) | null) {
  onUnauthorised = handler;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  return sendRequest<T>(path, options, true);
}

async function sendRequest<T>(
  path: string,
  options: RequestOptions,
  mayRetryCsrf: boolean,
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };

  let payload: BodyInit | undefined;
  if (options.form) {
    payload = options.form;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(options.body);
  }

  if (!SAFE.includes(method)) {
    const token = await ensureCsrf();
    if (token) headers[CSRF_HEADER] = token;
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options), {
      method,
      headers,
      body: payload,
      // The whole authentication model. Without it Django sees an anonymous
      // request and every admin screen 403s.
      credentials: "include",
      signal: options.signal,
    });
  } catch (cause) {
    // AbortError is the caller's own doing and must not be dressed up as a
    // server outage.
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError(0, null, "network");
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      // A Django debug page or an Nginx error. Keep the status, drop the HTML:
      // it must never reach the screen (§51).
      parsed = null;
    }
  }

  if (!response.ok) {
    // Django rotates the CSRF token on login and on logout, which strands the
    // cached copy. The rejection looks exactly like a real 403, so the token is
    // dropped and the call replayed once — if it was genuinely forbidden the
    // second answer is the same and the caller sees it.
    if (response.status === 403 && mayRetryCsrf && !SAFE.includes(method)) {
      resetCsrf();
      return sendRequest<T>(path, options, false);
    }
    if (response.status === 401) onUnauthorised?.();
    throw new ApiError(response.status, parsed, `HTTP ${response.status}`);
  }

  return parsed as T;
}

/* ========================================================================= */
/* SHORTHANDS                                                                 */
/* ========================================================================= */

export const api = {
  get: <T>(path: string, options: Omit<RequestOptions, "method" | "body"> = {}) =>
    apiRequest<T>(path, { ...options, method: "GET" }),

  post: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),

  patch: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),

  put: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),

  del: <T>(path: string, options: RequestOptions = {}) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),

  /** Multipart upload. `form` bypasses JSON serialisation entirely. */
  upload: <T>(path: string, form: FormData, options: RequestOptions = {}) =>
    apiRequest<T>(path, { ...options, method: options.method ?? "POST", form }),
};
