/**
 * The API contract, in TypeScript.
 * ─────────────────────────────────────────────────────────────────────────
 * Every shape here was read out of Django's own OpenAPI document
 * (`python manage.py spectacular`) or, where a view documents no response
 * schema, out of the view itself. Nothing was inferred from the old frontend
 * interfaces — those describe the Prisma models this project is migrating
 * away from, and trusting them is how a field quietly means two things.
 *
 * To re-check after a backend change:
 *
 *   cd Backend && ./.venv/Scripts/python.exe manage.py spectacular \
 *     --format openapi-json --file ../schema.json
 *
 * ── SNAKE_CASE STAYS ─────────────────────────────────────────────────────
 * Django speaks snake_case and these types keep it. A camelCase mapping layer
 * would have to be written, tested and kept in step for 135 schemas, and its
 * only benefit would be cosmetic — while every mismatch it introduced would
 * surface as `undefined` at runtime rather than as a type error.
 */

/* ========================================================================= */
/* ENVELOPES                                                                  */
/* ========================================================================= */

/** `common.pagination.AdminPagination` — page/pages are Clean Master's own. */
export type Paginated<T> = {
  count: number;
  page: number;
  pages: number;
  page_size: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type ListQuery = {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  status?: ContentStatus | "";
};

/* ========================================================================= */
/* ENUMS — mirrored from Backend/common/enums.py                              */
/* ========================================================================= */

export type ContentStatus = "draft" | "published" | "archived";

export type UserRole = "super_admin" | "admin" | "editor" | "viewer";

export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "completed"
  | "rejected";

export type Locale = "uz" | "ru";

/** Ranked, so the UI can ask "at least editor?" without a lookup table. */
export const ROLE_RANK: Record<UserRole, number> = {
  viewer: 0,
  editor: 1,
  admin: 2,
  super_admin: 3,
};

export const hasRole = (role: UserRole | undefined, atLeast: UserRole): boolean =>
  role !== undefined && ROLE_RANK[role] >= ROLE_RANK[atLeast];

/* ========================================================================= */
/* ACCOUNTS                                                                   */
/* ========================================================================= */

/**
 * `UserSerializer` — an account as the panel lists it.
 *
 * There is no password field, in any shape, at any point: `password` is
 * write-only on the serializer, so this type cannot describe one even by
 * accident.
 */
export type AdminUser = {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  role_label: string;
  role_hint: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * `auth/me/`. Same as a user plus the capability map the panel renders from.
 *
 * The permissions object is advisory ONLY — it decides which buttons are
 * drawn, never whether an action is allowed. Django re-checks every request,
 * which is what makes a hidden button a UI nicety rather than the security
 * boundary (§61).
 */
/** The exact set Django sends — verified against a live `auth/me/` response. */
export type Capability =
  | "can_view"
  | "can_view_leads"
  | "can_edit_content"
  | "can_publish"
  | "can_delete"
  | "can_edit_settings"
  | "can_manage_users";

export type Me = AdminUser & {
  permissions: Record<Capability, boolean>;
};

export type LoginPayload = { email: string; password: string };

/* ========================================================================= */
/* MEDIA                                                                      */
/* ========================================================================= */

/**
 * Django returns absolute, ready-to-use URLs. The frontend never joins a
 * MEDIA_ROOT to a relative path — that is the backend's business and it
 * changes the day the files move to object storage (§60).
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

/** `common/enums.py::MediaType`. The backend's vocabulary, not a parallel one. */
export type MediaType = "image" | "logo" | "poster" | "other";

/**
 * `MediaAssetSerializer` — the list row, verified field by field against the
 * live serializer.
 *
 * Note `url` and `thumbnail_url` are absolute and come from Django. Nothing
 * here joins a base URL to a path: the day those files move to object storage
 * the serializer changes and this does not.
 */
export type MediaAsset = {
  id: string;
  url: string;
  thumbnail_url: string | null;
  title: string;
  original_filename: string;
  media_type: MediaType;
  mime_type: string;
  file_size: number;
  width: number | null;
  height: number | null;
  alt_uz: string;
  alt_ru: string;
  caption_uz: string;
  caption_ru: string;
  focal_x: number;
  focal_y: number;
  uploaded_by_name: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * One place an asset is referenced.
 *
 * Derived on the backend from Django's relation graph rather than a
 * hand-maintained list, so a model added later is covered without anyone
 * remembering to update it — which is exactly why the frontend must not try
 * to work this out for itself.
 */
export type MediaUsage = {
  model: string;
  model_key: string;
  field: string;
  count: number;
  examples: string[];
};

export type MediaAssetDetail = MediaAsset & {
  usages: MediaUsage[];
};

/** Only what `MediaAssetDetailSerializer` accepts as writable. */
export type MediaPatch = {
  title?: string;
  media_type?: MediaType;
  alt_uz?: string;
  alt_ru?: string;
  caption_uz?: string;
  caption_ru?: string;
  focal_x?: number;
  focal_y?: number;
};

/* ========================================================================= */
/* CHILD COLLECTIONS — gallery membership and content blocks                  */
/* ========================================================================= */

/**
 * These belong TO a service or project rather than standing alone, which is
 * why they have no status of their own: a gallery image is live exactly when
 * the service holding it is.
 */

/** `ServiceImageAdminSerializer`. */
export type GalleryItem = {
  id: string;
  service: string;
  media: string;
  media_detail: MediaRef | null;
  order: number;
};

/** `ProjectMediaAdminSerializer`. */
export type ProjectMediaItem = {
  id: string;
  project: string;
  media: string;
  media_detail: MediaRef | null;
  is_cover: boolean;
  order: number;
};

/**
 * `ServiceBlockSerializer`. `data` stays `unknown`: its shape is chosen by
 * `block_type` and validated server-side against a per-type schema, so typing
 * it as one object here would be a lie about six other block types.
 */
export type ServiceBlock = {
  id: string;
  service: string;
  block_type: string;
  order: number;
  is_enabled: boolean;
  data: unknown;
};

/** `ObjectTypeAdminSerializer` — the shared building-kind vocabulary. */
export type ObjectTypeRow = {
  id: string;
  title: string;
  title_uz: string;
  title_ru: string;
  image: string | null;
  image_detail: MediaRef | null;
  order: number;
  status: ContentStatus;
  is_enabled: boolean;
};

/* ========================================================================= */
/* DASHBOARD — read from apps/core/views.py, which documents no schema        */
/* ========================================================================= */

export type ContentCounts = {
  total: number;
  published: number;
  draft: number;
  archived: number;
};

export type RecentDraft = {
  entity: string;
  id: string;
  title: string;
  updated_at: string;
};

export type RecentLead = {
  id: string;
  name: string;
  phone: string;
  service: { id: string; title: string } | string | null;
  status: LeadStatus;
  created_at: string;
};

export type AuditEntry = {
  id: string;
  user: { id: string; full_name: string; email: string } | null;
  action: string;
  entity: string;
  entity_id: string;
  summary: string;
  created_at: string;
};

/**
 * `leads`, `recent_leads` and `recent_activity` are absent for editors and
 * viewers — the backend withholds them rather than sending zeroes, because a
 * lead count is still information about customers. Optional here for exactly
 * that reason; the dashboard renders what it is given.
 */
export type DashboardData = {
  content: {
    services: ContentCounts;
    projects: ContentCounts;
    partners: ContentCounts;
    videos: ContentCounts;
    before_after: ContentCounts;
    faqs: ContentCounts;
    pages: ContentCounts;
  };
  media: { total: number; bytes: number };
  drafts_total: number;
  recent_drafts: RecentDraft[];
  leads?: {
    total: number;
    new: number;
    undelivered: number;
  } & Partial<Record<LeadStatus, number>>;
  recent_leads?: RecentLead[];
  recent_activity?: AuditEntry[];
};

/* ========================================================================= */
/* CONTENT                                                                    */
/* ========================================================================= */

/** Fields every editable content row carries. */
export type ContentBase = {
  id: string;
  status: ContentStatus;
  is_enabled: boolean;
  order: number;
  created_at: string;
  updated_at: string;
};

export type Service = ContentBase & {
  slug: string;
  number: string;
  title: string;
  summary: string;
  description: string;
  is_featured: boolean;
  image: MediaRef | null;
};

export type Partner = ContentBase & {
  name: string;
  logo: MediaRef | null;
  website: string;
  description: string;
  category: string;
  row: string;
  is_featured: boolean;
  logo_scale: number | null;
  monochrome: boolean;
};

export type Project = ContentBase & {
  slug: string;
  title: string;
  summary: string;
  description: string;
  location: string;
  is_featured: boolean;
  image: MediaRef | null;
};

export type VideoMedia = ContentBase & {
  url: string;
  platform: "youtube" | "instagram";
  external_id: string;
  title: string;
  description: string;
  poster: MediaRef | null;
  is_featured: boolean;
};

export type BeforeAfter = ContentBase & {
  title: string;
  category: string;
  description: string;
  before_image: MediaRef | null;
  after_image: MediaRef | null;
};

export type Faq = ContentBase & {
  question: string;
  answer: string;
  category: string;
};

/**
 * The list row — `LeadListSerializer`, verified against the live serializer.
 * Deliberately narrower than the detail: a table does not need the message,
 * the UTM set or the internal notes, and a list endpoint that sent them would
 * be shipping customer commentary to every screen that renders a row.
 */
export type LeadListRow = {
  id: string;
  name: string;
  phone: string;
  service_label: string;
  object_type_snapshot: string;
  area: string;
  source_page: string;
  status: LeadStatus;
  status_label: string;
  delivered: boolean;
  locale: Locale;
  created_at: string;
};

/**
 * `LeadDetailSerializer`. Only `status` and `internal_notes` are writable —
 * everything else is what the customer sent, and an admin panel that could
 * rewrite an enquiry's phone number would make the record worthless as
 * evidence of what was actually asked for.
 */
export type LeadDetail = LeadListRow & {
  phone_raw: string;
  message: string;
  service: string | null;
  object_type: string | null;
  source_section: string;
  internal_notes: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
  updated_at: string;
};

/** What the admin may change on a lead. */
export type LeadPatch = {
  status?: LeadStatus;
  internal_notes?: string;
};

/**
 * `SiteSettingsAdminSerializer` — the singleton row, as the ADMIN sees it.
 *
 * Not the public shape. The public serializer resolves `address_uz`/`address_ru`
 * down to one `address` for the requested language; the admin edits both
 * columns, so the two are genuinely different types and the earlier version of
 * this one described the wrong endpoint.
 */
export type SiteSettings = {
  id: string;
  company_name: string;

  phone_primary: string;
  phone_secondary: string;
  email: string;
  address_uz: string;
  address_ru: string;
  working_hours_uz: string;
  working_hours_ru: string;

  telegram_url: string;
  instagram_url: string;
  youtube_url: string;
  facebook_url: string;

  default_seo_title_uz: string;
  default_seo_title_ru: string;
  default_seo_description_uz: string;
  default_seo_description_ru: string;

  logo: string | null;
  logo_detail: MediaRef | null;
  favicon: string | null;
  favicon_detail: MediaRef | null;
  default_og_image: string | null;
  default_og_image_detail: MediaRef | null;

  hero_enabled: boolean;
  hero_video_url: string;
  hero_poster: string | null;
  hero_poster_detail: MediaRef | null;
  hero_title_uz: string;
  hero_title_ru: string;
  hero_subtitle_uz: string;
  hero_subtitle_ru: string;
  hero_cta_label_uz: string;
  hero_cta_label_ru: string;

  footer_tagline_uz: string;
  footer_tagline_ru: string;
  copyright_uz: string;
  copyright_ru: string;

  marquee_enabled: boolean;
  marquee_speed: "slow" | "normal" | "fast";

  updated_by_name: string;
  updated_at: string;
};

/** `SeoEntryAdminSerializer` — SEO for a route that owns no content row. */
export type SeoEntry = {
  id: string;
  path: string;
  note: string;
  seo_title_uz: string;
  seo_title_ru: string;
  meta_description_uz: string;
  meta_description_ru: string;
  og_title_uz: string;
  og_title_ru: string;
  og_description_uz: string;
  og_description_ru: string;
  og_image: string | null;
  canonical_url: string;
  robots_index: boolean;
  updated_at: string;
};

/** `NavigationItemAdminSerializer`. */
export type NavigationItem = {
  id: string;
  area: "header" | "footer";
  label: string;
  label_uz: string;
  label_ru: string;
  url: string;
  open_new_tab: boolean;
  parent: string | null;
  order: number;
  status: ContentStatus;
  is_enabled: boolean;
};
