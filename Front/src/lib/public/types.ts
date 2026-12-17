/**
 * The public API's response shapes, read field by field off the public
 * serializers under `Backend/apps/…/serializers.py`.
 *
 * These are the ALREADY-LOCALISED shapes: Django resolves `title_uz`/`title_ru`
 * into one `title` for the requested language and falls back to Uzbek when a
 * Russian string is missing, so nothing on this side does locale logic.
 */

export type MediaRef = {
  id: string;
  url: string;
  thumbnail: string | null;
  width: number | null;
  height: number | null;
  alt: string;
  focal_x: number;
  focal_y: number;
};

/** `PublicPartnerSerializer` */
export type PublicPartner = {
  id: string;
  name: string;
  logo: MediaRef | null;
  website: string;
  description: string;
  category: string;
  row: string;
  featured: boolean;
  order: number;
  logo_scale: number | null;
  logo_max_width: string | null;
  logo_max_height: string | null;
  monochrome: boolean;
};

/** `PublicServiceListSerializer` */
export type PublicServiceCard = {
  id: string;
  slug: string;
  code_key: string | null;
  number: string;
  layout: string;
  title: string;
  short_title: string;
  summary: string;
  /** `main_image`, renamed by the serializer — the field really is `image`. */
  image: MediaRef | null;
  featured: boolean;
  order: number;
};

/** `PublicServiceDetailSerializer` — the card plus everything a page needs. */
export type PublicService = PublicServiceCard & {
  description: string;
  inclusions: { id: string; title: string }[];
  object_types: { id: string; title: string; image: MediaRef | null }[];
  gallery: { id: string; media: MediaRef | null; order: number }[];
  blocks: { id: string; block_type: string; order: number; data: unknown }[];
  seo_title?: string;
  meta_description?: string;
  robots_index?: boolean;
};

/** `PublicProjectListSerializer` */
export type PublicProjectCard = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  location: string;
  duration: string;
  cover: MediaRef | null;
  service_slug: string | null;
  object_type_id: string | null;
  area_sqm: number | null;
  team_size: number | null;
  project_date: string | null;
  featured: boolean;
  order: number;
};

/** `PublicVideoSerializer` */
export type PublicVideo = {
  id: string;
  platform: "youtube" | "instagram";
  external_id: string;
  canonical_url: string;
  embed_url: string;
  title: string;
  description: string;
  poster: MediaRef | null;
  thumbnail_url: string | null;
  service_slug: string | null;
  featured: boolean;
  order: number;
};

/** `PublicFaqSerializer` */
export type PublicFaq = {
  id: string;
  question: string;
  answer: string;
  category: string;
  service_slug: string | null;
  order: number;
};

/** `PublicBeforeAfterSerializer` */
export type PublicBeforeAfter = {
  id: string;
  title: string;
  description: string;
  category: string;
  before_image: MediaRef | null;
  after_image: MediaRef | null;
  service_slug: string | null;
  order: number;
};

/** `PublicStatSerializer` */
export type PublicStat = {
  id: string;
  value: string;
  label: string;
  count_to: number | null;
  suffix: string;
  order: number;
};

/** `PublicProcessStepSerializer` */
export type PublicProcessStep = {
  id: string;
  number: string;
  title: string;
  description: string;
  order: number;
};

/** `PublicPageSerializer` — an editable page and its ordered sections. */
export type PublicPage = {
  id: string;
  slug: string;
  code_key: string | null;
  title: string;
  sections: { id: string; section_type: string; order: number; data: unknown }[];
  seo_title: string;
  meta_description: string;
  robots_index: boolean;
};

/** `PublicNavigationItemSerializer` */
export type PublicNavItem = {
  id: string;
  label: string;
  url: string;
  open_new_tab: boolean;
  children: PublicNavItem[];
};

/** `PublicSiteSettingsSerializer` — already localised. */
export type PublicSettings = {
  company_name: string;
  phone_primary: string;
  phone_secondary: string;
  email: string;
  address: string;
  working_hours: string;
  telegram_url: string;
  instagram_url: string;
  youtube_url: string;
  facebook_url: string;
  default_seo_title: string;
  default_seo_description: string;
  logo: MediaRef | null;
  favicon: MediaRef | null;
  default_og_image: MediaRef | null;
  hero_enabled: boolean;
  hero_video_url: string;
  hero_poster: MediaRef | null;
  hero_title: string;
  hero_subtitle: string;
  hero_cta_label: string;
  footer_tagline: string;
  copyright: string;
  marquee_enabled: boolean;
  marquee_speed: "slow" | "normal" | "fast";
};

/** `PublicSeoSerializer` */
export type PublicSeo = {
  title: string;
  description: string;
  canonical_url: string;
  robots_index: boolean;
  og_title: string;
  og_description: string;
  og_image: string | null;
};
