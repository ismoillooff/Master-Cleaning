"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  CheckboxField,
  SelectField,
  StatusPill,
  SubmitButton,
  TextField,
  UnsavedGuard,
} from "@/components/admin/ui";
import {
  CONTENT_STATUSES,
  MARQUEE_ROWS,
  MARQUEE_ROW_LABELS,
  STATUS_LABELS,
  type ActionState,
} from "@/components/admin/enums";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { adminApi } from "@/lib/api/admin";
import { ApiError, errorMessage } from "@/lib/api/client";

export type PartnerValues = {
  id?: string;
  nameUz: string;
  website: string;
  shortUz: string;
  categoryUz: string;
  logoId: string | null;
  logoUrl: string | null;
  logoWidth: number | null;
  logoHeight: number | null;
  logoScale: number | null;
  logoMaxWidth: string | null;
  logoMaxHeight: string | null;
  monochrome: boolean;
  row: string;
  featured: boolean;
  order: number;
  status: string;
};

/**
 * Partner editor.
 *
 * The panel on the right is the point: it renders the logo inside the SAME
 * tile geometry the public marquee uses, so an editor sees what the strip will
 * look like before publishing rather than after (§14). The fit rule is the one
 * from the public component — derived from the mark's own proportions — so the
 * preview is not an approximation of the site, it is the site's arithmetic.
 */
/**
 * ── SUBMITS TO DJANGO ────────────────────────────────────────────────────
 * The two `useActionState` hooks are gone: the session cookie belongs to the
 * API's origin, so a Next server action cannot authenticate against it. The
 * markup, the live preview and the fit arithmetic are untouched — only where
 * the bytes go changed.
 *
 * Field names are the panel's own (`nameUz`, `shortUz`, …) and are mapped to
 * the serializer's here, in one place, rather than renaming every input and
 * losing the diff.
 */
/** Serializer field -> the input that carries it, so a backend error lands
 *  under the right label instead of in the banner. */
const FIELD_BY_API: Record<string, string> = {
  name: "nameUz",
  description_uz: "shortUz",
  category_uz: "categoryUz",
  logo_scale: "logoScale",
  logo_max_width: "logoMaxWidth",
  logo_max_height: "logoMaxHeight",
};

export function PartnerForm({ values }: { values: PartnerValues }) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>({});
  const [saving, setSaving] = useState(false);
  const [logo, setLogo] = useState({
    id: values.logoId,
    url: values.logoUrl,
    width: values.logoWidth,
    height: values.logoHeight,
  });
  const [scale, setScale] = useState(values.logoScale ?? 1);
  const [mono, setMono] = useState(values.monochrome);

  const errors = state.errors ?? {};

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();

    const body = {
      name: text("nameUz"),
      website: text("website"),
      description_uz: text("shortUz"),
      category_uz: text("categoryUz"),
      row: text("row"),
      order: Number(text("order") || 0),
      status: text("status"),
      featured: data.get("featured") === "on",
      monochrome: data.get("monochrome") === "on",
      logo: logo.id,
      logo_scale: Number(text("logoScale") || 1),
      logo_max_width: text("logoMaxWidth"),
      logo_max_height: text("logoMaxHeight"),
    };

    setSaving(true);
    setState({});
    try {
      const saved = values.id
        ? await adminApi.partners.update(values.id, body)
        : await adminApi.partners.create(body);
      setState({ ok: true, message: "Hamkor saqlandi." });
      // A newly created partner has an id now; staying on /new would create a
      // second one on the next save.
      if (!values.id) {
        const id = (saved as { id?: string })?.id;
        if (id) router.replace(`/admin/partners/${id}`);
      }
      router.refresh();
    } catch (cause) {
      // Django's per-field messages land under the inputs they belong to;
      // anything without a field becomes the banner.
      setState({
        ok: false,
        message: errorMessage(cause),
        errors:
          cause instanceof ApiError
            ? Object.fromEntries(
                Object.entries(cause.fields).map(([key, list]) => [
                  FIELD_BY_API[key] ?? key,
                  list[0],
                ]),
              )
            : undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form id="partner-form" onSubmit={onSubmit} className="space-y-5">
        <UnsavedGuard formId="partner-form" />
        {values.id && <input type="hidden" name="id" value={values.id} />}
        <input type="hidden" name="logoId" value={logo.id ?? ""} />
        <input type="hidden" name="logoScale" value={scale} />

        {state.message && (
          <p
            role="status"
            aria-live="polite"
            className={`rounded-[8px] px-3.5 py-2.5 text-[13px] ${
              state.ok
                ? "border border-[color-mix(in_srgb,var(--color-signal)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-signal)_9%,transparent)] text-[#0a7d3f]"
                : "border border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_7%,transparent)] text-[var(--color-danger)]"
            }`}
          >
            {state.message}
          </p>
        )}

        <section className="a-card a-card-pad space-y-4">
          <h2 className="a-h2">Asosiy</h2>

          <TextField
            label="Nomi"
            name="nameUz"
            required
            defaultValue={values.nameUz}
            error={errors.nameUz}
            placeholder="Masalan: Nordvel Business Center"
            hint="Hamkor o'z nomini qanday yozsa, shundayligicha."
          />

          <TextField
            label="Veb-sayt"
            name="website"
            type="url"
            defaultValue={values.website}
            error={errors.website}
            placeholder="https://…"
            hint="Bo'sh qoldirilsa, logotip bosiladigan havolaga aylanmaydi."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Toifa"
              name="categoryUz"
              defaultValue={values.categoryUz}
              error={errors.categoryUz}
              placeholder="Biznes markazi"
              hint="Hover paytida nomi ustida ko'rinadi."
            />
            <TextField
              label="Qisqa izoh"
              name="shortUz"
              defaultValue={values.shortUz}
              error={errors.shortUz}
              placeholder="Kunlik va general cleaning"
              hint="Bir qator. Tasdiqlanmagan da'vo yozmang."
            />
          </div>
        </section>

        <section className="a-card a-card-pad space-y-4">
          <h2 className="a-h2">Lentadagi o&apos;rni</h2>

          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              label="Qator"
              name="row"
              defaultValue={values.row}
              options={MARQUEE_ROWS.map((row) => ({
                value: row,
                label: MARQUEE_ROW_LABELS[row],
              }))}
              hint="Avtomatik — ro'yxat teng ikkiga bo'linadi."
            />
            <TextField
              label="Tartib"
              name="order"
              type="number"
              min={0}
              defaultValue={values.order}
              hint="Kichik raqam oldinroq."
            />
            <SelectField
              label="Holat"
              name="status"
              defaultValue={values.status}
              options={CONTENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
            />
          </div>

          <CheckboxField
            label="Tanlangan hamkor"
            name="featured"
            defaultChecked={values.featured}
            hint="Kelajakda alohida bo'limlarda ishlatiladi."
          />
        </section>

        <section className="a-card a-card-pad space-y-4">
          <h2 className="a-h2">Logotipni moslash</h2>
          <p className="a-hint !mt-0">
            Avval faylni to&apos;g&apos;rilashga harakat qiling — atrofidagi
            bo&apos;sh joyni qirqing. Quyidagilar fayl tuzatib bo&apos;lmaydigan
            holat uchun.
          </p>

          <div>
            <label className="a-label" htmlFor="logoScale-range">
              Kattalik: <span className="a-num">{scale.toFixed(2)}×</span>
            </label>
            <input
              id="logoScale-range"
              type="range"
              min={0.7}
              max={1.4}
              step={0.01}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="w-full accent-[var(--color-blue)]"
            />
            <p className="a-hint">
              0.85–1.15 oralig&apos;idan chiqmaslikka harakat qiling — aks holda
              bitta logotip qo&apos;shnilaridan ajralib turadi.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Maksimal kenglik"
              name="logoMaxWidth"
              defaultValue={values.logoMaxWidth ?? ""}
              error={errors.logoMaxWidth}
              placeholder="80%"
              hint="Bo'sh qoldiring — proporsiyaga qarab avtomatik tanlanadi."
            />
            <TextField
              label="Maksimal balandlik"
              name="logoMaxHeight"
              defaultValue={values.logoMaxHeight ?? ""}
              error={errors.logoMaxHeight}
              placeholder="50%"
            />
          </div>

          <CheckboxField
            label="Kulrangga aylantirish"
            name="monochrome"
            defaultChecked={values.monochrome}
            hint="Faqat juda yorqin logotip qatorni buzayotgan bo'lsa."
          />
          {/* Mirrors the checkbox into the preview without a controlled input. */}
          <input type="hidden" value={String(mono)} readOnly />
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton>{values.id ? "Saqlash" : "Yaratish"}</SubmitButton>
          <Link href="/admin/partners" className="a-btn a-btn-ghost">
            Bekor qilish
          </Link>
        </div>
      </form>

      <aside className="space-y-4 lg:sticky lg:top-[calc(var(--a-topbar)+20px)] lg:self-start">
        {/*
          The shared picker, not a logo-only uploader.

          The panel this replaced could upload but not CHOOSE — so a logo
          already in the library had to be uploaded a second time, and the
          library filled with duplicates of the same mark. The picker does
          both, and it is the same component the video posters, before/after
          pairs and service images will use.
        */}
        <div className="a-card a-card-pad">
          <MediaPicker
            label="Logotip"
            value={logo.id}
            allowedTypes={["logo", "image"]}
            uploadAs="logo"
            hint="SVG afzal. Aks holda shaffof PNG yoki WebP."
            onChange={(asset) =>
              setLogo({
                id: asset?.id ?? null,
                url: asset?.url ?? null,
                width: asset?.width ?? null,
                height: asset?.height ?? null,
              })
            }
          />
          {errors.logoId && <p className="a-error mt-2">{errors.logoId}</p>}
        </div>

        <TilePreview
          url={logo.url}
          width={logo.width}
          height={logo.height}
          scale={scale}
          mono={mono}
          maxWidth={values.logoMaxWidth}
          maxHeight={values.logoMaxHeight}
        />

        <div className="a-card a-card-pad">
          <p className="a-label !mb-2">Joriy holat</p>
          <StatusPill status={values.status} />
          <p className="a-hint">
            Nashr qilingandan keyin bosh sahifa avtomatik yangilanadi.
          </p>
        </div>

        {/* Kept out of the main form: a nested <form> is invalid HTML and the
            upload has to post separately anyway. */}
        <CheckboxMirror value={mono} onChange={setMono} />
      </aside>
    </div>
  );
}

/** Keeps the preview in step with the greyscale checkbox in the form. */
function CheckboxMirror({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[var(--a-muted)]">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 accent-[var(--color-blue)]"
      />
      Ko&apos;rinishda kulrang holatini sinash
    </label>
  );
}


/**
 * The public marquee's tile, rendered here.
 *
 * The fit table is copied from Partners.tsx deliberately rather than imported:
 * that file is a client component in the public bundle, and importing it would
 * drag the marquee's animation code into the admin. The five rows are stable
 * design constants, and a comment in both places says they travel together.
 */
const FIT: Array<{ max: number; w: string; h: string }> = [
  { max: 0.85, w: "60%", h: "92%" },
  { max: 1.7, w: "62%", h: "76%" },
  { max: 3.2, w: "70%", h: "48%" },
  { max: 6, w: "78%", h: "40%" },
  { max: Infinity, w: "88%", h: "34%" },
];

function TilePreview({
  url,
  width,
  height,
  scale,
  mono,
  maxWidth,
  maxHeight,
}: {
  url: string | null;
  width: number | null;
  height: number | null;
  scale: number;
  mono: boolean;
  maxWidth: string | null;
  maxHeight: string | null;
}) {
  const ratio = width && height ? width / height : 1;
  const fit = FIT.find((f) => ratio <= f.max) ?? FIT[FIT.length - 1];

  return (
    <div className="a-card a-card-pad">
      <p className="a-label">Lentada qanday ko&apos;rinadi</p>

      <div className="rounded-[8px] bg-[#f5f7fa] p-4">
        <div
          className="mx-auto flex items-center justify-center rounded-[12px] border border-[rgba(10,20,40,0.05)] bg-white shadow-[0_1px_2px_rgba(8,17,31,0.025)]"
          style={{ width: 187, height: 57, padding: 9 }}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt=""
              style={{
                maxWidth: maxWidth || fit.w,
                maxHeight: maxHeight || fit.h,
                width: "auto",
                height: "auto",
                objectFit: "contain",
                opacity: mono ? 0.6 : 0.88,
                filter: mono ? "grayscale(1)" : "saturate(0.88)",
                transform: `scale(${scale})`,
              }}
            />
          ) : (
            <span className="text-[10px] text-[var(--a-faint)]">logotip yo&apos;q</span>
          )}
        </div>
      </div>

      <p className="a-hint">
        Aniq o&apos;lcham: 187×57 px (1440 ekranda). Avtomatik moslash:{" "}
        <span className="a-num">
          {maxWidth || fit.w} × {maxHeight || fit.h}
        </span>
      </p>
    </div>
  );
}
