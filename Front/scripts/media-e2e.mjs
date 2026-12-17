/**
 * Media library E2E.
 * ─────────────────────────────────────────────────────────────────────────
 * Upload, find, edit, pick, and — the one that matters — try to delete a file
 * something is using and be refused. That refusal is the module's whole
 * safety property: without it the panel can put broken images on live pages.
 *
 *   BASE=http://localhost:3000 node scripts/media-e2e.mjs
 *
 * Start the backend with a raised login throttle (see admin-e2e.mjs).
 * Creates a throwaway super-admin, a couple of assets and one partner;
 * removes all of them afterwards.
 */

import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE ?? "http://localhost:3000";
// Front/scripts -> Front -> repository root, which is where Backend/ lives.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BACKEND = path.join(ROOT, "Backend");
const PYTHON = path.join(BACKEND, ".venv", "Scripts", "python.exe");

const EMAIL = "media-e2e@cleanmaster.local";
const PASSWORD = "Media-E2E-6r4!w";
const STAMP = Date.now().toString().slice(-6);
const TITLE = `e2e-media-${STAMP}`;
const USED_TITLE = `e2e-used-${STAMP}`;
const PARTNER = `E2E Media Hamkor ${STAMP}`;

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

/* ── Fixtures on disk ──────────────────────────────────────────────────── */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cm-media-"));
const svg = path.join(tmp, `${TITLE}.svg`);
fs.writeFileSync(
  svg,
  `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#087af5"/><text x="12" y="66" fill="#fff" font-size="20">${STAMP}</text></svg>`,
);
const bogus = path.join(tmp, `${TITLE}.txt`);
fs.writeFileSync(bogus, "this is not an image");

const cleanup = () =>
  django(`
from apps.media_library.models import MediaAsset
from apps.partners.models import Partner
from apps.accounts.models import User
Partner.objects.filter(name="${PARTNER}").delete()
MediaAsset.objects.filter(title__in=["${TITLE}", "${USED_TITLE}"]).delete()
User.objects.filter(email="${EMAIL}").delete()
print("cleaned")
`);

cleanup();
django(`
from apps.accounts.models import User
u = User.objects.create_user(email="${EMAIL}", full_name="Media E2E", password="${PASSWORD}")
u.role = "super_admin"; u.is_active = True; u.save()
print("ready")
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();

try {
  /* ── 1. Sign in ──────────────────────────────────────────────────────── */
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle", timeout: 90000 });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 25000 });
  await page.waitForTimeout(1200);
  ok("signed in");

  const mediaBefore = Number(
    last(django(`
from apps.media_library.models import MediaAsset
print(MediaAsset.objects.count())
`)),
  );

  /* ── 2. Library opens, sidebar entry is live ─────────────────────────── */
  await page.goto(`${BASE}/admin/media`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  // A live entry is an <a>; a pending one renders as an inert span with the
  // "tez orada" chip beside it, so link-or-not is the precise question. The
  // previous check searched the whole sidebar text and matched the chip
  // belonging to a LATER item.
  const mediaLink = await page.locator('#admin-sidebar a[href="/admin/media"]').count();
  if (mediaLink === 1) ok("the sidebar entry is a live link (no «tez orada»)");
  else fail("Media kutubxona is not an active sidebar link");

  /* ── 3. Upload a valid file ──────────────────────────────────────────── */
  await page.click('button:has-text("Rasm yuklash")');
  await page.waitForTimeout(600);
  await page.locator('[role="dialog"] input[type="file"]').setInputFiles(svg);
  await page.waitForTimeout(3000);

  const stored = last(django(`
from apps.media_library.models import MediaAsset
a = MediaAsset.objects.filter(title="${TITLE}").first()
print(("FOUND " + a.media_type + " " + str(a.file_size)) if a else "MISSING")
`));
  if (stored.startsWith("FOUND")) ok(`the upload persisted to Django (${stored})`);
  else fail("the uploaded file is not in the Django database");

  const mediaAfter = Number(
    last(django(`
from apps.media_library.models import MediaAsset
print(MediaAsset.objects.count())
`)),
  );
  if (mediaAfter === mediaBefore + 1) ok(`media count rose ${mediaBefore} → ${mediaAfter}`);
  else fail(`media count went ${mediaBefore} → ${mediaAfter}`);

  /* ── 4. An invalid file is refused, and leaves no row ─────────────────── */
  const countBeforeBad = mediaAfter;
  await page.locator('[role="dialog"] input[type="file"]').setInputFiles(bogus);
  await page.waitForTimeout(3000);
  // Read the .txt row itself rather than the whole queue: the valid upload
  // above is still listed as "Tayyor", and a substring search over both rows
  // finds that word regardless of which file it belongs to.
  const badRow = await page
    .locator('[role="dialog"] li', { hasText: ".txt" })
    .first()
    .innerText()
    .catch(() => "");
  if (badRow && !/Tayyor/.test(badRow)) {
    ok(`the unsupported file is reported as failed ("${badRow.replace(/\s+/g, " ").trim()}")`);
  } else {
    fail(`unsupported upload was not reported as an error: "${badRow}"`);
  }
  const countAfterBad = Number(
    last(django(`
from apps.media_library.models import MediaAsset
print(MediaAsset.objects.count())
`)),
  );
  if (countAfterBad === countBeforeBad) ok("the rejected upload created no phantom row");
  else fail(`a rejected upload still created a row (${countBeforeBad} → ${countAfterBad})`);

  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);

  /* ── 5. Reload — it is still there ───────────────────────────────────── */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  if ((await page.locator(".a-body").innerText()).includes(TITLE)) {
    ok("the asset survives a full reload");
  } else {
    fail("the asset is missing after a reload");
  }

  /* ── 6. Backend search and type filter ───────────────────────────────── */
  await page.fill('input[type="search"]', STAMP);
  await page.waitForTimeout(1800);
  if ((await page.locator(".a-body").innerText()).includes(TITLE)) ok("search finds it");
  else fail("search did not find the asset");
  if (page.url().includes("q=")) ok("the query is in the URL");
  else fail("the query is not reflected in the URL");

  await page.selectOption('select[aria-label="Turi"]', "poster");
  await page.waitForTimeout(1800);
  const filtered = await page.locator(".a-body").innerText();
  if (!filtered.includes(TITLE)) ok("the type filter excludes a non-poster asset");
  else fail("the type filter did not narrow the collection");

  await page.selectOption('select[aria-label="Turi"]', "");
  await page.waitForTimeout(1500);

  /* ── 7. Metadata edit persists ───────────────────────────────────────── */
  await page.click(`button:has-text("${TITLE}")`);
  await page.waitForTimeout(1500);
  const drawer = page.locator('[role="dialog"]');
  if (await drawer.isVisible()) ok("the detail drawer opens");
  else fail("the detail drawer did not open");

  await drawer.locator('input[type="text"]').nth(1).fill("E2E alt uz");
  await drawer.locator('input[type="text"]').nth(2).fill("E2E alt ru");
  await drawer.locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2200);

  const meta = last(django(`
from apps.media_library.models import MediaAsset
a = MediaAsset.objects.get(title="${TITLE}")
print(a.alt_uz + "|" + a.alt_ru)
`));
  if (meta === "E2E alt uz|E2E alt ru") ok("alt text in both languages persisted");
  else fail(`metadata did not save (got "${meta}")`);

  /* ── 8. Usage is reported, and blocks deletion ───────────────────────── */
  const assetId = last(django(`
from apps.media_library.models import MediaAsset
print(MediaAsset.objects.get(title="${TITLE}").id)
`));
  django(`
from apps.media_library.models import MediaAsset
from apps.partners.models import Partner
a = MediaAsset.objects.get(title="${TITLE}")
Partner.objects.create(name="${PARTNER}", logo=a, status="draft")
print("attached")
`);

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[type="search"]', STAMP);
  await page.waitForTimeout(1800);
  await page.click(`button:has-text("${TITLE}")`);
  await page.waitForTimeout(1800);

  const detail = await page.locator('[role="dialog"]').innerText();
  if (/Ishlatilmoqda:\s*1\s*joyda/.test(detail)) ok("the drawer reports the real usage");
  else fail(`usage was not reported: ${detail.slice(0, 200)}`);

  page.once("dialog", (d) => void d.accept());
  await page.locator('[role="dialog"] button:has-text("O\'chirish")').click();
  await page.waitForTimeout(2500);

  const blocked = await page.locator('[role="dialog"]').innerText();
  if (/ishlatilmoqda/i.test(blocked) && /bog'lanish/i.test(blocked)) {
    ok("deletion is refused and the panel explains why");
  } else {
    fail(`the block message did not appear: ${blocked.slice(0, 200)}`);
  }

  const stillThere = last(django(`
from apps.media_library.models import MediaAsset
a = MediaAsset.objects.filter(title="${TITLE}").first()
print("ALIVE" if a and a.deleted_at is None else "GONE")
`));
  if (stillThere === "ALIVE") ok("the referenced asset was not deleted");
  else fail("a referenced asset was deleted anyway");

  /* ── 9. Deleting an unused asset succeeds ────────────────────────────── */
  django(`
from apps.media_library.models import MediaAsset
from django.core.files.base import ContentFile
a = MediaAsset.objects.create(title="${USED_TITLE}", media_type="image", mime_type="image/svg+xml", original_filename="x.svg")
a.file.save("x.svg", ContentFile(b'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'), save=True)
print(a.id)
`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  await page.fill('input[type="search"]', USED_TITLE);
  await page.waitForTimeout(1800);
  await page.click(`button:has-text("${USED_TITLE}")`);
  await page.waitForTimeout(1500);
  page.once("dialog", (d) => void d.accept());
  await page.locator('[role="dialog"] button:has-text("O\'chirish")').click();
  await page.waitForTimeout(2500);

  const removed = last(django(`
from apps.media_library.models import MediaAsset
a = MediaAsset.objects.filter(title="${USED_TITLE}").first()
print("GONE" if (a is None or a.deleted_at is not None) else "ALIVE")
`));
  if (removed === "GONE") ok("an unused asset deletes cleanly");
  else fail("an unused asset could not be deleted");

  /* ── 10. The picker: select an existing asset ────────────────────────── */
  await page.goto(`${BASE}/admin/partners/new`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  const picker = page.locator('button:has-text("Tanlash")').first();
  if ((await picker.count()) > 0) {
    await picker.click();
    await page.waitForTimeout(1200);
    await page.fill('[role="dialog"] input[type="search"]', STAMP);
    await page.waitForTimeout(1800);
    await page.locator(`[role="dialog"] button:has-text("${TITLE}")`).first().click();
    await page.waitForTimeout(500);
    await page.locator('[role="dialog"] button:has-text("Tanlash")').last().click();
    await page.waitForTimeout(1200);

    const chosen = await page.locator("form#partner-form").innerText().catch(() => "");
    const hiddenId = await page
      .locator('input[name="logoId"]')
      .inputValue()
      .catch(() => "");
    if (hiddenId === assetId) ok(`the picker returned the correct Django id (${assetId.slice(0, 8)}…)`);
    else fail(`the picker set logoId="${hiddenId}", expected "${assetId}"`);
    if (chosen || hiddenId) ok("the picker closed with a selection");
  } else {
    fail("no media picker found on the partner form");
  }

  /* ── 11. Dashboard counter reflects Django ───────────────────────────── */
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  const djangoCount = last(django(`
from apps.media_library.models import MediaAsset
print(MediaAsset.objects.count())
`));
  const shown = await page.evaluate(() =>
    [...document.querySelectorAll(".a-num")].map((el) => el.textContent.trim()),
  );
  if (shown.includes(djangoCount)) ok(`the dashboard media count matches Django (${djangoCount})`);
  else fail(`dashboard numbers ${JSON.stringify(shown)} do not include media=${djangoCount}`);
} finally {
  cleanup();
  fs.rmSync(tmp, { recursive: true, force: true });
  ok("throwaway assets, partner and account removed");
  await browser.close();
}

console.log(notes.join("\n"));
console.log(
  problems.length
    ? `\n${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "\nMEDIA E2E OK — upload persists, search/filter are backend-backed, metadata saves, usage is real, referenced assets cannot be deleted, and the picker returns Django ids.",
);
process.exit(problems.length ? 1 : 0);
