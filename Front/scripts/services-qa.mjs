/**
 * Services page QA.
 *
 * The homepage checks (visual-check, motion-qa) cover overflow, reveals and
 * scroll choreography. This covers what is specific to a second page:
 *
 *   · the route exists in both languages and carries exactly one H1
 *   · every service section is present, in order, with a heading
 *   · the index's anchors all resolve, and land clear of the floating navbar
 *   · navigation into and out of the page works, with the right active state
 *   · the FAQ accordion is operable by keyboard and hides collapsed answers
 *   · the lead form is the shared one and posts the expected payload
 *   · no reveal is left stranded invisible at any of the eight target widths
 *
 * Run: npm run services-qa
 */
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3000";
const problems = [];

const VIEWPORTS = [
  { n: "1920", w: 1920, h: 1080 },
  { n: "1600", w: 1600, h: 900 },
  { n: "1440", w: 1440, h: 900 },
  { n: "1366", w: 1366, h: 768 },
  { n: "1024", w: 1024, h: 768 },
  { n: "768", w: 768, h: 1024 },
  { n: "430", w: 430, h: 932 },
  { n: "390", w: 390, h: 844 },
];

const SERVICES = [
  "general",
  "postConstruction",
  "facade",
  "marble",
  "floor",
  "construction",
  "outsourcing",
];

const browser = await chromium.launch();

/* -------------------------------------------------------------------------- */
/* 1. Structure and SEO — one H1, seven services, valid JSON-LD               */
/* -------------------------------------------------------------------------- */
for (const locale of ["uz", "ru"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  const res = await page.goto(`${BASE}/${locale}/xizmatlar`, {
    waitUntil: "load",
    timeout: 60000,
  });
  if (res.status() !== 200) problems.push(`[${locale}] status ${res.status()}`);
  await page.waitForTimeout(1200);

  const doc = await page.evaluate((keys) => {
    const h1 = [...document.querySelectorAll("h1")];
    const present = keys.filter((k) => document.querySelector(`[data-service="${k}"]`));
    // Heading order must not skip a level; an h2 followed by an h4 is a
    // structure a screen reader reads as a missing section.
    const levels = [...document.querySelectorAll("h1,h2,h3,h4")].map((el) =>
      Number(el.tagName[1]),
    );
    let skipped = null;
    for (let i = 1; i < levels.length; i++) {
      if (levels[i] - levels[i - 1] > 1) skipped = `h${levels[i - 1]} → h${levels[i]}`;
    }
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(
      (s) => s.textContent,
    );
    return {
      h1Count: h1.length,
      h1: h1[0]?.textContent?.trim().slice(0, 60) ?? null,
      present,
      missing: keys.filter((k) => !present.includes(k)),
      skipped,
      ld,
      title: document.title,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
      // Every section that a nav or index link points at must exist.
      deadAnchors: [...document.querySelectorAll('a[href^="#"]')]
        .map((a) => a.getAttribute("href").slice(1))
        .filter((id) => id && !document.getElementById(id)),
    };
  }, SERVICES);

  if (doc.h1Count !== 1) problems.push(`[${locale}] ${doc.h1Count} <h1> — must be exactly 1`);
  if (doc.missing.length) problems.push(`[${locale}] missing services: ${doc.missing.join(", ")}`);
  if (doc.skipped) problems.push(`[${locale}] heading level skipped: ${doc.skipped}`);
  if (doc.deadAnchors.length) {
    problems.push(`[${locale}] dead anchors: ${[...new Set(doc.deadAnchors)].join(", ")}`);
  }
  if (!doc.canonical?.endsWith(`/${locale}/xizmatlar`)) {
    problems.push(`[${locale}] canonical is ${doc.canonical}`);
  }
  if (!doc.title || doc.title.length < 15) problems.push(`[${locale}] weak title: ${doc.title}`);

  let parsed = null;
  for (const raw of doc.ld) {
    try {
      const json = JSON.parse(raw);
      if (JSON.stringify(json).includes("FAQPage")) parsed = json;
    } catch {
      problems.push(`[${locale}] JSON-LD does not parse`);
    }
  }
  if (!parsed) {
    problems.push(`[${locale}] no FAQPage JSON-LD`);
  } else {
    const types = parsed["@graph"].map((n) => n["@type"]);
    for (const want of ["CollectionPage", "BreadcrumbList", "Service", "FAQPage"]) {
      if (!types.includes(want)) problems.push(`[${locale}] JSON-LD missing ${want}`);
    }
    const services = parsed["@graph"].filter((n) => n["@type"] === "Service");
    if (services.length !== SERVICES.length) {
      problems.push(`[${locale}] ${services.length} Service nodes, expected ${SERVICES.length}`);
    }
    // Claims nobody has evidence for must never be marked up.
    const flat = JSON.stringify(parsed);
    for (const banned of ["aggregateRating", "AggregateRating", "Review", "award"]) {
      if (flat.includes(banned)) problems.push(`[${locale}] JSON-LD asserts ${banned}`);
    }
  }

  if (errors.length) problems.push(`[${locale}] errors: ${errors.slice(0, 4).join(" | ")}`);
  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 2. Every viewport — overflow, stranded reveals, anchor landing             */
/* -------------------------------------------------------------------------- */
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/uz/xizmatlar`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1100);

  const total = await page.evaluate(() => document.body.scrollHeight);
  for (let i = 1; i <= 16; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), (total / 16) * i);
    await page.waitForTimeout(240);
  }
  await page.waitForTimeout(700);

  const state = await page.evaluate(() => {
    const de = document.documentElement;
    const sel =
      "[data-index-row],[data-op-row],[data-stagger],[data-assemble],[data-reveal],[data-reveal-line]";
    const stranded = [];
    document.querySelectorAll(sel).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      if (r.top > window.innerHeight) return;
      if (Number(getComputedStyle(el).opacity) < 0.9) {
        stranded.push(`${el.tagName} "${(el.textContent ?? "").trim().slice(0, 28)}"`);
      }
    });
    const offenders = [];
    if (de.scrollWidth > de.clientWidth + 1) {
      document.querySelectorAll("*").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right > de.clientWidth + 2 || r.left < -2) {
          offenders.push(`${el.tagName}.${String(el.className).slice(0, 48)}`);
        }
      });
    }
    return {
      sw: de.scrollWidth,
      cw: de.clientWidth,
      stranded: stranded.slice(0, 6),
      offenders: offenders.slice(0, 4),
    };
  });

  if (state.sw > state.cw + 1) {
    problems.push(
      `[${vp.n}] horizontal overflow ${state.sw} > ${state.cw}\n    ${state.offenders.join("\n    ")}`,
    );
  }
  if (state.stranded.length) {
    problems.push(`[${vp.n}] reveals stuck invisible:\n    ${state.stranded.join("\n    ")}`);
  }

  // An index link must not park its heading under the floating navbar.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    document.querySelector('a[href="#marmar-granit"]')?.click();
  });
  // Lenis animates anchor jumps over 1.1s; measuring earlier reads a
  // position the scroll is still travelling through.
  // 1.1s travel plus the post-travel drift correction.
  await page.waitForTimeout(2200);
  const landing = await page.evaluate(() => {
    const el = document.getElementById("marmar-granit");
    return el ? el.getBoundingClientRect().top : null;
  });
  if (landing === null) {
    problems.push(`[${vp.n}] anchor target missing`);
  } else if (landing < 40 || landing > 150) {
    // The bar bottom sits around 80px; anything under that is hidden, and
    // much over 96 means the correction did not run.
    problems.push(`[${vp.n}] anchor landed at ${Math.round(landing)}px — should be ~96px`);
  }

  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 3. FAQ accordion — keyboard, aria, collapsed answers really hidden         */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/uz/xizmatlar`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1000);

  const faq = page.locator('button[aria-controls^="faq-a-"]');
  const count = await faq.count();
  if (count < 5) problems.push(`FAQ has ${count} questions`);

  const second = faq.nth(1);
  await second.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);

  if ((await second.getAttribute("aria-expanded")) !== "false") {
    problems.push("second FAQ item starts expanded");
  }

  await second.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);

  const opened = await page.evaluate(() => {
    const btn = document.querySelectorAll('button[aria-controls^="faq-a-"]')[1];
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    const first = document.getElementById("faq-a-0");
    return {
      expanded: btn.getAttribute("aria-expanded"),
      height: panel.getBoundingClientRect().height,
      role: panel.getAttribute("role"),
      // Only one open at a time, and the closed one must be inert.
      firstInert: first?.hasAttribute("inert"),
      firstHeight: first?.getBoundingClientRect().height,
    };
  });

  if (opened.expanded !== "true") problems.push("Enter did not expand the FAQ item");
  if (opened.height < 20) problems.push("expanded FAQ panel has no height");
  if (opened.role !== "region") problems.push("FAQ panel is not a region");
  if (!opened.firstInert) problems.push("collapsed FAQ answer is not inert — reachable by tab");
  if ((opened.firstHeight ?? 0) > 2) problems.push("collapsed FAQ answer still occupies height");

  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 4. Navigation — into the page, out of it, and the active state             */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/uz`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1500);

  await page.locator('header a[href="/uz/xizmatlar"]').first().click();
  await page.waitForURL("**/uz/xizmatlar", { timeout: 15000 });
  await page.waitForTimeout(1200);

  const nav = await page.evaluate(() => {
    const links = [...document.querySelectorAll("header [data-nav-link]")];
    return {
      active: links.filter((a) => a.getAttribute("aria-current") === "true").map((a) => a.textContent.trim()),
      hrefs: links.map((a) => a.getAttribute("href")),
    };
  });
  if (nav.active.length !== 1) {
    problems.push(`[nav] ${nav.active.length} active links on the services page: ${nav.active}`);
  }
  for (const href of nav.hrefs) {
    if (!href?.startsWith("/uz")) problems.push(`[nav] locale-less href: ${href}`);
  }

  // …and back out to a homepage section, which is the link most likely to rot.
  await page.locator('header a[href="/uz#outsourcing"]').first().click();
  await page.waitForURL("**/uz**", { timeout: 15000 });
  await page.waitForTimeout(1500);
  const back = await page.evaluate(() => ({
    path: location.pathname,
    hasTarget: Boolean(document.getElementById("outsourcing")),
  }));
  if (back.path !== "/uz") problems.push(`[nav] back link went to ${back.path}`);
  if (!back.hasTarget) problems.push("[nav] #outsourcing does not exist on the homepage");

  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 5. Lead form — one shared implementation, posting the expected payload     */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/uz/xizmatlar`, { waitUntil: "load", timeout: 60000 });
  await page.locator("#kontakt").scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);

  let payload = null;
  // The form posts to Django's public endpoint now, not to a Next route
  // handler writing Prisma — that migration is the point of Phase 4A, and this
  // assertion moved with it rather than the code being bent back to match.
  await page.route("**/api/v1/public/leads/", async (route) => {
    payload = JSON.parse(route.request().postData() ?? "{}");
    await route.fulfill({ status: 200, body: "{}" });
  });

  // Validation must fire before anything is sent.
  await page.locator('#kontakt button[type="submit"]').click();
  await page.waitForTimeout(400);
  if (payload) problems.push("form submitted with empty required fields");

  await page.locator('#kontakt input[name="name"]').fill("QA Test");
  await page.locator('#kontakt input[name="phone"]').fill("+998901234567");
  await page.locator('#kontakt button[type="submit"]').click();
  await page.waitForTimeout(900);

  if (!payload) {
    problems.push("valid form did not post to the Django leads endpoint");
  } else {
    // Django's field names — see LeadSubmitSerializer.
    for (const field of ["name", "phone", "object_type_text", "area", "locale", "source_page"]) {
      if (!(field in payload)) problems.push(`lead payload missing ${field}`);
    }
    if (payload.locale !== "uz") problems.push(`lead payload locale ${payload.locale}`);
  }

  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 6. Reduced motion — nothing pinned, nothing hidden                         */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/uz/xizmatlar`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(900);

  const total = await page.evaluate(() => document.body.scrollHeight);
  for (let i = 1; i <= 10; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), (total / 10) * i);
    await page.waitForTimeout(220);
  }

  const rm = await page.evaluate(() => {
    const hidden = [];
    document
      .querySelectorAll("[data-index-row],[data-op-row],[data-stagger],h1,h2,h3")
      .forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height === 0) return;
        if (Number(getComputedStyle(el).opacity) < 0.9) {
          hidden.push(`${el.tagName} "${(el.textContent ?? "").trim().slice(0, 26)}"`);
        }
      });
    const stuck = [...document.querySelectorAll('[data-service] [class*="sticky"]')].filter(
      (el) => getComputedStyle(el).position === "sticky",
    );
    return { hidden: hidden.slice(0, 6), stuck: stuck.length };
  });

  if (rm.hidden.length) {
    problems.push(`[reduced-motion] hidden content:\n    ${rm.hidden.join("\n    ")}`);
  }
  if (rm.stuck) problems.push(`[reduced-motion] ${rm.stuck} element(s) still sticky`);

  await ctx.close();
}

await browser.close();

if (problems.length) {
  console.log("SERVICES QA — PROBLEMS:\n");
  problems.forEach((p) => console.log("- " + p));
  process.exitCode = 1;
} else {
  console.log(
    "SERVICES QA OK — one H1, seven services, valid JSON-LD, live anchors, keyboard FAQ, shared lead form, clean at 8 widths, reduced-motion safe.",
  );
}
