/**
 * Motion QA.
 *
 * Scroll choreography breaks in ways a single top-of-page screenshot never
 * shows: state that does not reverse, triggers measured against a stale
 * layout after a resize, elements stuck invisible when the page is reloaded
 * halfway down. Each check below corresponds to one of those failures.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3000";
const problems = [];

const browser = await chromium.launch();

const readState = (page) =>
  page.evaluate(() => {
    const copy = document.querySelector("[data-hero-copy]");
    const frame = document.querySelector("[data-hero-frame]");
    const de = document.documentElement;
    return {
      copyOpacity: copy ? Number(getComputedStyle(copy).opacity) : null,
      frameClip: frame ? getComputedStyle(frame).clipPath : null,
      scrollWidth: de.scrollWidth,
      clientWidth: de.clientWidth,
    };
  });

const stuckInvisible = (page) =>
  page.evaluate(() => {
    const sel =
      "[data-assemble],[data-reveal-el],[data-line],[data-field]," +
      "[data-step],[data-showcase-card],[data-reveal-line]";
    const out = [];
    document.querySelectorAll(sel).forEach((el) => {
      const r = el.getBoundingClientRect();
      // The other breakpoint's markup is display:none and reports a zero rect;
      // judging it would flag every responsive alternative on the page.
      if (r.width === 0 && r.height === 0) return;
      // Only judge what the reader has actually reached.
      if (r.top > window.innerHeight) return;
      if (Number(getComputedStyle(el).opacity) < 0.9) {
        out.push(
          `${el.tagName} "${(el.textContent ?? "").trim().slice(0, 32)}"`,
        );
      }
    });
    return out.slice(0, 8);
  });

/* -------------------------------------------------------------------------- */
/* 1. Reverse scroll — state must return, not stick                           */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(`${BASE}/uz`, { waitUntil: "load" });
  await page.waitForTimeout(2000);
  const atTop = await readState(page);

  // Down through the whole page…
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let i = 1; i <= 16; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), (height / 16) * i);
    await page.waitForTimeout(320);
  }
  await page.waitForTimeout(600);

  // …and all the way back.
  for (let i = 15; i >= 0; i--) {
    await page.evaluate((y) => window.scrollTo(0, y), (height / 16) * i);
    await page.waitForTimeout(320);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);

  const back = await readState(page);

  if (Math.abs((back.copyOpacity ?? 0) - (atTop.copyOpacity ?? 0)) > 0.05) {
    problems.push(
      `[reverse] hero copy did not restore: ${atTop.copyOpacity} → ${back.copyOpacity}`,
    );
  }
  if (back.frameClip !== atTop.frameClip) {
    problems.push(
      `[reverse] hero frame clip did not restore:\n    was ${atTop.frameClip}\n    now ${back.frameClip}`,
    );
  }
  if (errors.length) problems.push(`[reverse] page errors: ${errors.join(", ")}`);
  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 2. Resize — triggers must re-measure                                       */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/uz`, { waitUntil: "load" });
  await page.waitForTimeout(1500);

  for (const size of [
    { width: 1024, height: 800 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(900);
    const s = await readState(page);
    if (s.scrollWidth > s.clientWidth + 1) {
      problems.push(
        `[resize ${size.width}] horizontal overflow ${s.scrollWidth} > ${s.clientWidth}`,
      );
    }
  }

  // Scroll deep after resizing, then confirm nothing is stranded.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.55));
  await page.waitForTimeout(1400);
  const stranded = await stuckInvisible(page);
  if (stranded.length) {
    problems.push(`[resize] stranded after resize+scroll:\n    ${stranded.join("\n    ")}`);
  }
  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 3. Reload mid-page — a refresh at 60% must not leave content hidden        */
/* -------------------------------------------------------------------------- */
for (const fraction of [0.35, 0.6, 0.85]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(`${BASE}/uz`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.reload({ waitUntil: "load" });
  // Land deep in the page immediately after load, the way a restored scroll
  // position or a deep link does — this is the path that bypasses Lenis.
  await page.evaluate(
    (f) => window.scrollTo(0, document.body.scrollHeight * f),
    fraction,
  );
  await page.waitForTimeout(2200);

  const stranded = await stuckInvisible(page);
  if (stranded.length) {
    problems.push(
      `[reload @${fraction}] content hidden after refresh:\n    ${stranded.join("\n    ")}`,
    );
  }
  const s = await readState(page);
  if (s.scrollWidth > s.clientWidth + 1) {
    problems.push(`[reload @${fraction}] overflow ${s.scrollWidth} > ${s.clientWidth}`);
  }
  if (errors.length) problems.push(`[reload @${fraction}] errors: ${errors.join(", ")}`);
  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 4. Reduced motion — final layout, no pinned cinematics                     */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/uz`, { waitUntil: "load" });
  await page.waitForTimeout(1200);

  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let i = 1; i <= 10; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), (height / 10) * i);
    await page.waitForTimeout(260);
  }
  await page.waitForTimeout(600);

  const stranded = await stuckInvisible(page);
  if (stranded.length) {
    problems.push(`[reduced-motion] hidden content:\n    ${stranded.join("\n    ")}`);
  }
  await ctx.close();
}

await browser.close();

if (problems.length) {
  console.log("MOTION QA — PROBLEMS:\n");
  problems.forEach((p) => console.log("- " + p));
  process.exitCode = 1;
} else {
  console.log("MOTION QA OK — reverses, survives resize and mid-page reload, reduced-motion clean.");
}
