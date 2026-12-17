"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { RevealLines } from "@/components/motion/RevealLines";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { ButtonLink } from "@/components/ui/Button";
import { Magnetic } from "@/components/ui/Magnetic";
import { IMAGES } from "@/content/images";
import { SERVICES } from "@/content/services";
import type { Dictionary } from "@/content";

/**
 * Services page hero — MEDIUM motion.
 *
 * Deliberately NOT the homepage hero. That one earns its cinematics by being
 * the first thing anyone sees; repeating a fullscreen video takeover one click
 * later would turn the site's signature move into a mannerism, and it would
 * put 17MB of footage in front of a reader who has already been sold on the
 * company and is now trying to find out what it does.
 *
 * So the composition inverts: type first, at the top of the page, in ordinary
 * document flow — then one wide architectural frame beneath it that wipes open
 * as the reader starts to descend. The family resemblance is carried by the
 * line-mask reveal and the same measure rail, not by the same performance.
 *
 * The only scrubbed value is the photograph's own vertical drift inside its
 * frame, which is a transform on a single element.
 */
export function ServicesHero({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.servicesPage.hero;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        // Parallax inside the frame, not on it: the frame's own edges stay
        // exactly where the layout put them, so nothing below it moves.
        const drift = gsap.fromTo(
          "[data-hero-drift]",
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: "none",
            scrollTrigger: {
              trigger: "[data-hero-frame]",
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6,
            },
          },
        );

        return () => {
          drift.scrollTrigger?.kill();
          drift.kill();
          gsap.set("[data-hero-drift]", { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      aria-labelledby="services-hero-heading"
      className="relative pb-16 pt-[calc(var(--hero-media-top)+clamp(40px,7vw,96px))] md:pb-24 lg:pb-28"
    >
      <div className="shell">
        <div className="relative border-t border-rule pt-4">
          <span aria-hidden="true" className="absolute -top-px left-0 h-[3px] w-10 bg-blue" />
          <Reveal variant="fade">
            <p className="t-label flex items-center gap-3 text-muted">
              <span className="tnum">{t.servicesPage.index.index}</span>
              <span aria-hidden="true" className="opacity-40">/</span>
              <span>{copy.eyebrow}</span>
            </p>
          </Reveal>
        </div>

        {/*
          The page's single H1, on its own full-width row.
          ───────────────────────────────────────────────────────────────
          Deliberately NOT at the homepage's display size. That headline is
          four short authored lines in a narrow column and is sized to fill a
          screen; these two are long sentences and at 6vw they wrap to four
          lines of 90px type, which reads as shouting rather than as a page
          title. `--services-display` is set so the longest authored line
          still fits the full shell width — the same rule the homepage uses,
          measured against a different column.
        */}
        <RevealLines
          as="h1"
          id="services-hero-heading"
          lines={copy.headline}
          trigger="mount"
          className="mt-8 text-[clamp(2.25rem,5.4vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.042em] lg:mt-12"
        />

        {/* Lead and CTAs share one row beneath the headline: the lead states
            the scope, the buttons act on it, and putting them side by side
            stops the header column from running to four screens on a laptop. */}
        <div className="mt-10 lg:mt-14 lg:flex lg:items-end lg:justify-between lg:gap-20">
          <div className="lg:w-[46%] lg:max-w-lg lg:shrink-0">
            <Reveal variant="up" delay={0.25}>
              <p className="t-lead">{copy.lead}</p>
            </Reveal>

            {/* An operational fact, not a badge. The page has no awards to
                show and will not manufacture the look of one. */}
            <Reveal variant="fade" delay={0.45}>
              <p className="mt-5 text-[0.9375rem] leading-[1.5] text-muted">{copy.note}</p>
            </Reveal>
          </div>

          <div className="mt-8 lg:mt-0 lg:shrink-0">
            <Reveal variant="up" delay={0.35}>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Magnetic className="w-full sm:w-auto">
                  <ButtonLink href="#kontakt" tone="primary" className="w-full sm:w-auto">
                    {copy.ctaPrimary}
                  </ButtonLink>
                </Magnetic>
                <ButtonLink
                  href={`#${SERVICES[0].anchor}`}
                  tone="secondary"
                  withArrow={false}
                  className="w-full sm:w-auto"
                >
                  {copy.ctaSecondary}
                  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" className="shrink-0">
                    <path
                      d="M8 2.5v11M3.5 9 8 13.5 12.5 9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="square"
                    />
                  </svg>
                </ButtonLink>
              </div>
            </Reveal>
          </div>
        </div>
      </div>

      {/* Full-bleed frame. Wider than the shell on purpose — it is the one
          moment on this page where the picture outruns the text column. */}
      <Reveal variant="clip" className="mt-14 md:mt-20" late>
        <div
          data-hero-frame
          className="relative mx-auto aspect-[16/10] w-full overflow-hidden sm:aspect-[2/1] lg:aspect-[21/8] lg:w-[calc(100%-2*var(--shell-pad))] lg:rounded-[28px]"
        >
          {/* Oversized so the drift never exposes an edge. */}
          <div data-hero-drift className="absolute -inset-y-[8%] inset-x-0">
            <Figure
              slot={IMAGES.servicesHero}
              alt={t.alt[IMAGES.servicesHero.id]}
              pendingLabel={t.media.pending}
              priority
              sizes="100vw"
              className="h-full w-full"
            />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
