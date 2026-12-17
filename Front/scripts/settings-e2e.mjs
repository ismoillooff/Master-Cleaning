/**
 * Settings-group E2E (Phases 7, 7B, 7C, 7D).
 * ─────────────────────────────────────────────────────────────────────────
 * SEO entries, navigation, site settings and users. Grouped because they are
 * the four modules an operator touches rarely and where a silent failure is
 * therefore least likely to be noticed by use.
 *
 * The checks that matter most here are the refusals:
 *   · a `javascript:` menu link must not be storable
 *   · a phone number is normalised, not echoed
 *   · a super admin cannot demote or deactivate themselves
 *   · no password is ever in a response body
 *
 *   BASE=http://localhost:3000 node scripts/settings-e2e.mjs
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

const EMAIL = "settings-e2e@cleanmaster.local";
const PASSWORD = "Settings-E2E-5w8!t";
const STAMP = Date.now().toString().slice(-6);
const MADE_EMAIL = `made-${STAMP}@cleanmaster.local`;

const notes = [];
const problems = [];
const ok = (m) => {
  notes.push(m);
  console.log(`ok    ${m}`);
};
const fail = (m) => {
  problems.push(m);
  console.log(`FAIL  ${m}`);
};

const django = (code) =>
  execFileSync(PYTHON, ["manage.py", "shell", "-c", code], {
    cwd: BACKEND,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
const last = (s) => s.trim().split("\n").pop().trim();

/* The settings row is a singleton, so it is restored rather than deleted. */
const SNAPSHOT = last(django(`
import json
from apps.settings_app.models import SiteSettings
s = SiteSettings.load()
print(json.dumps({"phone_primary": s.phone_primary, "footer_tagline_uz": s.footer_tagline_uz}))
`));

const cleanup = () =>
  django(`
import json
from apps.seo.models import SeoEntry
from apps.navigation.models import NavigationItem
from apps.settings_app.models import SiteSettings
from apps.accounts.models import User
SeoEntry.objects.filter(path__contains="${STAMP}").delete()
NavigationItem.all_objects.filter(label_uz__contains="${STAMP}").hard_delete()
User.objects.filter(email__in=["${EMAIL}", "${MADE_EMAIL}"]).delete()
snap = json.loads(r'''${SNAPSHOT}''')
s = SiteSettings.load()
for key, value in snap.items():
    setattr(s, key, value)
s.save()
print("cleaned")
`);

cleanup();
django(`
from apps.accounts.models import User
u = User.objects.create_user(email="${EMAIL}", full_name="Settings E2E", password="${PASSWORD}")
u.role = "super_admin"; u.is_active = True; u.save()
print("ready")
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();

/**
 * Nothing that comes back from the API may contain a password or its hash.
 *
 * A validation error legitimately mentions the FIELD name — `{"fields":
 * {"password": ["…"]}}` — so the test looks for a hash marker or for
 * `"password"` carrying a string VALUE, not for the word itself.
 */
const leaked = [];
page.on("response", async (response) => {
  if (!response.url().includes("/api/v1/admin/users")) return;
  const text = await response.text().catch(() => "");
  if (/pbkdf2|argon2|bcrypt|"password"\s*:\s*"/i.test(text)) leaked.push(response.url());
});

const drawer = () => page.locator('[role="dialog"]');

try {
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle", timeout: 90000 });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 25000 });
  await page.waitForTimeout(1200);
  ok("signed in");

  /* ══ SEO (Phase 7) ═══════════════════════════════════════════════════ */
  await page.goto(`${BASE}/admin/seo`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  if ((await page.locator('#admin-sidebar a[href="/admin/seo"]').count()) === 1) {
    ok("SEO: the sidebar entry is a live link");
  } else {
    fail("SEO is not an active sidebar link");
  }

  await page.locator('button:has-text("Yo\'l qo\'shish")').click();
  await page.waitForTimeout(900);
  await drawer().locator('input[type="text"]').first().fill(`/e2e-${STAMP}`);
  await drawer()
    .locator("fieldset", { hasText: "Sarlavha" })
    .first()
    .locator("input")
    .first()
    .fill(`SEO sarlavha ${STAMP}`);
  await drawer().locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2400);

  const seoRow = last(django(`
from apps.seo.models import SeoEntry
e = SeoEntry.objects.filter(path__contains="${STAMP}").first()
print((e.path + "|" + e.seo_title_uz + "|" + str(e.robots_index)) if e else "MISSING")
`));
  if (seoRow === `/e2e-${STAMP}|SEO sarlavha ${STAMP}|True`) ok(`SEO: the entry saved (${seoRow})`);
  else fail(`SEO: unexpected entry (${seoRow})`);

  /* A path without a leading slash is refused, on the path field. */
  await page.locator(`button:has-text("Tahrirlash")`).first().click();
  await page.waitForTimeout(1200);
  const pathInput = drawer().locator('input[type="text"]').first();
  await pathInput.fill(`e2e-no-slash-${STAMP}`);
  await drawer().locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2400);
  if ((await pathInput.getAttribute("aria-invalid")) === "true") {
    ok("SEO: a path without a leading slash is refused on its field");
  } else {
    fail("SEO: an invalid path was not flagged");
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);

  /* ══ NAVIGATION (Phase 7B) ═══════════════════════════════════════════ */
  await page.goto(`${BASE}/admin/navigation`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  if ((await page.locator('#admin-sidebar a[href="/admin/navigation"]').count()) === 1) {
    ok("Navigation: the sidebar entry is a live link");
  } else {
    fail("Navigatsiya is not an active sidebar link");
  }

  await page.locator('button:has-text("+ Element")').first().click();
  await page.waitForTimeout(900);
  await drawer()
    .locator("fieldset", { hasText: "Yozuv" })
    .first()
    .locator("input")
    .first()
    .fill(`E2E menyu ${STAMP}`);

  /* A javascript: URL must be refused by Django, not stored.
     Addressed through its own label: `input[type="text"]` first is the Uzbek
     LABEL, and filling that would test nothing while quietly renaming the
     item. */
  const urlInput = drawer().locator("label", { hasText: "Havola" }).locator('input[type="text"]');
  await urlInput.fill("javascript:alert(1)");
  await drawer().locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2400);

  const stillOpen = await drawer().isVisible().catch(() => false);
  const urlFlagged = (await urlInput.getAttribute("aria-invalid")) === "true";
  if (stillOpen && urlFlagged) ok("Navigation: a javascript: link is refused on the URL field");
  else fail(`Navigation: javascript: was not refused (open=${stillOpen}, flagged=${urlFlagged})`);

  const phantom = last(django(`
from apps.navigation.models import NavigationItem
print(NavigationItem.all_objects.filter(label_uz__contains="${STAMP}").count())
`));
  if (phantom === "0") ok("Navigation: the refused link created no row");
  else fail(`Navigation: a refused link still created ${phantom} row(s)`);

  await urlInput.fill("/e2e-menyu");
  await drawer().locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2400);

  const navRow = last(django(`
from apps.navigation.models import NavigationItem
n = NavigationItem.objects.filter(label_uz__contains="${STAMP}").first()
print((n.area + "|" + n.url + "|" + str(n.parent_id)) if n else "MISSING")
`));
  if (navRow === "header|/e2e-menyu|None") ok(`Navigation: the item saved (${navRow})`);
  else fail(`Navigation: unexpected item (${navRow})`);

  /* ══ SITE SETTINGS (Phase 7C) ════════════════════════════════════════ */
  await page.goto(`${BASE}/admin/settings`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  if ((await page.locator('#admin-sidebar a[href="/admin/settings"]').count()) === 1) {
    ok("Settings: the sidebar entry is a live link");
  } else {
    fail("Sayt sozlamalari is not an active sidebar link");
  }

  await page.locator('label:has-text("Asosiy telefon") input').fill("998901234567");
  await page
    .locator("summary", { hasText: "Footer" })
    .click();
  await page.waitForTimeout(500);
  await page
    .locator("fieldset", { hasText: "Footer matni" })
    .first()
    .locator("input")
    .first()
    .fill(`Footer ${STAMP}`);
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);

  const settings = last(django(`
from apps.settings_app.models import SiteSettings
s = SiteSettings.load()
print(s.phone_primary + "|" + s.footer_tagline_uz + "|" + (s.updated_by.email if s.updated_by else "none"))
`));
  if (settings === `+998901234567|Footer ${STAMP}|${EMAIL}`) {
    ok(`Settings: saved, the phone was normalised, and the change is attributed (${settings})`);
  } else {
    fail(`Settings: unexpected result (${settings})`);
  }

  /* ══ USERS (Phase 7D) ════════════════════════════════════════════════ */
  await page.goto(`${BASE}/admin/users`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  if ((await page.locator('#admin-sidebar a[href="/admin/users"]').count()) === 1) {
    ok("Users: the sidebar entry is a live link");
  } else {
    fail("Foydalanuvchilar is not an active sidebar link");
  }

  /* Your own row offers no deactivate button — Django refuses it anyway. */
  const selfRow = page.locator("tr", { hasText: EMAIL });
  if ((await selfRow.locator('button:has-text("O\'chirish")').count()) === 0) {
    ok("Users: your own row has no deactivate button");
  } else {
    fail("Users: the panel offered to deactivate the signed-in account");
  }

  /* …and the form hides the role control for yourself. */
  await selfRow.locator('button:has-text("Tahrirlash")').click();
  await page.waitForTimeout(1200);
  if ((await drawer().locator("select").count()) === 0) {
    ok("Users: your own role cannot be changed from the form");
  } else {
    fail("Users: the form offered a role control for the signed-in account");
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);

  /* A weak password is refused by Django's validators, inline. */
  await page.locator('button:has-text("+ Foydalanuvchi")').click();
  await page.waitForTimeout(900);
  await drawer().locator('input[type="text"]').first().fill(`E2E Yangi ${STAMP}`);
  await drawer().locator('input[type="text"]').nth(1).fill(MADE_EMAIL);
  await drawer().locator('input[type="password"]').fill("12345");
  await drawer().locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2400);

  if ((await drawer().locator('input[type="password"]').getAttribute("aria-invalid")) === "true") {
    ok("Users: a weak password is refused on the password field");
  } else {
    fail("Users: a weak password was not flagged");
  }

  await drawer().locator('input[type="password"]').fill("E2E-Yangi-Parol-2026!");
  await drawer().locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2600);

  const made = last(django(`
from apps.accounts.models import User
u = User.objects.filter(email="${MADE_EMAIL}").first()
print((u.role + "|" + str(u.is_active) + "|" + str(u.check_password("E2E-Yangi-Parol-2026!"))) if u else "MISSING")
`));
  if (made === "editor|True|True") ok(`Users: the account was created and the password set (${made})`);
  else fail(`Users: unexpected account state (${made})`);

  /* Deactivating someone else keeps the row and its history. */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  page.once("dialog", (d) => void d.accept());
  await page
    .locator("tr", { hasText: MADE_EMAIL })
    .locator('button:has-text("O\'chirish")')
    .click();
  await page.waitForTimeout(2600);

  const deactivated = last(django(`
from apps.accounts.models import User
u = User.objects.filter(email="${MADE_EMAIL}").first()
print(("EXISTS " + str(u.is_active)) if u else "ERASED")
`));
  if (deactivated === "EXISTS False") ok("Users: deleting deactivates and keeps the row");
  else fail(`Users: the account was ${deactivated}`);

  if (leaked.length === 0) ok("Users: no response carried a password or hash");
  else fail(`Users: a password-shaped value appeared in ${leaked.length} response(s)`);
} catch (cause) {
  fail(`the walk stopped early: ${String(cause).split("\n")[0]}`);
} finally {
  cleanup();
  ok("throwaway rows restored and accounts removed");
  await browser.close();
}

console.log(`\n${notes.length} check(s) passed, ${problems.length} failed.`);
console.log(
  problems.length
    ? `${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "SETTINGS E2E OK — SEO, navigation, site settings and users all read and write Django; unsafe links, weak passwords and self-lockout are refused; no password ever reaches the browser.",
);
process.exit(problems.length ? 1 : 0);
