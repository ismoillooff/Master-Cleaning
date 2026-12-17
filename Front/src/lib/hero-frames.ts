/**
 * Shares the hero video's frames with anything else that wants to paint them.
 *
 * The headline fills its brand-blue lines with the same footage that plays on
 * the right of the composition. The obvious way to do that — a second <video>
 * pointed at the same URL — would decode a 720×1280 stream twice and open a
 * second range-request against a 17 MB file. Instead the ONE video that is
 * already playing publishes each presented frame into whatever small canvases
 * have registered, which costs a single scaled drawImage per frame.
 *
 * Registered canvases are painted with the poster on registration, so the type
 * is filled from the first moment — and stays filled if the video never plays
 * at all. The fill is therefore identical whether playback succeeds, is
 * refused, or fails outright, which is the same guarantee the media itself
 * makes.
 */

type Sink = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };

const sinks = new Set<Sink>();

/** Cover-fit `source` into the canvas, cropping rather than stretching. */
function paint(sink: Sink, source: CanvasImageSource, sw: number, sh: number) {
  const { canvas, ctx } = sink;
  if (!sw || !sh || !canvas.width || !canvas.height) return;

  const scale = Math.max(canvas.width / sw, canvas.height / sh);
  const w = sw * scale;
  const h = sh * scale;
  ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
}

export function registerFrameCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return () => {};

  const sink: Sink = { canvas, ctx };
  sinks.add(sink);

  // Something has to be in the letters before the first video frame lands.
  const poster = new Image();
  poster.src = "/images/hero-poster.jpg";
  poster.decode()
    .then(() => paint(sink, poster, poster.naturalWidth, poster.naturalHeight))
    .catch(() => {});

  return () => {
    sinks.delete(sink);
  };
}

export function publishFrame(video: HTMLVideoElement) {
  if (!sinks.size || !video.videoWidth) return;
  for (const sink of sinks) paint(sink, video, video.videoWidth, video.videoHeight);
}

export function hasFrameCanvases() {
  return sinks.size > 0;
}
