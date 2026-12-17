"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger, registerGsap } from "@/lib/motion";
import { setLenis } from "@/lib/scroll-lock";

/**
 * Lenis smooth scroll, driven by the GSAP ticker so ScrollTrigger and Lenis
 * share one rAF loop instead of fighting each other.
 *
 * Deliberately restrained settings: lerp 0.1 with a short duration keeps the
 * scroll feeling native. A "floaty" scroll is the fastest way to make a
 * premium site feel broken.
 *
 * Disabled entirely under prefers-reduced-motion — native scroll is the
 * accessible path and must stay untouched.
 */
export function SmoothScroll() {
  useEffect(() => {
    registerGsap();

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches) return;

    const lenis = new Lenis({
      duration: 1.05,
      lerp: 0.1,
      smoothWheel: true,
      // Native momentum on touch is better than anything we can emulate.
      syncTouch: false,
      wheelMultiplier: 1,
      touchMultiplier: 1.6,
    });
    setLenis(lenis);

    const onScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onScroll);

    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    /**
     * Distance from the top of the viewport an anchor should come to rest at:
     * clear of the floating bar, with a little air. Kept in step with the
     * `scroll-margin-top` in globals.css, which is what the same jump uses
     * when Lenis is not running (reduced motion), so the landing position does
     * not depend on the visitor's motion preference.
     */
    const ANCHOR_OFFSET = 96;

    // Anchor links must go through Lenis, otherwise native smooth scroll
    // and Lenis animate the same scrollTop and stutter.
    const onAnchorClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.(
        'a[href^="#"]',
      ) as HTMLAnchorElement | null;
      if (!anchor) return;

      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;

      const target = document.querySelector<HTMLElement>(hash);
      if (!target) return;

      event.preventDefault();

      lenis.scrollTo(target, {
        offset: -ANCHOR_OFFSET,
        duration: 1.1,
        /**
         * Lenis picks its destination when the click happens — but a jump of
         * several screens crosses a dozen scroll-triggered reveals on the way,
         * and every one of them moves its section as it fires. By the time the
         * travel ends the destination has moved, and on this site it moved by
         * about a hundred pixels: enough to leave the heading you clicked
         * sitting above the fold.
         *
         * One correction at the end fixes it, measured rather than guessed.
         * Deliberately not recursive: a second pass would chase the tail of
         * whatever the first pass triggered and could oscillate.
         */
        onComplete: () => {
          const drift = target.getBoundingClientRect().top - ANCHOR_OFFSET;
          if (Math.abs(drift) > 4) {
            lenis.scrollTo(window.scrollY + drift, { duration: 0.35 });
          }
        },
      });

      // Keep the URL and focus behaviour of a real anchor jump.
      window.history.pushState(null, "", hash);
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    };

    document.addEventListener("click", onAnchorClick);

    // Trigger positions are measured from layout. Images and webfonts land
    // after the first measurement, so without these refreshes every start/end
    // on the page is computed against a layout that no longer exists.
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh).catch(() => {});

    // ScrollTrigger is normally driven by Lenis' own scroll event, which only
    // fires for scrolling Lenis performed. A browser restoring scroll position
    // on reload moves the page WITHOUT going through Lenis, so without this
    // native listener every trigger below the restored position stays in its
    // pre-entry state and the content never appears.
    window.addEventListener("scroll", onScroll, { passive: true });

    // Scroll restoration lands after hydration; re-measure once it has.
    const settle = window.setTimeout(refresh, 300);

    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("load", refresh);
      document.removeEventListener("click", onAnchorClick);
      lenis.off("scroll", onScroll);
      gsap.ticker.remove(raf);
      lenis.destroy();
      setLenis(null);
    };
  }, []);

  return null;
}
