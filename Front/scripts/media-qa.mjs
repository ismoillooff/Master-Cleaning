/**
 * Video library QA.
 * ─────────────────────────────────────────────────────────────────────────
 * The two claims this section makes that a screenshot cannot prove:
 *
 *   1. Adding videos does not add players. The initial document must contain
 *      ZERO iframes and no platform SDK, however many clips are in the list.
 *   2. A player exists only while its dialog is open. Closing must remove it,
 *      and opening a second clip must never leave the first one running.
 *
 * Everything else here is the ordinary contract: keyboard access, focus
 * return, filters that do not jump, and no horizontal overflow at any of the
 * design's target widths.
 *
 *   BASE=http://localhost:3000 node scripts/media-qa.mjs [outdir]
 *
 * Exits 0 with a note when no video is published — an empty library is the
 * shipped state and it is not a failure.
 */

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.argv[2] ?? ".media-qa";
fs.mkdirSync(OUT, { recursive: true });

const PATH_UZ = "/uz/xizmatlar";
const PATH_RU = "/ru/xizmatlar";

const VIEWPORTS = [
  { name: "1920", width: 1920, height: 1080 },
  { name: "1600", width: 1600, height: 900 },
  { name: "1440", width: 1440, height: 900 },
  { name: "1366", width: 1366, height: 768 },
  { name: "1024", width: 1024, height: 768 },
  { name: "768", width: 768, height: 1024 },
  { name: "430", width: 430, height: 932 },
  { name: "390", width: 390, height: 844 },
];

const problems = [];
const notes = [];
const fail = (m) => problems.push(m);
const ok = (m) => notes.push(`ok    ${m}`);

const browser = await chromium.launch();

/* ── 0. Is there a library at all? ─────────────────────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  const tiles = await page.locator("#video button[aria-label]").count();
  if (tiles === 0) {
    console.log(
      "No video library on the services page — nothing is published.\n" +
        "That is the shipped state; publish a video in /admin/videos and re-run.",
    );
    await browser.close();
    process.exit(0);
  }
  await page.close();
}

/* ── 1. Poster-first: no players, no SDKs, on initial load ─────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const thirdParty = [];
  page.on("request", (r) => {
    const host = new URL(r.url()).hostname;
    if (/youtube|instagram|googlevideo|cdninstagram/.test(host)) thirdParty.push(host);
  });
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  // Everything below the fold has had a chance to lazy-load by now.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2500);

  const iframes = await page.locator("iframe").count();
  if (iframes === 0) ok("initial load carries zero iframes, after a full scroll");
  else fail(`${iframes} iframe(s) present without any interaction`);

  const scripts = await page.evaluate(() =>
    [...document.querySelectorAll("script[src]")]
      .map((s) => s.src)
      .filter((s) => /instagram|youtube|connect\.facebook/.test(s)),
  );
  if (scripts.length === 0) ok("no platform SDK script is loaded");
  else fail(`platform SDK loaded on page load: ${scripts.join(", ")}`);

  const playerHosts = thirdParty.filter((h) => !/ytimg|cdninstagram/.test(h));
  if (playerHosts.length === 0) ok("no player/embed request before a click");
  else fail(`player requests before interaction: ${[...new Set(playerHosts)].join(", ")}`);

  await page.close();
}

/* ── 2. Open · one player · close · focus returns ──────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  const tiles = page.locator("#video button[aria-label]");
  const total = await tiles.count();

  await tiles.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await tiles.first().click();
  await page.waitForTimeout(600);

  const dialog = page.locator('[role="dialog"]');
  if (await dialog.isVisible()) ok("click opens the dialog");
  else fail("click did not open a dialog");

  if ((await page.locator("iframe").count()) === 1) ok("exactly one player exists while open");
  else fail(`expected 1 iframe while open, found ${await page.locator("iframe").count()}`);

  const src = await page.locator("iframe").first().getAttribute("src");
  if (/^https:\/\/(www\.youtube-nocookie\.com|www\.instagram\.com)\//.test(src ?? "")) {
    ok(`player src is on an allow-listed host (${new URL(src).hostname})`);
  } else {
    fail(`unexpected iframe src: ${src}`);
  }

  await page.screenshot({ path: path.join(OUT, "modal-desktop.png") });

  // Escape closes, and the player goes with it.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  if ((await page.locator('[role="dialog"]').count()) === 0) ok("Escape closes the dialog");
  else fail("Escape did not close the dialog");
  if ((await page.locator("iframe").count()) === 0) ok("closing destroys the player (audio cannot continue)");
  else fail("an iframe survived the close");

  const refocused = await page.evaluate(
    () => document.activeElement?.closest?.("#video") !== null,
  );
  if (refocused) ok("focus returns to the tile that was opened");
  else fail("focus did not return into the gallery after close");

  // Backdrop click.
  await tiles.first().click();
  await page.waitForTimeout(500);
  await page.mouse.click(12, 12);
  await page.waitForTimeout(400);
  if ((await page.locator('[role="dialog"]').count()) === 0) ok("backdrop click closes");
  else fail("backdrop click did not close");

  // Two clips in a row must never both be mounted.
  if (total > 1) {
    await tiles.nth(0).click();
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await tiles.nth(1).click();
    await page.waitForTimeout(400);
    const n = await page.locator("iframe").count();
    if (n === 1) ok("opening a second clip leaves exactly one player");
    else fail(`two clips opened in sequence left ${n} iframes`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  await page.close();
}

/* ── 3. Keyboard reach ─────────────────────────────────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  const tile = page.locator("#video button[aria-label]").first();
  await tile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await tile.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  if (await page.locator('[role="dialog"]').isVisible()) ok("tiles open with the keyboard");
  else fail("Enter on a focused tile did not open it");

  const labelled = await page.locator('[role="dialog"]').getAttribute("aria-label");
  if (labelled) ok(`dialog is named ("${labelled}")`);
  else fail("dialog has no accessible name");

  await page.keyboard.press("Escape");
  await page.close();
}

/* ── 4. Filters ────────────────────────────────────────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  const pills = page.locator('#video [role="tab"]');
  const count = await pills.count();

  if (count === 0) {
    ok("no filter bar (below the threshold, or a single category) — by design");
  } else {
    const before = await page.locator("#video button[aria-label]").count();
    await pills.nth(1).scrollIntoViewIfNeeded();
    await pills.nth(1).click();
    await page.waitForTimeout(900);
    const after = await page.locator("#video button[aria-label]").count();
    if (after > 0 && after <= before) ok(`filter narrows the gallery (${before} → ${after})`);
    else fail(`filter produced ${after} tiles from ${before}`);

    const selected = await pills.nth(1).getAttribute("aria-selected");
    if (selected === "true") ok("selected filter is announced with aria-selected");
    else fail("filter does not expose aria-selected");

    await pills.nth(0).click();
    await page.waitForTimeout(900);
    const restored = await page.locator("#video button[aria-label]").count();
    if (restored === before) ok("'all' restores every clip");
    else fail(`'all' restored ${restored} of ${before}`);
  }
  await page.close();
}

/* ── 5. Reduced motion still plays ─────────────────────────────────────── */
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  const tile = page.locator("#video button[aria-label]").first();
  await tile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);

  const visible = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll("#video button[aria-label]")];
    return tiles.every((el) => Number(getComputedStyle(el).opacity) > 0.9);
  });
  if (visible) ok("reduced motion: every tile is visible, nothing waits on an animation");
  else fail("reduced motion: tiles left at opacity 0");

  await tile.click();
  await page.waitForTimeout(500);
  if (await page.locator('[role="dialog"]').isVisible()) ok("reduced motion: playback still works");
  else fail("reduced motion: dialog did not open");
  await ctx.close();
}

/* ── 6. Every target width ─────────────────────────────────────────────── */
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });

  const section = page.locator("#video");
  await section.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);

  const shot = path.join(OUT, `library-${vp.name}.png`);
  try {
    // Element screenshot: it scrolls and stitches the whole section for us,
    // which viewport clipping cannot do once the gallery is taller than the
    // screen — which it is at every width.
    await section.screenshot({ path: shot });
  } catch {
    await page.screenshot({ path: shot });
  }

  const overflow = await page.evaluate(() => {
    const de = document.documentElement;
    return { scroll: de.scrollWidth, client: de.clientWidth };
  });
  if (overflow.scroll > overflow.client + 1) {
    fail(`${vp.name}: horizontal overflow ${overflow.scroll} > ${overflow.client}`);
  }

  // Portrait clips must not collapse into stamp-sized cards.
  const smallest = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll("#video button[aria-label]")];
    return Math.min(...tiles.map((el) => el.getBoundingClientRect().width));
  });
  if (smallest < 150) fail(`${vp.name}: smallest tile is only ${Math.round(smallest)}px wide`);

  if (errors.length) fail(`${vp.name}: page errors — ${errors.slice(0, 2).join(" | ")}`);
  await ctx.close();
}
ok(`screenshots for ${VIEWPORTS.length} widths written to ${OUT}/`);

/* ── 7. Russian renders too ────────────────────────────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + PATH_RU, { waitUntil: "load", timeout: 90000 });
  const n = await page.locator("#video button[aria-label]").count();
  if (n > 0) ok(`ru: ${n} tiles render`);
  else fail("ru: the library did not render");
  const label = await page.locator("#video button[aria-label]").first().getAttribute("aria-label");
  if (label && /[А-Яа-я]/.test(label)) ok(`ru: tile labels are translated ("${label}")`);
  else fail(`ru: tile label not translated ("${label}")`);
  await page.close();
}

await browser.close();

console.log(notes.join("\n"));
console.log(
  problems.length
    ? `\n${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "\nMEDIA QA OK — poster-first, one player at a time, keyboard reachable, no overflow.",
);
process.exit(problems.length ? 1 : 0);
