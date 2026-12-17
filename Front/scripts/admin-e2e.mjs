/**
 * Admin panel E2E — the flows the migration is judged by.
 * ─────────────────────────────────────────────────────────────────────────
 * A real browser against a real Next.js and a real Django, because the whole
 * point of the cutover is that the cookie, the CSRF token and the CORS policy
 * agree with each other, and none of those can be checked from Node.
 *
 *   BASE=http://localhost:3000 node scripts/admin-e2e.mjs
 *
 * Start the backend with a raised login throttle first. The suite signs in
 * — and deliberately fails once — on every run, and the production default
 * of 10/hour turns the fourth run of an afternoon into a false failure:
 *
 *   THROTTLE_LOGIN=1000/hour ./.venv/Scripts/python.exe manage.py runserver 8000
 *
 * It cannot be reset from a management shell: in development the throttle
 * lives in per-process LocMem, so a shell clears a different cache than the
 * one the server is counting in. Restarting the server is the only reset.
 *
 *
 * It creates a throwaway super-admin, uses it, and deletes it afterwards.
 * Nothing it creates during the run is left behind.
 */

import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.argv[2] ?? ".admin-e2e";
fs.mkdirSync(OUT, { recursive: true });

// Front/scripts -> Front -> repository root, which is where Backend/ lives.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BACKEND = path.join(ROOT, "Backend");
const PYTHON = path.join(BACKEND, ".venv", "Scripts", "python.exe");

const EMAIL = "e2e-admin@cleanmaster.local";
const PASSWORD = "E2E-Admin-7k2!q";
const PARTNER = `E2E Hamkor ${Date.now().toString().slice(-6)}`;

const notes = [];
const problems = [];
const ok = (m) => notes.push(`ok    ${m}`);
const fail = (m) => problems.push(m);

const django = (code) =>
  execFileSync(PYTHON, ["manage.py", "shell", "-c", code], {
    cwd: BACKEND,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

django(`
from apps.accounts.models import User
User.objects.filter(email="${EMAIL}").delete()
u = User.objects.create_user(email="${EMAIL}", full_name="E2E Admin", password="${PASSWORD}")
u.role = "super_admin"; u.is_active = True; u.save()
print("ready")
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

try {
  /* ── 1. Anonymous is turned away ─────────────────────────────────────── */
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle", timeout: 90000 });
  if (page.url().includes("/admin/login")) ok("anonymous visit is redirected to the login");
  else fail(`anonymous visit landed on ${page.url()}`);

  const leaked = await page.locator("aside#admin-sidebar").count();
  if (leaked === 0) ok("no protected chrome rendered before authentication");
  else fail("the admin shell painted for an anonymous visitor");

  /* ── 2. Wrong password ───────────────────────────────────────────────── */
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', "wrong-password");
  await page.click('button[type="submit"]');
  // Wait for the message rather than for a fixed interval: Django's password
  // hasher is deliberately slow, and a sleep long enough today is a flake
  // tomorrow.
  const alert = await page
    .locator('[role="alert"] p')
    .innerText({ timeout: 15000 })
    .then((t) => t.trim())
    .catch(() => "");
  if (/noto'g'ri/i.test(alert)) ok(`a bad password shows one neutral message ("${alert}")`);
  else fail(`bad password produced: "${alert}"`);

  /* ── 3. Login ────────────────────────────────────────────────────────── */
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 20000 });
  await page.waitForTimeout(1200);
  ok("login succeeds and lands on the panel");

  const greeting = await page.locator("h1").first().innerText();
  if (greeting.includes("E2E Admin")) ok(`the dashboard greets the real user ("${greeting}")`);
  else fail(`dashboard heading was "${greeting}"`);

  /* ── 4. Dashboard numbers come from Django ───────────────────────────── */
  const counts = await page.evaluate(() =>
    [...document.querySelectorAll(".a-num")]
      .map((el) => el.textContent.trim())
      .filter((t) => /^\d+$/.test(t)),
  );
  const backend = JSON.parse(
    django(`
import json
from rest_framework.test import APIRequestFactory, force_authenticate
from apps.accounts.models import User
from apps.core.views import DashboardView
u = User.objects.get(email="${EMAIL}")
f = APIRequestFactory(); r = f.get('/api/v1/admin/dashboard/'); force_authenticate(r, user=u)
d = DashboardView.as_view()(r).data
print(json.dumps({"partners": d["content"]["partners"]["published"], "services": d["content"]["services"]["published"]}))
`).trim().split("\n").pop(),
  );
  if (counts.includes(String(backend.services))) {
    ok(`dashboard shows Django's own counts (services ${backend.services})`);
  } else {
    fail(`dashboard numbers ${JSON.stringify(counts)} do not include services=${backend.services}`);
  }

  /* ── 5. Session survives a reload (§6) ───────────────────────────────── */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  if (!page.url().includes("/admin/login")) ok("session is restored after a full reload");
  else fail("a reload logged the operator out");

  /* ── 6. Partner list is Django-backed ────────────────────────────────── */
  await page.goto(`${BASE}/admin/partners`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const listed = await page.locator(".a-body").innerText();
  if (!/Yuklanmoqda/.test(listed)) ok("partner list resolved");
  else fail("partner list never finished loading");

  /* ── 7. Create a partner, end to end ─────────────────────────────────── */
  await page.goto(`${BASE}/admin/partners/new`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.fill('input[name="nameUz"]', PARTNER);
  await page.fill('input[name="categoryUz"]', "E2E");
  await page.click('#partner-form button[type="submit"]');
  await page.waitForTimeout(2500);

  const created = django(`
from apps.partners.models import Partner
p = Partner.objects.filter(name="${PARTNER}").first()
print("FOUND" if p else "MISSING", p.status if p else "")
`).trim().split("\n").pop();
  if (created.startsWith("FOUND")) ok(`partner persisted to Django (${created})`);
  else fail("the saved partner is not in the Django database");

  /* ── 8. It survives a browser refresh (working-checkpoint rule) ──────── */
  await page.goto(`${BASE}/admin/partners`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const afterReload = await page.locator(".a-body").innerText();
  if (afterReload.includes(PARTNER)) ok("the new partner is still there after a reload");
  else fail("the new partner vanished on reload — it was never saved");

  /* ── 9. Logout closes the panel ──────────────────────────────────────── */
  await page.click('button:has-text("Chiqish")');
  await page.waitForURL((u) => u.pathname.includes("/admin/login"), { timeout: 20000 });
  ok("logout returns to the login screen");

  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  if (page.url().includes("/admin/login")) ok("the panel is closed again after logout");
  else fail("the panel is still reachable after logout");

  await page.screenshot({ path: path.join(OUT, "login.png") });

  // 401 and 403 are the point of several checks above — an anonymous
  // `auth/me` and a rejected password both answer that way, and the browser
  // logs every non-2xx response to the console. Counting those as failures
  // would mean the suite could only pass if authentication did not work.
  const noise = errors.filter(
    (e) =>
      !/favicon|ResizeObserver/i.test(e) &&
      !/status of (401|403)/i.test(e),
  );
  if (noise.length === 0) ok("no console or page errors during the run");
  else fail(`console errors: ${noise.slice(0, 3).join(" | ")}`);
} finally {
  django(`
from apps.partners.models import Partner
from apps.accounts.models import User
Partner.objects.filter(name="${PARTNER}").delete()
User.objects.filter(email="${EMAIL}").delete()
print("cleaned")
`);
  ok("throwaway account and partner removed");
  await browser.close();
}

console.log(notes.join("\n"));
console.log(
  problems.length
    ? `\n${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "\nADMIN E2E OK — Django gates the panel, the dashboard counts from Django, and a partner created in the UI persists to Django.",
);
process.exit(problems.length ? 1 : 0);
