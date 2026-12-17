"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, MOTION } from "@/lib/motion";
import { lockScroll } from "@/lib/scroll-lock";
import { trackMedia } from "@/lib/analytics";
import { cx } from "@/lib/cx";
import type { MediaView } from "@/lib/public/video-view";

/**
 * Where platform chrome is finally allowed on screen.
 *
 * ── ONE PLAYER, AND ONLY WHILE IT IS OPEN ────────────────────────────────
 * The iframe is mounted by this component and destroyed with it. That single
 * fact is what guarantees the two rules that matter most: audio can never
 * continue after the dialog is closed, and two clips can never play at once —
 * there is only ever one frame in the document, and closing removes it.
 *
 * It is also why the YouTube IFrame Player API is not loaded. Its purpose
 * would be to call `stopVideo()` on close; unmounting does that already, for
 * no JavaScript. The extra script would buy nothing and cost a request on
 * every page that carries the gallery.
 *
 * ── WHAT CANNOT BE KNOWN FROM HERE ───────────────────────────────────────
 * A cross-origin iframe will not tell us whether it rendered a video or a
 * "this post is unavailable" page — a Reel that has since been made private
 * loads perfectly and shows an apology. So this does not pretend to detect
 * it. Instead the public link is offered permanently underneath, and a note
 * appears if the frame has not even loaded after a few seconds. Both states
 * leave the visitor somewhere to go, which is the only thing a fallback owes
 * them.
 */

/** Long enough that a slow connection is not accused of being broken. */
const STALL_AFTER = 6_000;

export function MediaLightbox({
  view,
  labels,
  onClose,
}: {
  view: MediaView;
  labels: {
    close: string;
    /** "Video hozircha mavjud emas." */
    unavailable: string;
    /** "YouTube'da ko'rish" / "Instagram'da ko'rish" */
    watchOn: string;
    dialogLabel: string;
  };
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [stalled, setStalled] = useState(false);

  /* ---- Scroll, focus and the keyboard ------------------------------------
     All three belong together: they are the contract of "this dialog owns the
     screen now", and splitting them across effects is how one of them ends up
     not being undone. */
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    lockScroll(true);

    // Focus the dialog itself rather than the close button: the first thing
    // announced is then the dialog's name, not "close".
    dialog.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;

      // Focus trap. The iframe is focusable and is deliberately part of the
      // cycle — keyboard users must be able to reach the player's own
      // controls, which is the whole point of opening it.
      const focusables = dialog.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables?.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === dialog.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      lockScroll(false);
      // Back where they were, so a keyboard visitor resumes at the tile they
      // opened rather than at the top of the document.
      opener?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  /* ---- Entrance ---------------------------------------------------------- */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tl = gsap.timeline();
    tl.fromTo(backdrop.current, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: "none" }, 0)
      .fromTo(
        panel.current,
        { opacity: 0, scale: 0.97, y: 18 },
        { opacity: 1, scale: 1, y: 0, duration: 0.34, ease: MOTION.ease.expo },
        0.04,
      );
    return () => {
      tl.kill();
    };
  }, []);

  /* ---- "Is it coming?" --------------------------------------------------- */
  useEffect(() => {
    if (loaded) return;
    const id = window.setTimeout(() => setStalled(true), STALL_AFTER);
    return () => window.clearTimeout(id);
  }, [loaded]);

  useEffect(() => {
    trackMedia("video_open", {
      platform: view.platform,
      service: view.service,
      mediaId: view.id,
    });
    return () =>
      trackMedia("video_close", {
        platform: view.platform,
        service: view.service,
        mediaId: view.id,
      });
  }, [view]);

  const isPortrait = view.aspect === "portrait";
  const isSquare = view.aspect === "square";

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={view.title ?? labels.dialogLabel}
      tabIndex={-1}
      className="fixed inset-0 z-[120] flex items-center justify-center outline-none"
    >
      <div
        ref={backdrop}
        // Not a button: a backdrop that announces itself as a control adds a
        // second, redundant "close" to the tab order. Escape and the close
        // button are the accessible ways out; this is the pointer shortcut.
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(5,10,18,0.85)] backdrop-blur-[2px]"
      />

      <div
        ref={panel}
        className={cx(
          "relative z-10 flex w-full flex-col",
          // Padding tracks the notch/home indicator so the close control and
          // the caption are never under system furniture on a phone.
          "px-[max(16px,env(safe-area-inset-left))] py-[max(16px,env(safe-area-inset-top))]",
          isPortrait || isSquare
            ? "max-w-[min(480px,92vw)]"
            : "max-w-[min(1120px,94vw)]",
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <span className="t-label truncate text-white/60">
            {view.platform === "youtube" ? "YouTube" : "Instagram"}
            {view.title && (
              <>
                <span aria-hidden="true" className="px-2 opacity-40">
                  ·
                </span>
                <span className="text-white/85">{view.title}</span>
              </>
            )}
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors duration-200 hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
          >
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path
                d="M5 5l10 10M15 5L5 15"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="square"
              />
            </svg>
          </button>
        </div>

        <div
          className={cx(
            "relative w-full overflow-hidden rounded-[18px] bg-ink-soft",
            isPortrait
              ? // Height-led rather than ratio-led: a Reel's job here is to use
                // the tall axis, and a fixed 9/16 box on a short laptop screen
                // would push its own controls off the bottom.
                "h-[min(78svh,860px)]"
              : isSquare
                ? "aspect-square"
                : "aspect-video",
          )}
        >
          {/* A dark surface, not a spinner: the frame is about to be filled by
              something dark anyway, so a spinner would be a moving object that
              exists only to be replaced. */}
          {!loaded && (
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-white/[0.04]"
            />
          )}

          <iframe
            src={view.embedUrl}
            title={view.title ?? labels.dialogLabel}
            onLoad={() => setLoaded(true)}
            loading="eager"
            // YouTube's player needs these to offer fullscreen, PiP and
            // encrypted playback. Referrer policy is deliberately left at the
            // document default — suppressing it breaks YouTube's own embed
            // requirements and can turn a working video into an error.
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className="max-w-[46ch] text-[0.875rem] leading-[1.5] text-white/55">
            {stalled && !loaded ? labels.unavailable : view.description}
          </p>

          <a
            href={view.canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackMedia("video_external_click", {
                platform: view.platform,
                service: view.service,
                mediaId: view.id,
              })
            }
            className="t-label shrink-0 border-b border-white/25 pb-0.5 text-white/70 transition-colors duration-200 hover:border-white/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
          >
            {labels.watchOn}
          </a>
        </div>
      </div>
    </div>
  );
}
