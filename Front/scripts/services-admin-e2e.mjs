/**
 * Services admin E2E (Phase 5).
 * ─────────────────────────────────────────────────────────────────────────
 * The first module that edits on a page rather than in a drawer, and the first
 * with three different save paths in one screen:
 *
 *   · the service itself      — one PATCH
 *   · inclusions              — nested INSIDE that PATCH, in a transaction
 *   · the gallery             — its own endpoint, saved on click
 *
 * A walk that only checked "the form saves" would miss the two that are easy
 * to get wrong, so each is verified in Django separately.
 *
 *   BASE=http://localhost:3000 node scripts/services-admin-e2e.mjs
 *
 * Start the backend with a raised login throttle (see admin-e2e.mjs).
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

const EMAIL = "services-e2e@cleanmaster.local";
const PASSWORD = "Services-E2E-4m7!z";
const STAMP = Date.now().toString().slice(-6);
const TITLE = `E2E xizmat ${STAMP}`;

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
from apps.services.models import Service, ObjectType
from apps.media_library.models import MediaAsset
from apps.accounts.models import User
Service.all_objects.filter(title_uz__contains="${STAMP}").hard_delete()
ObjectType.all_objects.filter(title_uz__contains="${STAMP}").hard_delete()
MediaAsset.all_objects.filter(original_filename__startswith="e2e-svc-").hard_delete()
User.objects.filter(email="${EMAIL}").delete()
print("cleaned")
`);

cleanup();
django(`
from apps.accounts.models import User
u = User.objects.create_user(email="${EMAIL}", full_name="Services E2E", password="${PASSWORD}")
u.role = "super_admin"; u.is_active = True; u.save()
print("ready")
`);
// One object type and one image, so the m2m and the gallery have something real
// to point at rather than the walk asserting on an empty list.
django(`
from apps.services.models import ObjectType
ObjectType.objects.create(title_uz="E2E obyekt ${STAMP}", status="published")
print("object type")
`);
django(`
from tests.factories import make_media
print(make_media(name="e2e-svc-galereya.png", size=52).id)
`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();

const field = (legend, locale) =>
  page.locator("fieldset", { hasText: legend }).first().locator("input, textarea").nth(locale);

try {
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle", timeout: 90000 });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 25000 });
  await page.waitForTimeout(1200);
  ok("signed in");

  /* ── 1. The list ─────────────────────────────────────────────────────── */
  await page.goto(`${BASE}/admin/services`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  if ((await page.locator('#admin-sidebar a[href="/admin/services"]').count()) === 1) {
    ok("the sidebar entry is a live link (no «tez orada»)");
  } else {
    fail("Xizmatlar is not an active sidebar link");
  }

  const seeded = last(django(`
from apps.services.models import Service
print(Service.objects.count())
`));
  const listed = await page.locator("table tbody tr").count();
  if (listed === Math.min(Number(seeded), 25)) ok(`the list shows Django's ${seeded} services`);
  else fail(`the list shows ${listed} rows, Django has ${seeded}`);

  /* ── 2. Create — Django derives the slug ─────────────────────────────── */
  await page.locator('a:has-text("Xizmat qo\'shish")').first().click();
  await page.waitForURL(/\/admin\/services\/new/, { timeout: 15000 });
  await page.waitForTimeout(1200);

  await field("Sarlavha", 0).fill(TITLE);
  await field("Sarlavha", 1).fill(`RU xizmat ${STAMP}`);
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForURL((u) => /\/admin\/services\/[0-9a-f-]{8,}/.test(u.pathname), {
    timeout: 20000,
  });
  await page.waitForTimeout(1800);

  const created = last(django(`
from apps.services.models import Service
s = Service.objects.filter(title_uz="${TITLE}").first()
print((s.slug + "|" + s.status + "|" + s.layout) if s else "MISSING")
`));
  if (created.startsWith("e2e-xizmat-") && created.endsWith("|draft|editorial")) {
    ok(`created; Django derived the slug (${created})`);
  } else {
    fail(`unexpected create result (${created})`);
  }

  /* ── 3. Inclusions ride along with the service PATCH ─────────────────── */
  // Addressed by their accessible names, not by position: the SEO panel below
  // holds inputs with the same placeholder, and it is a collapsed <details> —
  // so `.last()` finds a real element that can never be typed into.
  await page.locator('button:has-text("+ Qator")').click();
  await page.waitForTimeout(300);
  await page.locator('input[aria-label="1-qator, o\'zbekcha"]').fill(`Tarkib A ${STAMP}`);
  await page.locator('button:has-text("+ Qator")').click();
  await page.waitForTimeout(300);
  await page.locator('input[aria-label="2-qator, o\'zbekcha"]').fill(`Tarkib B ${STAMP}`);

  /* …as do the object types and the layout. */
  await page.locator(`text=E2E obyekt ${STAMP}`).click();
  await page
    .locator("label", { hasText: "Sahifa ko'rinishi" })
    .locator("select")
    .selectOption("stages");

  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);

  const nested = last(django(`
from apps.services.models import Service
s = Service.objects.get(title_uz="${TITLE}")
titles = ",".join(i.title_uz for i in s.inclusions.order_by("order"))
print(str(s.inclusions.count()) + "|" + titles + "|" + str(s.object_types.count()) + "|" + s.layout)
`));
  if (nested === `2|Tarkib A ${STAMP},Tarkib B ${STAMP}|1|stages`) {
    ok(`inclusions, object types and layout saved in one PATCH (${nested})`);
  } else {
    fail(`the nested write did not land as expected (${nested})`);
  }

  /* Reordering rewrites `order`, not just the on-screen positions. */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  await page.locator('button[aria-label="Pastga"]').first().click();
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);

  const reordered = last(django(`
from apps.services.models import Service
s = Service.objects.get(title_uz="${TITLE}")
print(",".join(i.title_uz for i in s.inclusions.order_by("order")))
`));
  if (reordered === `Tarkib B ${STAMP},Tarkib A ${STAMP}`) ok("reordering inclusions persisted");
  else fail(`inclusion order did not persist (${reordered})`);

  /* ── 4. The gallery saves on its own, immediately ────────────────────── */
  await page.locator('button:has-text("Rasm biriktirish")').click();
  await page.waitForTimeout(1200);
  await page.fill('[role="dialog"] input[type="search"]', "e2e-svc-galereya");
  await page.waitForTimeout(1800);
  await page.locator('[role="dialog"] button').filter({ hasText: "e2e-svc" }).first().click();
  await page.waitForTimeout(400);
  await page.locator('[role="dialog"] button:has-text("Tanlash")').last().click();
  await page.waitForTimeout(2400);

  const gallery = last(django(`
from apps.services.models import Service
s = Service.objects.get(title_uz="${TITLE}")
print(s.gallery.count())
`));
  if (gallery === "1") ok("the gallery image was attached without saving the form");
  else fail(`gallery attach did not persist (count ${gallery})`);

  /* ── 5. SEO fields belong to the same PATCH ──────────────────────────── */
  await page.locator("summary", { hasText: "SEO" }).click();
  await page.waitForTimeout(500);
  await field("SEO sarlavha", 0).fill(`SEO ${STAMP}`);
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);

  const seo = last(django(`
from apps.services.models import Service
print(Service.objects.get(title_uz="${TITLE}").seo_title_uz)
`));
  if (seo === `SEO ${STAMP}`) ok("the SEO panel saves with the service");
  else fail(`SEO did not persist (got "${seo}")`);

  /* ── 6. Publish, and the public queryset agrees ──────────────────────── */
  await page.locator('button:has-text("Nashr qilish")').first().click();
  await page.waitForTimeout(2600);

  const live = last(django(`
from apps.services.models import Service
s = Service.objects.get(title_uz="${TITLE}")
print(s.status + "|" + str(Service.objects.live().filter(pk=s.pk).count()))
`));
  if (live === "published|1") ok("publishing reached Django and the public queryset");
  else fail(`publish did not take effect (${live})`);

  /* ── 7. Editing a published service does not rewrite its URL ─────────── */
  const slugBefore = last(django(`
from apps.services.models import Service
print(Service.objects.get(title_uz="${TITLE}").slug)
`));
  await field("Sarlavha", 0).fill(`${TITLE} tahrirlangan`);
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);
  const slugAfter = last(django(`
from apps.services.models import Service
print(Service.objects.get(title_uz="${TITLE} tahrirlangan").slug)
`));
  if (slugAfter === slugBefore) ok(`renaming did not rewrite the published slug (${slugAfter})`);
  else fail(`the slug changed under a rename: ${slugBefore} → ${slugAfter}`);

  /* ── 8. A duplicate slug is refused inline ───────────────────────────── */
  const takenSlug = last(django(`
from apps.services.models import Service
print(Service.objects.exclude(title_uz__contains="${STAMP}").first().slug)
`));
  await page.locator('input[value="' + slugAfter + '"]').fill(takenSlug);
  await page.locator('button:has-text("Saqlash")').first().click();
  await page.waitForTimeout(2600);

  const slugInput = page.locator('input[value="' + takenSlug + '"]').first();
  const flagged = (await slugInput.getAttribute("aria-invalid")) === "true";
  if (flagged) ok("a taken slug is refused on the slug field");
  else fail("a duplicate slug was not reported on its own field");
  const unchanged = last(django(`
from apps.services.models import Service
print(Service.objects.get(title_uz__contains="${STAMP}").slug)
`));
  if (unchanged === slugAfter) ok("the refused save changed nothing");
  else fail(`a refused save still wrote the slug (${unchanged})`);
} catch (cause) {
  fail(`the walk stopped early: ${String(cause).split("\n")[0]}`);
} finally {
  cleanup();
  ok("throwaway service, object type, image and account removed");
  await browser.close();
}

console.log(`\n${notes.length} check(s) passed, ${problems.length} failed.`);
console.log(
  problems.length
    ? `${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "SERVICES ADMIN E2E OK — the service, its nested inclusions, its object types, its gallery and its SEO all reach Django, and a refused save writes nothing.",
);
process.exit(problems.length ? 1 : 0);
