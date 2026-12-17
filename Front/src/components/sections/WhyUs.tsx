import { SectionHead } from "@/components/ui/SectionHead";
import { Reveal } from "@/components/motion/Reveal";
import type { Dictionary } from "@/content";

/**
 * Why Clean Master — large type on a minimal grid.
 *
 * Deliberately the plainest block on the page: no panel, no icon, no card.
 * After the sticky showcase and the dark outsourcing section, the reader needs
 * a section that is purely typographic, or the page never breathes.
 */
export function WhyUs({ t }: { t: Dictionary }) {
  return (
    <section id="biz-haqimizda" className="section-y">
      <div className="shell">
        <SectionHead
          index={t.why.index}
          label={t.why.label}
          lines={t.why.heading}
          lead={t.why.lead}
          align="between"
        />

        <Reveal
          variant="scale"
          stagger={0.055}
          className="mt-16 grid grid-cols-1 border-t border-rule md:mt-24 md:grid-cols-2 md:gap-x-16"
        >
          {t.why.items.map((item) => (
            <article
              key={item.num}
              data-stagger
              className="border-b border-rule py-8 md:py-10"
            >
              <span className="t-label tnum text-blue">{item.num}</span>
              <h3 className="mt-4 text-[clamp(1.375rem,2.1vw,1.75rem)] font-medium leading-[1.12] tracking-[-0.028em]">
                {item.title}
              </h3>
              <p className="t-body mt-3 max-w-md text-[0.9375rem]">{item.desc}</p>
            </article>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
