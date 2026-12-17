import type Lenis from "lenis";

/**
 * Module-level handle to the single Lenis instance.
 *
 * The mobile menu needs to stop scrolling while it is open; toggling
 * `overflow:hidden` alone is not enough because Lenis keeps driving the
 * scroll position from its own rAF loop.
 */
let instance: Lenis | null = null;

export function setLenis(next: Lenis | null) {
  instance = next;
}

export function lockScroll(locked: boolean) {
  if (typeof document === "undefined") return;

  if (locked) {
    instance?.stop();
    document.body.style.overflow = "hidden";
  } else {
    instance?.start();
    document.body.style.overflow = "";
  }
}
