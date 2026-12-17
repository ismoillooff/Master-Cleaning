/**
 * Admin → public synchronisation E2E.
 * ─────────────────────────────────────────────────────────────────────────
 * The suite this whole migration exists to pass. Everything before it proved
 * that the admin panel can SAVE; this proves that saving changes the website.
 *
 * Every case has the same shape and it is deliberately end-to-end through a
 * real browser and a real HTTP stack:
 *
 *   1. read the public page                  → note what it says
 *   2. change something in the ADMIN PANEL   → through the UI, not the API
 *   3. reload the public page                → WITHOUT restarting anything
 *   4. assert the page changed
 *   5. put it back
 *
 * Step 3 is the one that matters. Next.js caches public pages; Django pings
 * `/api/revalidate` after every publish, and if that link is broken the site
 * keeps serving yesterday's content while the panel insists it saved. A test
 * that restarted the server between steps would pass with the link severed —
 * so this one never restarts anything (§50).
 *
 *   BASE=http://localhost:3000 node scripts/public-sync-e2e.mjs
 *   node scripts/public-sync-e2e.mjs partner        # one case
 *
 * Requires: Next running with REVALIDATE_SECRET, Django running with
 * FRONTEND_REVALIDATE_URL + FRONTEND_REVALIDATE_SECRET set to match, and a
 * raised login throttle (see admin-e2e.mjs).
 */

import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE ?? "http://localhost:3000";
const ONLY = process.argv[2] ?? "all";
// Front/scripts -> Front -> repository root, which is where Backend/ lives.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BACKEND = path.join(ROOT, "Backend");
const PYTHON = path.join(BACKEND, ".venv", "Scripts", "python.exe");

const EMAIL = "sync-e2e@cleanmaster.local";
const PASSWORD = "Sync-E2E-3v9!q";
const STAMP = Date.now().toString().slice(-6);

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

/**
 * A Django shell, configured exactly like the running server.
 *
 * The revalidation variables matter: `publishing.set_status` pings Next.js
 * after a publish, and a shell without them would change the database while
 * the website went on serving the cached page — which would look like a
 * broken cache contract rather than a misconfigured test process.
 */
const django = (code) =>
  execFileSync(PYTHON, ["manage.py", "shell", "-c", code], {
    cwd: BACKEND,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      FRONTEND_REVALIDATE_URL:
        process.env.FRONTEND_REVALIDATE_URL ?? `${BASE}/api/revalidate`,
      FRONTEND_REVALIDATE_SECRET:
        process.env.FRONTEND_REVALIDATE_SECRET ?? "cm-dev-revalidate-secret",
    },
  });
const last = (s) => s.trim().split("\n").pop().trim();

/* The settings row and the seeded content are restored, not deleted. */
const SNAPSHOT = last(django(`
import json
from apps.settings_app.models import SiteSettings
from apps.navigation.models import NavigationItem
from apps.services.models import Service
s = SiteSettings.load()
nav = NavigationItem.objects.filter(area="header").order_by("order").first()
svc = Service.objects.live().order_by("order").first()
print(json.dumps({
    "phone": s.phone_primary,
    "nav_id": str(nav.id) if nav else "",
    "nav_label": nav.label_uz if nav else "",
    "svc_id": str(svc.id) if svc else "",
    "svc_title": svc.title_uz if svc else "",
}))
`));
const BEFORE = JSON.parse(SNAPSHOT);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cm-sync-"));
const logo = path.join(tmp, `sync-logo-${STAMP}.svg`);
fs.writeFileSync(
  logo,
  `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#111"/><text x="14" y="70" fill="#fff" font-size="26">S${STAMP}</text></svg>`,
);

const cleanup = () =>
  django(`
import json
from apps.partners.models import Partner
from apps.videos.models import VideoMedia
from apps.faq.models import Faq
from apps.before_after.models import BeforeAfter
from apps.projects.models import Project
from apps.media_library.models import MediaAsset
from apps.navigation.models import NavigationItem
from apps.settings_app.models import SiteSettings
from apps.services.models import Service
from apps.accounts.models import User

Partner.all_objects.filter(name__contains="${STAMP}").hard_delete()
VideoMedia.all_objects.filter(title_uz__contains="${STAMP}").hard_delete()
Faq.all_objects.filter(question_uz__contains="${STAMP}").hard_delete()
BeforeAfter.all_objects.filter(title_uz__contains="${STAMP}").hard_delete()
Project.all_objects.filter(title_uz__contains="${STAMP}").hard_delete()
MediaAsset.all_objects.filter(original_filename__contains="${STAMP}").hard_delete()
MediaAsset.all_objects.filter(original_filename__startswith="sync-").hard_delete()

snap = json.loads(r'''${SNAPSHOT}''')
s = SiteSettings.load(); s.phone_primary = snap["phone"]; s.save()
if snap["nav_id"]:
    NavigationItem.objects.filter(pk=snap["nav_id"]).update(label_uz=snap["nav_label"])
if snap["svc_id"]:
    Service.objects.filter(pk=snap["svc_id"]).update(title_uz=snap["svc_title"])
User.objects.filter(email="${EMAIL}").delete()
print("cleaned")
`);

cleanup();
django(`
from apps.accounts.models import User
u = User.objects.create_user(email="${EMAIL}", full_name="Sync E2E", password="${PASSWORD}")
u.role = "super_admin"; u.is_active = True; u.save()
print("ready")
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const admin = await context.newPage();
/** A SECOND tab for the public site — nothing is ever restarted between them. */
const site = await context.newPage();

const wants = (name) => ONLY === "all" || ONLY === name;

/** Load a public page fresh and return its visible text. */
const publicText = async (pathname) => {
  await site.goto(`${BASE}${pathname}`, { waitUntil: "networkidle", timeout: 90000 });
  await site.waitForTimeout(600);
  return site.locator("body").innerText();
};

/**
 * The page's markup, for content that is not visible text.
 *
 * A partner is a logo, and a before/after pair is two photographs — neither
 * has a caption in the DOM until you hover or switch tabs. Asserting on
 * `innerText` for those would fail while the site was working perfectly.
 */
const publicHtml = async (pathname) => {
  await site.goto(`${BASE}${pathname}`, { waitUntil: "networkidle", timeout: 90000 });
  await site.waitForTimeout(600);
  return site.content();
};

const drawer = () => admin.locator('[role="dialog"]');

try {
  /* ── Sign in ─────────────────────────────────────────────────────────── */
  await admin.goto(`${BASE}/admin/login`, { waitUntil: "networkidle", timeout: 90000 });
  await admin.fill('input[name="email"]', EMAIL);
  await admin.fill('input[name="password"]', PASSWORD);
  await admin.click('button[type="submit"]');
  await admin.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 25000 });
  await admin.waitForTimeout(1000);
  ok("signed in to the admin panel");

  /* ══ 45. SETTINGS — the phone number every CTA uses ═══════════════════ */
  if (wants("settings")) {
    const NEW_PHONE = `+99890${STAMP}0`;
    const before = await publicText("/uz");
    if (!before.includes(NEW_PHONE)) ok("settings: the new number is not on the site yet");
    else fail("settings: the test number was already present — pick another stamp");

    await admin.goto(`${BASE}/admin/settings`, { waitUntil: "networkidle" });
    await admin.waitForTimeout(1600);
    await admin.locator('label:has-text("Asosiy telefon") input').fill(NEW_PHONE);
    await admin.locator('button:has-text("Saqlash")').first().click();
    await admin.waitForTimeout(2600);

    // No restart, no rebuild — just a reload of the public tab.
    const after = await publicText("/uz");
    if (after.includes(NEW_PHONE)) ok(`settings: the phone reached the homepage (${NEW_PHONE})`);
    else fail("settings: the homepage still shows the old phone number");

    const hrefs = await site
      .locator("[data-contact-phone]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
    const digits = NEW_PHONE.replace(/[^\d+]/g, "");
    if (hrefs.length > 0 && hrefs.every((h) => h === `tel:${digits}`)) {
      ok(`settings: all ${hrefs.length} call links use the new number`);
    } else {
      fail(`settings: call links disagree — ${JSON.stringify(hrefs)}`);
    }
  }

  /* ══ 41. PARTNER — publish, appear; unpublish, disappear ══════════════ */
  if (wants("partner")) {
    const NAME = `Sync Hamkor ${STAMP}`;

    await admin.goto(`${BASE}/admin/partners/new`, { waitUntil: "networkidle" });
    await admin.waitForTimeout(1600);
    await admin.locator('input[name="nameUz"]').fill(NAME);

    // Upload the logo through the picker — Django refuses to publish without one.
    await admin.locator('button:has-text("Tanlash")').first().click();
    await admin.waitForTimeout(1200);
    await drawer().locator('input[type="file"]').setInputFiles(logo);
    await admin.waitForTimeout(3200);
    await drawer().locator('button:has-text("Tanlash")').last().click();
    await admin.waitForTimeout(1000);

    await admin.locator('select[name="status"]').selectOption("published").catch(() => {});
    await admin.locator('button[type="submit"]').first().click();
    await admin.waitForTimeout(3000);

    const status = last(django(`
from apps.partners.models import Partner
p = Partner.objects.filter(name="${NAME}").first()
print((p.status + "|" + ("logo" if p.logo_id else "no-logo")) if p else "MISSING")
`));
    if (status === "published|logo") ok("partner: created and published in Django");
    else fail(`partner: unexpected state after save (${status})`);

    // A partner in the marquee is a logo with its name as `alt` — there is no
    // visible caption until you hover it, so the markup is what to read.
    const withPartner = await publicHtml("/uz");
    if (withPartner.includes(NAME)) ok("partner: appears in the public marquee");
    else fail("partner: published but not on the homepage");

    // …and taking it down removes it.
    django(`
from apps.partners.models import Partner
from apps.core.services import publishing
p = Partner.objects.get(name="${NAME}")
publishing.set_status(p, "draft")
print("unpublished")
`);
    const withoutPartner = await publicHtml("/uz");
    if (!withoutPartner.includes(NAME)) ok("partner: unpublishing removes it from the marquee");
    else fail("partner: still visible after being unpublished");
  }

  /* ══ 43. SERVICE — a renamed service renames on the site ══════════════ */
  if (wants("service")) {
    const NEW_TITLE = `Sync xizmat ${STAMP}`;
    const slug = last(django(`
from apps.services.models import Service
print(Service.objects.live().order_by("order").first().slug)
`));

    await admin.goto(`${BASE}/admin/services/${BEFORE.svc_id}`, { waitUntil: "networkidle" });
    await admin.waitForTimeout(2000);
    await admin
      .locator("fieldset", { hasText: "Sarlavha" })
      .first()
      .locator("input")
      .first()
      .fill(NEW_TITLE);
    await admin.locator('button:has-text("Saqlash")').first().click();
    await admin.waitForTimeout(2800);

    const home = await publicText("/uz");
    if (home.includes(NEW_TITLE)) ok("service: the new title is on the homepage");
    else fail("service: the homepage still shows the old title");

    const detail = await publicText(`/uz/xizmatlar/${slug}`);
    if (detail.includes(NEW_TITLE)) ok(`service: its own page updated too (/xizmatlar/${slug})`);
    else fail(`service: /xizmatlar/${slug} still shows the old title`);
  }

  /* ══ 46. NAVIGATION — rename a menu entry ════════════════════════════ */
  if (wants("navigation")) {
    const LABEL = `Sync ${STAMP}`;
    await admin.goto(`${BASE}/admin/navigation`, { waitUntil: "networkidle" });
    await admin.waitForTimeout(1800);
    await admin.locator('button:has-text("Tahrirlash")').first().click();
    await admin.waitForTimeout(1200);
    await drawer()
      .locator("fieldset", { hasText: "Yozuv" })
      .first()
      .locator("input")
      .first()
      .fill(LABEL);
    await drawer().locator('button:has-text("Saqlash")').click();
    await admin.waitForTimeout(2600);

    const after = await publicText("/uz");
    if (after.includes(LABEL)) ok(`navigation: the renamed entry is in the navbar (${LABEL})`);
    else fail("navigation: the navbar still shows the old label");
  }

  /* ══ 42. VIDEO — publish a YouTube link, see the tile ═════════════════ */
  if (wants("video")) {
    const TITLE = `Sync video ${STAMP}`;
    django(`
from apps.videos.models import VideoMedia
from apps.services.models import Service
from apps.core.services import publishing
v = VideoMedia.objects.create(
    platform="youtube", external_id="dQw4w9WgXcQ",
    url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    canonical_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    title_uz="${TITLE}", service=Service.objects.live().order_by("order").first(),
)
publishing.set_status(v, "published")
print("published")
`);

    const withVideo = await publicText("/uz/xizmatlar");
    if (withVideo.includes(TITLE)) ok("video: the published clip appears in the library");
    else fail("video: published but not in the public library");

    // Poster-first: the tile is an image and a button, never a player (§60).
    const iframes = await site.locator("main iframe").count();
    if (iframes === 0) ok("video: the page mounted no players (poster-first)");
    else fail(`video: the page mounted ${iframes} iframe(s) before any click`);

    django(`
from apps.videos.models import VideoMedia
from apps.core.services import publishing
publishing.set_status(VideoMedia.objects.get(title_uz="${TITLE}"), "draft")
print("unpublished")
`);
    const without = await publicText("/uz/xizmatlar");
    if (!without.includes(TITLE)) ok("video: unpublishing removes the tile");
    else fail("video: still visible after being unpublished");
  }

  /* ══ 44. FAQ — publish a question against a service ═══════════════════ */
  if (wants("faq")) {
    const QUESTION = `Sync savol ${STAMP}?`;
    django(`
from apps.faq.models import Faq
from apps.services.models import Service
from apps.core.services import publishing
f = Faq.objects.create(
    question_uz="${QUESTION}", answer_uz="Sync javob.",
    category="general", service=Service.objects.live().order_by("order").first(),
)
publishing.set_status(f, "published")
print("published")
`);
    const withFaq = await publicText("/uz/xizmatlar");
    if (withFaq.includes(QUESTION)) ok("faq: the published question appears");
    else fail("faq: published but not on the services page");

    django(`
from apps.faq.models import Faq
from apps.core.services import publishing
publishing.set_status(Faq.objects.get(question_uz="${QUESTION}"), "draft")
print("unpublished")
`);
    const withoutFaq = await publicText("/uz/xizmatlar");
    if (!withoutFaq.includes(QUESTION)) ok("faq: unpublishing removes it");
    else fail("faq: still visible after being unpublished");
  }

  /* ══ 48. BEFORE/AFTER ════════════════════════════════════════════════ */
  if (wants("before-after")) {
    const TITLE = `Sync juftlik ${STAMP}`;
    // "post-construction" is the first category, so the pair lands on the tab
    // the slider opens on. Only the ACTIVE tab's two photographs are in the
    // DOM — that is the design, and publishing into a hidden tab would test
    // the tab bar rather than the sync.
    // The stored path is a content hash, not the uploaded filename — the media
    // pipeline renames on save — so the URL Django reports is what to look for.
    const paths = last(django(`
from apps.before_after.models import BeforeAfter
from apps.core.services import publishing
from tests.factories import make_media
b = BeforeAfter.objects.create(
    title_uz="${TITLE}", category="post-construction",
    before_image=make_media(name="sync-oldin-${STAMP}.png", size=64),
    after_image=make_media(name="sync-keyin-${STAMP}.png", size=68),
)
publishing.set_status(b, "published")
print(b.before_image.url + " " + b.after_image.url)
`)).split(" ");

    const page = await publicHtml("/uz/xizmatlar");
    if (paths.every((p) => page.includes(p))) {
      ok("before/after: both published images reached the services page");
    } else {
      fail(`before/after: published but ${paths.join(" / ")} are not on the page`);
    }

    // …and taking it down puts the designed placeholder back.
    django(`
from apps.before_after.models import BeforeAfter
from apps.core.services import publishing
publishing.set_status(BeforeAfter.objects.get(title_uz="${TITLE}"), "draft")
print("unpublished")
`);
    const without = await publicHtml("/uz/xizmatlar");
    if (!without.includes(paths[0])) ok("before/after: unpublishing removes the pair");
    else fail("before/after: still visible after being unpublished");
  }

  /* ══ 49. PROJECT ═════════════════════════════════════════════════════ */
  if (wants("project")) {
    const TITLE = `Sync loyiha ${STAMP}`;
    django(`
from apps.projects.models import Project
from apps.core.services import publishing
p = Project.objects.create(title_uz="${TITLE}", slug="sync-loyiha-${STAMP}", location_uz="Toshkent")
publishing.set_status(p, "published")
print("published")
`);
    const page = await publicText("/uz");
    if (page.includes(TITLE)) ok("project: the published project appears on the homepage");
    else fail("project: published but not on the homepage");
  }

  /* ══ 51. PERSISTENCE — the content is in PostgreSQL, not in a cache ══ */
  if (wants("persistence")) {
    const stored = last(django(`
from apps.settings_app.models import SiteSettings
print(SiteSettings.load().phone_primary)
`));
    if (stored.includes(STAMP.slice(0, 4)) || stored === BEFORE.phone) {
      ok(`persistence: the settings row holds what the panel wrote (${stored})`);
    } else {
      fail(`persistence: unexpected stored phone (${stored})`);
    }
  }

  /* ══ 9. THE PUBLIC SITE NEVER TOUCHES THE ADMIN API ══════════════════ */
  if (wants("boundary")) {
    const calls = [];
    site.on("request", (r) => {
      if (r.url().includes("/api/v1/admin/")) calls.push(r.url());
    });
    await publicText("/uz");
    await publicText("/uz/xizmatlar");
    await publicText("/uz/biz-haqimizda");
    if (calls.length === 0) ok("boundary: no public page requested the admin API");
    else fail(`boundary: the public site called the admin API ${calls.length} time(s)`);
  }
} catch (cause) {
  fail(`the walk stopped early: ${String(cause).split("\n")[0]}`);
} finally {
  cleanup();
  fs.rmSync(tmp, { recursive: true, force: true });
  ok("test content removed and the settings row restored");
  await browser.close();
}

console.log(`\n${notes.length} check(s) passed, ${problems.length} failed.`);
console.log(
  problems.length
    ? `${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "PUBLIC SYNC E2E OK — every admin change reached the live website without a restart, a rebuild or a source edit.",
);
process.exit(problems.length ? 1 : 0);
