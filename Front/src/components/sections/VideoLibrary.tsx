import { SectionHead } from "@/components/ui/SectionHead";
import { MediaLibrary, type MediaLabels } from "@/components/media/MediaLibrary";
import { getServices, getVideos } from "@/lib/public/queries";
import { mediaCategories, toMediaViews } from "@/lib/public/video-view";
import type { ContactView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * Video library — real work, shown as work.
 *
 * ── WHERE THE CLIPS COME FROM ────────────────────────────────────────────
 * Django. An editor pastes a YouTube or Instagram link into the admin panel,
 * publishes it, and it appears here — no redeploy, no file to edit, no embed
 * code. Unpublishing removes it. The platform, the ID and the embed URL are
 * all derived server-side by the backend's parser, so a link that is not one
 * of the two supported hosts never reaches this component at all.
 *
 * ── WHAT MAKES THIS A SERVER COMPONENT ───────────────────────────────────
 * The fetch, the language selection and the view model. The client is handed
 * finished view models — it never sees a raw link or a decision it could make
 * differently from the server and cause a hydration mismatch. It also means
 * the titles and descriptions are in the HTML, which is the whole SEO argument
 * for this section: the useful text sits in the document rather than inside an
 * iframe nobody can index.
 *
 * ── ZERO PLAYERS ON LOAD (§60) ───────────────────────────────────────────
 * However many clips this renders, the initial page carries no iframe and no
 * platform SDK — only posters, headings and one button per clip. Players are
 * created on click and destroyed on close (`MediaLightbox`). An editor adding
 * twenty videos therefore adds twenty images, not twenty players.
 *
 * ── NO VideoObject STRUCTURED DATA ───────────────────────────────────────
 * Deliberately. That schema wants duration, upload date and a publisher —
 * none of which this system knows, because it holds a link and nothing else.
 * Filling those in with plausible values would be fabricating metadata for
 * search engines, which is worse than omitting a rich result.
 *
 * @param service Scopes the gallery to one service's clips (§15), so a facade
 *   page shows facade videos without anyone pasting a URL into a component.
 */
export async function VideoLibrary({
  t,
  locale,
  service,
  contact,
}: {
  t: Dictionary;
  locale: Locale;
  /** A service slug. Omitted on the services index, which shows everything. */
  service?: string;
  contact: ContactView;
}) {
  const [videos, services] = await Promise.all([
    getVideos(locale, service),
    getServices(locale),
  ]);

  // Nothing published yet. Rendering a heading over an empty grid would be a
  // section announcing its own absence, so the page simply does not have one
  // (§34).
  if (videos.length === 0) return null;

  const views = toMediaViews(videos, services);
  const copy = t.servicesPage.videoLibrary;

  const labels: MediaLabels = {
    all: copy.all,
    filterLabel: copy.filterLabel,
    playTemplate: copy.playTemplate,
    playFallback: copy.playFallback,
    close: copy.close,
    unavailable: copy.unavailable,
    watchOnYoutube: copy.watchOnYoutube,
    watchOnInstagram: copy.watchOnInstagram,
    dialogLabel: copy.dialogLabel,
  };

  const instagram = contact.social.find((item) => item.label === "Instagram");

  return (
    <section id="video" className="section-y [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={copy.index}
          label={copy.label}
          lines={copy.heading}
          lead={copy.lead}
          align="between"
        />

        <MediaLibrary
          views={views}
          services={mediaCategories(views, services)}
          labels={labels}
        />

        {/* Secondary by design: the proof is above, this is only where to find
            more of it. The address comes from site settings — there is no
            channel link invented here, and the row disappears entirely when
            the admin has not set one. */}
        {instagram && (
          <div className="mt-10 border-t border-rule pt-6 md:mt-14">
            <a
              href={instagram.href}
              target="_blank"
              rel="noopener noreferrer"
              className="t-label inline-flex items-center gap-2.5 text-muted transition-colors duration-200 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
            >
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-blue" />
              {copy.followInstagram}
              <span aria-hidden="true">→</span>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
