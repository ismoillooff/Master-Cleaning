"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import {
  CheckboxField,
  ImageField,
  LocalizedField,
  Row,
  Section,
  SelectField,
  TextField,
  type Errors,
} from "@/components/admin/content/form-parts";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { SiteSettings } from "@/lib/api/types";

/**
 * Sayt sozlamalari — one row, one form.
 *
 * ── WHAT THIS DOES AND DOES NOT CONTROL ──────────────────────────────────
 * The backend stores WHAT the hero shows: a video URL, a poster, a headline.
 * It stores nothing about HOW — no timings, no per-device rules. "Video on
 * desktop, still image on mobile" stays a frontend decision, because the
 * server cannot see the viewport and must not pretend to. So there is no
 * animation setting on this page, and that is deliberate rather than missing.
 *
 * ── PERMISSIONS ──────────────────────────────────────────────────────────
 * Requires `can_edit_settings`. The route is drawn for admins because the
 * sidebar filters on role, but the save is what Django actually checks.
 */

const MARQUEE_SPEEDS = [
  { value: "slow", label: "Sekin" },
  { value: "normal", label: "Odatiy" },
  { value: "fast", label: "Tez" },
];

/** Everything `SiteSettingsAdminSerializer` accepts. Read-only siblings excluded. */
const WRITABLE = [
  "company_name",
  "phone_primary", "phone_secondary", "email",
  "address_uz", "address_ru",
  "working_hours_uz", "working_hours_ru",
  "telegram_url", "instagram_url", "youtube_url", "facebook_url",
  "default_seo_title_uz", "default_seo_title_ru",
  "default_seo_description_uz", "default_seo_description_ru",
  "logo", "favicon", "default_og_image",
  "hero_enabled", "hero_video_url", "hero_poster",
  "hero_title_uz", "hero_title_ru",
  "hero_subtitle_uz", "hero_subtitle_ru",
  "hero_cta_label_uz", "hero_cta_label_ru",
  "footer_tagline_uz", "footer_tagline_ru",
  "copyright_uz", "copyright_ru",
  "marquee_enabled", "marquee_speed",
] as const;

const RELATIONS = ["logo", "favicon", "default_og_image", "hero_poster"] as const;
const BOOLEANS = ["hero_enabled", "marquee_enabled"] as const;

export default function SettingsPage() {
  const { can } = useAuth();
  const [values, setValues] = useState<Record<string, unknown> | null>(null);
  const [updatedBy, setUpdatedBy] = useState<string>("");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const row = (await adminApi.siteSettings.get(signal)) as unknown as SiteSettings;
      setValues(row as unknown as Record<string, unknown>);
      setUpdatedBy(row.updated_by_name ?? "");
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setMessage(errorMessage(cause));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      await load(controller.signal);
    })();
    return () => controller.abort();
  }, [load]);

  const set = (name: string, value: unknown) =>
    setValues((v) => ({ ...(v ?? {}), [name]: value }));

  const save = async () => {
    setSaving(true);
    setErrors({});
    setMessage(null);
    setNotice(null);
    try {
      const body: Record<string, unknown> = {};
      for (const key of WRITABLE) {
        const raw = values?.[key];
        if (RELATIONS.includes(key as (typeof RELATIONS)[number])) {
          body[key] =
            raw && typeof raw === "object" && "id" in raw
              ? (raw as { id: string }).id
              : (raw ?? null);
        } else if (BOOLEANS.includes(key as (typeof BOOLEANS)[number])) {
          body[key] = Boolean(raw);
        } else {
          body[key] = raw ?? "";
        }
      }
      await adminApi.siteSettings.update(body);
      setNotice("Saqlandi.");
      await load();
    } catch (cause) {
      setMessage(errorMessage(cause));
      if (cause instanceof ApiError) {
        setErrors(Object.fromEntries(Object.entries(cause.fields).map(([k, v]) => [k, v[0]])));
      }
    } finally {
      setSaving(false);
    }
  };

  const canEdit = can("can_edit_settings");

  return (
    <>
      <PageHeader
        title="Sayt sozlamalari"
        description={
          updatedBy
            ? `Oxirgi o'zgartirgan: ${updatedBy}.`
            : "Aloqa ma'lumotlari, brend fayllari va sayt bo'ylab ishlatiladigan matnlar."
        }
        actions={
          canEdit && (
            <button
              type="button"
              disabled={saving || !values}
              onClick={() => void save()}
              className="a-btn a-btn-primary a-btn-sm"
            >
              {saving ? "Saqlanmoqda…" : "Saqlash"}
            </button>
          )
        }
      />

      {message && <p className="a-error mb-3">{message}</p>}
      {notice && <p className="a-hint mb-3 text-[#0a7d3f]">{notice}</p>}
      {!canEdit && (
        <p className="a-hint mb-3">Sizda sozlamalarni o&apos;zgartirish huquqi yo&apos;q.</p>
      )}

      {values === null ? (
        !message && <p className="a-hint">Yuklanmoqda…</p>
      ) : (
        <>
          <Section title="Aloqa" description="Sayt bo'ylab ishlatiladigan telefon, pochta va manzil.">
            <TextField
              name="company_name"
              label="Kompaniya nomi"
              values={values}
              errors={errors}
              onChange={set}
            />
            <Row>
              <TextField
                name="phone_primary"
                label="Asosiy telefon"
                values={values}
                errors={errors}
                onChange={set}
                placeholder="+998 90 123 45 67"
              />
              <TextField
                name="phone_secondary"
                label="Qo'shimcha telefon"
                values={values}
                errors={errors}
                onChange={set}
              />
            </Row>
            <TextField name="email" label="E-pochta" values={values} errors={errors} onChange={set} />
            <LocalizedField base="address" label="Manzil" values={values} errors={errors} onChange={set} />
            <LocalizedField
              base="working_hours"
              label="Ish vaqti"
              values={values}
              errors={errors}
              onChange={set}
            />
          </Section>

          <Section title="Ijtimoiy tarmoqlar" defaultOpen={false}>
            <Row>
              <TextField name="telegram_url" label="Telegram" values={values} errors={errors} onChange={set} />
              <TextField name="instagram_url" label="Instagram" values={values} errors={errors} onChange={set} />
            </Row>
            <Row>
              <TextField name="youtube_url" label="YouTube" values={values} errors={errors} onChange={set} />
              <TextField name="facebook_url" label="Facebook" values={values} errors={errors} onChange={set} />
            </Row>
          </Section>

          <Section title="Brend fayllari" defaultOpen={false}>
            <ImageField name="logo" label="Logotip" values={values} errors={errors} onChange={set} />
            <ImageField name="favicon" label="Favicon" values={values} errors={errors} onChange={set} />
            <ImageField
              name="default_og_image"
              label="Standart ulashish rasmi"
              values={values}
              errors={errors}
              onChange={set}
              hint="Sahifaning o'z rasmi bo'lmasa ishlatiladi."
            />
          </Section>

          <Section
            title="Hero"
            description="Bosh sahifadagi birinchi ekran. Animatsiya va qurilma qoidalari frontendda qoladi."
            defaultOpen={false}
          >
            <CheckboxField name="hero_enabled" label="Yoqilgan" values={values} onChange={set} />
            <TextField
              name="hero_video_url"
              label="Video havolasi"
              values={values}
              errors={errors}
              onChange={set}
            />
            <ImageField
              name="hero_poster"
              label="Poster"
              values={values}
              errors={errors}
              onChange={set}
              hint="Video yuklanguncha ko'rinadi."
            />
            <LocalizedField base="hero_title" label="Sarlavha" values={values} errors={errors} onChange={set} />
            <LocalizedField
              base="hero_subtitle"
              label="Ost sarlavha"
              values={values}
              errors={errors}
              onChange={set}
            />
            <LocalizedField
              base="hero_cta_label"
              label="Tugma yozuvi"
              values={values}
              errors={errors}
              onChange={set}
            />
          </Section>

          <Section title="Standart SEO" description="Sahifaning o'z SEO'si bo'lmaganda ishlatiladi." defaultOpen={false}>
            <LocalizedField
              base="default_seo_title"
              label="Sarlavha"
              values={values}
              errors={errors}
              onChange={set}
            />
            <LocalizedField
              base="default_seo_description"
              label="Tavsif"
              as="textarea"
              rows={2}
              values={values}
              errors={errors}
              onChange={set}
            />
          </Section>

          <Section title="Footer va hamkorlar lentasi" defaultOpen={false}>
            <LocalizedField
              base="footer_tagline"
              label="Footer matni"
              values={values}
              errors={errors}
              onChange={set}
            />
            <LocalizedField
              base="copyright"
              label="Mualliflik huquqi"
              values={values}
              errors={errors}
              onChange={set}
            />
            <CheckboxField
              name="marquee_enabled"
              label="Hamkorlar lentasi ko'rsatilsin"
              values={values}
              onChange={set}
            />
            <SelectField
              name="marquee_speed"
              label="Lenta tezligi"
              options={MARQUEE_SPEEDS}
              values={values}
              errors={errors}
              onChange={set}
            />
          </Section>

          {canEdit && (
            <div className="flex justify-end pb-8">
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="a-btn a-btn-primary a-btn-sm"
              >
                {saving ? "Saqlanmoqda…" : "Saqlash"}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
