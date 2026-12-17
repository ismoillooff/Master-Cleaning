import { cx } from "@/lib/cx";

/**
 * Clean Master wordmark.
 *
 * Rendered inline as SVG so it is crisp at any size, needs no network
 * request, and inherits the surrounding colour — the mark stays blue while
 * the wordmark flips between ink and white per surface.
 *
 * TODO(client): to use the official logo file instead, drop it at
 * `public/brand/logo.svg` and swap the <svg> below for next/image.
 */
export function LogoMark({
  tone = "ink",
  className,
}: {
  tone?: "ink" | "white";
  className?: string;
}) {
  return (
    <span
      className={cx("inline-flex items-center gap-2.5", className)}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 28 28"
        width="26"
        height="26"
        fill="none"
        className="shrink-0"
      >
        {/* Flat blue field, straight from the logo. No highlight, no shading —
            a gradient here would read as a 3D ball at 26px. */}
        <circle cx="14" cy="14" r="13" fill="var(--color-blue)" />
        {/* Counter-form: the cleaned arc cutting through the field */}
        <path
          d="M18.4 9.2a6.2 6.2 0 1 0 0 9.6"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <span
        data-nav-tint
        className={cx(
          "text-[1.0625rem] font-semibold tracking-[-0.032em] leading-none",
          tone === "white" ? "text-white" : "text-ink",
        )}
      >
        Clean&nbsp;Master
      </span>
    </span>
  );
}
