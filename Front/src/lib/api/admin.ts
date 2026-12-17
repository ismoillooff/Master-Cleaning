"use client";

import { ADMIN_API } from "@/lib/api/config";
import { api } from "@/lib/api/client";
import type {
  AdminUser,
  DashboardData,
  GalleryItem,
  ListQuery,
  LoginPayload,
  Me,
  ObjectTypeRow,
  Paginated,
  ProjectMediaItem,
  ServiceBlock,
  SiteSettings,
  UserRole,
} from "@/lib/api/types";

/**
 * Every admin endpoint, named once.
 * ─────────────────────────────────────────────────────────────────────────
 * Components call `adminApi.partners.list()`, never a string. Two reasons,
 * and the second is the one that matters:
 *
 *   · A typo in a path is a 404 at runtime; a typo here is a compile error.
 *   · Django's admin surface is uniform — every content type has the same
 *     eight routes (list, create, detail, update, delete, publish, unpublish,
 *     archive, restore, reorder, bulk-status, trash). Writing that out twelve
 *     times would be twelve chances to get one of them subtly wrong, so it is
 *     written once as `resource()` and applied.
 *
 * The uniformity is not an assumption: it was read off the generated OpenAPI
 * document, where all twelve content resources expose the identical set.
 */

/* ========================================================================= */
/* THE SHARED CONTENT RESOURCE                                                */
/* ========================================================================= */

export type Reorder = { id: string; order: number }[];

/**
 * Exactly the parameters `LeadFilter` accepts, read off the generated
 * OpenAPI document. Anything else is silently ignored by DRF, which is how a
 * filter that never worked survives a code review.
 */
export type LeadQuery = {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  status?: string;
  service?: string;
  object_type?: string;
  locale?: string;
  delivered?: boolean;
  has_message?: boolean;
  created_after?: string;
  created_before?: string;
};

/** Exactly what `UserViewSet` filters on — `role` and `is_active`, plus search. */
export type UserQuery = {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  role?: string;
  is_active?: boolean;
};

/**
 * What `UserWriteSerializer` accepts. `password` is write-only on the backend
 * and absent from every read shape — there is no field here to display one
 * from, which is the point.
 */
export type UserWrite = {
  email?: string;
  full_name?: string;
  role?: UserRole;
  is_active?: boolean;
  password?: string;
};

/** Exactly what `MediaAssetFilter` accepts, read off the OpenAPI document. */
export type MediaQuery = {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  media_type?: string;
  mime_type?: string;
  unused?: boolean;
};

function resource<TList, TDetail = TList>(base: string) {
  return {
    list: (query: ListQuery = {}, signal?: AbortSignal) =>
      api.get<Paginated<TList>>(`/${base}/`, { query, signal }),

    /** Soft-deleted rows, for the restore flow (§55). */
    trash: (query: ListQuery = {}, signal?: AbortSignal) =>
      api.get<Paginated<TList>>(`/${base}/trash/`, { query, signal }),

    get: (id: string, signal?: AbortSignal) =>
      api.get<TDetail>(`/${base}/${id}/`, { signal }),

    create: (body: unknown) => api.post<TDetail>(`/${base}/`, body),

    /** PATCH, not PUT: an admin form edits the fields it shows, not the row. */
    update: (id: string, body: unknown) =>
      api.patch<TDetail>(`/${base}/${id}/`, body),

    remove: (id: string) => api.del<void>(`/${base}/${id}/`),

    publish: (id: string) => api.post<TDetail>(`/${base}/${id}/publish/`),
    unpublish: (id: string) => api.post<TDetail>(`/${base}/${id}/unpublish/`),
    archive: (id: string) => api.post<TDetail>(`/${base}/${id}/archive/`),
    restore: (id: string) => api.post<TDetail>(`/${base}/${id}/restore/`),

    reorder: (items: Reorder) => api.post<void>(`/${base}/reorder/`, { items }),

    bulkStatus: (ids: string[], status: string) =>
      api.post<void>(`/${base}/bulk-status/`, { ids, status }),
  };
}

/**
 * A child collection: gallery membership, content blocks.
 *
 * Deliberately NOT `resource()`. These viewsets set `pagination_class = None`,
 * so `list` returns a bare array — handing them to `resource()` would type the
 * response as an envelope and every caller would read `.results` off an array
 * and get `undefined`. They also have no publishing lifecycle of their own:
 * a gallery image is live exactly when its service is.
 */
function childResource<T>(base: string) {
  return {
    list: (query: ListQuery & Record<string, string> = {}, signal?: AbortSignal) =>
      api.get<T[]>(`/${base}/`, { query, signal }),
    create: (body: unknown) => api.post<T>(`/${base}/`, body),
    update: (id: string, body: unknown) => api.patch<T>(`/${base}/${id}/`, body),
    remove: (id: string) => api.del<void>(`/${base}/${id}/`),
    reorder: (items: Reorder) => api.post<void>(`/${base}/reorder/`, { items }),
  };
}

/* ========================================================================= */
/* THE SURFACE                                                                */
/* ========================================================================= */

export const adminApi = {
  auth: {
    /** Primes the CSRF cookie. The client calls this for itself when needed. */
    csrf: () => api.get<void>("/auth/csrf/"),
    login: (body: LoginPayload) => api.post<Me>("/auth/login/", body),
    logout: () => api.post<void>("/auth/logout/"),
    me: (signal?: AbortSignal) => api.get<Me>("/auth/me/", { signal }),
    changePassword: (body: { current_password: string; new_password: string }) =>
      api.post<void>("/auth/password/", body),
  },

  dashboard: (signal?: AbortSignal) =>
    api.get<DashboardData>("/dashboard/", { signal }),

  roles: (signal?: AbortSignal) =>
    api.get<{ value: string; label: string; hint: string }[]>("/roles/", {
      signal,
    }),

  siteSettings: {
    get: (signal?: AbortSignal) =>
      api.get<SiteSettings>("/site-settings/", { signal }),
    update: (body: Partial<SiteSettings>) =>
      api.patch<SiteSettings>("/site-settings/", body),
  },

  /* ── content ─────────────────────────────────────────────────────────── */
  services: resource("services"),
  serviceBlocks: childResource<ServiceBlock>("service-blocks"),
  serviceImages: childResource<GalleryItem>("service-images"),
  objectTypes: resource<ObjectTypeRow>("object-types"),
  projects: resource("projects"),
  projectMedia: childResource<ProjectMediaItem>("project-media"),
  partners: resource("partners"),
  videos: resource("videos"),
  beforeAfter: resource("before-after"),
  faqs: resource("faqs"),
  pages: resource("pages"),
  pageSections: resource("page-sections"),
  stats: resource("stats"),
  processSteps: resource("process-steps"),
  navigation: resource("navigation"),
  seo: resource("seo"),

  /* ── media, leads, people, history ───────────────────────────────────── */
  /**
   * The media library.
   *
   * Not the shared `resource()`: an image has no draft/published lifecycle,
   * and the backend deliberately does not give it publish, unpublish, archive
   * or reorder — four endpoints that could only ever 400. What it does have
   * that no content type has is an upload, a usage report and a delete that
   * refuses when the file is in use.
   */
  media: {
    list: (query: MediaQuery = {}, signal?: AbortSignal) =>
      api.get<Paginated<import("@/lib/api/types").MediaAsset>>("/media/", {
        query,
        signal,
      }),

    get: (id: string, signal?: AbortSignal) =>
      api.get<import("@/lib/api/types").MediaAssetDetail>(`/media/${id}/`, {
        signal,
      }),

    update: (id: string, body: import("@/lib/api/types").MediaPatch) =>
      api.patch<import("@/lib/api/types").MediaAssetDetail>(`/media/${id}/`, body),

    /**
     * Refused with 409 and `error.code = "media_in_use"` when something still
     * points at the file. That refusal is the feature, not an obstacle to
     * route around: deleting the asset would leave broken images on live
     * pages, and the response names every reference so an editor can detach
     * them first.
     */
    remove: (id: string) => api.del<void>(`/media/${id}/`),

    restore: (id: string) =>
      api.post<import("@/lib/api/types").MediaAsset>(`/media/${id}/restore/`),

    trash: (query: MediaQuery = {}, signal?: AbortSignal) =>
      api.get<Paginated<import("@/lib/api/types").MediaAsset>>("/media/trash/", {
        query,
        signal,
      }),

    usages: (id: string, signal?: AbortSignal) =>
      api.get<import("@/lib/api/types").MediaUsage[]>(`/media/${id}/usages/`, {
        signal,
      }),

    /**
     * One file per request — the backend's create action takes a single
     * `file`, so a "bulk upload" is a queue on this side rather than an
     * endpoint that does not exist.
     *
     * The Content-Type is deliberately not set: the browser has to add its own
     * multipart boundary, and naming the type by hand produces a request
     * Django cannot parse.
     */
    upload: (
      file: File,
      fields: Partial<{
        title: string;
        media_type: import("@/lib/api/types").MediaType;
        alt_uz: string;
        alt_ru: string;
        caption_uz: string;
        caption_ru: string;
      }> = {},
    ) => {
      const form = new FormData();
      form.append("file", file);
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined && value !== "") form.append(key, String(value));
      }
      return api.upload<import("@/lib/api/types").MediaAsset>("/media/", form);
    },
  },

  /**
   * Leads are not a content type and do not get the shared resource.
   *
   * Django exposes only list / retrieve / patch / delete plus an export —
   * there is no create, because a lead comes from the public form and one
   * typed into the panel would be indistinguishable from a real enquiry in
   * every report afterwards. Nor is there publish or reorder: an enquiry is
   * not published and has no order.
   */
  leads: {
    list: (query: LeadQuery = {}, signal?: AbortSignal) =>
      api.get<Paginated<import("@/lib/api/types").LeadListRow>>("/leads/", {
        query,
        signal,
      }),
    get: (id: string, signal?: AbortSignal) =>
      api.get<import("@/lib/api/types").LeadDetail>(`/leads/${id}/`, { signal }),
    update: (id: string, body: import("@/lib/api/types").LeadPatch) =>
      api.patch<import("@/lib/api/types").LeadDetail>(`/leads/${id}/`, body),
    remove: (id: string) => api.del<void>(`/leads/${id}/`),
    /** The CSV path — fetched as a blob, so it is not routed through JSON. */
    exportUrl: (query: LeadQuery = {}) => {
      const url = new URL(`${ADMIN_API}/leads/export/`);
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null || value === "") continue;
        url.searchParams.set(key, String(value));
      }
      return url.toString();
    },
  },

  /**
   * Accounts.
   *
   * Deliberately NOT the shared `resource()`: `UserViewSet` is a plain
   * ModelViewSet with no publishing lifecycle, so publish, archive, restore,
   * reorder, bulk-status and trash do not exist on it. Handing it the content
   * factory would put six methods on this object that can only ever 404.
   *
   * `remove` is a DELETE that DEACTIVATES — Django refuses to erase an account
   * because doing so anonymises every audit entry it ever wrote.
   */
  users: {
    list: (query: UserQuery = {}, signal?: AbortSignal) =>
      api.get<Paginated<AdminUser>>("/users/", { query, signal }),
    get: (id: string, signal?: AbortSignal) => api.get<AdminUser>(`/users/${id}/`, { signal }),
    create: (body: UserWrite) => api.post<AdminUser>("/users/", body),
    update: (id: string, body: UserWrite) => api.patch<AdminUser>(`/users/${id}/`, body),
    remove: (id: string) => api.del<void>(`/users/${id}/`),
  },

  auditLog: (query: ListQuery = {}, signal?: AbortSignal) =>
    api.get<Paginated<import("@/lib/api/types").AuditEntry>>("/audit-log/", {
      query,
      signal,
    }),

  /**
   * Paste a link, ask Django what it is (§26). The frontend has its own
   * parser for the public video library, but an admin form must not be the
   * thing that decides a URL is acceptable — the backend stores it, so the
   * backend rules on it.
   */
  detectVideo: (url: string) =>
    api.post<{
      platform: "youtube" | "instagram";
      external_id: string;
      canonical_url: string;
      kind: string;
    }>("/videos/detect/", { url }),
};
