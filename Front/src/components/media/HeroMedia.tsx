"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { gsap } from "@/lib/motion";
import { hasFrameCanvases, publishFrame } from "@/lib/hero-frames";

/**
 * Hero footage — the one moving image on the site.
 *
 * PROGRESSIVE ENHANCEMENT, not network sniffing.
 * ─────────────────────────────────────────────────────────────────────────
 * The poster is the hero. It is a real frame from the video (frame 0, not a
 * prettier one later — see below), it is `priority` so Next preloads it, and
 * it carries an inline LQIP so something full-bleed is painted on the very
 * first frame even on a cold 3G connection. The video is an ENHANCEMENT that
 * fades in on top once it is genuinely playing.
 *
 * That ordering is what makes slow connections a non-event: there is no
 * spinner, no skeleton, no grey box and no black rectangle, because the hero
 * is already complete before the MP4 has delivered a single byte. It is also
 * why `navigator.connection`-style branching is absent — effective-type is
 * both unreliable and unnecessary once the still image is the default.
 *
 * WHY FRAME 0 SPECIFICALLY
 * The crossfade happens at playback time ~0, so the poster must be the frame
 * the video opens on. Any other frame would swap content mid-fade and read as
 * a glitch. `scripts/…` — see the note in IMAGE-BRIEF.md — extracted it from
 * the source MP4, so poster and first video frame are the same pixels.
 *
 * WHY THE POSTER FADES OUT RATHER THAN THE VIDEO FADING IN
 * The spec's crossfade is two elements changing opacity at once; done
 * literally, both sit at ~0.5 mid-fade and the background shows through the
 * pair. Keeping the video opaque underneath and dissolving the poster off the
 * top produces the identical intended result with no luminance dip. Since the
 * two images are the same pixels at that instant, the handoff is invisible.
 *
 * FAILURE IS A NO-OP
 * Autoplay refused, decode error, 404, offline — every path simply leaves the
 * poster in place. There is no error UI, because a still photograph of the
 * team working is not a degraded state; it is a complete hero.
 */

/** Kept as the requested absolute URL — see the delivery notes in README. */
export const HERO_VIDEO_SRC = "https://www.clean-master.uz/cleanmaster.mp4";

/** Intrinsic size of the source. Portrait — the footage is phone-shot 9:16. */
export const HERO_VIDEO_ASPECT = 720 / 1280;

const POSTER_SRC = "/images/hero-poster.jpg";

/** 14×25 JPEG of frame 0. Inlined, so the hero is never an empty rectangle. */
const POSTER_LQIP =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAwICQsJCAwLCgsODQwOEh4UEhEREiUbHBYeLCcuLisnKyoxN0Y7MTRCNCorPVM+QkhKTk9OLztWXFVMW0ZNTkv/2wBDAQ0ODhIQEiQUFCRLMisyS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0v/wAARCAAZAA4DASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABAMF/8QAKBAAAgECBAMJAAAAAAAAAAAAAQIDABEEEiExBVFhEzIzNHFzkcHh/8QAFQEBAQAAAAAAAAAAAAAAAAAAAQT/xAAXEQEBAQEAAAAAAAAAAAAAAAABAAJR/9oADAMBAAIRAxEAPwCUEOGnZVZ+zXYsoJAHT8qp4e8ErHAyOYm2IIBPWxqEZym+hFrWvT4MaJLhUKCMZASO9zPzUmdcqEsy6lbZgNeRpKMrImoWw0vsaCfCPqKU/l8P7f2aAlv/2Q==";

export function HeroMedia({
  alt,
  videoSrc,
  posterSrc,
}: {
  alt: string;
  /**
   * The admin's hero video, when they have set one.
   *
   * Falls back to the shipped file rather than to nothing: an empty `src`
   * would leave the poster showing with no way for the admin to tell whether
   * the field was ignored or the file failed. Note what this does NOT control
   * — whether a video is requested at all is a device decision made below and
   * in `Hero`, and no admin setting can change it (§11, §59).
   */
  videoSrc?: string;
  /** The admin's poster, which owns first paint. */
  posterSrc?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const poster = useRef<HTMLDivElement>(null);
  const src = videoSrc || HERO_VIDEO_SRC;
  const still = posterSrc || POSTER_SRC;

  useEffect(() => {
    const v = video.current;
    const p = poster.current;
    if (!v || !p) return;

    // A 55-second loop is "moving information that starts automatically", so a
    // visitor asking for reduced motion gets the still instead. Nothing is
    // lost: the poster is a real frame of the same footage, and the hero was
    // designed to be complete without playback. The markup keeps its autoplay
    // attribute so a no-JS visitor still gets the video; this only overrides
    // it where we can actually read the preference.
    const stillOnly = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (stillOnly.matches) {
      v.autoplay = false;
      v.pause();
      return;
    }

    let revealed = false;
    let frameHandle = 0;

    /** Only ever called once a real frame has been presented. */
    const reveal = () => {
      if (revealed) return;
      revealed = true;
      gsap.to(p, {
        opacity: 0,
        duration: 0.6,
        ease: "power2.out",
        // Once faded it must stop compositing; it covers the whole viewport.
        onComplete: () => {
          p.style.visibility = "hidden";
        },
      });
    };

    // `playing` fires before the first frame is on screen, and `loadedmetadata`
    // only means the dimensions are known. requestVideoFrameCallback is the one
    // signal that means "a frame has been handed to the compositor"; where it
    // is missing (Firefox), an advanced currentTime is the closest equivalent.
    //
    // A presented frame is NOT proof of playback, though: a buffered video that
    // was never allowed to start still presents frame 0, so on a warm cache the
    // callback fires immediately and would tear the poster away from a video
    // that is sitting frozen. Playback has to be verifiably running — not
    // paused, and past the first frame — before the poster goes.
    const armFrameCallback = () => {
      if (frameHandle) return;
      if (!("requestVideoFrameCallback" in v)) return;
      frameHandle = v.requestVideoFrameCallback(() => {
        frameHandle = 0;
        if (v.paused) return; // `playing` will re-arm if it ever starts

        if (v.currentTime > 0) {
          reveal();
          // The headline fills its type from these frames. Keep pumping only
          // while something is actually listening, so the loop costs nothing
          // on breakpoints where the effect is not used.
          if (hasFrameCanvases()) publishFrame(v);
        }
        if (!revealed || hasFrameCanvases()) armFrameCallback();
      });
    };

    const onTimeUpdate = () => {
      if (v.currentTime > 0.05 && !v.paused) reveal();
    };

    const tryPlay = () => {
      // Muted + playsInline means this is normally allowed. When it is not,
      // the rejection is the whole handling: the poster simply stays.
      void v.play()?.catch(() => {});
    };

    const onCanPlay = () => {
      armFrameCallback();
      tryPlay();
    };

    v.addEventListener("loadeddata", onCanPlay);
    v.addEventListener("canplay", onCanPlay);
    v.addEventListener("playing", armFrameCallback);
    v.addEventListener("timeupdate", onTimeUpdate);

    // Already buffered by the time this effect runs (bfcache, fast cache hit).
    if (v.readyState >= 2) onCanPlay();

    // Decoding a 55-second video that is scrolled far off screen is pure heat.
    // Playback is never tied to scroll POSITION — this only stops and resumes
    // it at the edges of the hero, so the loop keeps running the whole time
    // the media is on screen.
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) tryPlay();
        else v.pause();
      },
      { threshold: 0 },
    );
    io.observe(v);

    return () => {
      io.disconnect();
      if (frameHandle && "cancelVideoFrameCallback" in v) {
        v.cancelVideoFrameCallback(frameHandle);
      }
      v.removeEventListener("loadeddata", onCanPlay);
      v.removeEventListener("canplay", onCanPlay);
      v.removeEventListener("playing", armFrameCallback);
      v.removeEventListener("timeupdate", onTimeUpdate);
    };
  }, []);

  return (
    <>
      <video
        ref={video}
        // Autoplay is declared in markup as well as driven from the effect, so
        // the video still starts for a visitor with JS disabled.
        autoPlay
        muted
        loop
        playsInline
        // Never `auto`: the poster owns first paint, and 17 MB competing with
        // the LCP image is exactly how a hero ends up slower than a still.
        preload="metadata"
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 h-full w-full object-cover"
        src={src}
      />

      <div ref={poster} className="absolute inset-0" role="img" aria-label={alt}>
        <Image
          src={still}
          alt=""
          fill
          priority
          // 720px is the intrinsic width; any larger `sizes` resolves to the
          // same file, so this only has to be honest, not clever.
          sizes="100vw"
          // The blur placeholder belongs to the shipped still. An admin poster
          // is a different picture, and blurring up from the wrong one is a
          // visible colour flash rather than a smooth load.
          placeholder={still === POSTER_SRC ? "blur" : "empty"}
          blurDataURL={POSTER_LQIP}
          unoptimized={still !== POSTER_SRC}
          className="object-cover"
        />
      </div>
    </>
  );
}
