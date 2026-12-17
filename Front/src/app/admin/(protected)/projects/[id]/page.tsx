"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import { StatusPill } from "@/components/admin/ui";
import {
  CheckboxField,
  DateField,
  GalleryField,
  ImageField,
  LocalizedField,
  NumberField,
  OptionalNumberField,
  RelationSelect,
  Row,
  Section,
  SEO_EMPTY,
  SeoSection,
  TextField,
  type Errors,
} from "@/components/admin/content/form-parts";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { ContentStatus } from "@/lib/api/types";

/**
 * One project, edited whole. Same division of labour as the service editor:
 * everything is one PATCH except the gallery, which owns its own endpoint and
 * saves as you click.
 *
 * The cover lives in the gallery rather than beside it — Django enforces one
 * cover per project with a database constraint, so a second "cover" checkbox
 * on the main image would be a second source of truth for the same fact.
 */

type ProjectDetail = Record<string, unknown> & {
  id: string;
  title_uz: string;
  status: ContentStatus;
};

const WRITABLE = [
  "slug",
  "title_uz", "title_ru",
  "summary_uz", "summary_ru",
  "description_uz", "description_ru",
  "main_image",
  "service", "object_type",
  "location_uz", "location_ru",
  "area_sqm", "team_size",
  "duration_uz", "duration_ru",
  "project_date",
  "featured", "order", "is_enabled",
  "seo_title_uz", "seo_title_ru",
  "meta_description_uz", "meta_description_ru",
  "og_title_uz", "og_title_ru",
  "og_description_uz", "og_description_ru",
  "og_image", "canonical_url", "robots_index",
] as const;

const EMPTY: Record<string, unknown> = {
  slug: "",
  title_uz: "",
  title_ru: "",
  summary_uz: "",
  summary_ru: "",
  description_uz: "",
  description_ru: "",
  main_image: null,
  service: null,
  object_type: null,
  location_uz: "",
  location_ru: "",
  area_sqm: null,
  team_size: null,
  duration_uz: "",
  duration_ru: "",
  project_date: null,
  featured: false,
  order: 0,
  is_enabled: true,
  ...SEO_EMPTY,
};

export default function ProjectEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { can, atLeast } = useAuth();
  const id = params?.id ?? "new";
  const isNew = id === "new";

  const [values, setValues] = useState<Record<string, unknown> | null>(isNew ? EMPTY : null);
  const [status, setStatus] = useState<ContentStatus>("draft");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (isNew) return;
      try {
        const row = (await adminApi.projects.get(id, signal)) as unknown as ProjectDetail;
        setValues(row);
        setStatus(row.status);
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
    for (const key of WRITABLE) out[key] = values?.[key] ?? EMPTY[key] ?? null;
    for (const key of ["main_image", "og_image", "service", "object_type"] as const) {
      const raw = values?.[key];
      out[key] =
        raw && typeof raw === "object" && "id" in raw ? (raw as { id: string }).id : (raw ?? null);
    }
    // Blank strings where Django wants a null, and the derived-on-create slug.
    for (const key of ["area_sqm", "team_size", "project_date"] as const) {
      if (out[key] === "") out[key] = null;
    }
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
        const created = (await adminApi.projects.create(body())) as unknown as ProjectDetail;
        router.replace(`/admin/projects/${created.id}`);
      } else {
        await adminApi.projects.update(id, body());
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
      await adminApi.projects[verb](id);
      await load();
      setNotice(
        verb === "publish" ? "Nashr qilindi." : verb === "unpublish" ? "Nashrdan olindi." : "Arxivlandi.",
      );
      if (verb === "archive") router.push("/admin/projects");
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
        title={isNew ? "Yangi loyiha" : String(values?.title_uz || "Loyiha")}
        description={
          isNew
            ? "Saqlaganingizdan keyin galereyani to'ldirasiz."
            : "O'zgarishlar nashr qilingandan keyin saytda ko'rinadi."
        }
        actions={
          <>
            <Link href="/admin/projects" className="a-btn a-btn-ghost a-btn-sm">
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
          <Section title="Asosiy">
            <LocalizedField
              base="title"
              label="Sarlavha"
              required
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
              />
              <DateField
                name="project_date"
                label="Sana"
                values={values}
                errors={errors}
                onChange={set}
                hint="Ish topshirilgan sana."
              />
            </Row>
            <LocalizedField
              base="location"
              label="Manzil"
              values={values}
              errors={errors}
              onChange={set}
            />
            <Row>
              <RelationSelect
                name="service"
                label="Xizmat"
                resource="services"
                values={values}
                errors={errors}
                onChange={set}
              />
              <RelationSelect
                name="object_type"
                label="Obyekt turi"
                resource="objectTypes"
                values={values}
                errors={errors}
                onChange={set}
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

          <Section title="Raqamlar" description="Loyihaning o'lchamlari — bo'sh qoldirilsa ko'rsatilmaydi.">
            <Row>
              <OptionalNumberField
                name="area_sqm"
                label="Maydon"
                suffix="m²"
                values={values}
                errors={errors}
                onChange={set}
              />
              <OptionalNumberField
                name="team_size"
                label="Jamoa"
                suffix="kishi"
                values={values}
                errors={errors}
                onChange={set}
              />
            </Row>
            <LocalizedField
              base="duration"
              label="Muddat"
              values={values}
              errors={errors}
              onChange={set}
              hint="Masalan: 14 kun."
            />
          </Section>

          <Section title="Matn">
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
                Alohida saqlanadi. Muqova — ro&apos;yxatda ko&apos;rinadigan rasm; bittasi tanlanadi.
              </p>
              <GalleryField kind="project" parentId={isNew ? null : id} cover />
            </div>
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
