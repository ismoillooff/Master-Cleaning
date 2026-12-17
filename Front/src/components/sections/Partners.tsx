"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { partnerRows } from "@/content/partners";
import type { PartnerView as Partner } from "@/lib/public/view";
import type { Dictionary } from "@/content";

/**
 * Partners — the bridge between the hero's fullscreen frame and the quiet
 * company-scale figures.
 *
 * ── WHY TWO ROWS, AND WHY THEY DISAGREE ──────────────────────────────────
 * One row of logos is a "trusted by" strip. Two rows travelling against each
 * other read as depth: the eye cannot lock onto a single direction, so the
 * band stays alive without moving fast. They also run at different speeds —
 * matched speeds turn the pair into one object sliding in two halves.
 *
 * ── THE SEAM ─────────────────────────────────────────────────────────────
 * The track holds the same set twice and animates translateX 0 → -50%. That
 * is only seamless if half the track is EXACTLY one set, which is why the
 * horizontal gap lives inside each cell as padding rather than as `gap` on
 * the flex track: a `gap` would add one extra span between the two sets and
 * nowhere else, and the loop would stutter once per cycle. With the spacing
 * carried by the cells, the two sets are byte-identical boxes and the wrap
 * point is arithmetically invisible.
 *
 * The other half of seamlessness is width. If one set is narrower than the
 * window, the -50% position shows past the end of the second set — bare
 * surface, once per pass. `sync()` measures both and repeats the list until
 * a set is wider than the viewport, at every breakpoint.
 *
 * ── PAUSING WITHOUT LOSING THE PLACE ─────────────────────────────────────
 * The track is a plain CSS animation, so it costs nothing and survives with
 * no script. Hover does not remove or restart it — that would snap the row
 * back to its first frame. Instead the row's `Animation` object is taken off
 * `getAnimations()` and its `playbackRate` is ramped to 0 over ~220ms. The
 * spec has the playbackRate setter preserve currentTime, so the row settles
 * where it stood and picks up from exactly there when the cursor leaves.
 *
 * Duration is derived the same way rather than hard-coded, so a set of six
 * logos and a set of twenty travel at the same px/s.
 *
 * ── THE TOOLTIP LIVES OUTSIDE ────────────────────────────────────────────
 * Each row is `overflow: hidden` with an edge mask, so a tooltip rendered
 * next to its logo would be clipped by the row it belongs to. It is
 * portalled to <body> and positioned from the cell's rect instead, tracked
 * per frame while the row is coming to rest.
 */

/** Travel speed in px/s. Row 2 is slower on purpose — see the note above. */
const SPEED = {
  desktop: [62, 54],
  mobile: [40, 34],
} as const;

/** Bounds on a full pass. Premium-slow, never a crawl. */
const DUR_MIN = 26;
const DUR_MAX = 48;

/** Enough cells that a short roster still reads as a stream on first paint. */
const MIN_CELLS = 9;
/** Backstop for the measure loop; ~200 DOM cells at the ceiling. */
const MAX_REPEATS = 8;

/** Deceleration into a stop, and back up to speed. */
const RAMP_MS = 220;

type ActiveCell = {
  row: 0 | 1;
  /** Unique per RENDERED cell, so two copies of one logo never share state. */
  key: string;
  partner: Partner;
  el: HTMLElement;
};

/**
 * How a mark is fitted to the tile.
 *
 * Every tile is the same size — that is the whole point of a tile — but one
 * fit rule across every mark is what makes a strip look amateur: at a shared
 * `max-height` a 6:1 wordmark runs the full width while a square monogram
 * shrinks to a stamp, and at a shared `max-width` the reverse. Both are
 * "mathematically identical" and neither is optically balanced.
 *
 * So the cap that binds is chosen from the mark's own proportions, which the
 * manifest already declares. A wordmark is allowed width and denied height; a
 * monogram is allowed height. The result is four marks of visibly different
 * geometry reading at the same visual weight.
 */
const FIT = [
  // A stacked lockup — a symbol with its name set beneath it — is the one
  // shape a low, wide tile actively fights: it is height-bound at every
  // width, and holding it to the same share as a monogram shrinks the
  // wordmark under the symbol until it is a grey smudge. It gets nearly the
  // whole height, which is simply what that proportion needs to stay legible.
  { max: 0.85, w: "60%", h: "92%" },
  // Square-ish. Generous on height because ratio alone cannot tell a solid
  // monogram — legible at any size — from a lockup that happens to be square,
  // and the lockup is the one that fails first. A mark that genuinely needs
  // less can be pulled back with `logoMaxHeight` on its own entry.
  { max: 1.7, w: "62%", h: "76%" },
  { max: 3.2, w: "70%", h: "48%" }, // ordinary wordmark
  { max: 6, w: "78%", h: "40%" }, // wide wordmark
  // Past 6:1 the mark is width-bound however generous the height cap is, so
  // width is the only lever left — a 10:1 wordmark held to 60% of the tile
  // lands a few pixels tall and reads as fine print beside a monogram.
  { max: Infinity, w: "88%", h: "34%" },
] as const;

const fitFor = (p: Partner) => {
  const ratio = p.height > 0 ? p.width / p.height : 1;
  const f = FIT.find((x) => ratio <= x.max) ?? FIT[FIT.length - 1];
  return {
    "--logo-max-w": p.logoMaxWidth ?? f.w,
    "--logo-max-h": p.logoMaxHeight ?? f.h,
    ...(p.logoScale ? { "--logo-scale": String(p.logoScale) } : null),
  } as React.CSSProperties;
};

/* ========================================================================== */
/* SECTION                                                                    */
/* ========================================================================== */

/**
 * Renders nothing until real partners exist.
 *
 * The roster is a PROP now, not an import. The section used to read a module,
 * which meant a change to the partner list was a code change; it is handed the
 * list by the server page instead, which reads it from the CMS. Nothing about
 * the marquee below changed — the seam arithmetic, the row-level pause and the
 * tooltip are the same code they were — because the component was already
 * written against a plain array of partners.
 *
 * An empty roster still renders nothing: a partner with no uploaded logo has
 * nothing to show, and the section stays out of the page rather than putting
 * blank tiles under the hero. `[data-hero-next]` is carried by this section
 * and by the company-scale one, and only whichever follows the hero is styled.
 */
/**
 * @param label Overrides the heading above the roster. The logos, the
 *   normalisation, the tooltip and the marquee are the same system on every
 *   page — only the sentence introducing them changes, because a reader who
 *   has just been told how the company is organised is looking at these logos
 *   with a different question than one scrolling the homepage.
 */
export function Partners({
  t,
  partners,
  label,
  enabled = true,
}: {
  t: Dictionary;
  partners: Partner[];
  label?: string;
  /** The marquee's kill switch in site settings — off hides the whole band. */
  enabled?: boolean;
}) {
  // No partners, or the admin switched the band off. Either way the page flows
  // hero → company scale exactly as it does when the roster is empty; an empty
  // marquee scrolling nothing is worse than no marquee (§34).
  if (!enabled || !partners.length) return null;
  return <PartnersSection t={t} partners={partners} label={label} />;
}

function PartnersSection({
  t,
  partners: roster,
  label,
}: {
  t: Dictionary;
  partners: Partner[];
  label?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const rows = useMemo(() => partnerRows(roster), [roster]);
  const uid = useId();
  const tooltipId = `${uid}-partner`;
  const headingId = `${uid}-partners-heading`;

  const [active, setActive] = useState<ActiveCell | null>(null);
  /** The band is only allowed to move once it is genuinely on screen. */
  const [running, setRunning] = useState(false);

  /* ---- Entrance: label, then the rows from opposite sides --------------- */
  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const tl = gsap.timeline({
          defaults: { ease: MOTION.ease.expo },
          scrollTrigger: {
            trigger: root.current,
            // Late by design: the section is still climbing over the hero
            // frame well before this, and rows that start entering at 10%
            // visibility arrive before anyone is looking at them.
            start: "top 76%",
            toggleActions: "play none none none",
          },
        });

        // Entrance owns the WRAPPER; the continuous loop owns the track
        // inside it. Two nodes, so neither tween can overwrite the other's
        // transform matrix.
        tl.fromTo(
          "[data-partners-label]",
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: MOTION.dur.section },
        )
          .fromTo(
            "[data-marquee-row='0']",
            { x: 40, opacity: 0 },
            { x: 0, opacity: 1, duration: MOTION.dur.cinematic },
            0.14,
          )
          .fromTo(
            "[data-marquee-row='1']",
            { x: -40, opacity: 0 },
            { x: 0, opacity: 1, duration: MOTION.dur.cinematic },
            0.24,
          );

        return () => {
          tl.scrollTrigger?.kill();
          tl.kill();
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  /* ---- When the band is allowed to move -------------------------------- */
  useEffect(() => {
    const el = root.current;
    if (!el) return;

    let entered = false;
    let onScreen = false;

    const settle = () => setRunning(entered && onScreen && !document.hidden);

    // Substantially present, not merely touching the fold (§25). Expressed
    // as a bottom margin rather than a ratio so it behaves the same whether
    // the band is taller or shorter than the window.
    const enter = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        entered = true;
        enter.disconnect();
        settle();
      },
      { rootMargin: "0px 0px -22% 0px" },
    );

    // Well offscreen the loop is pure wasted GPU — but a margin, so the row
    // is already at speed by the time it is scrolled back into shot.
    const near = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        settle();
      },
      { rootMargin: "240px 0px 240px 0px" },
    );

    enter.observe(el);
    near.observe(el);
    document.addEventListener("visibilitychange", settle);

    return () => {
      enter.disconnect();
      near.disconnect();
      document.removeEventListener("visibilitychange", settle);
    };
  }, []);

  /* ---- Dismissing the touch tooltip ------------------------------------ */
  useEffect(() => {
    if (!active) return;
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Node)) return;
      if (active.el.contains(e.target)) return;
      setActive(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key);
    };
  }, [active]);

  const activate = useCallback((cell: ActiveCell) => setActive(cell), []);
  const dismiss = useCallback(
    (key: string) => setActive((cur) => (cur?.key === key ? null : cur)),
    [],
  );

  return (
    <section
      ref={root}
      data-partners
      // Claims the hero hand-off: opaque, above the held video frame, and
      // pulled up over it by the rule in globals.css that styles whichever
      // section follows the hero.
      data-hero-next
      // A real heading now names the band, so the section is labelled by it
      // rather than by a duplicate string on the element.
      aria-labelledby={headingId}
      className="relative z-10 bg-mist pb-[clamp(32px,3.9vw,60px)] pt-[clamp(30px,3.8vw,56px)] [overflow-x:clip]"
    >
      <div className="shell">
        {/*
          Centred and set as a heading rather than as a corner label. With the
          logo tiles reduced to a low strip, a small left-aligned caption above
          them had nothing to anchor to and read as a stray line; centring the
          heading over the symmetrical rows gives the whole band one axis.

          The status dot is inline rather than a flex sibling so a heading that
          wraps on a phone keeps the dot at the start of its first line instead
          of floating beside a two-line block.
        */}
        <h2
          id={headingId}
          data-partners-label
          className="text-center text-[clamp(1.375rem,2.9vw,2.25rem)] font-medium leading-[1.25] tracking-[-0.03em] text-ink"
        >
          <span
            aria-hidden="true"
            className="mr-3 inline-block h-2 w-2 rounded-full bg-signal align-middle"
          />
          {label ?? t.partners.label}
        </h2>
      </div>

      <div className="mt-[clamp(18px,2vw,26px)] flex flex-col gap-[clamp(8px,1vw,14px)]">
        {rows.map((partners, i) => (
          <MarqueeRow
            key={i}
            index={i as 0 | 1}
            partners={partners}
              t={t}
            tooltipId={tooltipId}
            running={running}
            active={active}
            onActivate={activate}
            onDismiss={dismiss}
            // Under six partners both rows carry the whole roster, one of
            // them reversed. In motion that reads as depth; standing still
            // in reduced-motion it would just be the same list printed
            // twice, so the echo row is dropped there.
            echo={i === 1 && roster.length < 6}
          />
        ))}
      </div>

      <PartnerTooltip id={tooltipId} active={active} t={t} />
    </section>
  );
}

/* ========================================================================== */
/* ONE ROW                                                                    */
/* ========================================================================== */

function MarqueeRow({
  index,
  partners,
  t,
  tooltipId,
  running,
  active,
  onActivate,
  onDismiss,
  echo,
}: {
  index: 0 | 1;
  partners: Partner[];
  t: Dictionary;
  tooltipId: string;
  running: boolean;
  active: ActiveCell | null;
  onActivate: (cell: ActiveCell) => void;
  onDismiss: (key: string) => void;
  echo: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLUListElement>(null);

  const [repeats, setRepeats] = useState(() =>
    Math.max(1, Math.ceil(MIN_CELLS / Math.max(partners.length, 1))),
  );

  const paused = active?.row === index;

  /* ---- Geometry: how many copies, and how long a pass takes ------------- */
  useEffect(() => {
    const view = viewport.current;
    const set = primary.current;
    const el = track.current;
    if (!view || !set || !el) return;

    const sync = () => {
      const setW = set.getBoundingClientRect().width;
      const viewW = view.getBoundingClientRect().width;
      if (!setW || !viewW) return;

      // One set has to out-measure the window, or the second set runs out
      // before the wrap point and the row shows bare surface.
      const perCopy = setW / repeats;
      const needed = Math.ceil((viewW + 8) / Math.max(perCopy, 1));
      if (needed > repeats) {
        setRepeats(Math.min(MAX_REPEATS, needed));
        return;
      }

      const mobile = window.matchMedia("(max-width: 767px)").matches;
      const speed = (mobile ? SPEED.mobile : SPEED.desktop)[index];
      const seconds = Math.min(DUR_MAX, Math.max(DUR_MIN, setW / speed));

      // Retiming a running loop naively teleports it: progress is
      // currentTime/duration, so a new duration re-maps the same instant to a
      // different offset. Read the old progress, apply the new timing, then
      // put the playhead back where it was proportionally — a resize then
      // changes the speed and nothing else.
      const anim = el.getAnimations()[0];
      const prev = anim?.effect?.getTiming().duration;
      const prevMs = typeof prev === "number" ? prev : 0;
      const at = typeof anim?.currentTime === "number" ? anim.currentTime : 0;

      el.style.setProperty("--marquee-dur", `${seconds.toFixed(2)}s`);

      if (anim && prevMs > 0) {
        void el.offsetWidth; // flush the timing change before re-seeking
        anim.currentTime = ((at % prevMs) / prevMs) * seconds * 1000;
      }
    };

    sync();

    // Logos load at their own pace and the row is fluid; one observer covers
    // window resize, breakpoint changes and the last logo arriving.
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    };
    const ro = new ResizeObserver(schedule);
    ro.observe(view);
    ro.observe(set);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [index, repeats, partners.length]);

  /* ---- Offscreen / hidden tab: stop spending frames --------------------- */
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    el.style.animationPlayState = running ? "running" : "paused";
  }, [running]);

  /* ---- Hover and focus: ease this row down, leave the other alone ------- */
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const anim = el.getAnimations()[0];
    if (!anim) return;

    const target = paused ? 0 : 1;
    const from = anim.playbackRate;
    if (Math.abs(from - target) < 0.001) return;

    let frame = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / RAMP_MS);
      // Out-quad setting down, in-quad picking back up: the row never stops
      // dead, and it never lurches when the cursor leaves.
      const eased = target === 0 ? 1 - (1 - p) * (1 - p) : p * p;
      anim.playbackRate = from + (target - from) * eased;
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [paused]);

  const cells = useMemo(
    () =>
      Array.from({ length: repeats }, (_, copy) =>
        partners.map((partner) => ({ partner, copy })),
      ).flat(),
    [partners, repeats],
  );

  const renderSet = (mirror: boolean) =>
    cells.map(({ partner, copy }, i) => {
      const key = `${index}-${mirror ? "m" : "p"}-${copy}-${partner.id}-${i}`;
      return (
        <PartnerCell
          key={key}
          cellKey={key}
          partner={partner}
          row={index}
          copy={copy}
          t={t}
          tooltipId={tooltipId}
          // Only the first copy of the first set is a real list entry. Every
          // other cell is the same logo again, and a screen reader that read
          // all of them would announce one partner twenty times.
          silent={mirror || copy > 0}
          isActive={active?.key === key}
          dimmed={Boolean(active) && active?.row === index && active?.key !== key}
          onActivate={onActivate}
          onDismiss={onDismiss}
        />
      );
    });

  return (
    <div data-marquee-row={index} data-marquee-echo={echo ? "" : undefined}>
      <div
        ref={viewport}
        data-marquee-viewport
        // Leaving the row at speed is a real exit path: the cursor can cross
        // the masked edge without ever firing pointerleave on the cell.
        onPointerLeave={() => {
          if (active?.row === index) onDismiss(active.key);
        }}
      >
        <div
          ref={track}
          data-marquee-track
          data-marquee-dir={index === 0 ? "left" : "right"}
          style={
            {
              // Replaced by the measured value on the first layout pass; this
              // is only what the very first frame runs at.
              "--marquee-dur": index === 0 ? "34s" : "40s",
            } as React.CSSProperties
          }
        >
          <ul ref={primary} data-marquee-set aria-label={t.partners.listLabel}>
            {renderSet(false)}
          </ul>
          <ul data-marquee-set data-marquee-mirror aria-hidden="true">
            {renderSet(true)}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* ONE LOGO                                                                   */
/* ========================================================================== */

function PartnerCell({
  partner,
  row,
  copy,
  cellKey,
  t,
  tooltipId,
  silent,
  isActive,
  dimmed,
  onActivate,
  onDismiss,
}: {
  partner: Partner;
  row: 0 | 1;
  copy: number;
  cellKey: string;
  t: Dictionary;
  tooltipId: string;
  silent: boolean;
  isActive: boolean;
  dimmed: boolean;
  onActivate: (cell: ActiveCell) => void;
  onDismiss: (key: string) => void;
}) {
  const href = partner.website;
  const touched = useRef(false);

  const open = (el: HTMLElement) =>
    onActivate({ row, key: cellKey, partner, el });

  const shared = {
    "data-partner-logo": true,
    "aria-describedby": isActive ? tooltipId : undefined,
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      touched.current = e.pointerType === "touch";
      if (e.pointerType === "touch") return; // handled on tap, not on press
      open(e.currentTarget);
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === "touch") return;
      onDismiss(cellKey);
    },
    onFocus: (e: React.FocusEvent<HTMLElement>) => open(e.currentTarget),
    onBlur: () => onDismiss(cellKey),
  };

  const logo = (
    /* Plain <img>: most partner marks arrive as SVG, which next/image neither
       optimises nor benefits from, and the intrinsic size declared in
       partners.ts already reserves the box. */
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={partner.logo}
      alt={partner.name}
      width={partner.width}
      height={partner.height}
      loading="lazy"
      decoding="async"
      draggable={false}
      data-partner-img
      data-partner-mono={partner.monochrome ? "" : undefined}
    />
  );

  return (
    <li
      data-partner-cell
      // The fit caps are per-partner and derived from the mark's own
      // proportions, so they belong on the element rather than in a
      // stylesheet that cannot see the manifest.
      style={fitFor(partner)}
      data-copy={copy}
      data-active={isActive ? "" : undefined}
      data-dim={dimmed ? "" : undefined}
      aria-hidden={silent ? "true" : undefined}
    >
      {href ? (
        <a
          {...shared}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={silent ? -1 : undefined}
          onClick={(e) => {
            // Touch has no hover, so the first tap has to be the one that
            // shows who this is; the second one travels. Anything else opens
            // a new tab before the reader has seen the name.
            if (touched.current && !isActive) {
              e.preventDefault();
              open(e.currentTarget);
            }
          }}
          aria-label={silent ? undefined : `${partner.name} — ${t.partners.visit}`}
        >
          {logo}
        </a>
      ) : (
        <span
          {...shared}
          onClick={(e) => {
            if (touched.current) open(e.currentTarget);
          }}
        >
          {logo}
        </span>
      )}

      {/* Sibling of the logo, not a child — the 1.03 hover scale would make
          the logo a containing block and carry the rule along with it. */}
      <span aria-hidden="true" data-partner-mark />

      {/* The category is the only tooltip line a screen reader would
          otherwise never reach; the name already rides on the logo's alt. */}
      {!silent && partner.category ? (
        <span className="sr-only">{partner.category}</span>
      ) : null}
    </li>
  );
}

/* ========================================================================== */
/* TOOLTIP                                                                    */
/* ========================================================================== */

/**
 * Portalled to <body>, because every row it could belong to is
 * `overflow: hidden` with an edge mask on top of that.
 *
 * Two nested elements on purpose: the outer one is written every frame with
 * the cell's position and must therefore carry no transition, while the inner
 * one owns the 200ms fade/rise and would lag a frame behind if the two shared
 * a node.
 */
function PartnerTooltip({
  id,
  active,
  t,
}: {
  id: string;
  active: ActiveCell | null;
  t: Dictionary;
}) {
  /**
   * Lags `active` on the way out so the exit transition has something to
   * play on. Adjusted during render rather than from an effect: an effect
   * would paint one frame of the new partner's name at the old partner's
   * position every time the cursor crossed between two logos.
   */
  const [shown, setShown] = useState<ActiveCell | null>(null);
  if (active && active !== shown) setShown(active);

  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (active) return;
    // Open/close is a DOM attribute rather than React state on purpose: the
    // card has to start fading the instant the cursor leaves, and it must
    // still be mounted while it does.
    card.current?.removeAttribute("data-open");
    const timer = setTimeout(() => setShown(null), 260);
    return () => clearTimeout(timer);
  }, [active]);

  /** Follows the cell: it is still drifting while the row decelerates. */
  useEffect(() => {
    if (!shown || !active) return;
    let frame = 0;

    const place = () => {
      const el = box.current;
      const inner = card.current;
      if (el && inner) {
        const cell = shown.el.getBoundingClientRect();
        // Layout size, not the visual rect: the card is mid-fade at 0.98
        // scale on the first frames, and measuring that would place it a
        // couple of pixels off and then nudge it as the scale settles.
        const w = inner.offsetWidth;
        const h = inner.offsetHeight;
        const gap = 14;

        // Above when there is room, below when the band is near the top of
        // the window — the reader must never chase it off screen.
        const above = cell.top - gap - h >= 12;
        const y = above ? cell.top - gap - h : cell.bottom + gap;

        const x = Math.min(
          Math.max(cell.left + cell.width / 2 - w / 2, 12),
          Math.max(window.innerWidth - w - 12, 12),
        );

        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
        el.dataset.side = above ? "top" : "bottom";
      }
      frame = requestAnimationFrame(place);
    };

    place();
    // One frame of measured position before the fade starts, so the card
    // never animates in from wherever the previous one happened to sit.
    const raise = requestAnimationFrame(() => {
      card.current?.setAttribute("data-open", "");
    });

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(raise);
    };
  }, [shown, active]);

  // `shown` can only become non-null from a pointer or focus event, so the
  // portal target is never touched during server rendering or hydration.
  if (!shown) return null;

  const { partner } = shown;
  const category = partner.category;
  const description = partner.shortDescription;

  return createPortal(
    <div ref={box} data-partner-tip role="tooltip" id={id}>
      <div ref={card} data-partner-tip-card>
        {category ? <span data-partner-tip-cat>{category}</span> : null}
        <span data-partner-tip-name>{partner.name}</span>
        {description ? <span data-partner-tip-desc>{description}</span> : null}
        {partner.website ? (
          <span data-partner-tip-link>{t.partners.visit}</span>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
