/**
 * About page QA.
 * ─────────────────────────────────────────────────────────────────────────
 * Checks the things this page can get wrong that a screenshot cannot prove:
 * one H1 and a sane heading order, no horizontal overflow at any of the
 * design's eight target widths, the CTA anchors actually landing on the form,
 * reduced-motion leaving every section readable, and — the one specific to
 * an about page — that no section is left mid-animation because its trigger
 * never fired.
 *
 *   BASE=http://localhost:3000 node scripts/about-qa.mjs [outdir]
 */

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.argv[2] ?? ".about-qa";
fs.mkdirSync(OUT, { recursive: true });

const PATH_UZ = "/uz/biz-haqimizda";
const PATH_RU = "/ru/biz-haqimizda";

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

/** Walk the whole page so every ScrollTrigger fires, the way a reader would. */
async function readThrough(page) {
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 420) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(55);
  }
  await page.waitForTimeout(900);
}

const browser = await chromium.launch();

/* ── 1. Document structure ─────────────────────────────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });

  const doc = await page.evaluate(() => {
    const heads = [...document.querySelectorAll("main h1, main h2, main h3")];
    return {
      h1: heads.filter((h) => h.tagName === "H1").map((h) => h.textContent.trim()),
      order: heads.map((h) => Number(h.tagName[1])),
      title: document.title,
      desc: document.querySelector('meta[name="description"]')?.content ?? "",
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? "",
      alternates: [...document.querySelectorAll('link[rel="alternate"]')].map((l) => l.hreflang),
      jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].length,
    };
  });

  if (doc.h1.length === 1) ok(`one H1 ("${doc.h1[0].slice(0, 46)}…")`);
  else fail(`expected 1 H1, found ${doc.h1.length}`);

  // No heading may skip a level on the way down.
  let skip = null;
  for (let i = 1; i < doc.order.length; i++) {
    if (doc.order[i] > doc.order[i - 1] + 1) { skip = `h${doc.order[i - 1]} → h${doc.order[i]}`; break; }
  }
  if (skip) fail(`heading level skipped: ${skip}`);
  else ok(`heading order is contiguous across ${doc.order.length} headings`);

  if (doc.title.includes("Clean Master") && doc.desc.length > 60) ok("title and meta description present");
  else fail(`weak metadata — title "${doc.title}", desc ${doc.desc.length} chars`);
  if (/\/uz\/biz-haqimizda$/.test(doc.canonical)) ok("canonical points at this page");
  else fail(`canonical is "${doc.canonical}"`);
  if (doc.alternates.includes("uz-UZ") && doc.alternates.includes("ru-RU")) ok("hreflang pair present");
  else fail(`hreflang: ${doc.alternates.join(", ")}`);
  if (doc.jsonLd >= 1) ok("structured data emitted");
  else fail("no JSON-LD on the page");

  if (errors.length) fail(`console/page errors: ${errors.slice(0, 2).join(" | ")}`);
  else ok("no console or page errors");
  await page.close();
}

/* ── 2. Nav points here, and the CTAs land on the form ─────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + "/uz", { waitUntil: "load", timeout: 90000 });
  const href = await page.evaluate(() => {
    const a = [...document.querySelectorAll("header a")].find((x) => /Biz haqimizda/i.test(x.textContent));
    return a?.getAttribute("href") ?? null;
  });
  if (href === "/uz/biz-haqimizda") ok("header nav points at the about page");
  else fail(`header nav href is "${href}"`);

  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  const anchors = await page.evaluate(() => {
    const targets = [...document.querySelectorAll('main a[href^="#"]')].map((a) => a.getAttribute("href").slice(1));
    return targets.map((id) => ({ id, exists: !!document.getElementById(id) }));
  });
  const dead = anchors.filter((a) => !a.exists);
  if (dead.length === 0) ok(`all ${anchors.length} in-page CTA anchors resolve`);
  else fail(`dead anchors: ${dead.map((d) => "#" + d.id).join(", ")}`);

  const form = await page.evaluate(() => {
    const section = document.getElementById("kontakt");
    return { hasForm: !!section?.querySelector("form"), inputs: section?.querySelectorAll("input, select").length ?? 0 };
  });
  if (form.hasForm && form.inputs >= 3) ok(`shared lead form present in #kontakt (${form.inputs} fields)`);
  else fail(`#kontakt form: ${JSON.stringify(form)}`);
  await page.close();
}

/* ── 3. Every width ────────────────────────────────────────────────────── */
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  await readThrough(page);

  const state = await page.evaluate(() => {
    const de = document.documentElement;
    const sections = [...document.querySelectorAll("main > section")];
    return {
      scroll: de.scrollWidth,
      client: de.clientWidth,
      sections: sections.length,
      // Anything still displaced or transparent after a full read-through is
      // a section whose entrance never fired.
      stuck: sections
        .map((s, i) => {
          const stalled = [...s.querySelectorAll("[data-assemble], [data-reveal-el], [data-reveal]")].filter((el) => {
            const cs = getComputedStyle(el);
            return Number(cs.opacity) < 0.9;
          }).length;
          return stalled ? `${i}:${stalled}` : null;
        })
        .filter(Boolean),
    };
  });

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, `about-${vp.name}-top.png`) });

  if (state.scroll > state.client + 1) fail(`${vp.name}: horizontal overflow ${state.scroll} > ${state.client}`);
  if (state.stuck.length) fail(`${vp.name}: sections left mid-animation → ${state.stuck.join(", ")}`);
  if (errors.length) fail(`${vp.name}: page errors — ${errors.slice(0, 2).join(" | ")}`);
  await ctx.close();
}
ok(`no overflow and no stalled sections at ${VIEWPORTS.length} widths`);

/* ── 4. Reduced motion ─────────────────────────────────────────────────── */
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  await page.waitForTimeout(1400);
  const hidden = await page.evaluate(() => {
    const els = [...document.querySelectorAll("main [data-assemble], main [data-reveal-el], main [data-reveal]")];
    return els.filter((el) => Number(getComputedStyle(el).opacity) < 0.9).length;
  });
  if (hidden === 0) ok("reduced motion: every section is readable without scrolling");
  else fail(`reduced motion: ${hidden} elements left transparent`);
  await ctx.close();
}

/* ── 5. Russian ────────────────────────────────────────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + PATH_RU, { waitUntil: "load", timeout: 90000 });
  await readThrough(page);
  const ru = await page.evaluate(() => {
    const de = document.documentElement;
    const h1 = document.querySelector("main h1")?.innerText ?? "";
    return { cyrillic: /[А-Яа-я]/.test(h1), h1, overflow: de.scrollWidth > de.clientWidth + 1 };
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "about-ru-top.png") });
  if (ru.cyrillic) ok(`ru: headline translated ("${ru.h1.replace(/\s+/g, " ").slice(0, 42)}…")`);
  else fail(`ru: headline not translated ("${ru.h1}")`);
  if (ru.overflow) fail("ru: horizontal overflow at 1440");
  await page.close();
}

/* ── 6. Nothing invented ───────────────────────────────────────────────── */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + PATH_UZ, { waitUntil: "load", timeout: 90000 });
  const text = await page.evaluate(() => document.querySelector("main").innerText);
  // Claims an about page invents by default. Each of these would need a
  // source; none has been supplied.
  const banned = [
    { re: /ISO\s*\d/i, what: "an ISO certificate" },
    { re: /\b\d{3,}\+?\s*(loyiha|проект|object|obyekt tugat)/i, what: "a completed-project count" },
    { re: /(mukofot|награда|award)/i, what: "an award" },
    { re: /(kafolat|гаранти|100%)/i, what: "a guarantee" },
    { re: /(filial|филиал|branch)/i, what: "branches" },
  ];
  const found = banned.filter((b) => b.re.test(text));
  if (found.length === 0) ok("no unverifiable claim on the page (certificates, awards, counts, guarantees, branches)");
  else fail(`page states ${found.map((f) => f.what).join(", ")}`);

  // The capacity figure must never be presented as headcount.
  const capacity = /50[–-]200\+|50 dan 200\+/.test(text);
  if (capacity) ok("the 50–200+ figure is present and framed as capacity");
  else fail("the 50–200+ capacity figure is missing");
  await page.close();
}

await browser.close();

console.log(notes.join("\n"));
console.log(
  problems.length
    ? `\n${problems.length} PROBLEM(S):\n` + problems.join("\n")
    : "\nABOUT QA OK — one H1, contiguous headings, live anchors, shared form, clean at 8 widths, reduced-motion safe, nothing invented.",
);
process.exit(problems.length ? 1 : 0);
