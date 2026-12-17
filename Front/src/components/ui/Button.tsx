import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/cx";

export type ButtonTone = "primary" | "secondary" | "onDark" | "onBlue";

/**
 * 12px radius, not a pill: the pill CTA is the default SaaS/AI-template
 * signature, and a squarer corner sits with this system's architectural
 * hairlines and tight editorial type.
 */
const base =
  "group relative inline-flex items-center justify-center gap-2.5 rounded-xl " +
  "px-6 h-[52px] text-[0.9375rem] font-medium tracking-[-0.01em] " +
  "transition-[background-color,border-color,color,transform] duration-200 " +
  "[transition-timing-function:var(--ease-expo)] " +
  "active:scale-[0.985] select-none whitespace-nowrap";

const tones: Record<ButtonTone, string> = {
  primary:
    "bg-blue text-white hover:bg-blue-deep " +
    "shadow-[0_1px_2px_rgba(8,17,31,0.16),0_8px_24px_-12px_rgba(8,122,245,0.55)]",
  secondary:
    "text-ink border border-rule-strong bg-transparent " +
    "hover:border-ink hover:bg-ink hover:text-white",
  onDark:
    "bg-white text-ink hover:bg-blue hover:text-white",
  onBlue:
    "text-white border border-[rgba(255,255,255,0.4)] bg-transparent " +
    "hover:bg-white hover:text-blue hover:border-white",
};

function Arrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="15"
      height="15"
      aria-hidden="true"
      className={
        "shrink-0 transition-transform duration-200 " +
        "[transition-timing-function:var(--ease-expo)] " +
        "group-hover:translate-x-1"
      }
    >
      <path
        d="M2.5 8h11M9 3.5 13.5 8 9 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

type CommonProps = {
  children: ReactNode;
  tone?: ButtonTone;
  withArrow?: boolean;
  className?: string;
};

export function ButtonLink({
  children,
  tone = "primary",
  withArrow = true,
  className,
  ...rest
}: CommonProps & ComponentProps<"a">) {
  return (
    <a className={cx(base, tones[tone], className)} {...rest}>
      {children}
      {withArrow && <Arrow />}
    </a>
  );
}

export function Button({
  children,
  tone = "primary",
  withArrow = true,
  className,
  ...rest
}: CommonProps & ComponentProps<"button">) {
  return (
    <button className={cx(base, tones[tone], className)} {...rest}>
      {children}
      {withArrow && <Arrow />}
    </button>
  );
}
