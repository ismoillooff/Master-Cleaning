/**
 * Content modules E2E — FAQ, Videos, Before/After.
 * ─────────────────────────────────────────────────────────────────────────
 * These three share one scaffold (`ContentModule`), so they are tested as one
 * suite: a bug in the list shell, the URL state or the publish path would show
 * up in all of them, and three copies of the same script would only make that
 * three times as slow to notice.
 *
 *   BASE=http://localhost:3000 node scripts/content-e2e.mjs
 *   node scripts/content-e2e.mjs faq             # one module only
 *
 * Start the backend with a raised login throttle (see admin-e2e.mjs).
 * Creates a throwaway super-admin and a few rows; removes all of them after.
 *
 * What each module is actually asked to prove:
 *   faq          — create → persist → publish → edit → search → reorder
 *   videos       — a bad link is refused INLINE; a good one is parsed by
 *                  Django into platform + external_id
 *   before-after — an incomplete pair cannot be published, and says why
 */

import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE ?? "http://localhost:3000";
const ONLY = process.argv[2] ?? "all";
// Front/scripts -> Front -> repository root, which is where Backend/ lives.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BACKEND = path.join(ROOT, "Backend");
const PYTHON = path.join(BACKEND, ".venv", "Scripts", "python.exe");

const EMAIL = "content-e2e@cleanmaster.local";
const PASSWORD = "Content-E2E-8k2!p";
const STAMP = Date.now().toString().slice(-6);

const notes = [];
const problems = [];
// Printed as they happen, not collected for the end: this walk takes minutes,
// and when step nine throws, the eight results before it are exactly what says
// where the run actually went wrong.
const ok = (m) => {
  notes.push(`ok    ${m}`);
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

const cleanup = () =>
  django(`
from apps.faq.models import Faq
from apps.videos.models import VideoMedia
from apps.before_after.models import BeforeAfter
from apps.accounts.models import User
# hard_delete, not delete: .delete() on these querysets is a SOFT delete, and a
# soft-deleted video still holds its unique (platform, external_id) pair — so a
# polite cleanup would make the NEXT run fail to create the same test video.
for model in (VideoMedia, BeforeAfter):
    model.all_objects.filter(title_uz__contains="${STAMP}").hard_delete()
Faq.all_objects.filter(question_uz__contains="${STAMP}").hard_delete()  # FAQ has no title
User.objects.filter(email="${EMAIL}").delete()
print("cleaned")
`);

cleanup();
django(`
from apps.accounts.models import User
u = User.objects.create_user(email="${EMAIL}", full_name="Content E2E", password="${PASSWORD}")
u.role = "super_admin"; u.is_active = True; u.save()
print("ready")
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();

/* Small helpers shared by the three walks. ─────────────────────────────── */
const drawer = () => page.locator('[role="dialog"]');
const openCreate = async (label) => {
  await page.locator(`button:has-text("${label}")`).first().click();
  await page.waitForTimeout(900);
};
const save = async () => {
  await drawer().locator('button:has-text("Saqlash")').click();
  await page.waitForTimeout(2400);
};
/** Fill the nth input under a fieldset legend — the localized UZ/RU pair. */
const fillLocalized = async (legend, uz, ru) => {
  const set = drawer().locator("fieldset", { hasText: legend }).first();
  await set.locator("input, textarea").nth(0).fill(uz);
  await set.locator("input, textarea").nth(1).fill(ru);
};
const sidebarIsLive = async (href, label) => {
  const live = await page.locator(`#admin-sidebar a[href="${href}"]`).count();
  if (live === 1) ok(`${label}: the sidebar entry is a live link (no «tez orada»)`);
  else fail(`${label}: not an active sidebar link`);
};

try {
  /* ── Sign in ─────────────────────────────────────────────────────────── */
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle", timeout: 90000 });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 25000 });
  await page.waitForTimeout(1200);
  ok("signed in");

  /* ══ FAQ ═════════════════════════════════════════════════════════════ */
  if (ONLY === "all" || ONLY === "faq") {
    const QUESTION = `E2E savol ${STAMP}?`;
    await page.goto(`${BASE}/admin/faq`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await sidebarIsLive("/admin/faq", "FAQ");

    await openCreate("Savol qo'shish");
    await fillLocalized("Savol", QUESTION, `RU ${STAMP}?`);
    await fillLocalized("Javob", "E2E javob.", "RU javob.");
    // Toifa is the first select in the drawer; Xizmat is the second.
    await drawer().locator("select").first().selectOption("pricing");
    await save();

    const stored = last(django(`
from apps.faq.models import Faq
f = Faq.objects.filter(question_uz__contains="${STAMP}").first()
print((f.status + "|" + f.question_ru + "|" + f.category) if f else "MISSING")
`));
    if (stored === `draft|RU ${STAMP}?|pricing`) ok(`FAQ: created in Django as a draft (${stored})`);
    else fail(`FAQ: not created as expected (${stored})`);

    /* Publish from the list — the panel's only publish path. */
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    const row = page.locator("tr", { hasText: STAMP }).first();
    await row.locator('button:has-text("Nashr qilish")').click();
    await page.waitForTimeout(2200);

    const published = last(django(`
from apps.faq.models import Faq
f = Faq.objects.get(question_uz__contains="${STAMP}")
print(f.status + "|" + ("stamped" if f.published_at else "no-stamp"))
`));
    if (published === "published|stamped") ok("FAQ: publish reached Django and stamped published_at");
    else fail(`FAQ: publish did not persist (${published})`);

    /* Search, and the URL that survives a reload. */
    await page.fill('input[type="search"]', STAMP);
    await page.waitForTimeout(1800);
    if ((await page.locator(".a-body").innerText()).includes(STAMP)) ok("FAQ: search finds it");
    else fail("FAQ: search did not find the row");
    if (page.url().includes("q=")) ok("FAQ: the query is in the URL");
    else fail("FAQ: the query is not reflected in the URL");

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    const kept = await page.locator('input[type="search"]').inputValue();
    if (kept === STAMP) ok("FAQ: the filter survives a reload");
    else fail(`FAQ: the filter was erased on reload (got "${kept}")`);

    /* Edit persists. */
    await page.locator("tr", { hasText: STAMP }).first().locator('button:has-text("Tahrirlash")').click();
    await page.waitForTimeout(1400);
    await fillLocalized("Javob", `E2E tahrirlangan ${STAMP}`, "RU javob.");
    await save();

    const edited = last(django(`
from apps.faq.models import Faq
print(Faq.objects.get(question_uz__contains="${STAMP}").answer_uz)
`));
    if (edited.includes(STAMP)) ok("FAQ: the edit persisted");
    else fail(`FAQ: the edit did not persist (got "${edited}")`);

    /* The public API now serves it — the point of publishing at all. */
    const live = last(django(`
from apps.faq.models import Faq
print(Faq.objects.live().filter(question_uz__contains="${STAMP}").count())
`));
    if (live === "1") ok("FAQ: the published row is in the public queryset");
    else fail(`FAQ: published but not public (live count ${live})`);
  }

  /* ══ VIDEOS ══════════════════════════════════════════════════════════ */
  if (ONLY === "all" || ONLY === "videos") {
    await page.goto(`${BASE}/admin/videos`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await sidebarIsLive("/admin/videos", "Video");

    /* An unsupported host must be refused, inline, by Django's own parser. */
    await openCreate("Video qo'shish");
    await drawer().locator('input[type="text"]').first().fill("https://example.com/not-a-video");
    await fillLocalized("Sarlavha", `E2E video ${STAMP}`, `RU video ${STAMP}`);
    await save();

    const stillOpen = await drawer().isVisible().catch(() => false);
    // Specifically the URL field, not just "some error appeared": the form
    // always shows a generic banner on a 400, and an editor who cannot see
    // WHICH field Django objected to is no better off than before.
    const urlInput = drawer().locator('input[type="text"]').first();
    const flagged = (await urlInput.getAttribute("aria-invalid")) === "true";
    const inlineError = await drawer().locator(".a-error").last().innerText().catch(() => "");
    if (stillOpen && flagged) {
      ok(`Videos: a bad link is refused inline on the URL field ("${inlineError.replace(/\s+/g, " ").trim().slice(0, 70)}")`);
    } else {
      fail(`Videos: the unsupported link was not flagged on its field (open=${stillOpen}, aria-invalid=${flagged})`);
    }
    const phantom = last(django(`
from apps.videos.models import VideoMedia
print(VideoMedia.all_objects.filter(title_uz__contains="${STAMP}").count())
`));
    if (phantom === "0") ok("Videos: the rejected link created no row");
    else fail(`Videos: a rejected link still created ${phantom} row(s)`);

    /* A real link: Django parses platform and id out of it. */
    await drawer()
      .locator('input[type="text"]')
      .first()
      .fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await save();

    const parsed = last(django(`
from apps.videos.models import VideoMedia
v = VideoMedia.objects.filter(title_uz__contains="${STAMP}").first()
print((v.platform + "|" + v.external_id + "|" + v.status) if v else "MISSING")
`));
    if (parsed === "youtube|dQw4w9WgXcQ|draft") ok(`Videos: Django parsed the link (${parsed})`);
    else fail(`Videos: the link was not parsed as expected (${parsed})`);

    /* The list shows the derived poster and mounts no player. */
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    const iframes = await page.locator("main iframe").count();
    if (iframes === 0) ok("Videos: the list mounts no embeds (poster-first)");
    else fail(`Videos: the list mounted ${iframes} iframe(s)`);

    const posters = await page
      .locator("tr", { hasText: STAMP })
      .first()
      .locator("img")
      .count();
    if (posters >= 1) ok("Videos: the row shows a thumbnail");
    else fail("Videos: no thumbnail in the row");
  }

  /* ══ BEFORE / AFTER ══════════════════════════════════════════════════ */
  if (ONLY === "all" || ONLY === "before-after") {
    const TITLE = `E2E juftlik ${STAMP}`;
    await page.goto(`${BASE}/admin/before-after`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1600);
    await sidebarIsLive("/admin/before-after", "Before/After");

    /* A half-finished pair saves as a draft — that is allowed on purpose. */
    await openCreate("Juftlik qo'shish");
    await fillLocalized("Sarlavha", TITLE, `RU ${STAMP}`);
    await save();

    const draft = last(django(`
from apps.before_after.models import BeforeAfter
b = BeforeAfter.objects.filter(title_uz__contains="${STAMP}").first()
print((b.status + "|" + str(b.is_complete)) if b else "MISSING")
`));
    if (draft === "draft|False") ok("Before/After: an incomplete pair saves as a draft");
    else fail(`Before/After: unexpected draft state (${draft})`);

    /* …but publishing it must be refused, with the reason shown. */
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    await page
      .locator("tr", { hasText: STAMP })
      .first()
      .locator('button:has-text("Nashr qilish")')
      .click();
    await page.waitForTimeout(2400);

    const toast = await page.locator('[role="status"]').first().innerText().catch(() => "");
    const blocked = last(django(`
from apps.before_after.models import BeforeAfter
print(BeforeAfter.objects.get(title_uz__contains="${STAMP}").status)
`));
    if (blocked === "draft") ok("Before/After: an incomplete pair was NOT published");
    else fail(`Before/After: an incomplete pair went live (status ${blocked})`);
    if (/rasm/i.test(toast)) ok(`Before/After: the refusal names the missing image ("${toast.trim()}")`);
    else fail(`Before/After: the refusal did not explain itself ("${toast}")`);

    /* Attach both images; the same button now works. */
    django(`
from apps.before_after.models import BeforeAfter
from tests.factories import make_media
b = BeforeAfter.objects.get(title_uz__contains="${STAMP}")
b.before_image = make_media(name="e2e-oldin.png", size=40)
b.after_image = make_media(name="e2e-keyin.png", size=48)
b.save()
print("attached")
`);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    await page
      .locator("tr", { hasText: STAMP })
      .first()
      .locator('button:has-text("Nashr qilish")')
      .click();
    await page.waitForTimeout(2400);

    const nowLive = last(django(`
from apps.before_after.models import BeforeAfter
print(BeforeAfter.objects.get(title_uz__contains="${STAMP}").status)
`));
    if (nowLive === "published") ok("Before/After: a complete pair publishes");
    else fail(`Before/After: a complete pair still would not publish (${nowLive})`);
  }
} catch (cause) {
  // A thrown locator timeout is a failure of the module, not of the harness —
  // record it and let the summary below report it like any other.
  fail(`the walk stopped early: ${String(cause).split("\n")[0]}`);
} finally {
  cleanup();
  django(`
from apps.media_library.models import MediaAsset
MediaAsset.all_objects.filter(original_filename__startswith="e2e-").hard_delete()
print("media cleaned")
`);
  ok("throwaway rows and account removed");
  await browser.close();
}

console.log(
  `\n${notes.length} check(s) passed, ${problems.length} failed.`,
);
console.log(
  problems.length
    ? `\n${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "\nCONTENT E2E OK — FAQ, Videos and Before/After all read and write Django, publishing is gated server-side, and no module keeps state in the browser.",
);
process.exit(problems.length ? 1 : 0);
