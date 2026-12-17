/**
 * Service catalogue — structure only.
 * ─────────────────────────────────────────────────────────────────────────
 * The split here is deliberate and it is the reason this page can grow into
 * per-service routes without a rewrite:
 *
 *   · THIS file holds everything that is the same in every language — the
 *     slug, the index number, the anchor, which photograph a service uses and
 *     which layout it is told in.
 *   · The DICTIONARIES hold every word, keyed by the same `ServiceKey`. `ru`
 *     is type-checked against `uz`, so a service can never exist in one
 *     language and not the other.
 *
 * A component that needs a service reads both by key. Nothing is written
 * twice, and `/xizmatlar/<slug>` later needs no new content model — only a
 * route that renders one key instead of all of them.
 */

import { IMAGES, type ImageSlot } from "@/content/images";

export type ServiceKey =
  | "general"
  | "postConstruction"
  | "facade"
  | "marble"
  | "floor"
  | "construction"
  | "outsourcing";

/**
 * How a service is told.
 *
 * Not decoration: eight sections sharing one layout is the template look the
 * page exists to avoid, so each service is assigned the shape that suits what
 * it actually has to prove. Facade needs height. Post-renovation needs a
 * before and an after. Floor is about machinery, which is three photographs,
 * not one.
 */
export type ServiceLayout =
  /** Photograph beside a sequentially-revealed list of inclusions. */
  | "editorial"
  /** Two panels; the finished side takes the frame as the reader descends. */
  | "split"
  /** Sticky copy against a tall image that travels — the page's one pin. */
  | "sticky"
  /** Numbered treatment stages against one close-up. */
  | "stages"
  /** Three frames converging into alignment. */
  | "triptych"
  /** Text-led handover checklist; the quiet one, on purpose. */
  | "checklist"
  /** Full-width dark field, alternating rows. */
  | "dark";

export type ServiceMeta = {
  key: ServiceKey;
  /** Reserved for `/xizmatlar/<slug>`; already unique and stable. */
  slug: string;
  number: string;
  /** In-page anchor, used by the index and the sticky rail. */
  anchor: string;
  image: ImageSlot;
  layout: ServiceLayout;
};

const service = (m: ServiceMeta): ServiceMeta => m;

/**
 * Order is the reading order of the page and the numbering the index shows.
 * It runs from the service most visitors arrive looking for to the one that
 * takes the longest to explain.
 */
export const SERVICES: ServiceMeta[] = [
  service({
    key: "general",
    slug: "general-cleaning",
    number: "01",
    anchor: "general-cleaning",
    image: IMAGES.svcGeneral,
    layout: "editorial",
  }),
  service({
    key: "postConstruction",
    slug: "remontdan-keyin",
    number: "02",
    anchor: "remontdan-keyin",
    image: IMAGES.svcPostConstruction,
    layout: "split",
  }),
  service({
    key: "facade",
    slug: "fasad",
    number: "03",
    anchor: "fasad",
    image: IMAGES.svcFacadeTall,
    layout: "sticky",
  }),
  service({
    key: "marble",
    slug: "marmar-granit",
    number: "04",
    anchor: "marmar-granit",
    image: IMAGES.svcMarble,
    layout: "stages",
  }),
  service({
    key: "floor",
    slug: "pol",
    number: "05",
    anchor: "pol",
    image: IMAGES.svcFloors,
    layout: "triptych",
  }),
  service({
    key: "construction",
    slug: "qurilishdan-keyin",
    number: "06",
    anchor: "qurilishdan-keyin",
    image: IMAGES.svcConstruction,
    layout: "checklist",
  }),
  service({
    key: "outsourcing",
    slug: "outsourcing",
    number: "07",
    anchor: "outsourcing",
    image: IMAGES.svcOutsourcingTeam,
    layout: "dark",
  }),
];

/** The six that render inside the detail run; outsourcing owns its own field. */
export const DETAIL_SERVICES = SERVICES.filter((s) => s.layout !== "dark");

export const serviceByKey = (key: ServiceKey): ServiceMeta =>
  SERVICES.find((s) => s.key === key)!;

/** Every service path, for the sitemap and for future per-service routes. */
export const servicePaths = (locale: string): string[] =>
  SERVICES.map((s) => `/${locale}/xizmatlar/${s.slug}`);
