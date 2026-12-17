"use client";

import { RevealLines } from "@/components/motion/RevealLines";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { cx } from "@/lib/cx";
import type { ServiceMeta } from "@/content/services";

/**
 * The pieces every service section is built from.
 *
 * Six sections with six different layouts still have to look like six views
 * of one page. What holds them together is not the arrangement — that is
 * deliberately different each time — but these three components: the same
 * measure rail above every heading, the same hairline inclusion row, the same
 * CTA wording. Change one here and all six move together.
 */

/** Rail, index, short label, H2 and the positioning line. */
export function ServiceHead({
  meta,
  title,
  summary,
  description,
  short,
  tone = "light",
  className,
}: {
  meta: ServiceMeta;
  title: string;
  summary: string;
  description: string;
  short: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  const dark = tone === "dark";

  return (
    <header className={cx("w-full", className)}>
      <div
        className={cx(
          "relative pt-4",
          dark ? "border-t border-rule-invert" : "border-t border-rule",
        )}
      >
        <span aria-hidden="true" className="absolute -top-px left-0 h-[3px] w-10 bg-blue" />
        <Reveal variant="fade">
          <p
            className={cx(
              "t-label flex items-center gap-3",
              dark ? "text-white/55" : "text-muted",
            )}
          >
            <span className="tnum">{meta.number}</span>
            <span aria-hidden="true" className="opacity-40">/</span>
            <span>{short}</span>
          </p>
        </Reveal>
      </div>

      {/* One H2 per service. The page has exactly one H1, in the hero. */}
      <RevealLines
        as="h2"
        lines={[title]}
        className={cx("t-h3 mt-7 md:mt-9", dark ? "text-white" : "text-ink")}
      />

      <Reveal variant="up" delay={0.08}>
        <p className={cx("t-lead mt-5 max-w-2xl", dark && "text-white/65")}>{summary}</p>
      </Reveal>

      <Reveal variant="up" delay={0.14}>
        <p
          className={cx(
            "t-body mt-5 max-w-2xl",
            dark ? "text-white/55" : "text-muted",
          )}
        >
          {description}
        </p>
      </Reveal>
    </header>
  );
}

/**
 * What a service includes.
 *
 * Hairline rows, not cards. Eight inclusions in eight boxes is eight borders
 * competing with the photograph beside them, and it makes a list of ordinary
 * operational facts look like a feature comparison table.
 *
 * The rows carry `data-stagger` so a `<Reveal stagger>` around them brings
 * them in one at a time.
 */
export function InclusionList({
  items,
  tone = "light",
  columns = 1,
  className,
}: {
  items: readonly string[];
  tone?: "light" | "dark";
  columns?: 1 | 2;
  className?: string;
}) {
  const dark = tone === "dark";

  return (
    <ul
      className={cx(
        columns === 2 && "sm:grid sm:grid-cols-2 sm:gap-x-10",
        className,
      )}
    >
      {items.map((item) => (
        <li
          key={item}
          data-stagger
          className={cx(
            "flex gap-3.5 border-b py-3.5 text-[1rem] leading-[1.5] md:gap-4 md:py-4",
            dark ? "border-rule-invert text-white/75" : "border-rule text-ink",
          )}
        >
          <svg
            viewBox="0 0 16 16"
            width="15"
            height="15"
            aria-hidden="true"
            className="mt-[0.35em] shrink-0 text-blue"
          >
            <path
              d="M2.5 8.5 6 12l7.5-8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="square"
            />
          </svg>
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Object types a service suits — a caption, never a row of pills. */
export function ObjectTypeLine({
  label,
  items,
  tone = "light",
  className,
}: {
  label: string;
  items: readonly string[];
  tone?: "light" | "dark";
  className?: string;
}) {
  if (!items.length) return null;
  const dark = tone === "dark";

  return (
    <div className={cx("border-t pt-4", dark ? "border-rule-invert" : "border-rule", className)}>
      <p className={cx("t-label", dark ? "text-white/45" : "text-muted/70")}>{label}</p>
      <p
        className={cx(
          "mt-3 text-[0.9375rem] leading-[1.6]",
          dark ? "text-white/70" : "text-muted",
        )}
      >
        {items.join(" · ")}
      </p>
    </div>
  );
}

/**
 * The one CTA wording, everywhere. It appears after the sections that most
 * often end a visit — not after every service, which turns a page into a
 * pitch and trains the reader to stop seeing the button.
 */
export function ServiceCta({
  label,
  tone = "light",
  className,
}: {
  label: string;
  tone?: "light" | "dark" | "onDark";
  className?: string;
}) {
  return (
    <Reveal variant="up" className={className}>
      <ButtonLink href="#kontakt" tone={tone === "onDark" ? "onDark" : "secondary"}>
        {label}
      </ButtonLink>
    </Reveal>
  );
}
