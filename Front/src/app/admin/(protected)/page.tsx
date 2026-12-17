"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { StatusPill } from "@/components/admin/ui";
import { useAuth } from "@/components/admin/AuthProvider";
import { adminApi } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { DashboardData } from "@/lib/api/types";

/**
 * Dashboard.
 *
 * Operational, not decorative. Every number here is counted by Django at
 * request time — there are no page-view charts, no conversion funnels and no
 * sparklines, because no analytics integration exists and inventing the shape
 * of data that is not being collected would be worse than an honest absence
 * of it.
 *
 * ── WHAT CHANGED ─────────────────────────────────────────────────────────
 * The numbers were never fake. They were real counts — from the wrong
 * database. This page used to run eleven Prisma queries in a server
 * component; it now makes one request to `GET /api/v1/admin/dashboard/`,
 * which counts the same seven content types plus media, drafts, leads and the
 * audit log in a single round trip.
 *
 * ── WHY THE LEADS PANELS CAN SIMPLY BE ABSENT ────────────────────────────
 * Django withholds `leads`, `recent_leads` and `recent_activity` from anyone
 * below admin rather than sending zeroes — a lead count is still information
 * about customers. So this renders what it is given: no role arithmetic here
 * decides what an editor may see, because that decision has already been made
 * by the only party able to enforce it.
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      setError(null);
      setData(await adminApi.dashboard(signal));
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(errorMessage(cause));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      await load(controller.signal);
    })();
    return () => controller.abort();
  }, [load]);

  if (error) {
    return (
      <>
        <PageHeader title="Boshqaruv paneli" />
        <div className="a-card a-card-pad">
          <p className="text-[13.5px] text-[var(--color-danger)]">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="a-btn a-btn-secondary a-btn-sm mt-3"
          >
            Qayta urinish
          </button>
        </div>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <PageHeader title="Boshqaruv paneli" />
        <p className="a-hint">Yuklanmoqda…</p>
      </>
    );
  }

  const { content, media, drafts_total: draftTotal } = data;
  const newLeads = data.leads?.new ?? 0;
  const recentLeads = data.recent_leads ?? [];
  const activity = data.recent_activity ?? [];
  const canSeeLeads = Boolean(data.leads);

  return (
    <>
      <PageHeader
        title={`Salom, ${user?.full_name ?? ""}`}
        description="Saytning joriy holati va e'tibor talab qiladigan ishlar."
      />

      {/* Quick actions. Only the sections that exist — a button that 404s is
          worse than one that is absent. */}
      <div className="mb-6 flex flex-wrap gap-2">
        <Link href="/admin/partners/new" className="a-btn a-btn-secondary a-btn-sm">
          + Hamkor qo&apos;shish
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Metric
          label="Xizmatlar"
          value={content.services.published}
          note={content.services.draft ? `${content.services.draft} qoralama` : undefined}
        />
        <Metric
          label="Hamkorlar"
          value={content.partners.published}
          href="/admin/partners"
          note={content.partners.draft ? `${content.partners.draft} qoralama` : undefined}
        />
        <Metric label="Loyihalar" value={content.projects.published} />
        <Metric label="Videolar" value={content.videos.published} />
        <Metric label="Media" value={media.total} />
        <Metric label="FAQ" value={content.faqs.published} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* Only rendered when there is something to say — an empty "0 issues"
            panel is noise. Every line is a real count from the backend; there
            is no fabricated warning here. */}
        {(draftTotal > 0 || (canSeeLeads && newLeads > 0)) && (
          <section className="a-card a-card-pad">
            <h2 className="a-h2">E&apos;tibor talab qiladi</h2>
            <ul className="mt-3 space-y-2">
              {canSeeLeads && newLeads > 0 && (
                <Attention label={`${newLeads} ta yangi so'rov javob kutmoqda`} tone="info" />
              )}
              {draftTotal > 0 && (
                <Attention label={`${draftTotal} ta qoralama nashr qilinmagan`} tone="warn" />
              )}
            </ul>
          </section>
        )}

        {canSeeLeads && (
          <section className="a-card a-card-pad">
            <div className="flex items-center justify-between">
              <h2 className="a-h2">Oxirgi so&apos;rovlar</h2>
            </div>

            {recentLeads.length === 0 ? (
              <p className="a-hint mt-3">Hozircha so&apos;rov yo&apos;q.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--a-line)]">
                {recentLeads.map((lead) => {
                  const service =
                    typeof lead.service === "string"
                      ? lead.service
                      : (lead.service?.title ?? "");
                  return (
                    <li key={lead.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <span className="text-[13.5px] font-medium">{lead.name}</span>
                        <p className="a-num truncate text-[12px] text-[var(--a-muted)]">
                          {lead.phone}
                          {service ? ` · ${service}` : ""}
                        </p>
                      </div>
                      <StatusPill
                        status={lead.status === "new" ? "draft" : "published"}
                        label={LEAD_STATUS_LABELS[lead.status] ?? lead.status}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        <section className="a-card a-card-pad lg:col-span-2">
          <h2 className="a-h2">Oxirgi o&apos;zgarishlar</h2>
          {activity.length === 0 ? (
            <p className="a-hint mt-3">Hali o&apos;zgarish qayd etilmagan.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--a-line)]">
              {activity.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-2.5 text-[13px]"
                >
                  {/* The acting user, as recorded by Django — never a generic
                      brand name standing in for whoever it actually was. */}
                  <span className="font-medium">{entry.user?.full_name ?? "Tizim"}</span>
                  <span className="text-[var(--a-muted)]">
                    {AUDIT_ACTION_LABELS[entry.action] ?? entry.action}
                  </span>
                  <span className="text-[var(--a-muted)]">· {entry.entity}</span>
                  {entry.summary && (
                    <span className="truncate text-[var(--a-faint)]">{entry.summary}</span>
                  )}
                  <time
                    className="a-num ml-auto text-[12px] text-[var(--a-faint)]"
                    dateTime={entry.created_at}
                  >
                    {formatWhen(entry.created_at)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

/* Labels stay on the client: the backend sends machine values, and a
   localised string belongs in the interface rather than in a database
   column. */
const LEAD_STATUS_LABELS: Record<string, string> = {
  new: "Yangi",
  contacted: "Bog'lanildi",
  qualified: "Malakali",
  completed: "Yakunlandi",
  rejected: "Rad etildi",
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  login: "tizimga kirdi",
  logout: "tizimdan chiqdi",
  create: "yaratdi",
  update: "tahrirladi",
  delete: "o'chirdi",
  publish: "nashr qildi",
  unpublish: "nashrdan oldi",
  archive: "arxivladi",
  restore: "tikladi",
  upload: "yukladi",
  reorder: "tartibladi",
};

/**
 * A count, optionally linking to the section that owns it.
 *
 * `href` is optional deliberately: several sections are not built yet, and a
 * dashboard tile that navigates to a 404 is worse than one that simply reports
 * a number. It also stops Next prefetching routes that do not exist — which
 * fills the console with 404s and buries any real error among them.
 */
function Metric({
  label,
  value,
  href,
  note,
  tone,
}: {
  label: string;
  value: number;
  href?: string;
  note?: string;
  tone?: "warn";
}) {
  const body = (
    <>
      <p className="text-[12px] text-[var(--a-muted)]">{label}</p>
      <p className="a-num mt-1 text-[24px] font-semibold leading-none tracking-[-0.02em]">
        {value}
      </p>
      {note && (
        <p
          className={`mt-1.5 text-[11.5px] ${tone === "warn" ? "text-[#8a6100]" : "text-[var(--a-faint)]"}`}
        >
          {note}
        </p>
      )}
    </>
  );

  return href ? (
    <Link
      href={href}
      className="a-card px-3.5 py-3 transition-colors hover:border-[var(--a-line-strong)]"
    >
      {body}
    </Link>
  ) : (
    <div className="a-card px-3.5 py-3">{body}</div>
  );
}

function Attention({
  href,
  label,
  tone,
}: {
  href?: string;
  label: string;
  tone: "warn" | "info";
}) {
  const shell =
    "flex items-center gap-2.5 rounded-[8px] border border-[var(--a-line)] px-3 py-2.5 text-[13.5px]";
  const inner = (
    <>
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone === "warn" ? "bg-[var(--color-warn)]" : "bg-[var(--color-blue)]"}`}
      />
      {label}
    </>
  );

  return (
    <li>
      {href ? (
        <Link href={href} className={`${shell} transition-colors hover:border-[var(--a-line-strong)]`}>
          {inner}
        </Link>
      ) : (
        <span className={shell}>{inner}</span>
      )}
    </li>
  );
}

/** Relative for the last day, absolute after — an operator's actual question. */
function formatWhen(value: string): string {
  const date = new Date(value);
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "hozir";
  if (minutes < 60) return `${minutes} daq`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} soat`;
  return date.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit" });
}
