"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { EmptyState, StatusPill } from "@/components/admin/ui";
import {
  Drawer,
  ErrorState,
  FilterBar,
  FilterSelect,
  LoadingRow,
  Pager,
  SearchInput,
  Toast,
} from "@/components/admin/DataTable";
import { useAuth } from "@/components/admin/AuthProvider";
import { adminApi, type LeadQuery } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { LeadDetail, LeadListRow, LeadStatus, Paginated } from "@/lib/api/types";

/**
 * So'rovlar — the enquiries the public form produces.
 *
 * ── WHAT AN OPERATOR ACTUALLY DOES HERE ──────────────────────────────────
 * Opens the panel, sees what is new, rings someone, marks the outcome. So the
 * list is ordered newest first, the phone number is a `tel:` link in the row
 * itself, and the two things that change — status and an internal note — are
 * the only two fields Django lets this screen write. Everything else is what
 * the customer sent, and a panel that could rewrite it would destroy the
 * record's value as evidence of what was asked for.
 *
 * ── FILTERS LIVE IN THE URL ──────────────────────────────────────────────
 * Status, search and page are query parameters, so a filtered view survives a
 * refresh and can be sent to a colleague. They are also what is passed to the
 * CSV export, which is the difference between exporting "the leads I am
 * looking at" and "the first twenty-five leads".
 *
 * ── NOT A CONTENT TYPE ───────────────────────────────────────────────────
 * No create, no publish, no reorder. Leads arrive; they are not authored.
 */

const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "Yangi",
  contacted: "Bog'lanildi",
  qualified: "Malakali",
  completed: "Yakunlandi",
  rejected: "Rad etildi",
};

const STATUS_OPTIONS = (Object.keys(STATUS_LABELS) as LeadStatus[]).map((value) => ({
  value,
  label: STATUS_LABELS[value],
}));

/** New enquiries read as unfinished work; everything else is settled. */
const pillTone = (status: LeadStatus) =>
  status === "new" ? "draft" : status === "rejected" ? "archived" : "published";

export default function LeadsPage() {
  const { can } = useAuth();
  const [rows, setRows] = useState<Paginated<LeadListRow> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const [openId, setOpenId] = useState<string | null>(null);

  /*
   * The URL is the filter state, and the ORDER of these two effects is the
   * whole trick.
   *
   * The obvious arrangement — write the URL whenever the filters change, read
   * it once on mount — loses the query on every reload: the writer runs first,
   * with state still at its initial empty values, and deletes the very
   * parameters the reader was about to consume. `ready` holds both the writer
   * and the fetch until the reader has run, so a shared or reloaded link opens
   * the view it names and costs exactly one request.
   *
   * The URL cannot simply be read during render instead: these components are
   * pre-rendered on the server, where there is no `window`, and initial state
   * derived from it would not match on hydration.
   */
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Deferred out of the effect body so the state writes happen in their own
    // task rather than synchronously during the effect — which is what the
    // lint rule is guarding against, and what would otherwise render twice
    // before the first paint.
    const id = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      setSearch(params.get("q") ?? "");
      setStatus(params.get("status") ?? "");
      setPage(Number(params.get("page") ?? 1) || 1);
      setReady(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const set = (key: string, value: string) =>
      value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
    set("q", search);
    set("status", status);
    set("page", page > 1 ? String(page) : "");
    window.history.replaceState(null, "", url.toString());
  }, [ready, search, status, page]);

  const query: LeadQuery = {
    page,
    page_size: 25,
    search: search || undefined,
    status: status || undefined,
    ordering: "-created_at",
  };

  const load = useCallback(
    async (q: LeadQuery, signal?: AbortSignal) => {
      try {
        setError(null);
        setRows(await adminApi.leads.list(q, signal));
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(errorMessage(cause));
      }
    },
    [],
  );

  /* Debounced, and aborted on every change — a cancelled request must never
     clear the list or raise an error, which is the trap the auth gate fell
     into earlier in this migration. */
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void load(query, controller.signal);
    }, search ? 300 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, load, page, search, status]);

  const refresh = () => void load(query);

  const exportCsv = () => {
    // A plain navigation, not fetch: the response is a file download and the
    // session cookie travels with a top-level request the same way.
    window.open(adminApi.leads.exportUrl({ ...query, page: undefined, page_size: undefined }), "_blank");
  };

  return (
    <>
      <PageHeader
        title="So'rovlar"
        description="Saytdagi «Ariza qoldirish» formasidan kelgan so'rovlar."
        actions={
          can("can_view_leads") && rows && rows.count > 0 ? (
            <button type="button" onClick={exportCsv} className="a-btn a-btn-secondary a-btn-sm">
              CSV yuklab olish
            </button>
          ) : null
        }
      />

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Ism yoki telefon…"
        />
        <FilterSelect
          label="Holat"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={STATUS_OPTIONS}
        />
      </FilterBar>

      {error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : rows === null ? (
        <LoadingRow />
      ) : rows.results.length === 0 ? (
        <EmptyState
          title={search || status ? "Mos so'rov topilmadi" : "Hali so'rov kelmagan"}
          description={
            search || status
              ? "Filtrlarni o'zgartirib ko'ring."
              : "Saytdagi forma to'ldirilganda so'rov shu yerda paydo bo'ladi."
          }
        />
      ) : (
        <>
          <div className="a-card overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Ism</th>
                  <th>Telefon</th>
                  <th>Xizmat</th>
                  <th>Obyekt</th>
                  <th>Manba</th>
                  <th>Holat</th>
                  <th>Sana</th>
                </tr>
              </thead>
              <tbody>
                {rows.results.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setOpenId(lead.id)}
                    className="cursor-pointer"
                  >
                    <td>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenId(lead.id);
                        }}
                        className="text-left font-medium hover:underline"
                      >
                        {lead.name}
                      </button>
                    </td>
                    <td className="a-num">
                      {/* A real tel: link, from the record. Ringing someone is
                          the point of this screen. */}
                      <a
                        href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}
                        onClick={(e) => e.stopPropagation()}
                        className="hover:underline"
                      >
                        {lead.phone}
                      </a>
                    </td>
                    <td className="text-[var(--a-muted)]">{lead.service_label || "—"}</td>
                    <td className="text-[var(--a-muted)]">{lead.object_type_snapshot || "—"}</td>
                    <td className="truncate text-[12px] text-[var(--a-faint)]">
                      {lead.source_page || "—"}
                    </td>
                    <td>
                      <StatusPill status={pillTone(lead.status)} label={lead.status_label} />
                    </td>
                    <td className="a-num whitespace-nowrap text-[12px] text-[var(--a-faint)]">
                      {formatWhen(lead.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pager page={rows} onPage={setPage} />
        </>
      )}

      {openId && (
        <LeadDrawer
          id={openId}
          onClose={() => setOpenId(null)}
          onSaved={(message) => {
            setToast(message);
            window.setTimeout(() => setToast(null), 2600);
            refresh();
          }}
        />
      )}

      <Toast message={toast} />
    </>
  );
}

/* ========================================================================= */
/* DETAIL                                                                     */
/* ========================================================================= */

function LeadDrawer({
  id,
  onClose,
  onSaved,
}: {
  id: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { can } = useAuth();
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const detail = await adminApi.leads.get(id, controller.signal);
        setLead(detail);
        setNotes(detail.internal_notes ?? "");
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(errorMessage(cause));
      }
    })();
    return () => controller.abort();
  }, [id]);

  const patch = async (body: Parameters<typeof adminApi.leads.update>[1], message: string) => {
    setSaving(true);
    try {
      // Applied only after Django confirms. A status is a business fact
      // somebody will act on; showing it as changed before the server agreed
      // is how two operators end up ringing the same customer.
      const updated = await adminApi.leads.update(id, body);
      setLead(updated);
      setNotes(updated.internal_notes ?? "");
      onSaved(message);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const editable = can("can_view_leads");

  return (
    <Drawer title={lead?.name ?? "So'rov"} onClose={onClose}>
      {error && <p className="a-error mb-3">{error}</p>}
      {!lead && !error ? (
        <LoadingRow />
      ) : lead ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="a-btn a-btn-primary a-btn-sm">
              Qo&apos;ng&apos;iroq qilish
            </a>
            <span className="a-num text-[13px] text-[var(--a-muted)]">{lead.phone}</span>
          </div>

          <Field label="Holat">
            <select
              value={lead.status}
              disabled={!editable || saving}
              onChange={(e) =>
                void patch({ status: e.target.value as LeadStatus }, "So'rov holati yangilandi.")
              }
              className="a-select h-[34px] text-[13px]"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <Row label="Xizmat" value={lead.service_label} />
          <Row label="Obyekt turi" value={lead.object_type_snapshot} />
          <Row label="Maydon" value={lead.area} />
          {lead.message && <Row label="Xabar" value={lead.message} />}
          <Row label="Sahifa" value={lead.source_page} />
          <Row label="Bo'lim" value={lead.source_section} />
          <Row label="Til" value={lead.locale} />
          <Row label="Kelgan vaqt" value={new Date(lead.created_at).toLocaleString("uz-UZ")} />
          <Row
            label="Telegramga yuborildi"
            value={lead.delivered ? "Ha" : "Yo'q"}
          />

          {/* Only rendered when there is something in them — five empty UTM
              rows on every enquiry is noise, and most enquiries have none. */}
          {(lead.utm_source || lead.utm_medium || lead.utm_campaign) && (
            <div className="rounded-[8px] border border-[var(--a-line)] p-3">
              <p className="a-label">UTM</p>
              <Row label="source" value={lead.utm_source} />
              <Row label="medium" value={lead.utm_medium} />
              <Row label="campaign" value={lead.utm_campaign} />
              <Row label="term" value={lead.utm_term} />
              <Row label="content" value={lead.utm_content} />
            </div>
          )}

          <Field label="Ichki izoh">
            <textarea
              value={notes}
              disabled={!editable || saving}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="a-textarea text-[13px]"
              placeholder="Faqat jamoa uchun. Saytda hech qachon ko'rinmaydi."
            />
            <button
              type="button"
              disabled={!editable || saving || notes === (lead.internal_notes ?? "")}
              onClick={() => void patch({ internal_notes: notes }, "Izoh saqlandi.")}
              className="a-btn a-btn-secondary a-btn-sm mt-2 disabled:opacity-40"
            >
              Izohni saqlash
            </button>
          </Field>
        </div>
      ) : null}
    </Drawer>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex gap-3 border-b border-[var(--a-line)] py-2 last:border-0">
      <span className="w-[120px] shrink-0 text-[12.5px] text-[var(--a-faint)]">{label}</span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap text-[13px]">{value}</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="a-label">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function formatWhen(value: string): string {
  const date = new Date(value);
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "hozir";
  if (minutes < 60) return `${minutes} daq`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} soat`;
  return date.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit", year: "2-digit" });
}
