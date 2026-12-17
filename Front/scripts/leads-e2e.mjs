/**
 * Leads module E2E — public form to admin, end to end.
 * ─────────────────────────────────────────────────────────────────────────
 * The one flow that crosses every boundary in the system: a visitor fills in
 * the public form, Next posts it, Django stores it, the dashboard counts it
 * and the panel manages it. If any link in that chain is still wired to the
 * old database, this fails.
 *
 *   BASE=http://localhost:3000 node scripts/leads-e2e.mjs
 *
 * Start the backend with a raised login throttle (see admin-e2e.mjs).
 * Creates a throwaway admin and one lead; removes both afterwards.
 */

import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE ?? "http://localhost:3000";
// Front/scripts -> Front -> repository root, which is where Backend/ lives.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BACKEND = path.join(ROOT, "Backend");
const PYTHON = path.join(BACKEND, ".venv", "Scripts", "python.exe");

const EMAIL = "leads-e2e@cleanmaster.local";
const PASSWORD = "Leads-E2E-4m8!z";
const NAME = `E2E Mijoz ${Date.now().toString().slice(-6)}`;
const PHONE = "+998 90 555 44 33";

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

const last = (s) => s.trim().split("\n").pop().trim();

django(`
from apps.accounts.models import User
from apps.leads.models import Lead
User.objects.filter(email="${EMAIL}").delete()
Lead.objects.filter(name="${NAME}").delete()
u = User.objects.create_user(email="${EMAIL}", full_name="Leads E2E", password="${PASSWORD}")
u.role = "admin"; u.is_active = True; u.save()
print("ready")
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

try {
  /* ── 1. The public form creates a Django lead ────────────────────────── */
  const before = Number(
    last(django(`
from apps.leads.models import Lead
print(Lead.objects.count())
`)),
  );

  await page.goto(`${BASE}/uz/xizmatlar#kontakt`, { waitUntil: "load", timeout: 90000 });
  await page.waitForTimeout(1200);
  await page.fill('#kontakt input[name="name"]', NAME);
  await page.fill('#kontakt input[name="phone"]', PHONE);
  await page.click('#kontakt button[type="submit"]');
  await page.waitForTimeout(3000);

  const stored = last(django(`
from apps.leads.models import Lead
l = Lead.objects.filter(name="${NAME}").first()
print(("FOUND " + l.status + " " + (l.source_page or "-")) if l else "MISSING")
`));
  if (stored.startsWith("FOUND")) ok(`the public form created a Django lead (${stored})`);
  else fail("the public form did not create a lead in Django");

  const after = Number(
    last(django(`
from apps.leads.models import Lead
print(Lead.objects.count())
`)),
  );
  if (after === before + 1) ok(`lead count rose ${before} → ${after}`);
  else fail(`lead count went ${before} → ${after}`);

  /* ── 2. Sign in ──────────────────────────────────────────────────────── */
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 25000 });
  await page.waitForTimeout(1500);

  /* ── 3. The dashboard counts it ──────────────────────────────────────── */
  const dashboard = await page.locator(".a-body").innerText();
  if (/yangi so'rov javob kutmoqda/i.test(dashboard)) {
    ok("the dashboard reports the waiting enquiry");
  } else {
    fail("the dashboard did not mention any waiting enquiry");
  }
  if (dashboard.includes(NAME)) ok("the new lead appears in «Oxirgi so'rovlar»");
  else fail("the new lead is missing from the dashboard's recent list");

  /* ── 4. It appears in the module ─────────────────────────────────────── */
  await page.goto(`${BASE}/admin/leads`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  const listed = await page.locator(".a-body").innerText();
  if (listed.includes(NAME)) ok("the lead is listed in /admin/leads");
  else fail("the lead is not listed in /admin/leads");

  /* ── 5. Backend search, not client filtering ─────────────────────────── */
  await page.fill('input[type="search"]', NAME.split(" ").pop());
  await page.waitForTimeout(1800);
  const searched = await page.locator(".a-body").innerText();
  if (searched.includes(NAME)) ok("search returns the lead");
  else fail("search did not return the lead");

  const searchUrl = page.url();
  if (searchUrl.includes("q=")) ok("the query is reflected in the URL");
  else fail(`the URL does not carry the query: ${searchUrl}`);

  /* ── 6. Detail drawer ────────────────────────────────────────────────── */
  await page.click(`button:has-text("${NAME}")`);
  await page.waitForTimeout(1500);
  const drawer = page.locator('[role="dialog"]');
  if (await drawer.isVisible()) ok("the detail drawer opens");
  else fail("the detail drawer did not open");

  const drawerText = await drawer.innerText();
  if (drawerText.includes("Qo'ng'iroq qilish")) ok("the drawer offers a call action");
  else fail("no call action in the drawer");

  const telHref = await drawer.locator('a[href^="tel:"]').first().getAttribute("href");
  if (telHref && telHref.replace(/\D/g, "").includes("998905554433")) {
    ok(`the call link uses the record's own number (${telHref})`);
  } else {
    fail(`the tel: link is wrong: ${telHref}`);
  }

  /* ── 7. Status change persists ───────────────────────────────────────── */
  await drawer.locator("select").first().selectOption("contacted");
  await page.waitForTimeout(2200);

  const persisted = last(django(`
from apps.leads.models import Lead
print(Lead.objects.get(name="${NAME}").status)
`));
  if (persisted === "contacted") ok("the status change persisted to Django");
  else fail(`Django still reports status "${persisted}"`);

  /* ── 8. Internal note persists, and is never public ──────────────────── */
  await drawer.locator("textarea").fill("E2E ichki izoh");
  await drawer.locator('button:has-text("Izohni saqlash")').click();
  await page.waitForTimeout(2200);

  const note = last(django(`
from apps.leads.models import Lead
print(Lead.objects.get(name="${NAME}").internal_notes)
`));
  if (note === "E2E ichki izoh") ok("the internal note persisted");
  else fail(`the note was not saved (got "${note}")`);

  /* ── 9. Reload — the working-checkpoint rule ─────────────────────────── */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  const reloaded = await page.locator(".a-body").innerText();
  if (reloaded.includes(NAME) && /Bog'lanildi/.test(reloaded)) {
    ok("after a full reload the lead is there with its new status");
  } else {
    fail("the lead or its status did not survive a reload");
  }

  /* ── 10. The filter survives the reload too ──────────────────────────── */
  if (page.url().includes("q=")) ok("the filtered view survived the reload");
  else fail("the filter was lost on reload");
} finally {
  django(`
from apps.leads.models import Lead
from apps.accounts.models import User
Lead.objects.filter(name="${NAME}").delete()
User.objects.filter(email="${EMAIL}").delete()
print("cleaned")
`);
  ok("throwaway lead and account removed");
  await browser.close();
}

console.log(notes.join("\n"));
console.log(
  problems.length
    ? `\n${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "\nLEADS E2E OK — public form → Django → dashboard → panel → status/note persist across reload.",
);
process.exit(problems.length ? 1 : 0);
