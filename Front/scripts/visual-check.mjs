import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

/**
 * Note on `waitUntil: "load"` rather than `"networkidle"`:
 * the hero streams a 17 MB video, so the network never goes idle for the
 * half-second Playwright wants — every navigation would sit until it timed
 * out. `load` plus the explicit settle below is both faster and honest about
 * what we are waiting for, which is layout and fonts, not the video.
 */

const BASE = process.env.BASE ?? "http://localhost:3100";
const OUT = process.argv[2] ?? "shots";
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 780 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-1920", width: 1920, height: 1080 },
];

const problems = [];

const browser = await chromium.launch();

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => consoleErrors.push(`PAGEERROR: ${e.message}`));

  await page.goto(`${BASE}/uz`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1800); // let the intro timeline finish

  // Hero screenshot
  await page.screenshot({ path: path.join(OUT, `${vp.name}-hero.png`) });

  // Horizontal overflow check
  const overflow = await page.evaluate(() => {
    const de = document.documentElement;
    const offenders = [];
    if (de.scrollWidth > de.clientWidth + 1) {
      document.querySelectorAll("*").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right > de.clientWidth + 2 || r.left < -2) {
          offenders.push(
            `${el.tagName}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)} left=${Math.round(r.left)}`,
          );
        }
      });
    }
    return {
      scrollWidth: de.scrollWidth,
      clientWidth: de.clientWidth,
      offenders: offenders.slice(0, 6),
    };
  });
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    problems.push(
      `[${vp.name}] horizontal overflow ${overflow.scrollWidth} > ${overflow.clientWidth}\n    ${overflow.offenders.join("\n    ")}`,
    );
  }

  // Scroll through the page in steps, capture a few key sections
  const total = await page.evaluate(() => document.body.scrollHeight);
  const steps = 14;
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), (total / steps) * i);
    await page.waitForTimeout(650);
  }
  await page.waitForTimeout(600);

  // Full page screenshot (desktop + mobile only, to keep output small)
  if (vp.name === "desktop-1440" || vp.name === "mobile-390") {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(OUT, `${vp.name}-full.png`),
      fullPage: true,
    });
  }

  // Every reveal target must end up visible after a full scroll pass.
  const stuck = await page.evaluate(() => {
    const sel =
      "[data-feature],[data-stagger],[data-step],[data-eq],[data-stat]," +
      "[data-showcase-item],[data-field],[data-reveal-line],[data-reveal]";
    const out = [];
    document.querySelectorAll(sel).forEach((el) => {
      const s = getComputedStyle(el);
      if (parseFloat(s.opacity) < 0.9) {
        out.push(
          `${el.tagName}[${el.getAttributeNames().find((a) => a.startsWith("data-"))}] "${(el.textContent ?? "").trim().slice(0, 35)}" opacity=${s.opacity}`,
        );
      }
    });
    return out.slice(0, 12);
  });
  if (stuck.length) {
    problems.push(`[${vp.name}] reveal targets stuck invisible:\n    ${stuck.join("\n    ")}`);
  }

  // Muted body grey must never survive onto a blue or ink surface.
  const badContrast = await page.evaluate(() => {
    const out = [];
    const dark = ["rgb(8, 122, 245)", "rgb(8, 17, 31)", "rgb(0, 94, 216)"];
    document.querySelectorAll("p, span, dt, dd, li, h1, h2, h3, address").forEach((el) => {
      const color = getComputedStyle(el).color;
      if (color !== "rgb(105, 115, 134)") return;
      // Decorative bars carry no text; only real copy can fail contrast.
      if (!(el.textContent ?? "").trim()) return;
      let node = el.parentElement;
      while (node && node !== document.body) {
        const bg = getComputedStyle(node).backgroundColor;
        if (dark.includes(bg)) {
          out.push(`${el.tagName} "${(el.textContent ?? "").trim().slice(0, 40)}" on ${bg}`);
          return;
        }
        node = node.parentElement;
      }
    });
    return out.slice(0, 10);
  });
  if (badContrast.length) {
    problems.push(`[${vp.name}] muted text on dark/blue surface:\n    ${badContrast.join("\n    ")}`);
  }

  // Re-check overflow after all scroll animations have run
  const overflow2 = await page.evaluate(() => {
    const de = document.documentElement;
    return { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth };
  });
  if (overflow2.scrollWidth > overflow2.clientWidth + 1) {
    problems.push(
      `[${vp.name}] horizontal overflow AFTER scroll ${overflow2.scrollWidth} > ${overflow2.clientWidth}`,
    );
  }

  if (consoleErrors.length) {
    problems.push(`[${vp.name}] console errors:\n    ${consoleErrors.slice(0, 8).join("\n    ")}`);
  }

  await context.close();
}

// Reduced-motion pass: everything must be visible
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(`${BASE}/uz`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(900);

  const hidden = await page.evaluate(() => {
    const out = [];
    document
      .querySelectorAll("[data-reveal-line], [data-reveal-fade], [data-stagger], h1, h2")
      .forEach((el) => {
        const s = getComputedStyle(el);
        if (parseFloat(s.opacity) < 0.9 && el.getBoundingClientRect().height > 0) {
          out.push(`${el.tagName} "${(el.textContent ?? "").trim().slice(0, 40)}" opacity=${s.opacity}`);
        }
      });
    return out.slice(0, 10);
  });
  if (hidden.length) {
    problems.push(`[reduced-motion] elements left invisible:\n    ${hidden.join("\n    ")}`);
  }
  if (errs.length) problems.push(`[reduced-motion] page errors: ${errs.join(", ")}`);

  await page.screenshot({ path: path.join(OUT, "reduced-motion.png"), fullPage: true });
  await context.close();
}

// RU locale smoke test
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  const res = await page.goto(`${BASE}/ru`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1600);
  if (res.status() !== 200) problems.push(`[ru] status ${res.status()}`);
  const h1 = await page.textContent("h1");
  if (!h1 || !h1.includes("чистота")) problems.push(`[ru] unexpected h1: ${h1}`);
  await page.screenshot({ path: path.join(OUT, "ru-hero.png") });
  if (errs.length) problems.push(`[ru] page errors: ${errs.join(", ")}`);
  await context.close();
}

/**
 * Hero media edge.
 * ─────────────────────────────────────────────────────────────────────────
 * The desktop hero must dissolve from the white column into the footage. An
 * earlier build was geometrically perfect — full-bleed, right-anchored, the
 * correct share of the viewport — and still looked wrong, because the media
 * met the page on a hard vertical line. Geometry assertions cannot see that,
 * which is exactly why this check exists.
 *
 * Three things are asserted, all of which the seam version failed:
 *   1. a gradient mask exists and is at least 200px wide
 *   2. the footage is under 6% opaque where the copy ends
 *   3. the point where the footage reaches half opacity — where a reader
 *      would say the picture "starts" — is well clear of the copy
 *
 * Note what is deliberately NOT asserted: where the media ELEMENT's left edge
 * falls. It is fully transparent there, so whether it lands a few pixels left
 * or right of the type is invisible, and pinning it would be a synthetic rule
 * the design would then have to be bent around.
 */
{
  // Alpha stops of the dissolve — keep in step with globals.css.
  const STOPS = [
    [0, 0], [0.2, 0.02], [0.36, 0.07], [0.52, 0.2],
    [0.7, 0.45], [0.87, 0.75], [1, 1],
  ];
  const alphaAt = (p) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    for (let i = 1; i < STOPS.length; i++) {
      if (p <= STOPS[i][0]) {
        const [p0, a0] = STOPS[i - 1];
        const [p1, a1] = STOPS[i];
        return a0 + (a1 - a0) * ((p - p0) / (p1 - p0));
      }
    }
    return 1;
  };

  for (const width of [1920, 1440, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/uz`, { waitUntil: "load", timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1600);

    const m = await page.evaluate(() => {
      const media = document.querySelector("[data-hero-media]");
      if (!media) return null;
      const mask = media.style.maskImage || getComputedStyle(media).maskImage || "";
      const px = [...mask.matchAll(/([\d.]+)px/g)].map((x) => +x[1]);
      const lines = [...document.querySelectorAll("[data-hero-line]")];
      const copyRight = Math.max(
        ...lines.map((l) => l.getBoundingClientRect().left + l.scrollWidth),
        document.querySelector("[data-hero-cta]").getBoundingClientRect().right,
      );
      return {
        gradient: /gradient/.test(mask),
        from: px[0] ?? 0,
        to: px[px.length - 1] ?? 0,
        copyRight,
      };
    });

    if (!m || !m.gradient) {
      problems.push(`[${width}] hero media has no feathered edge — it will read as a card`);
    } else {
      const span = m.to - m.from;
      if (span < 200) {
        problems.push(`[${width}] media dissolve only ${Math.round(span)}px wide — reads as an edge`);
      }
      const alpha = alphaAt((m.copyRight - m.from) / span);
      if (alpha > 0.06) {
        problems.push(
          `[${width}] footage ${(alpha * 100).toFixed(1)}% opaque behind the copy — hurts readability`,
        );
      }
      // Where the picture reads as "starting": the half-opacity point.
      let half = m.from;
      for (let i = 1; i < STOPS.length; i++) {
        if (STOPS[i][1] >= 0.5) {
          const [p0, a0] = STOPS[i - 1];
          const [p1, a1] = STOPS[i];
          half = m.from + span * (p0 + (p1 - p0) * ((0.5 - a0) / (a1 - a0)));
          break;
        }
      }
      if (half - m.copyRight < 80) {
        problems.push(
          `[${width}] footage reaches half opacity only ${Math.round(half - m.copyRight)}px past the copy — too close to the type`,
        );
      }
    }

    await page.screenshot({ path: path.join(OUT, `hero-edge-${width}.png`) });
    await context.close();
  }
}

await browser.close();

if (problems.length) {
  console.log("PROBLEMS FOUND:\n");
  problems.forEach((p) => console.log("- " + p));
  process.exitCode = 1;
} else {
  console.log(
    "OK — no overflow, no console errors, reduced-motion content visible, hero media edge feathered.",
  );
}
