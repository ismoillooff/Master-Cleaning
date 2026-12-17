import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { RevealLines } from "@/components/motion/RevealLines";
import { Reveal } from "@/components/motion/Reveal";

/**
 * The section header device used across the page: a hairline rail carrying a
 * blue measure tick, a monospace index + label, then the headline.
 *
 * This repeated rail is what gives the page its "engineering document"
 * identity — it replaces the decorative icon-and-pill header that marks a
 * template.
 */
export function SectionHead({
  index,
  label,
  lines,
  lead,
  as = "h2",
  tone = "light",
  align = "start",
  className,
  children,
}: {
  index?: string;
  label: string;
  lines: readonly string[];
  lead?: string;
  as?: "h1" | "h2" | "h3";
  tone?: "light" | "dark";
  align?: "start" | "between";
  className?: string;
  children?: ReactNode;
}) {
  const isDark = tone === "dark";

  return (
    <div className={cx("w-full", className)}>
      <div
        className={cx(
          "relative pt-4",
          isDark ? "border-t border-rule-invert" : "border-t border-rule",
        )}
      >
        <span
          aria-hidden="true"
          className="absolute -top-px left-0 h-[3px] w-10 bg-blue"
        />
        <Reveal variant="fade">
          <div
            className={cx(
              "t-label flex items-center gap-3",
              isDark ? "text-white/55" : "text-muted",
            )}
          >
            {index && (
              <>
                <span className="tnum">{index}</span>
                <span aria-hidden="true" className="opacity-40">
                  /
                </span>
              </>
            )}
            <span>{label}</span>
          </div>
        </Reveal>
      </div>

      <div
        className={cx(
          "mt-8 md:mt-12",
          align === "between" &&
            "lg:flex lg:items-end lg:justify-between lg:gap-16",
        )}
      >
        <RevealLines
          as={as}
          lines={lines}
          className={cx(
            "t-h2",
            isDark ? "text-white" : "text-ink",
            align === "between" && "lg:max-w-[62%]",
          )}
        />

        {(lead || children) && (
          <div
            className={cx(
              align === "between"
                ? "mt-6 lg:mt-0 lg:max-w-[34%] lg:pb-2"
                : "mt-6 max-w-2xl",
            )}
          >
            {lead && (
              <Reveal variant="up" delay={0.1}>
                <p className={cx("t-lead", isDark && "text-white/60")}>{lead}</p>
              </Reveal>
            )}
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
