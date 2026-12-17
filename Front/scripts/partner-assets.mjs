/**
 * Partner logo asset audit.
 *
 * A logo can be sized perfectly in CSS and still look lost in its tile, because
 * the failure is usually in the FILE: an export with 20% transparent canvas
 * baked around the mark renders at 80% of the size the stylesheet asked for,
 * and no amount of `max-height` tuning gets it back. `max-width: 78%` on an
 * asset that is 40% empty is really `max-width: 47%`.
 *
 * So this measures what is actually painted. Each logo is decoded in a real
 * browser and its alpha channel scanned for the tight bounding box of visible
 * pixels. What comes back is the difference between the file's box and the
 * mark's box — which is the number to act on.
 *
 * Reports, per asset:
 *   · format, intrinsic size, file weight
 *   · dead transparent margin on each side, as a percentage
 *   · how far the mark's optical centre sits from the file's centre
 *   · an opaque background baked into the file
 *   · raster resolution against the size the marquee renders at
 *   · a suggested `logoScale` for anything that still needs a nudge
 *
 * Run: npm run partner-assets
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "public", "images", "partners");
const manifestPath = path.join(root, "src", "content", "partners.ts");

/** Largest height the marquee ever paints a logo at, ×2 for retina. */
const RENDER_H = 62;
const RENDER_W = 176;

const MIME = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
};

if (!fs.existsSync(dir)) {
  console.log("[partner-assets] public/images/partners does not exist yet — nothing to audit.");
  process.exit(0);
}

/** One level deep, so the `_preview` set is audited on the same terms. */
const list = (d, prefix = "") =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? prefix
        ? []
        : list(path.join(d, e.name), `${e.name}/`)
      : MIME[path.extname(e.name).toLowerCase()]
        ? [prefix + e.name]
        : [],
  );

const files = list(dir);
if (!files.length) {
  console.log("[partner-assets] no logo files yet — nothing to audit.");
  process.exit(0);
}

/* Declared entries, read straight out of the manifest so the two cannot drift. */
const manifest = fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath, "utf8") : "";
const declared = new Map();
for (const m of manifest.matchAll(
  /id:\s*"([^"]+)"[\s\S]*?logo:\s*"([^"]+)"[\s\S]*?width:\s*(\d+),\s*\n\s*height:\s*(\d+)/g,
)) {
  declared.set(path.basename(m[2]), { id: m[1], width: +m[3], height: +m[4] });
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<body></body>");

const warnings = [];
const rows = [];

for (const file of files.sort()) {
  const ext = path.extname(file).toLowerCase();
  const buf = fs.readFileSync(path.join(dir, file));
  const uri = `data:${MIME[ext]};base64,${buf.toString("base64")}`;

  const probe = await page.evaluate(async (src) => {
    const img = new Image();
    img.decoding = "sync";
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new Error("decode failed"));
      img.src = src;
    });

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return { error: "no intrinsic size (SVG without width/height or viewBox?)" };

    // Fixed sampling grid: precision is in percentages, not device pixels.
    const S = 320;
    const k = Math.min(S / iw, S / ih);
    const w = Math.max(1, Math.round(iw * k));
    const h = Math.max(1, Math.round(ih * k));

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const { data } = ctx.getImageData(0, 0, w, h);
    let minX = w, minY = h, maxX = -1, maxY = -1;
    let opaque = 0;
    let sumX = 0, sumY = 0, weight = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = data[(y * w + x) * 4 + 3];
        if (a > 250) opaque++;
        if (a <= 8) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        // Ink-weighted centroid: where the mark LOOKS centred, which is not
        // the middle of its bounding box when one end is heavier.
        sumX += x * a;
        sumY += y * a;
        weight += a;
      }
    }

    if (maxX < 0) return { error: "renders completely transparent" };

    const corner = (x, y) => {
      const i = (y * w + x) * 4;
      return { a: data[i + 3], r: data[i], g: data[i + 1], b: data[i + 2] };
    };
    const corners = [corner(0, 0), corner(w - 1, 0), corner(0, h - 1), corner(w - 1, h - 1)];

    return {
      iw,
      ih,
      w,
      h,
      left: (minX / w) * 100,
      right: ((w - 1 - maxX) / w) * 100,
      top: (minY / h) * 100,
      bottom: ((h - 1 - maxY) / h) * 100,
      inkX: ((sumX / weight - (minX + maxX) / 2) / w) * 100,
      inkY: ((sumY / weight - (minY + maxY) / 2) / h) * 100,
      coverage: (opaque / (w * h)) * 100,
      // An export with the brand's white card baked in: every corner opaque
      // and light. In a tile it reads as a second, slightly wrong card.
      bakedBackground: corners.every((p) => p.a > 250 && p.r > 235 && p.g > 235 && p.b > 235),
    };
  }, uri);

  const entry = declared.get(path.basename(file));
  const kb = buf.length / 1024;
  const name = entry ? `${file} (${entry.id})` : `${file} — NOT DECLARED in partners.ts`;

  if (probe.error) {
    warnings.push(`${file}: ${probe.error}`);
    rows.push({ name, note: probe.error });
    continue;
  }

  const pad = { l: probe.left, r: probe.right, t: probe.top, b: probe.bottom };
  const maxPad = Math.max(pad.l, pad.r, pad.t, pad.b);
  // Live share of the file's box that the mark actually occupies. The tile's
  // max-width/max-height are multiplied by this before the reader sees them.
  const fill = ((100 - pad.l - pad.r) / 100) * ((100 - pad.t - pad.b) / 100) * 100;

  rows.push({
    name,
    line1: `${ext.slice(1).toUpperCase()}  ${probe.iw}×${probe.ih}  ${kb.toFixed(1)}KB  ratio ${(probe.iw / probe.ih).toFixed(2)}`,
    line2: `margin L${pad.l.toFixed(1)}% R${pad.r.toFixed(1)}% T${pad.t.toFixed(1)}% B${pad.b.toFixed(1)}%  ·  mark fills ${fill.toFixed(0)}% of the file`,
    line3: `optical offset x${probe.inkX >= 0 ? "+" : ""}${probe.inkX.toFixed(1)}% y${probe.inkY >= 0 ? "+" : ""}${probe.inkY.toFixed(1)}%`,
  });

  /* ---- What actually needs fixing ------------------------------------- */
  if (!entry) {
    warnings.push(`${file}: file present but no entry in partners.ts — it will never render`);
  }
  if (entry && (entry.width !== probe.iw || entry.height !== probe.ih)) {
    warnings.push(
      `${file}: declared ${entry.width}×${entry.height} but the file is ${probe.iw}×${probe.ih} — the reserved box is wrong`,
    );
  }
  if (maxPad > 6) {
    const side = Object.entries(pad).sort((a, b) => b[1] - a[1])[0];
    warnings.push(
      `${file}: ${maxPad.toFixed(1)}% dead canvas on the ${{ l: "left", r: "right", t: "top", b: "bottom" }[side[0]]} — ` +
        `crop it, or the mark renders at ${fill.toFixed(0)}% of the size the CSS asks for` +
        (fill < 80 ? `  (suggested stopgap: logoScale: ${(1 / Math.sqrt(fill / 100)).toFixed(2)})` : ""),
    );
  }
  // Generous, because a symbol-plus-wordmark lockup is legitimately
  // left-heavy and always will be — this is only meant to catch a mark whose
  // weight is so lopsided that centring its bounding box centres nothing.
  if (Math.abs(probe.inkX) > 16 || Math.abs(probe.inkY) > 14) {
    warnings.push(
      `${file}: the mark's weight sits x${probe.inkX.toFixed(1)}% y${probe.inkY.toFixed(1)}% off the middle of its own box — ` +
        `centred by geometry it will read as off-centre beside the others`,
    );
  }
  if (probe.bakedBackground) {
    warnings.push(`${file}: opaque light background baked into the file — ask for the transparent version`);
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    warnings.push(`${file}: JPEG cannot be transparent — a white rectangle will sit inside the tile`);
  }
  if (ext !== ".svg") {
    const needW = RENDER_W * 2;
    const needH = RENDER_H * 2;
    if (probe.iw < needW * 0.75 && probe.ih < needH * 0.75) {
      warnings.push(
        `${file}: ${probe.iw}×${probe.ih} is thin for a ${RENDER_W}×${RENDER_H} tile on a 2× screen — ask for SVG or a larger export`,
      );
    }
    if (kb > 200) warnings.push(`${file}: ${kb.toFixed(0)}KB for a marquee logo — compress it`);
  }
}

await browser.close();

console.log(`\n[partner-assets] ${files.length} file(s) in public/images/partners\n`);
for (const r of rows) {
  console.log(`  ${r.name}`);
  if (r.note) console.log(`    ${r.note}\n`);
  else console.log(`    ${r.line1}\n    ${r.line2}\n    ${r.line3}\n`);
}

/* Declared but missing — the opposite failure, and a broken image on the page. */
for (const [file, entry] of declared) {
  // `files` may be one level deep (`_preview/mark-01.svg`); `declared` is
  // keyed by basename, so compare on that.
  if (!files.some((f) => path.basename(f) === file)) {
    warnings.push(`${entry.id}: partners.ts points at ${file}, which is not in public/images/partners`);
  }
}

if (warnings.length) {
  console.log("ASSETS NEEDING WORK:\n");
  warnings.forEach((w) => console.log("- " + w));
  process.exitCode = 1;
} else {
  console.log(
    "ASSETS OK — every mark is tightly cropped, optically centred, transparent and large enough for its tile.",
  );
}
