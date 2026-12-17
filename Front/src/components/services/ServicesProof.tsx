import { BeforeAfter } from "@/components/sections/BeforeAfter";
import type { BeforeAfterView } from "@/lib/public/view";
import type { Dictionary } from "@/content";

/**
 * Proof — LOW motion.
 *
 * The same comparison the homepage carries, framed for this page.
 *
 * Not a copy of it: a second slider written for the services page would mean
 * two pointer/keyboard implementations, two sets of category state and two
 * things to fix when the photography lands. The five before/after pairs, the
 * transparent range input that gives touch and keyboard control for free, and
 * the single clipped layer are all the originals. Only the heading above them
 * changes, because a visitor who has just read seven service descriptions is
 * arriving at this evidence with a different question than a visitor scrolling
 * the homepage.
 *
 * If the pairs are still pending, this renders the labelled pending frames —
 * which is the honest state, and far better than a fabricated result.
 */
export function ServicesProof({
  t,
  pairs,
}: {
  t: Dictionary;
  pairs: BeforeAfterView[];
}) {
  const copy = t.servicesPage.proof;

  return (
    <BeforeAfter
      t={t}
      pairs={pairs}
      index={copy.index}
      label={copy.label}
      lines={copy.heading}
      // No `lead` override: the drag instruction is the same instruction, and
      // the same control deserves the same wording rather than a second copy
      // of that sentence living in the dictionaries.
    />
  );
}
