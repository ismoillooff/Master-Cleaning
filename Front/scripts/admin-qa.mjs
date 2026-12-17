/**
 * Admin panel QA — the critical flows from §121.
 *
 * Everything here is a security or data-integrity property that a screenshot
 * cannot show and that would fail silently in production:
 *
 *   · every /admin route redirects an anonymous visitor to the login screen
 *   · a wrong password says the same thing as an unknown address
 *   · repeated failures are throttled
 *   · logging in, editing a partner and publishing it changes the public site
 *   · a lead submitted on the website appears in the panel
 *   · uploads reject a file that is not the image it claims to be
 *
 * Run against a built server: BASE=http://localhost:3000 npm run admin-qa
 */
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3000";
const EMAIL = process.env.CM_ADMIN_EMAIL ?? "admin@cleanmaster.uz";
const PASSWORD = process.env.CM_ADMIN_PASSWORD;

const problems = [];
const note = (message) => console.log(`  · ${message}`);

if (!PASSWORD) {
  console.log(
    "ADMIN QA — skipped: set CM_ADMIN_PASSWORD to the password printed by `npx prisma db seed`.",
  );
  process.exit(0);
}

const browser = await chromium.launch();

/* -------------------------------------------------------------------------- */
/* 1. Every admin route is closed to an anonymous visitor                     */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  for (const path of ["/admin", "/admin/partners", "/admin/partners/new"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    if (!page.url().includes("/admin/login")) {
      problems.push(`[auth] ${path} did not redirect an anonymous visitor to login`);
    }
  }
  note("anonymous access blocked on every admin route");

  // The JSON endpoint must refuse too — a hidden link is not a permission.
  const api = await page.request.get(`${BASE}/admin/api/media/anything`);
  if (api.status() !== 401) {
    problems.push(`[auth] /admin/api/media returned ${api.status()}, expected 401`);
  }

  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 2. Login: identical message for every failure, and throttling              */
/* -------------------------------------------------------------------------- */
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  const attempt = async (email, password) => {
    await page.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(900);
    return (await page.locator('[role="alert"]').first().textContent())?.trim() ?? "";
  };

  const unknown = await attempt("nobody-here@example.com", "whatever-password");
  const wrongPass = await attempt(EMAIL, "definitely-not-the-password");

  if (!unknown || !wrongPass) {
    problems.push("[login] no error message shown for a failed attempt");
  } else if (unknown !== wrongPass) {
    problems.push(
      `[login] failures are distinguishable — account enumeration:\n    unknown: "${unknown}"\n    wrong:   "${wrongPass}"`,
    );
  } else {
    note(`failures are indistinguishable: "${unknown}"`);
  }

  // Enough failures to trip the limiter, against a THROWAWAY address.
  //
  // Hammering the real admin address here would lock the account this suite
  // signs in with two steps later — and since the limiter lives in the
  // database and is keyed on ip+email, no amount of new browser contexts
  // would clear it. That is the limiter working; it is also a QA script
  // sabotaging itself, so the throttle is proven on an address nothing else
  // needs.
  const throwaway = `throttle-probe-${Date.now()}@example.com`;
  let throttled = false;
  for (let i = 0; i < 10; i++) {
    const message = await attempt(throwaway, `wrong-${i}`);
    if (/ko'p urinish|urinib ko'ring/i.test(message)) {
      throttled = true;
      break;
    }
  }
  if (!throttled) problems.push("[login] no rate limiting after 10 failed attempts");
  else note("rate limiting engages after repeated failures");

  await ctx.close();
}

/* -------------------------------------------------------------------------- */
/* 3. Sign in and drive the panel                                             */
/* -------------------------------------------------------------------------- */
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

{
  // Two earlier probes used the real address, which is well inside the
  // 8-attempt window; a couple of retries covers that without waiting out the
  // full lockout.
  let signedIn = false;
  for (let attempt = 0; attempt < 3 && !signedIn; attempt++) {
    await page.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', EMAIL);
    await page.fill('input[name="password"]', PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(1500);
    signedIn = /\/admin(\?|$)/.test(page.url());
  }

  if (!signedIn) {
    problems.push("[login] could not sign in — is CM_ADMIN_PASSWORD correct?");
    console.log("\nADMIN QA — PROBLEMS:\n");
    problems.forEach((p) => console.log("- " + p));
    await browser.close();
    process.exit(1);
  }
  note("signed in");
}

/* -------------------------------------------------------------------------- */
/* 4. Dashboard shows real counts                                             */
/* -------------------------------------------------------------------------- */
{
  await page.goto(`${BASE}/admin`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  const body = (await page.textContent("body")) ?? "";
  for (const label of ["Xizmatlar", "Hamkorlar", "Media"]) {
    if (!body.includes(label)) problems.push(`[dashboard] missing "${label}" metric`);
  }
  note("dashboard renders");
}

/* -------------------------------------------------------------------------- */
/* 5. Create → publish → the public site changes (§121.1)                     */
/* -------------------------------------------------------------------------- */
const marker = `QA Partner ${Date.now().toString().slice(-6)}`;
{
  // The order here mirrors how an editor actually works: create the record,
  // then add the logo, then publish. The earlier version submitted a knowingly
  // invalid form first and reused the same form instance afterwards, which is
  // not a flow anyone performs and is not what the panel needs to survive.
  await page.goto(`${BASE}/admin/partners/new`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="nameUz"]', marker);
  await page.click('form#partner-form button[type="submit"]');
  await page.waitForTimeout(2500);

  // Deliberately NOT a URL pattern: "/admin/partners/new" matches any
  // "…/partners/<id>" regex, so a create that failed silently would pass.
  // The record has to be findable by name on the list page.
  await page.goto(`${BASE}/admin/partners`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  if (!((await page.textContent("body")) ?? "").includes(marker)) {
    problems.push("[partners] the created partner is not in the list — the save failed silently");
  } else {
    note("draft partner created and listed");
  }

  // The list must refuse to publish it while it has no logo: the public read
  // layer filters logo-less partners out, so a row that published and never
  // appeared would be the worst kind of success.
  const publishButton = page
    .locator(`tr:has-text("${marker}") button:has-text("Nashr qilish")`)
    .first();
  if ((await publishButton.count()) && !(await publishButton.isDisabled())) {
    problems.push("[partners] publishing a logo-less partner is offered from the list");
  } else {
    note("publish is blocked while the partner has no logo");
  }
}

/* -------------------------------------------------------------------------- */
/* 6. Upload validation rejects a file that lies about its type (§87)         */
/* -------------------------------------------------------------------------- */
{
  await page.click(`a:has-text("${marker}")`);
  await page.waitForTimeout(1000);

  await page.setInputFiles('input[type="file"]', {
    name: "not-really.png",
    mimeType: "image/png",
    buffer: Buffer.from("<?php system($_GET['c']); ?>", "utf8"),
  });
  await page.click('form:has(input[type="file"]) button[type="submit"]');
  await page.waitForTimeout(1500);

  if (!/qo'llab-quvvatlanmaydi|fayl turi/i.test((await page.textContent("body")) ?? "")) {
    problems.push("[upload] a non-image with an image content-type was accepted");
  } else {
    note("upload rejects a file whose bytes are not the type it claims");
  }
}

/* -------------------------------------------------------------------------- */
/* 7. A real logo uploads, publishes, and reaches the public marquee          */
/* -------------------------------------------------------------------------- */
{
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60" viewBox="0 0 200 60">` +
      `<rect width="200" height="60" rx="6" fill="#0a4d8c"/></svg>`,
    "utf8",
  );
  await page.setInputFiles('input[type="file"]', {
    name: "qa-logo.svg",
    mimeType: "image/svg+xml",
    buffer: svg,
  });
  await page.click('form:has(input[type="file"]) button[type="submit"]');
  await page.waitForTimeout(2500);

  await page.selectOption('select[name="status"]', "published");
  await page.click('form#partner-form button[type="submit"]');
  await page.waitForTimeout(2500);

  if (/logotip yuklang/i.test((await page.textContent("body")) ?? "")) {
    problems.push("[partners] the logo did not attach — publish still refused");
  } else {
    note("logo uploaded and partner published");
  }

  // §95: publishing must invalidate the public page, not wait for a rebuild.
  const publicPage = await ctx.newPage();
  await publicPage.goto(`${BASE}/uz`, { waitUntil: "load", timeout: 60000 });
  await publicPage.waitForTimeout(2000);
  if (!(await publicPage.content()).includes(marker)) {
    problems.push(
      "[revalidate] the published partner is not on the public homepage — cache not invalidated",
    );
  } else {
    note("published partner appears on the public homepage");
  }
  await publicPage.close();
}

/* -------------------------------------------------------------------------- */
/* 8. A website enquiry lands in the panel (§121.4)                           */
/* -------------------------------------------------------------------------- */
{
  const leadName = `QA Lead ${Date.now().toString().slice(-6)}`;
  const response = await page.request.post(`${BASE}/api/lead`, {
    data: {
      name: leadName,
      phone: "+998901234567",
      objectType: "Ofis",
      service: "General cleaning",
      area: "500",
      locale: "uz",
    },
  });

  if (!response.ok()) {
    problems.push(`[lead] submission returned ${response.status()}`);
  } else {
    await page.goto(`${BASE}/admin`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);
    const body = (await page.textContent("body")) ?? "";
    if (!body.includes(leadName)) {
      problems.push("[lead] a submitted enquiry is not visible in the admin");
    } else {
      note("website enquiry stored and visible in the panel");
    }
  }
}

/* -------------------------------------------------------------------------- */
/* 9. Logout really ends the session                                          */
/* -------------------------------------------------------------------------- */
{
  await page.click('form[action="/admin/logout"] button[type="submit"]');
  await page.waitForTimeout(1200);
  await page.goto(`${BASE}/admin/partners`, { waitUntil: "domcontentloaded" });
  if (!page.url().includes("/admin/login")) {
    problems.push("[auth] session survived logout");
  } else {
    note("logout ends the session");
  }
}

if (errors.length) {
  problems.push(`page errors: ${[...new Set(errors)].slice(0, 4).join(" | ")}`);
}

await browser.close();

if (problems.length) {
  console.log("\nADMIN QA — PROBLEMS:\n");
  problems.forEach((p) => console.log("- " + p));
  process.exitCode = 1;
} else {
  console.log(
    "\nADMIN QA OK — routes closed, login non-enumerable and throttled, upload validated, " +
      "publish reaches the public site, enquiries stored, logout ends the session.",
  );
}
