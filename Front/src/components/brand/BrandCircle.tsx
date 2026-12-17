import { cx } from "@/lib/cx";

/**
 * The Clean Master circle — taken straight from the logo's blue field.
 *
 * Strictly flat: one solid fill, no radial gradient, no highlight, no
 * meridians. Those are exactly what would make a 2D circle read as a 3D
 * sphere, and a floating 3D ball is the cheapest-looking device a corporate
 * site can carry.
 *
 * It appears three times across the page, always partially cropped by the
 * viewport or by its section, never as a complete free-floating ball:
 *   1. behind the hero, growing and drifting as the reader scrolls
 *   2. as the mask that carries the page into the blue CTA
 *   3. bleeding out of the footer
 */
export function BrandCircle({
  className,
  variant = "solid",
}: {
  className?: string;
  /** `solid` = brand blue field · `outline` = hairline only · `wash` = tint */
  variant?: "solid" | "outline" | "wash";
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "pointer-events-none block aspect-square rounded-full",
        variant === "solid" && "bg-blue",
        variant === "wash" && "bg-blue/8",
        variant === "outline" && "border border-blue/20",
        className,
      )}
    />
  );
}
