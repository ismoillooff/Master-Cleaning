import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

let registered = false;

/**
 * Register GSAP plugins exactly once, on the client.
 * Called from every component that animates, so no component depends on
 * another having run first.
 */
export function registerGsap() {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(useGSAP, ScrollTrigger);
  registered = true;
}

/**
 * Motion tokens. Every animation in the site pulls its duration and easing
 * from here — ad-hoc per-component values are what make a site read as
 * amateur. Mirrors the CSS custom properties in globals.css.
 */
export const MOTION = {
  ease: {
    /** Entering / responding to the user. */
    out: "power3.out",
    /** Signature expo-out — matches --ease-expo. */
    expo: "expo.out",
    /** Leaving. */
    in: "power2.in",
    inOut: "power2.inOut",
  },
  /** Micro 180–260ms · standard 350–500ms · section 650–900ms ·
   *  cinematic 900–1400ms. Nothing on this site invents its own duration. */
  dur: {
    micro: 0.22,
    ui: 0.42,
    section: 0.75,
    cinematic: 1.1,
    hero: 1.2,
  },
  stagger: {
    tight: 0.06,
    lines: 0.1,
    cards: 0.09,
    loose: 0.14,
  },
  /** Standard scroll-reveal window. */
  trigger: {
    start: "top 82%",
    startLate: "top 70%",
  },
} as const;

/** Breakpoint queries for gsap.matchMedia — mobile gets its own motion logic. */
export const MQ = {
  desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
  belowDesktop: "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
  motionOk: "(prefers-reduced-motion: no-preference)",
  reduced: "(prefers-reduced-motion: reduce)",
} as const;

export { gsap, ScrollTrigger, useGSAP };
