/**
 * Django contract QA.
 * ─────────────────────────────────────────────────────────────────────────
 * Exercises the real authentication flow the admin panel depends on, against
 * a running backend, the way a browser does it: prime CSRF, log in, restore
 * the session, read the dashboard, log out, and confirm the door is shut
 * afterwards.
 *
 * This exists because an API client nobody has run is a guess. The cookie
 * name, the CSRF header, the credentialed cross-origin request and the exact
 * dashboard keys are all things that are either right or silently broken, and
 * only a live round trip can tell the difference.
 *
 *   API=http://127.0.0.1:8000 node scripts/api-contract-qa.mjs
 *
 * It creates a throwaway account, uses it, and deletes it. It never touches
 * an existing user, and it never writes content.
 */

import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const API = process.env.API ?? "http://127.0.0.1:8000";
const ORIGIN = process.env.ORIGIN ?? "http://localhost:3000";
const ADMIN = `${API}/api/v1/admin`;

// Front/scripts -> Front -> repository root, which is where Backend/ lives.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BACKEND = path.join(ROOT, "Backend");
const PYTHON = path.join(BACKEND, ".venv", "Scripts", "python.exe");

const EMAIL = "contract-qa@cleanmaster.local";
const PASSWORD = "Contract-QA-9f3!x";

const notes = [];
const problems = [];
const ok = (m) => notes.push(`ok    ${m}`);
const fail = (m) => problems.push(m);

/* ── A cookie jar, because that is the entire authentication model ──────── */
const jar = new Map();

function absorb(response) {
  const raw = response.headers.getSetCookie?.() ?? [];
  for (const line of raw) {
    const [pair] = line.split(";");
    const index = pair.indexOf("=");
    if (index > 0) jar.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
  }
}

const cookieHeader = () =>
  [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");

async function call(pathname, { method = "GET", body } = {}) {
  const headers = {
    Accept: "application/json",
    // Cross-origin, exactly as the browser will send it.
    Origin: ORIGIN,
    Referer: `${ORIGIN}/admin`,
  };
  if (jar.size) headers.Cookie = cookieHeader();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && jar.has("cm_csrftoken")) {
    headers["X-CSRFToken"] = jar.get("cm_csrftoken");
  }

  const response = await fetch(`${ADMIN}${pathname}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  absorb(response);

  const text = await response.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }
  return { status: response.status, body: parsed, headers: response.headers };
}

function django(code) {
  return execFileSync(PYTHON, ["manage.py", "shell", "-c", code], {
    cwd: BACKEND,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/* ── 0. Is the backend up? ─────────────────────────────────────────────── */
try {
  const health = await fetch(`${API}/health/`);
  if (!health.ok) throw new Error(String(health.status));
  ok(`backend reachable at ${API}`);
} catch {
  console.log(`Django is not running at ${API}.\n  cd Backend && ./.venv/Scripts/python.exe manage.py runserver 8000`);
  process.exit(2);
}

/* ── 1. A throwaway operator ───────────────────────────────────────────── */
django(`
from apps.accounts.models import User
User.objects.filter(email="${EMAIL}").delete()
u = User.objects.create_user(email="${EMAIL}", full_name="Contract QA", password="${PASSWORD}")
u.role = "admin"; u.is_active = True; u.save()
print("created")
`);
ok("throwaway admin account created");

try {
  /* ── 2. Unauthenticated must be refused ──────────────────────────────── */
  {
    const res = await call("/dashboard/");
    if (res.status === 401 || res.status === 403) {
      ok(`dashboard refuses an anonymous request (${res.status})`);
    } else {
      fail(`anonymous dashboard returned ${res.status} — the API is open`);
    }
  }

  /* ── 3. CSRF priming ─────────────────────────────────────────────────── */
  {
    const res = await call("/auth/csrf/");
    if (res.status !== 200) fail(`auth/csrf/ returned ${res.status}`);
    else if (!jar.has("cm_csrftoken")) fail("auth/csrf/ set no cm_csrftoken cookie");
    else ok("CSRF cookie primed (cm_csrftoken) and readable by JS");
  }

  /* ── 4. CSRF is actually enforced ────────────────────────────────────── */
  {
    const saved = jar.get("cm_csrftoken");
    jar.delete("cm_csrftoken");
    const res = await call("/auth/login/", {
      method: "POST",
      body: { email: EMAIL, password: PASSWORD },
    });
    jar.set("cm_csrftoken", saved);
    if (res.status === 403) ok("login without the CSRF header is rejected (403)");
    else fail(`login without CSRF returned ${res.status} — CSRF is not enforced`);
  }

  /* ── 5. Wrong password ───────────────────────────────────────────────── */
  {
    const res = await call("/auth/login/", {
      method: "POST",
      body: { email: EMAIL, password: "definitely-not-it" },
    });
    if (res.status >= 400 && res.status < 500) {
      ok(`wrong password rejected (${res.status})`);
    } else {
      fail(`wrong password returned ${res.status}`);
    }
  }

  /* ── 6. Login ────────────────────────────────────────────────────────── */
  {
    const res = await call("/auth/login/", {
      method: "POST",
      body: { email: EMAIL, password: PASSWORD },
    });
    if (res.status !== 200) {
      fail(`login returned ${res.status}: ${JSON.stringify(res.body)?.slice(0, 160)}`);
    } else if (!jar.has("cm_session")) {
      fail("login set no cm_session cookie");
    } else {
      ok("login succeeds and sets the cm_session cookie");
      const keys = Object.keys(res.body ?? {});
      const expected = ["id", "email", "full_name", "role", "role_label", "permissions"];
      const missing = expected.filter((k) => !keys.includes(k));
      if (missing.length) fail(`login response is missing ${missing.join(", ")}`);
      else ok("login returns the Me shape the client types expect");
    }
  }

  /* ── 7. Session restoration (§6) ─────────────────────────────────────── */
  let me = null;
  {
    const res = await call("/auth/me/");
    if (res.status !== 200) fail(`auth/me/ returned ${res.status} with a valid session`);
    else {
      me = res.body;
      ok(`session restores from the cookie alone (${me.email}, ${me.role})`);
      const caps = Object.keys(me.permissions ?? {});
      const expected = [
        "can_view",
        "can_view_leads",
        "can_edit_content",
        "can_publish",
        "can_delete",
        "can_edit_settings",
        "can_manage_users",
      ];
      const missing = expected.filter((c) => !caps.includes(c));
      if (missing.length) fail(`permissions missing: ${missing.join(", ")}`);
      else ok("all seven capability flags present");
    }
  }

  /* ── 8. Role really limits things (§7, §61) ──────────────────────────── */
  if (me) {
    if (me.role === "admin" && me.permissions.can_manage_users === false) {
      ok("an admin is not given can_manage_users — roles are not cosmetic");
    } else if (me.role === "admin" && me.permissions.can_manage_users === true) {
      fail("an admin reports can_manage_users — role separation is not working");
    }
    const res = await call("/users/");
    if (res.status === 403) ok("an admin is refused the users endpoint by Django (403)");
    else if (res.status === 200) fail("an admin can list users — the backend does not enforce the role");
    else ok(`users endpoint answered ${res.status} for an admin`);
  }

  /* ── 9. Dashboard shape (§8) ─────────────────────────────────────────── */
  {
    const res = await call("/dashboard/");
    if (res.status !== 200) {
      fail(`dashboard returned ${res.status}`);
    } else {
      const d = res.body;
      const required = ["content", "media", "drafts_total", "recent_drafts"];
      const missing = required.filter((k) => !(k in d));
      if (missing.length) fail(`dashboard missing ${missing.join(", ")}`);
      else ok("dashboard returns content/media/drafts_total/recent_drafts");

      const contentKeys = ["services", "projects", "partners", "videos", "before_after", "faqs", "pages"];
      const missingContent = contentKeys.filter((k) => !(k in d.content));
      if (missingContent.length) fail(`dashboard.content missing ${missingContent.join(", ")}`);
      else ok(`dashboard counts all seven content types (services: ${d.content.services.total})`);

      if (d.leads) ok(`an admin receives the leads block (new: ${d.leads.new})`);
      else fail("an admin did not receive the leads block");
    }
  }

  /* ── 10. Pagination envelope (§69) ───────────────────────────────────── */
  {
    const res = await call("/partners/?page=1&page_size=5");
    if (res.status !== 200) {
      fail(`partners list returned ${res.status}`);
    } else {
      const keys = ["count", "page", "pages", "page_size", "next", "previous", "results"];
      const missing = keys.filter((k) => !(k in res.body));
      if (missing.length) fail(`pagination envelope missing ${missing.join(", ")}`);
      else ok(`pagination envelope complete (count ${res.body.count}, page_size ${res.body.page_size})`);
      if (res.body.results.length <= 5) ok("page_size is honoured by the backend");
      else fail(`page_size=5 returned ${res.body.results.length} rows`);
    }
  }

  /* ── 11. Media URLs are absolute (§60) ───────────────────────────────── */
  {
    const res = await call("/media/?page_size=3");
    const first = res.body?.results?.[0];
    if (!first) {
      ok("media library empty — nothing to check for URL shape");
    } else if (typeof first.url === "string" && /^https?:\/\//.test(first.url)) {
      ok("media assets carry absolute URLs; the frontend joins no paths");
    } else {
      fail(`media url is not absolute: ${String(first.url).slice(0, 60)}`);
    }
  }

  /* ── 12. The error envelope, and that the client parses it (§50, §51) ── */
  {
    const res = await call("/partners/", { method: "POST", body: { website: "not-a-url" } });
    if (res.status !== 400) {
      fail(`invalid partner POST returned ${res.status}, expected 400`);
    } else {
      const envelope = res.body ?? {};
      if (envelope.success === false && envelope.error?.code && envelope.error?.message) {
        ok(`errors use the custom envelope (code "${envelope.error.code}")`);
      } else {
        fail(`unexpected error envelope: ${JSON.stringify(envelope).slice(0, 140)}`);
      }

      const fields = Object.keys(envelope.error?.fields ?? {});
      if (fields.length) ok(`field errors live under error.fields (${fields.join(", ")})`);
      else fail("400 carried no error.fields — forms cannot show them inline");

      // The exact operation `ApiError` performs. If this ever produces
      // "success"/"error" as field names, the client is reading the wrong
      // shape and no form will show an inline message.
      const parsed = envelope.error?.fields
        ? Object.keys(envelope.error.fields)
        : Object.keys(envelope).filter((k) => !["detail", "success", "error"].includes(k));
      if (parsed.length && !parsed.includes("success") && !parsed.includes("error")) {
        ok(`client-side parsing yields real field names (${parsed.join(", ")})`);
      } else {
        fail(`client parsing would yield ${JSON.stringify(parsed)} — not usable by a form`);
      }
    }
  }

  /* ── 12b. Every failure carries a ready Uzbek message (§51) ──────────── */
  {
    const res = await call("/partners/00000000-0000-0000-0000-000000000000/");
    const message = res.body?.error?.message;
    if (res.status === 404 && typeof message === "string" && message.length > 3) {
      ok(`404 arrives with a written message ("${message}")`);
    } else {
      fail(`404 message missing or wrong: ${res.status} ${JSON.stringify(res.body)?.slice(0, 120)}`);
    }
  }

  /* ── 13. Logout closes the door ──────────────────────────────────────── */
  {
    const res = await call("/auth/logout/", { method: "POST" });
    if (res.status >= 400) fail(`logout returned ${res.status}`);
    else ok("logout accepted");

    const after = await call("/auth/me/");
    if (after.status === 401 || after.status === 403) {
      ok(`session is dead after logout (${after.status})`);
    } else {
      fail(`auth/me/ still returns ${after.status} after logout`);
    }
  }
} finally {
  django(`
from apps.accounts.models import User
User.objects.filter(email="${EMAIL}").delete()
print("removed")
`);
  ok("throwaway account removed");
}

console.log(notes.join("\n"));
console.log(
  problems.length
    ? `\n${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "\nAPI CONTRACT QA OK — CSRF enforced, session auth works cross-origin, roles are real, shapes match the client types.",
);
process.exit(problems.length ? 1 : 0);
