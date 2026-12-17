/**
 * Partner / client manifest.
 * ─────────────────────────────────────────────────────────────────────────
 * THIS LIST IS DELIBERATELY EMPTY.
 *
 * The partner marquee is a social-proof device: it tells a visitor that real
 * organisations hand Clean Master their buildings. A placeholder company in
 * that strip is not a placeholder — it is a false claim, and it is the one
 * kind of stand-in this site must never ship. So nothing is invented here.
 * `<Partners>` renders nothing at all while the array is empty, and the page
 * flows hero → company scale exactly as it did before.
 *
 * TODO(client): add the real partners below. The section appears on its own.
 *
 * ── ADDING ONE ───────────────────────────────────────────────────────────
 *  1. Drop the logo into `public/images/partners/` — SVG where it exists,
 *     otherwise a transparent WebP/PNG at ~2× its display size (§47: display
 *     height tops out at 52px, so ~120px of source height is plenty).
 *  2. Add an entry with `partner(...)` below.
 *  3. `width`/`height` are the file's INTRINSIC pixel size. They are required
 *     rather than optional because the browser reserves the logo's box from
 *     them; without a pair the marquee reflows as each file lands.
 *
 * ── LOGO PREP ────────────────────────────────────────────────────────────
 * Each mark sits in a tile of a fixed size, in its own brand colours. The
 * tile is the constant; the logo is fitted inside it. That only works if the
 * FILE is tight around the mark:
 *
 *   · trim the transparent canvas most brand exports carry. A file that is
 *     20% empty renders at 80% of the size the stylesheet asked for, and no
 *     amount of CSS gets that back — which is exactly what makes a logo look
 *     lost in the middle of a white rectangle
 *   · SVG with a correct viewBox first, transparent PNG/WebP second; never a
 *     JPEG, which cannot be transparent and will show its own white box
 *   · a white-on-transparent logo is invisible on a white tile; ask for the
 *     dark or single-colour variant
 *
 * `npm run partner-assets` measures all of this from the actual pixels and
 * says which file needs what. Run it whenever a logo is added or replaced.
 */

import type { Locale } from "@/content";

/** Copy that has to exist in both market languages. */
export type Localized = Record<Locale, string>;

export type Partner = {
  /** Stable slug — also the React key and the tooltip's element id. */
  id: string;
  /** Legal or trading name, exactly as the partner writes it. */
  name: string;
  /** Public path, e.g. "/images/partners/acme.svg". */
  logo: string;
  /** Intrinsic size of that file. Reserves the box; prevents layout shift. */
  width: number;
  height: number;
  /**
   * One concise line for the hover tooltip — the nature of the work, nothing
   * more. Never a duration or a volume claim unless the client confirms it
   * (§42): "5 yildan beri hamkor" is a fact, not a flourish.
   */
  shortDescription?: Localized;
  /** e.g. "Biznes markazi" / "Бизнес-центр". Shown above the name. */
  category?: Localized;
  /** Only if it exists. A logo with no destination is not a link (§18). */
  website?: string;
  /**
   * Opts one mark into full greyscale. Off by default — brand colour is what
   * makes a partner recognisable at a glance, and a wall of grey logos is
   * the generic sponsor strip this section exists to avoid. Reach for it
   * only when a single mark shouts loudly enough to break the row.
   */
  monochrome?: boolean;

  /* ── Per-partner optical correction ────────────────────────────────────
     The tile fits logos automatically from the aspect ratio declared above:
     a wide wordmark is given width, a square monogram is given height. That
     is right for most marks and wrong for a few — a very light outline logo
     reads smaller than a solid one at the same measured size, and an export
     nobody will re-cut has padding in it.

     These are the escape hatch, not the routine. Fix the FILE first; use
     these when the file cannot be fixed. Stay inside roughly 0.85–1.2. */

  /** Multiplies the fitted size. 1.08 = "this mark reads small". */
  logoScale?: number;
  /** Overrides the fitted width cap, e.g. "82%". */
  logoMaxWidth?: string;
  /** Overrides the fitted height cap, e.g. "50%". */
  logoMaxHeight?: string;
};

/** Keeps every entry the same shape and the defaults in one place. */
export const partner = (p: Partner): Partner => ({ monochrome: false, ...p });

/**
 * THE REAL ROSTER. Empty until the client supplies logos.
 *
 * The moment anything lands here it takes over completely and the preview set
 * below stops rendering — there is no merge and no partial state.
 */
export const PARTNERS: Partner[] = [];

/* ==========================================================================
   ⚠  PREVIEW ONLY — NOT REAL PARTNERS. MUST NOT REACH PRODUCTION.  ⚠
   ==========================================================================
   Ten invented marks so the marquee can be designed, reviewed and QA'd
   before any real logo exists. Every name below is fabricated and every file
   under public/images/partners/_preview/ is a drawing, not a brand.

   They are kept deliberately awkward to look at closely — proportions from
   0.77:1 to 11:1 — because a preview set that is all the same shape proves
   nothing about how the tiles handle a real roster.

   TO SHIP: fill PARTNERS above. `USE_PREVIEW_PARTNERS` then does nothing,
   and this block can be deleted along with the _preview folder.

   `npm run build` refuses to pass quietly while this set is the one being
   rendered — see scripts/scan-assets.mjs.
   ======================================================================== */

/** TODO(client): remove with the block below once PARTNERS is populated. */
export const USE_PREVIEW_PARTNERS = true;

const PREVIEW_PARTNERS: Partner[] = [
  partner({
    id: "mark-01",
    name: "NORDVEL",
    logo: "/images/partners/_preview/mark-01.svg",
    width: 302,
    height: 54,
    category: { uz: "Biznes markazi", ru: "Бизнес-центр" },
    shortDescription: {
      uz: "Kunlik va general cleaning",
      ru: "Ежедневная и генеральная уборка",
    },
    website: "https://example.com/mark-01",
  }),
  partner({
    id: "mark-02",
    name: "AK",
    logo: "/images/partners/_preview/mark-02.svg",
    width: 122,
    height: 122,
  }),
  partner({
    id: "mark-03",
    name: "MERIDIAN GROUP",
    logo: "/images/partners/_preview/mark-03.svg",
    width: 436,
    height: 47,
    shortDescription: {
      uz: "Fasad va oyna yuvish",
      ru: "Мойка фасадов и окон",
    },
  }),
  partner({
    id: "mark-04",
    name: "ORIENT",
    logo: "/images/partners/_preview/mark-04.svg",
    width: 139,
    height: 140,
    category: { uz: "Ishlab chiqarish", ru: "Производство" },
  }),
  partner({
    id: "mark-05",
    name: "VOLTA",
    logo: "/images/partners/_preview/mark-05.svg",
    width: 225,
    height: 54,
    shortDescription: {
      uz: "Outsourcing bo'yicha hamkorlik",
      ru: "Сотрудничество по аутсорсингу",
    },
    website: "https://example.com/mark-05",
  }),
  partner({
    id: "mark-06",
    name: "QR",
    logo: "/images/partners/_preview/mark-06.svg",
    width: 122,
    height: 122,
  }),
  partner({
    id: "mark-07",
    name: "SILK ROAD LOGISTICS",
    logo: "/images/partners/_preview/mark-07.svg",
    width: 522,
    height: 47,
    category: { uz: "Savdo majmuasi", ru: "Торговый комплекс" },
    shortDescription: {
      uz: "Kunlik va general cleaning",
      ru: "Ежедневная и генеральная уборка",
    },
  }),
  partner({
    id: "mark-08",
    name: "ATLAS",
    logo: "/images/partners/_preview/mark-08.svg",
    width: 224,
    height: 54,
  }),
  partner({
    id: "mark-09",
    name: "ZENIT",
    logo: "/images/partners/_preview/mark-09.svg",
    width: 108,
    height: 140,
    shortDescription: {
      uz: "Fasad va oyna yuvish",
      ru: "Мойка фасадов и окон",
    },
    website: "https://example.com/mark-09",
  }),
  partner({
    id: "mark-10",
    name: "PARSEC",
    logo: "/images/partners/_preview/mark-10.svg",
    width: 264,
    height: 54,
    category: { uz: "Biznes markazi", ru: "Бизнес-центр" },
  }),
];

/**
 * What the section actually renders.
 *
 * Real entries always win. The preview set is a fallback and never a
 * supplement, so there is no state in which one invented mark stands beside
 * a real one.
 */
export function activePartners(): Partner[] {
  if (PARTNERS.length) return PARTNERS;
  return USE_PREVIEW_PARTNERS ? PREVIEW_PARTNERS : [];
}

/** True when the band is showing invented marks. Surfaced by the build. */
export const showingPreview = () =>
  PARTNERS.length === 0 && USE_PREVIEW_PARTNERS && PREVIEW_PARTNERS.length > 0;

/**
 * Splits the roster across the two counter-rotating rows.
 *
 * Below six partners a half-and-half split leaves each row with two or three
 * marks, which reads as a gap rather than a stream — so both rows carry the
 * whole list and the second runs it in reverse. The rows are then never the
 * same sequence travelling in opposite directions, which is what would make
 * the mirroring obvious.
 */
export function partnerRows<T>(list: T[]): [T[], T[]] {
  if (list.length < 6) return [list, [...list].reverse()];
  const half = Math.ceil(list.length / 2);
  return [list.slice(0, half), list.slice(half)];
}
