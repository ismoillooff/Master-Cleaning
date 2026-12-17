"use client";

import { useMemo, useRef } from "react";
import { gsap, ScrollTrigger, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { BrandCircle } from "@/components/brand/BrandCircle";
import { HeroMedia, HERO_VIDEO_ASPECT } from "@/components/media/HeroMedia";
import { FilledLine } from "@/components/media/FilledLine";
import { RotatingLine } from "@/components/motion/RotatingLine";
import { ButtonLink } from "@/components/ui/Button";
import type { PublicSettings } from "@/lib/public/types";
import type { Dictionary } from "@/content";

/**
 * Hero — an editorial text/video composition that the scroll turns into a
 * cinematic full-viewport frame, and back again.
 *
 * ── HOW THE EXPANSION IS DRIVEN ──────────────────────────────────────────
 * Two properties move per frame and neither of them touches layout:
 *
 *   [data-hero-media]  clip-path: inset(...)   — WHERE the frame is and how
 *                                                big, plus its corner radius
 *   [data-hero-inner]  transform               — WHICH part of the footage
 *                                                fills that frame
 *
 * The media layer is a full-viewport box from the moment the timeline takes
 * over; the clip is what makes it read as a small frame on the right at rest.
 * Growing the frame is therefore an inset animation, not a width/height one,
 * so no frame of this sequence costs a reflow.
 *
 * The second half matters as much as the first. `object-fit: cover` derives
 * its crop from the element's LAYOUT box, so a fixed full-viewport video
 * would show the same wide letterbox crop at every stage — the small opening
 * frame would be a 2× magnified sliver of it. Instead the media is sized to
 * the footage's own aspect and a transform scales it to exactly cover the
 * current clip rectangle. The crop is then correct at every progress: a tall
 * near-native portrait at rest (the footage is 9:16), widening to a centred
 * cinematic band at full screen. Sharpness is highest where the frame is
 * smallest, which is also where the reader is closest to the type.
 *
 * ── ONE TIMELINE ─────────────────────────────────────────────────────────
 * Copy, CTAs, brand circle, overlay, statement, navigation theme and the
 * frame geometry all hang off a single scrubbed timeline, so nothing can
 * disagree about how far through the transformation the page is. The two
 * geometry values it animates are plain numbers on a proxy object; the
 * timeline's `onUpdate` turns them into the two style writes above — one
 * write per property per frame, never a read.
 *
 * ── WITHOUT JAVASCRIPT, OR WITH REDUCED MOTION ───────────────────────────
 * The markup IS the resting composition: copy beside a rounded video frame in
 * ordinary document flow. The tall runway that makes room for the expansion
 * is applied by CSS only under `.motion-ready` (see globals.css), which the
 * head script withholds from reduced-motion visitors and which never appears
 * at all if scripting is off. Those visitors get a normal one-screen hero
 * followed by the next section, and the poster still carries the picture.
 */

/** Mobile's resting card corner. Desktop's pane has none — see the markup. */
const CARD_RADIUS = 24;

/**
 * The dissolve from white page into footage, as a mask over the media layer.
 *
 * Seven stops rather than three: across 300–400px a coarse ramp bands
 * visibly, and the weighting is deliberately slow at the start so the picture
 * is still only a few percent opaque where the headline ends.
 */
const featherMask = (
  from: number,
  to: number,
  angle: number,
  vw: number,
  vh: number,
  pivotY: number,
) => {
  // A CSS gradient's stops are measured along its own axis, which for an
  // angled gradient starts at a corner — not at the element's left edge. So
  // the two x positions the design is expressed in are projected onto that
  // axis: the boundary then passes through exactly those points at the box's
  // vertical centre, and leans away from them above and below.
  //
  // Projecting BOTH edges (rather than adding a fixed band width) keeps the
  // dissolve the same width measured horizontally, which is the measurement
  // the copy has to clear.
  const rad = (angle * Math.PI) / 180;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const axis = Math.abs(vw * sin) + Math.abs(vh * cos);

  // The slant pivots on the LAST LINE OF COPY, not on the box's centre.
  // That choice is the whole reason the copy stays readable: at the pivot the
  // boundary sits exactly where a plain vertical edge would have put it, so
  // the lowest, left-most piece of copy clears it by the same margin as
  // before — and everything above the pivot only leans further right, away
  // from the type. Pivoting on the centre instead let the lean carry the
  // footage under the buttons.
  const project = (x: number) =>
    axis / 2 + (x - vw / 2) * sin + (pivotY - vh / 2) * -cos;

  const s0 = project(from);
  const s1 = project(to);
  const at = (p: number) => (s0 + (s1 - s0) * p).toFixed(1);

  return (
    `linear-gradient(${angle}deg,` +
    `rgba(0,0,0,0) ${s0.toFixed(1)}px,` +
    `rgba(0,0,0,0.02) ${at(0.2)}px,` +
    `rgba(0,0,0,0.07) ${at(0.36)}px,` +
    `rgba(0,0,0,0.2) ${at(0.52)}px,` +
    `rgba(0,0,0,0.45) ${at(0.7)}px,` +
    `rgba(0,0,0,0.75) ${at(0.87)}px,` +
    `rgb(0,0,0) ${s1.toFixed(1)}px)`
  );
};

/** Progress at which the frame is fully open; the rest is the hand-off. */
const FULLSCREEN_AT = 0.8;

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/**
 * Corners hold their shape far longer than the rectangle does. A straight
 * 28 → 0 interpolation would leave a 3px corner at the point the design wants
 * a clearly-still-rounded ~14px, so the radius runs on its own two-part curve.
 */
const radiusAt = (e: number, start: number) =>
  e <= 0.9 ? lerp(start, Math.min(start, 14), e / 0.9) : lerp(Math.min(start, 14), 0, (e - 0.9) / 0.1);

/**
 * Whether the headline is still there to be read.
 *
 * The rotating line cannot work this out for itself: the scrub slides the copy
 * out of the composition and fades it while the element is still inside the
 * viewport, so an intersection observer says "visible" for the whole first
 * half of the expansion. The expansion itself is the authority, and it
 * publishes the answer on the root element — see `setCopyOut` below.
 *
 * Module scope, not an inline arrow: the rotator holds this in its GSAP
 * dependency list, and a fresh closure per render would tear the rotation
 * down and restart it.
 */
const headlineIsReadable = () =>
  !document.documentElement.hasAttribute("data-hero-copy-out");

/**
 * "The headline is travelling right now."
 *
 * Published for the video fill inside the ink lines, which cannot be painted
 * while its layer is being animated without leaking a seam — see FilledLine
 * for the finding and globals.css for the rule this drives.
 *
 * Two independent claimants, tracked separately rather than counted: the
 * entrance owns one and the scroll owns the other, they overlap on a reload
 * near the top, and a reference count would need both of them to release
 * exactly once — which a killed timeline cannot promise. Two booleans and an
 * OR cannot get out of step.
 */
const motion = { entrance: false, scroll: false };

const setHeroMoving = (key: "entrance" | "scroll", on: boolean) => {
  if (motion[key] === on) return;
  motion[key] = on;
  document.documentElement.toggleAttribute(
    "data-hero-moving",
    motion.entrance || motion.scroll,
  );
};

/**
 * @param settings The admin owns WHAT the hero says and shows — eyebrow,
 *   headline, subtitle, CTA label, video URL, poster. It owns none of HOW:
 *   the GSAP timeline, the feather geometry, the scroll interpolation and the
 *   "no video on mobile" rule below are all frontend decisions and stay in
 *   code, because the backend cannot see a viewport (§4, §11, §58, §59).
 */
export function Hero({
  t,
  settings,
}: {
  t: Dictionary;
  settings: PublicSettings;
}) {
  const root = useRef<HTMLElement>(null);

  /**
   * The headline, admin-first.
   *
   * A hero title set in the panel replaces the dictionary's lines; the
   * rotation then runs over the alternates as before, because those are a
   * motion device rather than copy. An empty setting keeps the authored lines
   * — this is the front page, and a blank H1 is not a state worth honouring.
   */
  const headline = settings.hero_title
    ? settings.hero_title.split("\n").filter(Boolean)
    : t.hero.headline;
  const subtitle = settings.hero_subtitle || t.hero.subtitle;
  const ctaPrimary = settings.hero_cta_label || t.hero.ctaPrimary;
  // The eyebrow has no field on the settings row, so it stays authored. Noted
  // rather than faked: mapping it onto `hero_subtitle` would put one string in
  // two places and make the panel lie about which one it changes.
  const eyebrow = t.hero.eyebrow;

  /** The authored last line first, then its alternates — one stable array. */
  const rotation = useMemo(
    () => [headline[headline.length - 1], ...t.hero.headlineAlt],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, settings.hero_title],
  );

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      /* ---- Entrance: strictly sequenced, ~1.5s ------------------------- */
      mm.add(MQ.motionOk, () => {
        // A visitor who reloaded halfway down the page is already past this
        // moment; replaying it would fight the scrub for the same elements.
        if (window.scrollY > 40) return;

        // The ink lines hold their flat state for the whole entrance and take
        // the footage once they have landed.
        setHeroMoving("entrance", true);

        const tl = gsap.timeline({
          defaults: { ease: MOTION.ease.expo },
          onComplete: () => setHeroMoving("entrance", false),
        });

        tl.from("[data-hero-eyebrow]", { y: 12, opacity: 0, duration: 0.55 }, 0.05)
          .from(
            "[data-hero-line]",
            { yPercent: 105, duration: 1.05, stagger: MOTION.stagger.lines },
            0.16,
          )
          .from("[data-hero-sub]", { y: 14, opacity: 0, duration: 0.65 }, 0.7)
          .from(
            "[data-hero-cta] > *",
            { y: 12, opacity: 0, duration: 0.55, stagger: 0.08 },
            0.86,
          )
          // The frame arrives last and on its own wrapper: its clip-path
          // belongs to the scroll timeline and its transform to the cover
          // maths, so the entrance is given a third element to own.
          .from(
            "[data-hero-reveal]",
            { opacity: 0, scale: 0.98, duration: 1.1 },
            0.6,
          )
          .from("[data-hero-circle]", { scale: 0.88, opacity: 0, duration: 1.2 }, 0.75)
          .from("[data-hero-hint]", { opacity: 0, duration: 0.5 }, 1.2);

        return () => {
          tl.kill();
          // A killed timeline never reaches onComplete, and a headline left
          // permanently flat is a worse bug than the seam this prevents.
          setHeroMoving("entrance", false);
        };
      });

      /* ---- The transformation ------------------------------------------ */
      const buildJourney = (pinned: boolean) => {
        const media = root.current?.querySelector<HTMLElement>("[data-hero-media]");
        const inner = root.current?.querySelector<HTMLElement>("[data-hero-inner]");
        const sticky = root.current?.querySelector<HTMLElement>("[data-hero-sticky]");
        if (!media || !inner || !sticky) return;

        /** Reference box, resting rectangle, and the footage's base size. */
        const geo = {
          vw: 0,
          vh: 0,
          l: 0,
          t: 0,
          w: 0,
          h: 0,
          baseW: 0,
          baseH: 0,
          /** Expansion at which the opening has cleared the bar's left edge. */
          invertAt: 0.9,
          /** True while the pane is welded to the right viewport edge. */
          leadingOnly: false,
          /** Resting corner radius — mobile card only; the pane has none. */
          radius0: 0,
          /** Full width of the dissolve at rest, read from CSS. */
          feather: 0,
          /** Angle of the dissolve; 90 is a vertical edge. */
          slant: 90,
          /** Height at which the slant crosses its nominal x — the copy's foot. */
          pivotY: 0,
          /**
           * Where the picture starts. The media ELEMENT reaches further left
           * than this so the slant has room to lean into as it descends; that
           * extra strip is always fully masked, and this is the edge the
           * composition is actually built on.
           */
          edge: 0,
        };
        const proxy = { e: 0, rel: 0, feather: 1 };
        let inverted = false;
        /** Last mask edges written, so identical frames cost nothing. */
        let lastMaskFrom = NaN;
        let lastMaskTo = NaN;
        let copyOut = false;

        const setNavTheme = (on: boolean) => {
          if (on === inverted) return;
          inverted = on;
          document.documentElement.classList.toggle("hero-invert", on);
        };

        /** Published for the rotating headline line — see `headlineIsReadable`. */
        const setCopyOut = (on: boolean) => {
          if (on === copyOut) return;
          copyOut = on;
          document.documentElement.toggleAttribute("data-hero-copy-out", on);
        };

        /**
         * "Frames are being composited right now."
         *
         * Deliberately measured as RECENCY OF MOVEMENT, not as displacement.
         * The seam the fill is being protected from exists only while the
         * layer is actually animating, so a reader who stops mid-scroll must
         * get the texture back even though the copy is still displaced —
         * keying on `e > something` would leave the headline flat for as long
         * as they stood still there, which is exactly when they can read it.
         */
        let settle: number | undefined;
        const markMoving = () => {
          setHeroMoving("scroll", true);
          clearTimeout(settle);
          settle = window.setTimeout(() => setHeroMoving("scroll", false), 160);
        };

        /** The only per-frame work: two style writes, no reads. */
        const applyFrame = () => {
          const { vw, vh, baseW, baseH } = geo;
          if (!vw || !vh) return;

          const e = proxy.e;
          let w = lerp(geo.w, vw, e);
          let h = lerp(geo.h, vh, e);
          let l = lerp(geo.l, 0, e);
          let top = lerp(geo.t, 0, e);

          // Corners are per-side, because the pane's right edge IS the
          // viewport edge on desktop and a rounded corner there would be the
          // giveaway that this is a card sitting on the page. Only the two
          // leading corners carry radius; the trailing pair stays square
          // until the hand-off pulls the frame away from the edge.
          let rLead = radiusAt(e, geo.radius0);
          let rTrail = geo.leadingOnly ? 0 : rLead;

          // Hand-off: the open frame settles back a little as the next
          // section climbs over it. Insetting the frame rather than shrinking
          // the footage keeps the crop covered — no bare edges appear.
          if (proxy.rel > 0) {
            const s = 1 - 0.03 * proxy.rel;
            const nw = w * s;
            const nh = h * s;
            l += (w - nw) / 2;
            top += (h - nh) / 2;
            w = nw;
            h = nh;
            const recede = lerp(0, 14, proxy.rel);
            rLead = Math.max(rLead, recede);
            rTrail = Math.max(rTrail, recede);
          }

          media.style.clipPath =
            `inset(${top}px ${vw - (l + w)}px ${vh - (top + h)}px ${l}px` +
            ` round ${rLead}px ${rTrail}px ${rTrail}px ${rLead}px)`;

          // The dissolve is anchored to the DESIGN edge, which sits inside the
          // clipped canvas rather than on its lip. The canvas reaches further
          // left purely so the slant has somewhere to lean as it descends; if
          // the dissolve started at the canvas edge instead, the diagonal
          // would run out of element below the copy and end in the hard
          // vertical line this was built to avoid.
          const edgeNow = lerp(geo.edge, 0, e);
          if (geo.feather > 0) {
            const width = geo.feather * proxy.feather;
            // An angled gradient is meaningfully more expensive to rasterise
            // than an axis-aligned one, and the scrub calls this on every
            // frame including the phases where nothing about the dissolve has
            // moved. Rounding to the pixel and skipping identical writes drops
            // the re-rasters to the frames that actually need one.
            const a = Math.round(edgeNow);
            const bEdge = Math.round(edgeNow + width);
            if (a !== lastMaskFrom || bEdge !== lastMaskTo) {
              lastMaskFrom = a;
              lastMaskTo = bEdge;
              media.style.maskImage =
                media.style.webkitMaskImage =
                  width > 1
                    ? featherMask(a, bEdge, geo.slant, vw, vh, geo.pivotY)
                    : "none";
            }
          }

          // Smallest uniform scale that still covers the frame — the manual
          // equivalent of object-fit: cover, but for a rectangle that moves.
          //
          // Framed against the VISIBLE rectangle, not the canvas: the canvas
          // now reaches well left of the picture to give the slant room, and
          // sizing the footage to that would silently zoom the whole
          // composition to fill a strip nobody can see.
          const visL = Math.max(l, edgeNow);
          const visW = Math.max(l + w - visL, 1);
          const k = Math.max(visW / baseW, h / baseH);
          const tx = visL + visW / 2 - vw / 2;
          const ty = top + h / 2 - vh / 2;
          inner.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${k})`;

          // Driven from the geometry rather than from scroll events, so a
          // reload that restores the reader halfway through the hero paints
          // the bar correctly on the first frame instead of waiting for them
          // to move the wheel.
          if (pinned) {
            setNavTheme(e > geo.invertAt);
            // The copy starts sliding left at e ≈ 0.05 and is fully faded by
            // e ≈ 0.86. Cutting the rotation in at 0.2 stops a word turning
            // over inside a headline that is already on its way out — and,
            // read the other way, resumes it the moment the reader scrolls
            // back up to the resting composition.
            setCopyOut(e > 0.2);
            markMoving();
          }
        };

        /**
         * Reads the resting rectangle out of the CSS rather than hard-coding
         * it, so the pane stays welded to the layout at every width. Runs on
         * refresh only (resize, font load) — never per frame.
         */
        const measure = () => {
          if (pinned) {
            // Return the layer to the right-hand pane it is styled into, read
            // it, then promote it back to the full-bleed layer the timeline
            // drives. All synchronous, so nothing is painted mid-way.
            media.style.cssText = "";

            // Resolve the dissolve width through a throwaway probe rather than
            // reading the custom property directly: an unregistered custom
            // property computes to its literal token string, so
            // `--hero-feather` comes back as "clamp(200px, 17vw, 420px)" and
            // parseFloat produces NaN. Laying the value out is the only way to
            // get a number while keeping the stylesheet as its home.
            const probe = document.createElement("div");
            probe.style.cssText =
              "position:absolute;visibility:hidden;pointer-events:none;height:0;width:var(--hero-feather)";
            media.appendChild(probe);
            geo.feather = probe.getBoundingClientRect().width;
            probe.remove();
            // A plain `<angle>` token parses straight off the computed style —
            // unlike the clamp() above, which needs laying out to resolve.
            geo.slant =
              parseFloat(
                getComputedStyle(media).getPropertyValue("--hero-slant"),
              ) || 90;
            geo.radius0 = 0;

            const s = sticky.getBoundingClientRect();
            const m = media.getBoundingClientRect();
            geo.vw = s.width;
            geo.vh = s.height;
            geo.l = m.left - s.left;
            geo.t = m.top - s.top;
            geo.w = m.width;
            geo.h = m.height;

            // Everything below depends on vw/vh, so it has to come after them.
            // Computed before, `edge` multiplied a zero viewport and `pivotY`
            // clamped to zero on the very first measure — the slant then leaned
            // off the top of the box until the next refresh quietly fixed it.
            //
            // `--hero-edge` is a share of the VIEWPORT, and a percentage width
            // on a probe would resolve against its parent — the media element,
            // now 78vw wide — so the number is read and applied here instead.
            geo.edge =
              geo.vw *
              ((parseFloat(
                getComputedStyle(media).getPropertyValue("--hero-edge"),
              ) || 40) /
                100);

            // Read the copy's foot from LAYOUT offsets, not a bounding rect:
            // by the time a refresh fires mid-scroll the timeline may have
            // translated the copy hundreds of pixels left, and measuring that
            // would swing the slant around with it.
            const copy = root.current?.querySelector<HTMLElement>("[data-hero-copy]");
            geo.pivotY = copy
              ? gsap.utils.clamp(
                  geo.vh * 0.5,
                  geo.vh * 0.95,
                  copy.offsetTop + copy.offsetHeight,
                )
              : geo.vh / 2;
            // The pane already sits against the right edge, so growing the
            // rectangle toward 0/0 keeps that edge pinned and opens it
            // leftward and upward — no symmetric bloom from the centre.
            geo.leadingOnly = true;

            // `inset: 0` alone would lose to the element's own width/height,
            // leaving the layer short of the viewport it is supposed to be
            // measured against — so both are handed back to inset.
            media.style.position = "absolute";
            media.style.inset = "0px";
            media.style.width = "auto";
            media.style.height = "auto";
            media.style.margin = "0px";
            media.style.borderRadius = "0px";
          } else {
            // Unpinned: the layer is already full-bleed in flow, and the
            // resting state is a wide 4:5 card inset within it — never the
            // footage's own 9:16, which would read as a phone screenshot.
            // No side dissolve on a vertically stacked layout: the media has
            // white above and below it there, not beside it.
            geo.feather = 0;
            geo.radius0 = CARD_RADIUS;

            const m = media.getBoundingClientRect();
            geo.vw = m.width;
            geo.vh = m.height;
            geo.w = Math.max(m.width - 32, 240);
            // 4:5, but never more than 86% of the block's height — on a tablet
            // a 4:5 card is taller than the block, and clamping it to the full
            // height would leave the resting state identical to the expanded
            // one, i.e. nothing to expand into.
            geo.h = Math.min(geo.w * 1.25, m.height * 0.86);
            geo.l = (m.width - geo.w) / 2;
            geo.t = (m.height - geo.h) / 2;
            geo.leadingOnly = false;
          }

          // White nav type may only appear once the opening has passed the
          // leftmost thing in the bar — otherwise the wordmark goes white on
          // the white page. Derived from the measured gutter rather than
          // guessed, because a centred 1440 shell at 1920 puts the bar 320px
          // in, and a fixed threshold is wrong at one width or the other.
          const bar = document.querySelector<HTMLElement>("[data-nav-bar]");
          const barLeft = bar ? bar.getBoundingClientRect().left : 0;
          geo.invertAt =
            geo.l > 0 ? Math.min(0.97, 1 - Math.max(barLeft - 12, 0) / geo.l) : 0;

          // Base box carries the footage's own aspect, so the transform above
          // is a pure uniform scale and the picture is never stretched.
          geo.baseH = geo.vh;
          geo.baseW = geo.vh * HERO_VIDEO_ASPECT;
          // The cached edges above are only valid for one geometry; a resize
          // changes the angle, pivot and box without necessarily moving them.
          lastMaskFrom = NaN;
          lastMaskTo = NaN;

          inner.style.left = "50%";
          inner.style.top = "50%";
          inner.style.right = "auto";
          inner.style.bottom = "auto";
          inner.style.width = `${geo.baseW}px`;
          inner.style.height = `${geo.baseH}px`;
          inner.style.marginLeft = `${-geo.baseW / 2}px`;
          inner.style.marginTop = `${-geo.baseH / 2}px`;

          applyFrame();
        };

        measure();

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          onUpdate: applyFrame,
          scrollTrigger: {
            trigger: pinned ? root.current : media,
            start: pinned ? "top top" : "top 88%",
            end: pinned ? "bottom bottom" : "top 12%",
            scrub: pinned ? 0.6 : 0.5,
            invalidateOnRefresh: true,
            onRefresh: measure,
            onToggle: (self) => {
              document.documentElement.toggleAttribute(
                "data-hero-pinned",
                self.isActive && pinned,
              );
            },
          },
        });

        /**
         * The bar's colour has to outlive the timeline. The timeline ends the
         * instant the hero unpins, but the frame stays behind the bar for
         * another 25svh while the next section climbs over it — so tying the
         * inversion to the timeline's own range turns the type black again
         * while it is still sitting on the footage.
         *
         * This is the one trigger that is not part of the main timeline, and
         * it animates nothing. It owns a single boundary: the moment the
         * climbing section finally reaches the bar, past which the frame is
         * no longer behind it. Everything before that is decided by the
         * geometry in `applyFrame`.
         */
        const navTheme = pinned
          ? ScrollTrigger.create({
              trigger: root.current,
              start: "top top",
              end: "bottom top+=25%",
              onLeave: () => setNavTheme(false),
              onLeaveBack: () => setNavTheme(false),
            })
          : null;

        /* Frame geometry — four phases, one number.
           0.00–0.20 anticipation · 0.20–0.50 the frame leaves the column
           0.50–0.80 it takes the screen · 0.80–1.00 hold, then hand over. */
        tl.to(proxy, { e: 0.05, duration: 0.2 }, 0)
          .to(proxy, { e: 0.45, duration: 0.3, ease: "power1.inOut" }, 0.2)
          .to(proxy, { e: 0.9, duration: 0.25, ease: "power1.inOut" }, 0.5)
          .to(proxy, { e: 1, duration: 0.05 }, 0.75);

        if (pinned) {
          // The dissolve belongs to the editorial state only. It holds while
          // the composition is still being read, then closes up so that the
          // full-screen frame is genuinely edge to edge — a surviving feather
          // would leave a pale band down the left of the finished video.
          tl.to(proxy, { feather: 0.85, duration: 0.15 }, 0.15)
            .to(proxy, { feather: 0.35, duration: 0.2, ease: "power1.inOut" }, 0.3)
            .to(proxy, { feather: 0, duration: 0.15, ease: "power1.in" }, 0.5)

            // The recede only means something because a section is climbing
            // over the frame. Unpinned there is nothing above it, so the same
            // move would just be the video flinching as it scrolls away.
            .to(proxy, { rel: 1, duration: 0.16, ease: "power1.in" }, 0.84)
            .to("[data-hero-copy]", { y: -15, duration: 0.2 }, 0)
            // Two stages in one tween per block: nothing else can be writing
            // x/opacity on these elements at an overlapping time.
            .to(
              "[data-hero-block]",
              {
                keyframes: [
                  { x: -80, opacity: 0.35, duration: 0.28 },
                  { x: -200, opacity: 0, duration: 0.22 },
                ],
                stagger: 0.02,
              },
              0.2,
            )
            .to("[data-hero-cta-primary]", { opacity: 0, duration: 0.2 }, 0.2)
            // Invisible links must stop being clickable.
            .to("[data-hero-copy]", { pointerEvents: "none", duration: 0 }, 0.55)
            .to(
              "[data-hero-circle]",
              { yPercent: -14, scale: 1.18, duration: 0.32 },
              0,
            )
            .to("[data-hero-circle]", { opacity: 0, duration: 0.18 }, 0.24)
            .to("[data-hero-hint]", { opacity: 0, duration: 0.08 }, 0.03)
            // The dark stage only ever shows through the hand-off inset.
            .to("[data-hero-stage]", { opacity: 1, duration: 0.2 }, 0.62);
        }

        tl.to("[data-hero-overlay]", { opacity: 1, duration: 0.25 }, 0.58)
          // Timed against the next section, not the frame: it has to be read
          // during the hold and be gone before the white edge slices it.
          .fromTo(
            "[data-hero-statement]",
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.08 },
            FULLSCREEN_AT - 0.08,
          )
          .to("[data-hero-statement]", { opacity: 0, duration: 0.06 }, 0.9);

        return () => {
          navTheme?.kill();
          tl.scrollTrigger?.kill();
          tl.kill();
          setNavTheme(false);
          setCopyOut(false);
          clearTimeout(settle);
          setHeroMoving("scroll", false);
          document.documentElement.removeAttribute("data-hero-pinned");
          media.removeAttribute("style");
          inner.removeAttribute("style");
        };
      };

      mm.add(MQ.desktop, () => buildJourney(true));
      mm.add(MQ.belowDesktop, () => buildJourney(false));

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} data-hero-journey aria-label={t.hero.eyebrow}>
      <div
        data-hero-sticky
        className="relative lg:sticky lg:top-0 lg:h-svh lg:overflow-hidden"
      >
        {/* Depth for the hand-off. Invisible until the frame recedes. */}
        <div
          data-hero-stage
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-ink opacity-0"
        />

        {/* Brand circle — cropped by the viewport, never a floating ball. */}
        <div
          data-hero-circle
          className="pointer-events-none absolute -bottom-[52%] -left-[26%] z-0 w-[86vw] max-w-[900px] sm:-bottom-[46%] lg:-bottom-[68%] lg:-left-[10%] lg:w-[56vw]"
        >
          <BrandCircle variant="wash" className="w-full" />
        </div>

        {/*
          Copy only. The media is NOT in here — that is the whole point.
          `.shell` is a centred 1440px box with padding, so anything inside it
          stops 80px short of the viewport at 1440 and 320px short at 1920.
          The media has to reach the right edge, so it lives outside the shell
          and aligns itself; the shell keeps the copy on the same line as the
          logo. Also deliberately NOT positioned: the media resolves its
          absolute geometry against the sticky viewport, and a `relative` here
          would hand it this 1440px box instead.
        */}
        <div className="shell lg:flex lg:h-full lg:items-center">
          <div
            data-hero-copy
            // Stops short of the media's leading edge (48vw) rather than of
            // the shell's right padding, so the two never meet.
            className="relative z-20 pt-32 md:pt-36 lg:max-w-[calc(46vw-var(--shell-gutter)-clamp(20px,2vw,40px))] lg:pt-0"
          >
            <p
              data-hero-block
              data-hero-eyebrow
              className="t-label flex items-center gap-2.5 text-muted"
            >
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 rounded-full bg-signal"
              />
              {eyebrow}
            </p>

            {/* Spacing scales with the type rather than sitting on fixed
                steps: at 96px a 32px gap reads as cramped, at 52px the same
                gap reads as a hole. */}
            <h1
              data-hero-block
              className="t-display mt-[clamp(20px,2.2vw,38px)]"
            >
              {headline.map((line, i) => (
                <span className="line-mask" key={line}>
                  {/* The ink lines carry the footage inside their letterforms.
                      The brand-blue pair stays flat — see FilledLine for why
                      putting warm brick through #087af5 was the wrong trade. */}
                  {i < 2 ? (
                    <span data-hero-line className="block">
                      <FilledLine>{line}</FilledLine>
                    </span>
                  ) : (
                    <span data-hero-line className="block text-blue">
                      {/* Only the closing line turns over, and only ever the
                          noun. "Professional" is the promise and stays put;
                          rotating both lines would read as a slideshow rather
                          than as one headline finding its word.

                          The mask this sits in is the SAME `.line-mask` the
                          entrance uses — the rotation borrows that clip rather
                          than adding a second one, so the two never disagree
                          by a pixel about where the line ends. */}
                      {i === headline.length - 1 ? (
                        <RotatingLine
                          words={rotation}
                          shouldRun={headlineIsReadable}
                        />
                      ) : (
                        line
                      )}
                    </span>
                  )}
                </span>
              ))}
            </h1>

            <p
              data-hero-block
              data-hero-sub
              className="t-lead mt-[clamp(24px,2.6vw,42px)] max-w-[34rem] lg:max-w-[30rem]"
            >
              {subtitle}
            </p>

            <div
              data-hero-block
              data-hero-cta
              // `items-stretch`, not `items-center`: the two buttons are the
              // same height, so centring buys nothing and any wrapper whose
              // box is taller than its button silently offsets one of them.
              // Wrapping stays available for the narrowest columns, but the
              // pair is sized to fit side by side everywhere above `sm`.
              className="mt-[clamp(28px,3vw,50px)] flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-stretch sm:gap-3"
            >
              {/*
                No magnetic wrapper here. It pulled the button toward the
                cursor — which meant the thing you were aiming at moved as you
                aimed at it — and its block box sat 12px taller than the button
                inside it, which is what knocked the two out of alignment.
              */}
              <ButtonLink
                href="#kontakt"
                tone="primary"
                data-hero-cta-primary
                className="w-full sm:w-auto"
              >
                {ctaPrimary}
              </ButtonLink>
              <ButtonLink
                href="#xizmatlar"
                tone="secondary"
                className="w-full sm:w-auto"
              >
                {t.hero.ctaSecondary}
              </ButtonLink>
            </div>
          </div>
        </div>

        {/*
          The media pane — a SIBLING of the shell, never a child of it.

          From `lg` this is the right half of the screen: pinned to the right
          viewport edge, starting under the navbar and running to the bottom of
          the hero. Only the two left corners are rounded, because the right
          side has no edge to round — it IS the edge. That is the difference
          between a media pane and a floating card.

          Below `lg` it is a full-width block under the copy, and the clip
          holds it as a 4:5 card until the scroll opens it out.

          These values are the RESTING STATE the timeline measures on mount;
          they are also exactly what a no-JS visitor sees.
        */}
        <div
          data-hero-media
          className="relative z-10 mt-12 h-[84svh] w-full overflow-hidden rounded-[24px] bg-ink lg:absolute lg:bottom-0 lg:right-0 lg:top-[var(--hero-media-top)] lg:mt-0 lg:h-auto lg:w-[var(--hero-media-w)] lg:rounded-none lg:bg-transparent lg:will-change-[clip-path]"
        >
          <div data-hero-reveal className="absolute inset-0">
            {/*
              Fills the frame by default. That default is what a
              reduced-motion or no-JS visitor actually gets — the timeline is
              never built for them, so an inner sized only by script would
              collapse to 0×0 and leave a black rectangle where the hero is.
              `measure()` swaps it to a centred, aspect-true box.
            */}
            <div data-hero-inner className="absolute inset-0 will-change-transform">
              <HeroMedia
                alt={t.hero.videoAlt}
                videoSrc={settings.hero_video_url || undefined}
                posterSrc={settings.hero_poster?.url || undefined}
              />
            </div>
          </div>

          {/* Readability only, and only once the frame is large. */}
          <div
            data-hero-overlay
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 opacity-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.05)_0%,rgba(0,0,0,0)_38%,rgba(0,0,0,0.2)_100%)]"
          />

          <p
            data-hero-statement
            className="absolute bottom-[14%] left-6 z-20 max-w-[24rem] text-[0.9375rem] leading-[1.5] text-white opacity-0 [text-shadow:0_1px_18px_rgba(0,0,0,0.45)] md:left-10 md:text-[1.0625rem] lg:bottom-[16%] lg:left-[var(--shell-gutter)]"
          >
            {t.hero.statement.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
        </div>

        <div
          data-hero-hint
          className="relative z-20 mt-10 pb-12 lg:absolute lg:bottom-8 lg:left-0 lg:z-20 lg:mt-0 lg:pb-0"
        >
          <div className="shell">
            <span className="t-label flex items-center gap-2.5 text-muted">
              {t.hero.scrollHint}
              <span
                aria-hidden="true"
                className="relative block h-6 w-px overflow-hidden bg-rule-strong"
              >
                <span className="absolute inset-x-0 top-0 h-2 animate-[scroll-hint_1.8s_ease-in-out_infinite] bg-blue" />
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
