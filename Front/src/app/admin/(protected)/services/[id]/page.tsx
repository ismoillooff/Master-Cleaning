"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import { StatusPill } from "@/components/admin/ui";
import {
  CheckboxField,
  GalleryField,
  ImageField,
  InclusionsField,
  LocalizedField,
  NumberField,
  ObjectTypesField,
  Row,
  Section,
  SelectField,
  SEO_EMPTY,
  SeoSection,
  TextField,
  type Errors,
  type InclusionRow,
} from "@/components/admin/content/form-parts";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { ContentStatus } from "@/lib/api/types";
import { LAYOUTS } from "../page";

/**
 * One service, edited whole.
 *
 * ── WHY A PAGE AND NOT THE DRAWER ────────────────────────────────────────
 * Thirty-odd fields in four groups, a gallery, and a nested inclusions table.
 * The drawer is 480px wide and scrolls; this is a form somebody spends twenty
 * minutes in.
 *
 * ── WHAT IS SAVED WHERE ──────────────────────────────────────────────────
 * Everything on this page is one PATCH — including inclusions, which the
 * serializer writes nested inside a transaction — EXCEPT the gallery. Gallery
 * membership lives on its own endpoint and each attach/detach is immediate,
 * because a join row cannot be created before the service it joins to exists.
 * The section says so rather than leaving an editor to discover it.
 */

type ServiceDetail = Record<string, unknown> & {
  id: string;
  title_uz: string;
  slug: string;
  status: ContentStatus;
  inclusions?: InclusionRow[];
  object_types?: string[];
};

/** Only these go back to Django. Read-only values it derives are not ours to send. */
const WRITABLE = [
  "number", "slug", "code_key", "layout",
  "title_uz", "title_ru",
  "short_title_uz", "short_title_ru",
  "summary_uz", "summary_ru",
  "description_uz", "description_ru",
  "main_image",
  "featured", "order", "is_enabled",
  "seo_title_uz", "seo_title_ru",
  "meta_description_uz", "meta_description_ru",
  "og_title_uz", "og_title_ru",
  "og_description_uz", "og_description_ru",
  "og_image", "canonical_url", "robots_index",
] as const;

const EMPTY: Record<string, unknown> = {
  number: "",
  slug: "",
  code_key: "",
  layout: "editorial",
  title_uz: "",
  title_ru: "",
  short_title_uz: "",
  short_title_ru: "",
  summary_uz: "",
  summary_ru: "",
  description_uz: "",
  description_ru: "",
  main_image: null,
  featured: false,
  order: 0,
  is_enabled: true,
  ...SEO_EMPTY,
};

export default function ServiceEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { can, atLeast } = useAuth();
  const id = params?.id ?? "new";
  const isNew = id === "new";

  const [values, setValues] = useState<Record<string, unknown> | null>(isNew ? EMPTY : null);
  const [inclusions, setInclusions] = useState<InclusionRow[]>([]);
  const [objectTypes, setObjectTypes] = useState<string[]>([]);
  const [status, setStatus] = useState<ContentStatus>("draft");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (isNew) return;
      try {
        // Nothing is set before the first await: a synchronous write inside an
        // effect is a cascading render, and the callers that need the banner
        // cleared (`save`, `act`) clear it themselves.
        const row = (await adminApi.services.get(id, signal)) as unknown as ServiceDetail;
        setValues(row);
        setStatus(row.status);
        setInclusions(
          (row.inclusions ?? []).map((inc, index) => ({
            id: inc.id,
            title_uz: inc.title_uz ?? "",
            title_ru: inc.title_ru ?? "",
            order: inc.order ?? index,
            is_enabled: inc.is_enabled ?? true,
          })),
        );
        setObjectTypes((row.object_types ?? []).map(String));
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setMessage(errorMessage(cause));
      }
    },
    [id, isNew],
  );

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      await load(controller.signal);
    })();
    return () => controller.abort();
  }, [load]);

  const set = (name: string, value: unknown) =>
    setValues((v) => ({ ...(v ?? {}), [name]: value }));

  const body = () => {
    const out: Record<string, unknown> = {};
    // `EMPTY` covers every writable key, so this never falls through to a bare
    // null on a field Django declared `blank=True, null=False`.
    for (const key of WRITABLE) out[key] = values?.[key] ?? EMPTY[key] ?? "";
    // A relation arrives as an object on read and is sent as an id.
    for (const key of ["main_image", "og_image"] as const) {
      const raw = values?.[key];
      out[key] =
        raw && typeof raw === "object" && "id" in raw ? (raw as { id: string }).id : (raw ?? null);
    }
    out.object_types = objectTypes;
    out.inclusions = inclusions
      .filter((inc) => inc.title_uz.trim())
      .map((inc, index) => ({ ...inc, order: index }));
    // An empty slug is legitimate on create — Django derives it from the title
    // — but sending "" on update would ask it to clear a live URL.
    if (!out.slug) delete out.slug;
    return out;
  };

  const save = async () => {
    setSaving(true);
    setErrors({});
    setMessage(null);
    setNotice(null);
    try {
      if (isNew) {
        const created = (await adminApi.services.create(body())) as unknown as ServiceDetail;
        router.replace(`/admin/services/${created.id}`);
      } else {
        await adminApi.services.update(id, body());
        setNotice("Saqlandi.");
        await load();
      }
    } catch (cause) {
      setMessage(errorMessage(cause));
      if (cause instanceof ApiError) {
        setErrors(Object.fromEntries(Object.entries(cause.fields).map(([k, v]) => [k, v[0]])));
      }
    } finally {
      setSaving(false);
    }
  };

  const act = async (verb: "publish" | "unpublish" | "archive") => {
    setSaving(true);
    setMessage(null);
    try {
      await adminApi.services[verb](id);
      await load();
      setNotice(verb === "publish" ? "Nashr qilindi." : verb === "unpublish" ? "Nashrdan olindi." : "Arxivlandi.");
      if (verb === "archive") router.push("/admin/services");
    } catch (cause) {
      const reason = cause instanceof ApiError ? Object.values(cause.fields)[0]?.[0] : undefined;
      setMessage(reason ?? errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const canEdit = can("can_edit_content");

  return (
    <>
      <PageHeader
        title={isNew ? "Yangi xizmat" : String(values?.title_uz || "Xizmat")}
        description={
          isNew
            ? "Saqlaganingizdan keyin galereya va rasmlarni biriktirasiz."
            : "O'zgarishlar nashr qilingandan keyin saytda ko'rinadi."
        }
        actions={
          <>
            <Link href="/admin/services" className="a-btn a-btn-ghost a-btn-sm">
              ← Ro&apos;yxat
            </Link>
            {!isNew && <StatusPill status={status} />}
            {!isNew && can("can_publish") && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void act(status === "published" ? "unpublish" : "publish")}
                className="a-btn a-btn-secondary a-btn-sm"
              >
                {status === "published" ? "Nashrdan olish" : "Nashr qilish"}
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="a-btn a-btn-primary a-btn-sm"
              >
                {saving ? "Saqlanmoqda…" : "Saqlash"}
              </button>
            )}
          </>
        }
      />

      {message && <p className="a-error mb-3">{message}</p>}
      {notice && <p className="a-hint mb-3 text-[#0a7d3f]">{notice}</p>}

      {values === null ? (
        !message && <p className="a-hint">Yuklanmoqda…</p>
      ) : (
        <>
          <Section title="Asosiy" description="Sarlavha, manzil va sahifa ko'rinishi.">
            <LocalizedField
              base="title"
              label="Sarlavha"
              required
              values={values}
              errors={errors}
              onChange={set}
            />
            <LocalizedField
              base="short_title"
              label="Qisqa sarlavha"
              hint="Kartochka va menyuda ishlatiladi."
              values={values}
              errors={errors}
              onChange={set}
            />
            <Row>
              <TextField
                name="slug"
                label="Manzil (slug)"
                values={values}
                errors={errors}
                onChange={set}
                placeholder={isNew ? "sarlavhadan avtomatik" : undefined}
                hint="Nashr qilingandan keyin o'zgartirish havolalarni buzadi."
              />
              <TextField
                name="number"
                label="Raqam"
                values={values}
                errors={errors}
                onChange={set}
                placeholder="01"
              />
            </Row>
            <Row>
              <SelectField
                name="layout"
                label="Sahifa ko'rinishi"
                options={LAYOUTS}
                values={values}
                errors={errors}
                onChange={set}
              />
              <TextField
                name="code_key"
                label="Kod kaliti"
                values={values}
                errors={errors}
                onChange={set}
                hint="Frontend komponentiga bog'lanish uchun. Ixtiyoriy."
              />
            </Row>
            <Row>
              <NumberField name="order" label="Tartib" values={values} errors={errors} onChange={set} />
              <div className="space-y-2 pt-5">
                <CheckboxField name="featured" label="Tanlangan" values={values} onChange={set} />
                <CheckboxField name="is_enabled" label="Yoqilgan" values={values} onChange={set} />
              </div>
            </Row>
          </Section>

          <Section title="Matn" description="Kartochkadagi qisqa tavsif va sahifadagi to'liq matn.">
            <LocalizedField
              base="summary"
              label="Qisqacha"
              as="textarea"
              rows={2}
              values={values}
              errors={errors}
              onChange={set}
            />
            <LocalizedField
              base="description"
              label="To'liq matn"
              as="textarea"
              rows={8}
              values={values}
              errors={errors}
              onChange={set}
              hint="Oddiy HTML qo'llab-quvvatlanadi; ruxsat etilmagan teglar saqlashda olib tashlanadi."
            />
          </Section>

          <Section title="Rasmlar">
            <ImageField
              name="main_image"
              label="Asosiy rasm"
              values={values}
              errors={errors}
              onChange={set}
            />
            <div>
              <span className="a-label">Galereya</span>
              <p className="a-hint mb-2">
                Galereya alohida saqlanadi — biriktirish va o&apos;chirish darhol amalga oshadi.
              </p>
              <GalleryField kind="service" parentId={isNew ? null : id} />
            </div>
          </Section>

          <Section title="Tarkib va obyektlar">
            <InclusionsField rows={inclusions} onChange={setInclusions} />
            <ObjectTypesField value={objectTypes} onChange={setObjectTypes} />
          </Section>

          <SeoSection values={values} errors={errors} onChange={set} />

          <div className="flex items-center justify-between gap-3 pb-8">
            {!isNew && atLeast("admin") ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (window.confirm(`"${values.title_uz}" arxivlansinmi?`)) void act("archive");
                }}
                className="a-btn a-btn-danger a-btn-sm"
              >
                Arxivlash
              </button>
            ) : (
              <span />
            )}
            {canEdit && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="a-btn a-btn-primary a-btn-sm"
              >
                {saving ? "Saqlanmoqda…" : "Saqlash"}
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
