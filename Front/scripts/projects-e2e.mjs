/**
 * Projects admin E2E (Phase 6).
 * ─────────────────────────────────────────────────────────────────────────
 * What is different here from Services, and therefore what this walk is for:
 *
 *   · optional numbers  — an empty "maydon" must reach Django as null, not 0.
 *     `area_sqm` has a minimum of 1, so a 0 would come back as a validation
 *     error on a field the editor deliberately left blank.
 *   · the cover         — one per project, enforced by a database constraint.
 *     Marking a second must move it, not fail.
 *
 *   BASE=http://localhost:3000 node scripts/projects-e2e.mjs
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

const EMAIL = "projects-e2e@cleanmaster.local";
const PASSWORD = "Projects-E2E-9q3!v";
const STAMP = Date.now().toString().slice(-6);
const TITLE = `E2E loyiha ${STAMP}`;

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

const cleanup = () =>
  django(`
from apps.projects.models import Project
from apps.media_library.models import MediaAsset
from apps.accounts.models import User
Project.all_objects.filter(title_uz__contains="${STAMP}").hard_delete()
MediaAsset.all_objects.filter(original_filename__startswith="e2e-prj-").hard_delete()
User.objects.filter(email="${EMAIL}").delete()
print("cleaned")
`);

cleanup();
django(`
from apps.accounts.models import User
u = User.objects.create_user(email="${EMAIL}", full_name="Projects E2E", password="${PASSWORD}")
u.role = "super_admin"; u.is_active = True; u.save()
print("ready")
`);
django(`
from tests.factories import make_media
make_media(name="e2e-prj-bir.png", size=56)
make_media(name="e2e-prj-ikki.png", size=60)
print("images")
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();

const field = (legend, locale) =>
  page.locator("fieldset", { hasText: legend }).first().locator("input, textarea").nth(locale);

/** Attach one library image to the gallery through the picker. */
const attach = async (needle) => {
  await page.locator('button:has-text("Rasm biriktirish")').click();
  await page.waitForTimeout(1200);
  await page.fill('[role="dialog"] input[type="search"]', needle);
  await page.waitForTimeout(1800);
  await page.locator('[role="dialog"] button').filter({ hasText: needle }).first().click();
  await page.waitForTimeout(400);
  await page.locator('[role="dialog"] button:has-text("Tanlash")').last().click();
  await page.waitForTimeout(2400);
};

try {
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle", timeout: 90000 });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 25000 });
  await page.waitForTimeout(1200);
  ok("signed in");

  await page.goto(`${BASE}/admin/projects`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  if ((await page.locator('#admin-sidebar a[href="/admin/projects"]').count()) === 1) {
    ok("the sidebar entry is a live link (no «tez orada»)");
  } else {
    fail("Loyihalar is not an active sidebar link");
  }

  /* ── 1. Create with the numbers left blank ───────────────────────────── */
  await page.locator('a:has-text("Loyiha qo\'shish")').first().click();
  await page.waitForURL(/\/admin\/projects\/new/, { timeout: 15000 });
  await page.waitForTimeout(1200);

  await field("Sarlavha", 0).fill(TITLE);
  await field("Sarlavha", 1).fill(`RU loyiha ${STAMP}`);
  await field("Manzil", 0).fill("Toshkent");
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForURL((u) => /\/admin\/projects\/[0-9a-f-]{8,}/.test(u.pathname), {
    timeout: 20000,
  });
  await page.waitForTimeout(1800);

  const created = last(django(`
from apps.projects.models import Project
p = Project.objects.filter(title_uz="${TITLE}").first()
print((p.slug + "|" + str(p.area_sqm) + "|" + str(p.team_size) + "|" + str(p.project_date)) if p else "MISSING")
`));
  if (created.endsWith("|None|None|None") && created.startsWith("e2e-loyiha-")) {
    ok(`created; the blank numbers reached Django as null (${created})`);
  } else {
    fail(`unexpected create result (${created})`);
  }

  /* ── 2. Filling them in, and a date ──────────────────────────────────── */
  await page.locator('label:has-text("Maydon") input[type="number"]').fill("2400");
  await page.locator('label:has-text("Jamoa") input[type="number"]').fill("12");
  await page.locator('input[type="date"]').fill("2026-03-14");
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);

  const numbers = last(django(`
from apps.projects.models import Project
p = Project.objects.get(title_uz="${TITLE}")
print(str(p.area_sqm) + "|" + str(p.team_size) + "|" + str(p.project_date))
`));
  if (numbers === "2400|12|2026-03-14") ok(`the measured facts saved (${numbers})`);
  else fail(`numbers did not persist (${numbers})`);

  /* …and clearing one returns it to null rather than 0. */
  await page.locator('label:has-text("Jamoa") input[type="number"]').fill("");
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);

  const cleared = last(django(`
from apps.projects.models import Project
print(str(Project.objects.get(title_uz="${TITLE}").team_size))
`));
  if (cleared === "None") ok("clearing a number stores null, not 0");
  else fail(`a cleared number became "${cleared}"`);

  /* ── 3. The gallery, and the single cover ────────────────────────────── */
  await attach("e2e-prj-bir");
  await attach("e2e-prj-ikki");

  const attached = last(django(`
from apps.projects.models import Project
print(Project.objects.get(title_uz="${TITLE}").media.count())
`));
  if (attached === "2") ok("both gallery images attached");
  else fail(`gallery has ${attached} image(s), expected 2`);

  await page.locator('button:has-text("Muqova")').first().click();
  await page.waitForTimeout(2200);
  await page.locator('button:has-text("Muqova")').first().click();
  await page.waitForTimeout(2200);

  const covers = last(django(`
from apps.projects.models import Project
p = Project.objects.get(title_uz="${TITLE}")
print(str(p.media.filter(is_cover=True).count()))
`));
  if (covers === "1") ok("marking a second cover moved it — exactly one remains");
  else fail(`the project has ${covers} covers`);

  /* ── 4. Publish and check the public queryset ────────────────────────── */
  await page.locator('button:has-text("Nashr qilish")').first().click();
  await page.waitForTimeout(2600);

  const live = last(django(`
from apps.projects.models import Project
p = Project.objects.get(title_uz="${TITLE}")
print(p.status + "|" + str(Project.objects.live().filter(pk=p.pk).count()))
`));
  if (live === "published|1") ok("publishing reached Django and the public queryset");
  else fail(`publish did not take effect (${live})`);

  /* ── 5. Detaching an image removes the join row, not the file ────────── */
  const assetsBefore = last(django(`
from apps.media_library.models import MediaAsset
print(MediaAsset.objects.filter(original_filename__startswith="e2e-prj-").count())
`));
  await page.locator('button[aria-label="Ajratish"]').first().click();
  await page.waitForTimeout(2400);

  const after = last(django(`
from apps.projects.models import Project
from apps.media_library.models import MediaAsset
p = Project.objects.get(title_uz="${TITLE}")
print(str(p.media.count()) + "|" + str(MediaAsset.objects.filter(original_filename__startswith="e2e-prj-").count()))
`));
  if (after === `1|${assetsBefore}`) ok("detaching removed the membership and kept the file");
  else fail(`detach left the wrong state (${after}, assets were ${assetsBefore})`);
} catch (cause) {
  fail(`the walk stopped early: ${String(cause).split("\n")[0]}`);
} finally {
  cleanup();
  ok("throwaway project, images and account removed");
  await browser.close();
}

console.log(`\n${notes.length} check(s) passed, ${problems.length} failed.`);
console.log(
  problems.length
    ? `${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "PROJECTS E2E OK — blank numbers stay null, the gallery and its single cover are backed by Django, and detaching an image keeps the file.",
);
process.exit(problems.length ? 1 : 0);
