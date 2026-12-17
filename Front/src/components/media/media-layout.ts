import type { MediaAspect, MediaView } from "@/lib/public/video-view";

/**
 * The editorial composition.
 * ─────────────────────────────────────────────────────────────────────────
 * Six clips in six equal boxes tells a visitor that all six are the same
 * weight, which is the one thing a portfolio must not say. So the gallery is
 * built from ROW RECIPES with different heights and different column splits,
 * and the recipes rotate — a reader scrolling it never meets the same
 * arrangement twice in a row.
 *
 * ── HEIGHT LEADS, ASPECT FOLLOWS ─────────────────────────────────────────
 * Each row declares its own height and each slot its column span; the poster
 * is then cropped to fill that box. This is the opposite of giving every tile
 * an aspect-ratio and hoping the rows line up, and it is why the grid is never
 * ragged: within a row, everything is exactly as tall as everything else.
 *
 * The numbers are chosen so the shapes come out right at the shell's width.
 * In the tall `feature` row a 4-column slot is about 410×620 — genuinely
 * vertical, which is what a Reel needs (a Reel shown as a small phone-shaped
 * card is the thing this avoids) — while the 8-column slot beside it is about
 * 845×620, a wide landscape frame. One row, two honest shapes.
 *
 * `aspect` is therefore a PLACEMENT hint, not a box: it decides which slot a
 * clip is suited to, so a vertical Reel is never dropped into a wide frame and
 * cropped to a letterbox of somebody's head.
 */

export type RowHeight = "feature" | "split" | "trio";

export type PlannedSlot = { view: MediaView; span: number; start?: number };
export type PlannedRow = { height: RowHeight; slots: PlannedSlot[] };

type Recipe = {
  height: RowHeight;
  slots: { span: number; prefer: MediaAspect; start?: number }[];
};

/** Opening row when the featured clip is horizontal: big frame, tall reel. */
const FEATURE_LANDSCAPE: Recipe = {
  height: "feature",
  slots: [
    { span: 8, prefer: "landscape" },
    { span: 4, prefer: "portrait" },
  ],
};

/**
 * Opening row when the featured clip is a Reel. The feature keeps the visual
 * weight but takes the narrower, taller slot it actually suits — a vertical
 * clip forced into 8 columns would be a thin strip of a person's shoulders.
 */
const FEATURE_PORTRAIT: Recipe = {
  height: "feature",
  slots: [
    { span: 5, prefer: "portrait" },
    { span: 7, prefer: "landscape" },
  ],
};

const SPLIT: Recipe = {
  height: "split",
  slots: [
    { span: 4, prefer: "portrait" },
    { span: 8, prefer: "landscape" },
  ],
};

/** The same split, handed the other way — this is where the rhythm comes from. */
const SPLIT_MIRROR: Recipe = {
  height: "split",
  slots: [
    { span: 8, prefer: "landscape" },
    { span: 4, prefer: "portrait" },
  ],
};

const TRIO: Recipe = {
  height: "trio",
  slots: [
    { span: 4, prefer: "landscape" },
    { span: 4, prefer: "portrait" },
    { span: 4, prefer: "landscape" },
  ],
};

/**
 * One clip left over — centred, in the box its own shape deserves.
 *
 * The obvious answer is to stretch it across all twelve columns, and it is
 * wrong: a full-width row at any reasonable height is a 2.5:1 letterbox, so a
 * 16:9 still loses a third of its frame and a vertical Reel becomes a strip.
 * Centring at the width the shape actually wants closes the gallery on a
 * deliberate final frame rather than on a crop.
 */
const LONE_LANDSCAPE: Recipe = {
  height: "split",
  slots: [{ span: 8, start: 3, prefer: "landscape" }],
};
const LONE_PORTRAIT: Recipe = {
  height: "feature",
  slots: [{ span: 4, start: 5, prefer: "portrait" }],
};
const LONE_SQUARE: Recipe = {
  height: "split",
  slots: [{ span: 5, start: 4, prefer: "square" }],
};

/** After the opening row. Four entries, so mirrored splits alternate. */
const RHYTHM: Recipe[] = [SPLIT, TRIO, SPLIT_MIRROR, TRIO];

const loneRecipe = (aspect: MediaAspect): Recipe =>
  aspect === "portrait"
    ? LONE_PORTRAIT
    : aspect === "square"
      ? LONE_SQUARE
      : LONE_LANDSCAPE;

/**
 * Turn an ordered list of clips into rows.
 *
 * Deterministic: same input, same page — on the server, on the client, and on
 * every build. Nothing here samples a clock or a random number, because a
 * gallery that rearranges itself between the server render and hydration is a
 * hydration mismatch with extra steps.
 */
export function planMediaRows(views: readonly MediaView[]): PlannedRow[] {
  const pool = [...views];
  const rows: PlannedRow[] = [];
  let cycle = 0;

  while (pool.length > 0) {
    const opening = rows.length === 0;

    let recipe: Recipe;
    if (pool.length === 1) {
      recipe = loneRecipe(pool[0].aspect);
    } else if (opening) {
      recipe = pool[0].aspect === "portrait" ? FEATURE_PORTRAIT : FEATURE_LANDSCAPE;
    } else if (pool.length === 2) {
      // Checked before the rhythm so a three-slot recipe can never be handed
      // two clips and leave a third of the row empty.
      recipe = cycle % 2 === 0 ? SPLIT : SPLIT_MIRROR;
    } else {
      // No lookahead, deliberately. An earlier draft swapped this row's
      // recipe whenever it would leave a single clip over — and it worked, by
      // turning eight clips into four identical two-slot rows. Ending on one
      // centred frame is both more varied and a better last note than a fourth
      // repetition, so the rhythm is left alone and the leftover is designed
      // for instead (see the `LONE_*` recipes above).
      recipe = RHYTHM[cycle % RHYTHM.length];
    }

    const slots: PlannedSlot[] = recipe.slots.map((slot, i) => {
      // The featured clip is first in the list and must stay in the opening
      // slot; everywhere else the best-shaped candidate wins.
      const takeIndex =
        opening && i === 0
          ? 0
          : Math.max(
              0,
              pool.findIndex((v) => v.aspect === slot.prefer),
            );
      const [view] = pool.splice(takeIndex, 1);
      return { view, span: slot.span, start: slot.start };
    });

    rows.push({ height: recipe.height, slots });
    if (!opening) cycle += 1;
  }

  return rows;
}

/* ── Class maps ───────────────────────────────────────────────────────────
   Written out as complete literals rather than composed at runtime, because
   Tailwind generates utilities by scanning the source: `lg:col-span-${n}`
   produces a class that exists in the DOM and in no stylesheet. */

export const SPAN_CLASS: Record<number, string> = {
  4: "lg:col-span-4",
  5: "lg:col-span-5",
  6: "lg:col-span-6",
  7: "lg:col-span-7",
  8: "lg:col-span-8",
  12: "lg:col-span-12",
};

export const COL_START_CLASS: Record<number, string> = {
  2: "lg:col-start-2",
  3: "lg:col-start-3",
  4: "lg:col-start-4",
  5: "lg:col-start-5",
};

export const ROW_HEIGHT_CLASS: Record<RowHeight, string> = {
  feature: "lg:h-[clamp(420px,42vw,620px)]",
  split: "lg:h-[clamp(340px,32vw,480px)]",
  trio: "lg:h-[clamp(280px,24vw,380px)]",
};

/**
 * Below `lg` the composition is abandoned entirely, on purpose. A 4-column
 * slot on a 390px screen is 120px wide; the desktop asymmetry carried down
 * literally would produce exactly the row of tiny phone-shaped cards the
 * design is built to avoid. Each clip becomes full width at its own shape.
 *
 * Landscape is 4:3 rather than 16:9. A 16:9 card on a 390px screen is 219px
 * tall and has to carry a title, two lines of description and a project line
 * in its bottom third — the type ends up crowding the play control in the
 * middle. 4:3 gives that block somewhere to sit, and cropping a still is a
 * far smaller loss than an unreadable caption. The three variants together
 * keep a Reel visibly a Reel without any of them becoming a stamp.
 */
export const MOBILE_ASPECT: Record<MediaAspect, string> = {
  landscape: "aspect-[4/3]",
  portrait: "aspect-[4/5]",
  square: "aspect-square",
};

/** Roughly what share of the viewport a slot occupies, for `sizes`. */
export function slotSizes(span: number): string {
  const desktop = Math.round((span / 12) * 92);
  return `(max-width: 1024px) 100vw, ${desktop}vw`;
}
