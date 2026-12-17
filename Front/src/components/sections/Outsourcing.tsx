"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { RevealLines } from "@/components/motion/RevealLines";
import { ScrollHighlightText } from "@/components/motion/ScrollHighlightText";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { useScrollAssembly } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * Outsourcing — HIGH motion, and the page's only dark field.
 *
 * The colour change is scroll-driven, but by scrubbing the OPACITY of a dark
 * layer rather than tweening `background-color`. Opacity is a compositor
 * property; background-color repaints the whole section every frame. The layer
 * bleeds above the section so the darkness begins arriving while the previous
 * section is still on screen, and resolves to the next surface at the bottom,
 * so neither edge is a cut.
 *
 * The capability rows are the assembly move at its most literal: six rows
 * enter from alternating edges and lock into one list, and a blue rule sweeps
 * across at the moment they land.
 */
export function Outsourcing({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);

  useScrollAssembly(root, {
    selector: "[data-assemble]",
    start: "top 72%",
    stagger: 0.07,
  });

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const tweens: gsap.core.Tween[] = [];

        // White → dark, scrubbed across the section's approach.
        tweens.push(
          gsap.fromTo(
            "[data-dark-field]",
            { opacity: 0 },
            {
              opacity: 1,
              ease: "none",
              scrollTrigger: {
                trigger: root.current,
                start: "top bottom",
                end: "top 42%",
                scrub: 0.5,
              },
            },
          ),
        );

        // The 200+ starts cropped and assembles into view, then grows slowly.
        tweens.push(
          gsap.fromTo(
            "[data-big-number]",
            { clipPath: "inset(58% 0% 0% 0%)", scale: 0.9 },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              scale: 1.06,
              ease: "none",
              scrollTrigger: {
                trigger: "[data-big-number]",
                start: "top 92%",
                end: "bottom 32%",
                scrub: 0.7,
              },
            },
          ),
        );

        // The rule sweeps across as the rows lock.
        tweens.push(
          gsap.fromTo(
            "[data-sweep]",
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: 1.1,
              ease: MOTION.ease.expo,
              scrollTrigger: {
                trigger: "[data-rows]",
                start: "top 62%",
                toggleActions: "play none none none",
              },
            },
          ),
        );

        return () => {
          tweens.forEach((tw) => {
            tw.scrollTrigger?.kill();
            tw.kill();
          });
          gsap.set("[data-dark-field], [data-big-number], [data-sweep]", {
            clearProps: "all",
          });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      id="outsourcing"
      ref={root}
      className="relative isolate text-white [overflow-x:clip]"
    >
      <div
        data-dark-field
        aria-hidden="true"
        className="absolute inset-x-0 -top-[24vh] bottom-0 -z-10 bg-ink"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 h-[14vh] bg-gradient-to-b from-transparent to-mist"
      />

      <div className="shell section-y">
        <div className="relative border-t border-rule-invert pt-4">
          <span aria-hidden="true" className="absolute -top-px left-0 h-[3px] w-10 bg-blue" />
          <p className="t-label flex items-center gap-3 text-white/55">
            <span className="tnum">{t.outsourcing.index}</span>
            <span aria-hidden="true" className="opacity-40">/</span>
            <span>{t.outsourcing.label}</span>
          </p>
        </div>

        <div className="mt-8 grid-12 gap-y-8 md:mt-12">
          <RevealLines
            as="h2"
            lines={t.outsourcing.heading}
            accentLine={0}
            className="t-h2 col-span-12 text-white lg:col-span-7"
          />
          {/* The page's one scrubbed text effect. It belongs here and only
              here: on the dark field the reader is taking in a claim rather
              than reading for detail, so letting the sentence gain weight
              under the scroll reinforces it instead of getting in the way. */}
          <ScrollHighlightText
            text={t.outsourcing.text}
            accent={t.outsourcing.accent}
            className="t-lead col-span-12 self-end !text-white lg:col-span-4 lg:col-start-9"
          />
        </div>

        {/* Team photograph with the figure set into it */}
        <div className="relative mt-16 overflow-hidden rounded-[24px] md:mt-24">
          <Figure
            slot={IMAGES.svcOutsourcing}
            alt={t.alt["service-outsourcing"]}
            pendingLabel={t.media.pending}
            sizes="100vw"
            className="aspect-[4/3] w-full sm:aspect-[21/9]"
            imageClassName="opacity-70"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              data-big-number
              className="origin-center text-[clamp(5rem,16vw,15rem)] font-medium leading-none tracking-[-0.05em] text-white tnum"
            >
              {t.outsourcing.bigNumber}
            </span>
          </div>
        </div>

        <ul className="mt-10 flex flex-wrap gap-2">
          {t.outsourcing.staffTypes.map((s) => (
            <li
              key={s}
              className="rounded-lg border border-rule-invert px-3.5 py-2 text-[0.9375rem] text-white/70"
            >
              {s}
            </li>
          ))}
        </ul>

        {/* Capability rows — alternating entry, locking into one list */}
        <div data-rows className="relative mt-20 md:mt-28">
          <span
            data-sweep
            aria-hidden="true"
            className="absolute inset-x-0 top-0 block h-px origin-left bg-blue"
          />
          {t.outsourcing.features.map((f, i) => (
            <div
              key={f.title}
              data-assemble={i % 2 === 0 ? "left" : "right"}
              data-assemble-d="100"
              data-assemble-i={i}
              className="grid-12 items-baseline gap-y-2 border-b border-rule-invert py-7 md:py-9"
            >
              <span className="t-label tnum col-span-12 text-blue md:col-span-1">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="t-h4 col-span-12 text-white md:col-span-4">{f.title}</h3>
              <p className="t-body col-span-12 text-white/55 md:col-span-6 md:col-start-7">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
