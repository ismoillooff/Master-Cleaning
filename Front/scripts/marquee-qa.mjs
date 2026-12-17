/**
 * Partner marquee QA.
 *
 * An infinite loop is the one component you cannot judge from a screenshot.
 * Every check below is a failure that looks fine for the first five seconds
 * and then shows itself once a cycle:
 *
 *   · the two halves of a track measuring differently — a stutter at the wrap
 *   · a set narrower than the window — bare surface once per pass
 *   · hover implemented by removing the animation — the row snaps to its
 *     first frame the moment the cursor lands
 *   · both rows pausing together, or the wrong one pausing
 *   · a tooltip rendered inside the masked, overflow-hidden row
 *
 * Skips cleanly while src/content/partners.ts is still empty: the section is
 * not in the page then, and there is nothing to assert.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3100";
const problems = [];

/** Signed px/s of a track, sampled from its own transform matrix. */
const velocity = (page, row) =>
  page.evaluate(async (r) => {
    const track = document.querySelector(
      `[data-marquee-row="${r}"] [data-marquee-track]`,
    );
    if (!track) return null;
    const x = () => new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
    const a = x();
    const t0 = performance.now();
    await new Promise((res) => setTimeout(res, 500));
    return ((x() - a) / (performance.now() - t0)) * 1000;
  }, row);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

await page.goto(`${BASE}/uz`, { waitUntil: "load", timeout: 60000 });
await page.waitForTimeout(1200);

const present = await page.locator("[data-partners]").count();
if (!present) {
  console.log(
    "MARQUEE QA — skipped: no partners configured yet (src/content/partners.ts).",
  );
  await browser.close();
  process.exit(0);
}

// Bring the band into view and let the entrance finish.
await page.locator("[data-partners]").scrollIntoViewIfNeeded();
await page.waitForTimeout(1600);

/* -------------------------------------------------------------------------- */
/* 1. Geometry — the seam is arithmetic, so it can be asserted exactly        */
/* -------------------------------------------------------------------------- */
for (const width of [1920, 1440, 1366, 1024, 768, 390]) {
  await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
  await page.waitForTimeout(700);
  await page.locator("[data-partners]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);

  const geo = await page.evaluate(() =>
    [...document.querySelectorAll("[data-marquee-row]")].map((row, i) => {
      const sets = [...row.querySelectorAll("[data-marquee-set]")];
      const view = row.querySelector("[data-marquee-viewport]");
      return {
        row: i,
        sets: sets.length,
        a: sets[0]?.getBoundingClientRect().width ?? 0,
        b: sets[1]?.getBoundingClientRect().width ?? 0,
        view: view?.getBoundingClientRect().width ?? 0,
        cells: sets[0]?.children.length ?? 0,
      };
    }),
  );

  for (const g of geo) {
    if (g.sets !== 2) {
      problems.push(`[${width} row ${g.row}] ${g.sets} sets — the loop needs exactly 2`);
      continue;
    }
    // Half the track has to be one whole set, or -50% lands mid-capsule.
    if (Math.abs(g.a - g.b) > 0.5) {
      problems.push(
        `[${width} row ${g.row}] sets differ by ${(g.a - g.b).toFixed(2)}px — visible jump at the wrap`,
      );
    }
    // A set narrower than the window runs out before the duplicate arrives.
    if (g.a < g.view) {
      problems.push(
        `[${width} row ${g.row}] set ${Math.round(g.a)}px < viewport ${Math.round(g.view)}px — blank gap once per pass`,
      );
    }
    if (!g.cells) problems.push(`[${width} row ${g.row}] no cells`);
  }

  const de = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));
  if (de.sw > de.cw + 1) {
    problems.push(`[${width}] horizontal overflow ${de.sw} > ${de.cw}`);
  }
}

await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(600);
await page.locator("[data-partners]").scrollIntoViewIfNeeded();
await page.waitForTimeout(900);

/* -------------------------------------------------------------------------- */
/* 2. Direction and speed                                                     */
/* -------------------------------------------------------------------------- */
const v0 = await velocity(page, 0);
const v1 = await velocity(page, 1);

if (v0 === null || v1 === null) {
  problems.push("could not sample track velocity");
} else {
  if (v0 >= 0) problems.push(`row 0 is not travelling left (${v0.toFixed(1)} px/s)`);
  if (v1 <= 0) problems.push(`row 1 is not travelling right (${v1.toFixed(1)} px/s)`);
  for (const [i, v] of [v0, v1].entries()) {
    const s = Math.abs(v);
    if (s < 20 || s > 110) {
      problems.push(`row ${i} runs at ${s.toFixed(1)} px/s — outside a premium 20–110`);
    }
  }
  if (Math.abs(Math.abs(v0) - Math.abs(v1)) < 3) {
    problems.push("both rows run at the same speed — the pair reads as one object");
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Hover — the right row stops, at the position it stood in                */
/* -------------------------------------------------------------------------- */
const readX = (row) =>
  page.evaluate(
    (r) =>
      new DOMMatrixReadOnly(
        getComputedStyle(
          document.querySelector(`[data-marquee-row="${r}"] [data-marquee-track]`),
        ).transform,
      ).m41,
    row,
  );

/**
 * Playwright's `hover()` waits for the target to hold still, and a marquee
 * tile never does — the wait is what times out, not the page. So the cell
 * nearest the middle of the row is located and the pointer is sent to that
 * coordinate directly. (A tile is ~190px wide against ~60px/s of travel, so
 * it is still under the cursor by the time the event lands.)
 */
const pointAtRow = async (row) => {
  const at = await page.evaluate((r) => {
    const cells = [
      ...document.querySelectorAll(`[data-marquee-row="${r}"] [data-partner-logo]`),
    ];
    const mid = innerWidth / 2;
    const best = cells
      .map((c) => c.getBoundingClientRect())
      .filter((b) => b.left > 40 && b.right < innerWidth - 40 && b.top > 0 && b.bottom < innerHeight)
      .sort((a, b) => Math.abs(a.left + a.width / 2 - mid) - Math.abs(b.left + b.width / 2 - mid))[0];
    return best ? { x: best.left + best.width / 2, y: best.top + best.height / 2 } : null;
  }, row);
  if (!at) return null;
  await page.mouse.move(at.x, at.y);
  return at;
};

const rowBand = await page.evaluate(() => {
  const b = document
    .querySelector('[data-marquee-row="0"] [data-marquee-viewport]')
    .getBoundingClientRect();
  return { y: b.top + b.height / 2, left: b.left, width: b.width };
});

if (!(await pointAtRow(0))) problems.push("no partner tile fully on screen to hover");
await page.waitForTimeout(500); // past the deceleration ramp

const held = await readX(0);
const otherBefore = await readX(1);
await page.waitForTimeout(700);
const stillHeld = await readX(0);
const otherAfter = await readX(1);

if (Math.abs(stillHeld - held) > 1.5) {
  problems.push(
    `hovered row still moving: ${held.toFixed(1)} → ${stillHeld.toFixed(1)}px`,
  );
}
if (Math.abs(otherAfter - otherBefore) < 5) {
  problems.push("the other row froze too — row-level pause is the requirement");
}

/* -------------------------------------------------------------------------- */
/* 4. Tooltip — present, on top, and not clipped by the masked row            */
/* -------------------------------------------------------------------------- */
const tip = await page.evaluate(() => {
  const el = document.querySelector("[data-partner-tip]");
  if (!el) return null;
  const card = el.querySelector("[data-partner-tip-card]");
  const r = card.getBoundingClientRect();
  return {
    onBody: el.parentElement === document.body,
    open: card.hasAttribute("data-open"),
    opacity: Number(getComputedStyle(card).opacity),
    inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
    text: (card.textContent ?? "").trim().slice(0, 60),
    w: Math.round(r.width),
  };
});

if (!tip) {
  problems.push("no tooltip on hover");
} else {
  if (!tip.onBody) problems.push("tooltip is not portalled to <body> — the masked row will clip it");
  if (!tip.open || tip.opacity < 0.9) problems.push(`tooltip did not open (opacity ${tip.opacity})`);
  if (!tip.inside) problems.push("tooltip overflows the viewport");
  if (!tip.text) problems.push("tooltip is empty");
  if (tip.w > 300) problems.push(`tooltip ${tip.w}px wide — over the 280px ceiling`);
}

/* -------------------------------------------------------------------------- */
/* 5. Leaving resumes from where it stopped, not from the start               */
/* -------------------------------------------------------------------------- */
const atRest = await readX(0);
await page.mouse.move(20, 20);
await page.waitForTimeout(320); // mid-ramp: the row is barely moving yet

const justAfter = await readX(0);
if (Math.abs(justAfter - atRest) > 26) {
  problems.push(
    `row jumped on release: ${atRest.toFixed(1)} → ${justAfter.toFixed(1)}px — it restarted instead of resuming`,
  );
}
await page.waitForTimeout(900);
if (Math.abs((await readX(0)) - justAfter) < 5) {
  problems.push("row did not resume after the cursor left");
}

const gone = await page.evaluate(() => {
  const card = document.querySelector("[data-partner-tip-card]");
  return !card || Number(getComputedStyle(card).opacity) < 0.1;
});
if (!gone) problems.push("tooltip stayed visible after the cursor left");

/* -------------------------------------------------------------------------- */
/* 6. Rapid traversal must not reset anything                                 */
/* -------------------------------------------------------------------------- */
{
  await pointAtRow(0);
  await page.waitForTimeout(400);
  const before = await readX(0);
  // Sweep along the row, crossing several tiles and the gaps between them.
  for (const f of [0.4, 0.5, 0.6, 0.5, 0.4]) {
    await page.mouse.move(rowBand.left + rowBand.width * f, rowBand.y);
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(400);
  const after = await readX(0);
  // Paused most of that time, so it can only have crept a little.
  if (Math.abs(after - before) > 90) {
    problems.push(
      `rapid hover moved the row ${Math.abs(after - before).toFixed(0)}px — it is resetting`,
    );
  }
  await page.mouse.move(20, 20);
  await page.waitForTimeout(400);
}

/* -------------------------------------------------------------------------- */
/* 7. Offscreen and hidden tabs cost nothing                                  */
/* -------------------------------------------------------------------------- */
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(900);
const offscreen = await page.evaluate(
  () =>
    getComputedStyle(document.querySelector("[data-marquee-track]"))
      .animationPlayState,
);
if (offscreen !== "paused") {
  problems.push(`marquee still animating far offscreen (${offscreen})`);
}

/* -------------------------------------------------------------------------- */
/* 8. Accessibility — one logical set, no duplicate tab stops                 */
/* -------------------------------------------------------------------------- */
const a11y = await page.evaluate(() => {
  const hidden = (el) => el.closest('[aria-hidden="true"]') !== null;
  const cells = [...document.querySelectorAll("[data-partner-cell]")];
  const links = [...document.querySelectorAll("[data-partner-cell] a")];
  return {
    cells: cells.length,
    exposed: cells.filter((c) => !hidden(c)).length,
    focusable: links.filter((a) => !hidden(a) && a.tabIndex !== -1).length,
    unlabelled: links.filter((a) => !a.getAttribute("aria-label") && !a.textContent.trim() && !a.querySelector("img[alt]:not([alt=''])")).length,
  };
});
if (a11y.exposed * 2 > a11y.cells) {
  problems.push(
    `${a11y.exposed} of ${a11y.cells} cells exposed to assistive tech — duplicates are being announced`,
  );
}
if (a11y.focusable > a11y.exposed) {
  problems.push(`${a11y.focusable} tab stops for ${a11y.exposed} real entries`);
}
if (a11y.unlabelled) problems.push(`${a11y.unlabelled} partner links with no accessible name`);

await ctx.close();

/* -------------------------------------------------------------------------- */
/* 9. Reduced motion — a static list, and no track parked at its end frame    */
/* -------------------------------------------------------------------------- */
{
  const rm = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const p = await rm.newPage();
  await p.goto(`${BASE}/uz`, { waitUntil: "load", timeout: 60000 });
  await p.locator("[data-partners]").scrollIntoViewIfNeeded();
  await p.waitForTimeout(900);

  const state = await p.evaluate(() => {
    const track = document.querySelector("[data-marquee-track]");
    const s = getComputedStyle(track);
    const visible = [...document.querySelectorAll("[data-partner-cell]")].filter(
      (c) => c.getBoundingClientRect().width > 0,
    );
    return {
      name: s.animationName,
      transform: s.transform,
      visible: visible.length,
      labelOpacity: Number(
        getComputedStyle(document.querySelector("[data-partners-label]")).opacity,
      ),
      rowOpacity: Number(
        getComputedStyle(document.querySelector("[data-marquee-row]")).opacity,
      ),
    };
  });

  if (state.name !== "none") problems.push(`[reduced-motion] track still animating (${state.name})`);
  if (state.transform !== "none" && state.transform !== "matrix(1, 0, 0, 1, 0, 0)") {
    problems.push(`[reduced-motion] track parked at ${state.transform} — content is off screen`);
  }
  if (!state.visible) problems.push("[reduced-motion] every partner is hidden");
  if (state.labelOpacity < 0.9 || state.rowOpacity < 0.9) {
    problems.push("[reduced-motion] entrance left the band invisible");
  }
  await rm.close();
}

await browser.close();

if (errors.length) problems.push(`page errors: ${errors.slice(0, 5).join(" | ")}`);

if (problems.length) {
  console.log("MARQUEE QA — PROBLEMS:\n");
  problems.forEach((p) => console.log("- " + p));
  process.exitCode = 1;
} else {
  console.log(
    "MARQUEE QA OK — seamless at every width, rows oppose, row-level pause resumes in place, tooltip unclipped, quiet offscreen, reduced-motion static.",
  );
}
