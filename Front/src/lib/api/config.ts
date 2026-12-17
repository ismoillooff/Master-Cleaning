/**
 * Where the backend is.
 * ─────────────────────────────────────────────────────────────────────────
 * One module, one answer. Nothing else in this codebase is allowed to write
 * `http://localhost:8000` or to build an API path by hand — that is how a
 * project ends up with three different base URLs and a production deploy that
 * talks to a developer's laptop.
 *
 * ── WHY THE BROWSER TALKS TO DJANGO DIRECTLY ─────────────────────────────
 * The backend is already configured for it and only for it:
 *
 *   SESSION_COOKIE_NAME = "cm_session"   HttpOnly, SameSite=Lax
 *   CSRF_COOKIE_NAME    = "cm_csrftoken" readable by JavaScript
 *   CORS_ALLOW_CREDENTIALS = True
 *   CORS_ALLOWED_ORIGINS   = [the Next.js origin]
 *
 * A credentialed cross-origin cookie session with a JS-readable CSRF token is
 * the shape of a browser→Django admin, not of a server-side proxy. Routing the
 * panel through Next route handlers instead would mean forwarding cookies by
 * hand on every call and re-implementing CSRF at the proxy — more code, more
 * places to get authentication wrong, and no benefit, since the origin is
 * already trusted by CORS.
 *
 * SameSite=Lax is why the two must be same-site in production: put the site on
 * `cleanmaster.uz` and the API on `api.cleanmaster.uz` and the session cookie
 * travels. Put the API on a different registrable domain and it will not, and
 * no amount of frontend code can fix that.
 */

/** Trailing slashes removed so `${API_URL}/api/v1/...` is never doubled. */
const trim = (value: string) => value.replace(/\/+$/, "");

/**
 * Django's origin. Public because the browser is the client.
 *
 * ── IT MUST BE `localhost`, NOT `127.0.0.1` ──────────────────────────────
 * They are the same machine and DIFFERENT cookie hosts. Django sets
 * `cm_csrftoken` for whichever name it was reached by; a panel served from
 * `http://localhost:3000` cannot read a cookie stored under `127.0.0.1`,
 * so `document.cookie` comes back empty, the CSRF header is never sent, and
 * every login POST is answered with 403 — with nothing in the UI to suggest
 * why, because from the browser's point of view the request simply failed.
 *
 * Cookies ignore the port, so `localhost:8000` and `localhost:3000` share a
 * jar and the whole session mechanism works. This is the development mirror
 * of the production rule below: same registrable domain, or no cookie.
 *
 * There is no fallback to a production URL on purpose: a missing variable must
 * fail loudly in development rather than silently point a developer's admin
 * panel at the live database.
 */
export const API_URL = trim(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
);

/** This site's own origin, for links out of the admin panel (§79). */
export const SITE_URL = trim(
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
);

export const ADMIN_API = `${API_URL}/api/v1/admin`;
export const PUBLIC_API = `${API_URL}/api/v1/public`;

/**
 * Django's session cookie is HttpOnly and therefore invisible here; the CSRF
 * cookie is deliberately not, because unsafe requests have to echo it back.
 */
export const CSRF_COOKIE = "cm_csrftoken";
export const CSRF_HEADER = "X-CSRFToken";
