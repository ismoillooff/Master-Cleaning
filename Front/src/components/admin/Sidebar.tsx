"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cx } from "@/lib/cx";
import { hasRole, type UserRole } from "@/lib/api/types";

/**
 * Admin navigation.
 *
 * Grouped by what an operator is doing rather than by database table: content
 * they publish, media they upload, enquiries they answer, settings they rarely
 * touch. A flat list of fifteen tables is a schema browser, not a tool.
 *
 * Items above the operator's role are not rendered — but that is convenience,
 * not access control. Every route also checks server-side, because a hidden
 * link is a hidden link and nothing more (§64).
 */

type Item = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  minRole?: UserRole;
  exact?: boolean;
  /**
   * False while the section has not been built yet.
   *
   * Rendered as a disabled row rather than hidden: an operator who was
   * promised a media library needs to see that it is coming, not wonder
   * whether they lack permission for it. It also stops Next prefetching a
   * route that does not exist — fifteen 404s per page load, which buries any
   * real error in the console.
   */
  ready?: boolean;
};

type Group = { title?: string; items: Item[] };

const GROUPS: Group[] = [
  {
    items: [{ href: "/admin", label: "Boshqaruv paneli", icon: "grid", exact: true }],
  },
  {
    title: "Kontent",
    items: [
      { href: "/admin/services", label: "Xizmatlar", icon: "layers" },
      { href: "/admin/projects", label: "Loyihalar", icon: "briefcase" },
      { href: "/admin/partners", label: "Hamkorlar", icon: "users" },
      { href: "/admin/before-after", label: "Before / After", icon: "sliders" },
      { href: "/admin/faq", label: "FAQ", icon: "help" },
    ],
  },
  {
    title: "Media",
    items: [
      { href: "/admin/media", label: "Media kutubxona", icon: "image" },
      { href: "/admin/videos", label: "Video kutubxona", icon: "play" },
    ],
  },
  {
    title: "Operatsiya",
    items: [
      { href: "/admin/leads", label: "So'rovlar", icon: "inbox", minRole: "admin" },
    ],
  },
  {
    title: "Sozlamalar",
    items: [
      { href: "/admin/seo", label: "SEO", icon: "search", minRole: "admin" },
      { href: "/admin/navigation", label: "Navigatsiya", icon: "link", minRole: "admin" },
      { href: "/admin/settings", label: "Sayt sozlamalari", icon: "settings", minRole: "admin" },
      { href: "/admin/users", label: "Foydalanuvchilar", icon: "shield", minRole: "super_admin" },
    ],
  },
];

export function Sidebar({ role, onNavigate }: { role: UserRole; onNavigate?: () => void }) {
  const pathname = usePathname();

  const isActive = (item: Item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  return (
    <nav aria-label="Admin navigatsiyasi" className="flex flex-col gap-0.5 p-3">
      {GROUPS.map((group, i) => {
        const visible = group.items.filter(
          (item) => !item.minRole || hasRole(role, item.minRole),
        );
        if (!visible.length) return null;

        return (
          <div key={group.title ?? i}>
            {group.title && <p className="a-nav-group">{group.title}</p>}
            {visible.map((item) =>
              item.ready === false ? (
                <span
                  key={item.href}
                  aria-disabled="true"
                  title="Bu bo'lim hali tayyor emas"
                  className="a-nav-link cursor-default opacity-45"
                >
                  {ICONS[item.icon]}
                  <span className="flex-1">{item.label}</span>
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--a-faint)]">
                    tez orada
                  </span>
                </span>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive(item) ? "page" : undefined}
                  className="a-nav-link"
                >
                  {ICONS[item.icon]}
                  {item.label}
                </Link>
              ),
            )}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * Inline, single-weight, 16px. No icon library: fifteen glyphs do not justify
 * a dependency, and a consistent stroke matters more than variety here.
 */
const ICONS = {
  grid: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <rect x="9" y="9" width="5" height="5" rx="1" />
    </svg>
  ),
  layers: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M8 1.8 14.5 5 8 8.2 1.5 5 8 1.8Z" />
      <path d="M2.4 8.2 8 11l5.6-2.8M2.4 11.2 8 14l5.6-2.8" />
    </svg>
  ),
  briefcase: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="1.8" y="4.6" width="12.4" height="9" rx="1.4" />
      <path d="M5.6 4.6V3.2a1 1 0 0 1 1-1h2.8a1 1 0 0 1 1 1v1.4" />
    </svg>
  ),
  users: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="6" cy="5.5" r="2.4" />
      <path d="M1.8 13.4a4.4 4.4 0 0 1 8.4 0" />
      <path d="M10.8 3.4a2.3 2.3 0 0 1 0 4.3M11.6 9.6a3.6 3.6 0 0 1 2.7 3.5" />
    </svg>
  ),
  sliders: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M2 5h12M2 11h12" />
      <circle cx="6" cy="5" r="1.8" />
      <circle cx="10.5" cy="11" r="1.8" />
    </svg>
  ),
  help: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" />
      <path d="M6.4 6.2a1.7 1.7 0 1 1 2.3 1.6c-.5.2-.7.6-.7 1.1v.3" />
      <path d="M8 11.6h.01" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  image: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6" />
      <circle cx="5.6" cy="6.2" r="1.1" />
      <path d="m2.4 11.6 3.3-3 2.6 2.3 2.2-1.8 3.1 2.5" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="1.6" y="3" width="12.8" height="10" rx="2" />
      <path d="M6.6 6.3v3.4L9.8 8 6.6 6.3Z" fill="currentColor" stroke="none" />
    </svg>
  ),
  inbox: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M1.8 9.2 3.4 3.4a1.2 1.2 0 0 1 1.2-.9h6.8a1.2 1.2 0 0 1 1.2.9l1.6 5.8" />
      <path d="M1.8 9.2h3.4l.9 1.8h3.8l.9-1.8h3.4v2.8a1.4 1.4 0 0 1-1.4 1.4H3.2a1.4 1.4 0 0 1-1.4-1.4V9.2Z" />
    </svg>
  ),
  search: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="7.1" cy="7.1" r="4.6" />
      <path d="m10.6 10.6 3 3" strokeLinecap="round" />
    </svg>
  ),
  link: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M6.6 9.4a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-1 1" />
      <path d="M9.4 6.6a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l1-1" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.6v1.6M8 12.8v1.6M14.4 8h-1.6M3.2 8H1.6M12.5 3.5l-1.1 1.1M4.6 11.4l-1.1 1.1M12.5 12.5l-1.1-1.1M4.6 4.6 3.5 3.5" strokeLinecap="round" />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M8 1.8 13.2 4v4c0 3.2-2.2 5.4-5.2 6.2C5 13.4 2.8 11.2 2.8 8V4L8 1.8Z" />
      <path d="m5.9 8 1.5 1.5 2.9-3" />
    </svg>
  ),
} as const;

/** Mobile drawer trigger — the sidebar is a fixed column from `lg` up. */
export function SidebarToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="admin-sidebar"
      className={cx("a-btn a-btn-ghost a-btn-sm px-2 lg:hidden")}
    >
      <span className="a-sr">{open ? "Menyuni yopish" : "Menyuni ochish"}</span>
      <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        {open ? <path d="m4 4 8 8M12 4l-8 8" /> : <path d="M2 4h12M2 8h12M2 12h12" />}
      </svg>
    </button>
  );
}
