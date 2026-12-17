/**
 * Photography manifest.
 * ─────────────────────────────────────────────────────────────────────────
 * Every image the site uses is declared here ONCE. Sections reference a slot;
 * they never hardcode a path or a size.
 *
 * Deliberately short. Eleven strong photographs carry this site further than
 * thirty weak ones, and every extra frame is another chance for the set to
 * stop looking like one shoot.
 *
 * Drop the files into `public/images/` using exactly the `file` name below.
 * `npm run dev` / `npm run build` re-scans that folder (scripts/scan-assets.mjs)
 * and the site switches from the pending state to the real photograph with no
 * code change.
 *
 * Art direction and per-image generation prompts: see IMAGE-BRIEF.md
 */

export type ImageSlot = {
  id: string;
  file: string;
  /** Intrinsic size of the source — next/image reserves the box from this. */
  width: number;
  height: number;
  priority?: boolean;
};

const slot = (
  id: string,
  width: number,
  height: number,
  priority = false,
): ImageSlot => ({ id, file: `${id}.jpg`, width, height, priority });

export const IMAGES = {
  /* Core set ------------------------------------------------------------- */

  svcGeneral: slot("service-general", 1600, 1200),
  svcPostConstruction: slot("service-post-construction", 1600, 1200),
  svcFacade: slot("service-facade", 1200, 1600),
  svcMarble: slot("service-marble", 1600, 1200),
  svcFloors: slot("service-floors", 1600, 1200),
  svcOutsourcing: slot("service-outsourcing", 1920, 1080),

  equipmentMain: slot("equipment-main", 1600, 1200),
  equipmentDetail: slot("equipment-detail", 1200, 1200),

  /* Services page ---------------------------------------------------------
     Four slots the homepage has no use for. Every other visual on that page
     reuses the core set above, because eight service sections each demanding
     its own photograph is how a shoot stops looking like one shoot. */

  // Architecture-dominant, calmer than the hero footage: the services page
  // opens quietly on purpose — the homepage already owns the cinematic entry.
  servicesHero: slot("services-hero", 2400, 1600),
  // Portrait. The facade section scrolls it past a column of sticky copy, so
  // it has to be genuinely tall rather than a landscape frame cropped.
  svcFacadeTall: slot("service-facade-tall", 1200, 1800),
  // Handover state: dust, paint and cement gone, the object ready for use.
  svcConstruction: slot("service-construction", 1600, 1200),
  // A staffed shift under supervision — the outsourcing section's one photo.
  svcOutsourcingTeam: slot("service-outsourcing-team", 1920, 1080),

  project1: slot("project-1", 2400, 1350),
  project2: slot("project-2", 2400, 1350),

  /* About page ------------------------------------------------------------
     Only TWO new frames, on purpose. The about page's other six pictures are
     photographs the site already owns — the outsourcing team, the equipment
     detail, a general-cleaning floor, a delivered project — because they show
     exactly the operations this page is describing, and commissioning near
     duplicates of them is how a photo library stops looking like one shoot.

     These two have no equivalent anywhere on the site:
       · the page's own face, which must not be the services hero again
       · a supervisor actually inspecting work, which is the single subject
         the quality-control section stands or falls on */

  // Wide. The hero crops it to a tall right-hand panel on desktop and to a
  // landscape band on mobile, so the subject has to survive both.
  aboutHero: slot("about-hero", 2400, 1600),
  // Portrait: it runs beside a column of copy at full column height.
  aboutControl: slot("about-control", 1200, 1600),

  /* Before / after pairs -------------------------------------------------- */

  baPostConstructionBefore: slot("ba-post-construction-before", 1920, 1080),
  baPostConstructionAfter: slot("ba-post-construction-after", 1920, 1080),
  baFacadeBefore: slot("ba-facade-before", 1920, 1080),
  baFacadeAfter: slot("ba-facade-after", 1920, 1080),
  baMarbleBefore: slot("ba-marble-before", 1920, 1080),
  baMarbleAfter: slot("ba-marble-after", 1920, 1080),
  baFloorBefore: slot("ba-floor-before", 1920, 1080),
  baFloorAfter: slot("ba-floor-after", 1920, 1080),
  baGeneralBefore: slot("ba-general-before", 1920, 1080),
  baGeneralAfter: slot("ba-general-after", 1920, 1080),
} satisfies Record<string, ImageSlot>;

export type ImageKey = keyof typeof IMAGES;
export const ALL_SLOTS: ImageSlot[] = Object.values(IMAGES);
