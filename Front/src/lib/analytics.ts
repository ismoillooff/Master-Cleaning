/**
 * Analytics, if there is any.
 * ─────────────────────────────────────────────────────────────────────────
 * The site ships no tracker. This exists so the video library can describe
 * what a visitor did in the vocabulary an analytics tool would want, without
 * that decision having to be made now and without a tag manager becoming a
 * dependency of the gallery working.
 *
 * If `window.dataLayer` exists — which is what GTM, GA4 via GTM, and most
 * self-hosted setups provide — events land there. If it does not, this is a
 * no-op. Nothing is queued, nothing is retried, no identifier is created, no
 * request is made. Analytics is a consumer of the site, never a requirement
 * of it.
 */

type DataLayerWindow = Window & { dataLayer?: unknown[] };

export type MediaEvent =
  | "video_open"
  | "video_play"
  | "video_close"
  | "video_external_click";

export function trackMedia(
  event: MediaEvent,
  payload: { platform: string; service: string; mediaId: string },
): void {
  if (typeof window === "undefined") return;
  const layer = (window as DataLayerWindow).dataLayer;
  if (!Array.isArray(layer)) return;
  // Content identity only — which clip, which platform, which service. No
  // visitor identifier is read or written here.
  layer.push({ event, ...payload });
}
