"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { RevealLines } from "@/components/motion/RevealLines";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { ButtonLink } from "@/components/ui/Button";
import { Magnetic } from "@/components/ui/Magnetic";
import { IMAGES } from "@/content/images";
import { navHref } from "@/lib/nav";
import type { Dictionary, Locale } from "@/content";

/**
 * About hero — MEDIUM motion.
 *
 * ── THE THIRD MEMBER OF A FAMILY, NOT A THIRD PERFORMANCE ────────────────
 * The homepage hero is a cinematic takeover; the services hero answers it by
 * putting type first and opening one wide frame beneath. This page has to be
 * distinct from both while obviously belonging to them, so it takes the axis
 * neither of them uses: the picture stands BESIDE the type, running to the
 * right viewport edge and past the bottom of the copy, and the reader meets a
 * person at work in the same glance as the sentence about experience.
 *
 * That is also the argument for it being the About hero specifically. This
 * page is about people and process; a hero that shows an empty lobby would be
 * describing the wrong thing.
 *
 * ── WHAT MOVES ──────────────────────────────────────────────────────────
 * Line reveal on the headline, a clip reveal on the frame, and a small drift
 * of the photograph inside its own frame as the page descends. No pin, no
 * fullscreen, no clip-path geometry engine — those belong to the homepage,
 * and repeating them one click later would turn a signature into a habit.
 */
export function AboutHero({ t, locale }: { t: Dictionary; locale: Locale }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.hero;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        // Inside the frame, never on it: the frame's edges stay exactly where
        // the layout put them, so nothing below this section can be pushed
        // around by the drift.
        const drift = gsap.fromTo(
          "[data-about-drift]",
          { yPercent: -5 },
          {
            yPercent: 5,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top top",
              end: "bottom top",
              scrub: 0.6,
            },
          },
        );

        return () => {
          drift.scrollTrigger?.kill();
          drift.kill();
          gsap.set("[data-about-drift]", { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      aria-labelledby="about-hero-heading"
      className="relative pt-[calc(var(--hero-media-top)+clamp(32px,6vw,80px))] [overflow-x:clip]"
    >
      {/*
        Copy and picture are siblings in one grid rather than the picture being
        a child of the text column: from `lg` the frame has to reach the right
        viewport edge, and anything inside `.shell` stops 80px short of it at
        1440 and 320px short at 1920.
      */}
      <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-x-10">
        <div className="shell lg:col-span-6 lg:pr-0 xl:col-span-6">
          <div className="relative border-t border-rule pt-4">
            <span aria-hidden="true" className="absolute -top-px left-0 h-[3px] w-10 bg-blue" />
            <Reveal variant="fade">
              <p className="t-label flex items-center gap-3 text-muted">
                <span className="tnum">{copy.index}</span>
                <span aria-hidden="true" className="opacity-40">/</span>
                <span>{copy.eyebrow}</span>
              </p>
            </Reveal>
          </div>

          {/* The page's single H1. Sized against its own column, not the
              viewport — the copy sits in half the screen here, so the
              homepage's display scale would burst it. */}
          <RevealLines
            as="h1"
            id="about-hero-heading"
            lines={copy.headline}
            trigger="mount"
            className="mt-8 text-[clamp(2.125rem,4.6vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.04em] lg:mt-12"
          />

          <Reveal variant="up" delay={0.25}>
            <p className="t-lead mt-8 max-w-xl lg:mt-10">{copy.lead}</p>
          </Reveal>

          {/* An operational fact, set as one. There are no awards to show and
              this page will not manufacture the look of one. */}
          <Reveal variant="fade" delay={0.4}>
            <p className="mt-5 text-[0.9375rem] leading-[1.5] text-muted">{copy.note}</p>
          </Reveal>

          <Reveal variant="up" delay={0.35}>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:mt-12">
              <Magnetic className="w-full sm:w-auto">
                <ButtonLink href="#kontakt" tone="primary" className="w-full sm:w-auto">
                  {copy.ctaPrimary}
                </ButtonLink>
              </Magnetic>
              <ButtonLink
                href={navHref(locale, "/xizmatlar")}
                tone="secondary"
                className="w-full sm:w-auto"
              >
                {copy.ctaSecondary}
              </ButtonLink>
            </div>
          </Reveal>
        </div>

        {/* Below `lg` the frame is a full-width band under the copy; from `lg`
            it is a tall panel welded to the right edge, rounded on its leading
            corners only — the same reasoning as the homepage media pane: the
            right side has no edge to round, it IS the edge. */}
        <Reveal
          variant="clip"
          className="mt-14 lg:col-span-6 lg:mt-0 lg:-mr-[var(--shell-gutter)]"
          late
        >
          {/*
            Below `lg` the frame keeps an aspect ratio, because its width is
            the whole screen and the shape is all that decides how much room
            it takes.

            From `lg` it is given a HEIGHT instead. An aspect ratio there is
            measured against a column that grows with the viewport, so at 1440
            a 5:6 panel came out 936px tall beside 572px of copy — 360px of
            empty white down the left of the page, which reads as a gap rather
            than as asymmetry. A viewport-relative height keeps the two columns
            within a hand-span of each other at every desktop size while
            the panel still runs past the copy and off the right edge.
          */}
          <div className="relative aspect-[4/3] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-auto lg:h-[clamp(520px,60vh,700px)] lg:rounded-l-[28px]">
            {/* Oversized so the drift never exposes an edge. */}
            <div data-about-drift className="absolute -inset-y-[7%] inset-x-0">
              <Figure
                slot={IMAGES.aboutHero}
                alt={t.alt[IMAGES.aboutHero.id]}
                pendingLabel={t.media.pending}
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="h-full w-full"
              />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
