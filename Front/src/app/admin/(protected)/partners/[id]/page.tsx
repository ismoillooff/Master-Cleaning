"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import { adminApi } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import { PartnerForm, type PartnerValues } from "../PartnerForm";
import { archivePartner } from "../partner-actions";

/**
 * Create and edit share one route: `new` is the create case.
 *
 * One form, one validation path, one place to change when a field is added —
 * a separate "new" page is how the two drift until only one of them handles
 * the field somebody added last month.
 *
 * ── DJANGO ───────────────────────────────────────────────────────────────
 * The row is fetched from `GET /api/v1/admin/partners/{id}/` and mapped into
 * the shape the form already speaks. The mapping is deliberate rather than
 * renaming the form's inputs: the panel's field names appear in labels,
 * errors and the preview, and renaming them to match a serializer would churn
 * the whole component for no reader's benefit.
 */

/** The admin serializer's detail shape — `apps/partners/serializers.py`. */
type AdminPartnerDetail = {
  id: string;
  name: string;
  website: string;
  description_uz: string;
  category_uz: string;
  logo: string | null;
  logo_detail: { url: string; width: number | null; height: number | null } | null;
  logo_scale: number | null;
  logo_max_width: string | null;
  logo_max_height: string | null;
  monochrome: boolean;
  row: string;
  featured: boolean;
  order: number;
  status: string;
};

const EMPTY: PartnerValues = {
  nameUz: "",
  website: "",
  shortUz: "",
  categoryUz: "",
  logoId: null,
  logoUrl: null,
  logoWidth: null,
  logoHeight: null,
  logoScale: null,
  logoMaxWidth: null,
  logoMaxHeight: null,
  monochrome: false,
  row: "auto",
  featured: false,
  order: 0,
  status: "draft",
};

export default function PartnerEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { atLeast } = useAuth();
  const id = params?.id ?? "new";
  const isNew = id === "new";

  const [values, setValues] = useState<PartnerValues | null>(isNew ? EMPTY : null);
  const [title, setTitle] = useState(isNew ? "Yangi hamkor" : "");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (isNew) return;
      try {
        setError(null);
        const p = (await adminApi.partners.get(id, signal)) as unknown as AdminPartnerDetail;
        setTitle(p.name);
        setValues({
          id: p.id,
          nameUz: p.name,
          website: p.website ?? "",
          shortUz: p.description_uz ?? "",
          categoryUz: p.category_uz ?? "",
          logoId: p.logo,
          logoUrl: p.logo_detail?.url ?? null,
          logoWidth: p.logo_detail?.width ?? null,
          logoHeight: p.logo_detail?.height ?? null,
          logoScale: p.logo_scale,
          logoMaxWidth: p.logo_max_width,
          logoMaxHeight: p.logo_max_height,
          monochrome: p.monochrome,
          row: p.row,
          featured: p.featured,
          order: p.order,
          status: p.status,
        });
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(errorMessage(cause));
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

  const archive = async () => {
    if (isNew) return;
    try {
      await archivePartner(id);
      router.push("/admin/partners");
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return (
    <>
      <PageHeader
        title={title || "Hamkor"}
        description={
          isNew
            ? "Logotip yuklaguningizcha hamkor qoralama holatida qoladi."
            : "O'zgarishlar saqlangandan keyin bosh sahifa avtomatik yangilanadi."
        }
        actions={
          <>
            <Link href="/admin/partners" className="a-btn a-btn-ghost a-btn-sm">
              ← Ro&apos;yxat
            </Link>
            {/* Drawn for admins only. Django refuses it for anyone else
                regardless, which is what actually enforces it. */}
            {!isNew && atLeast("admin") && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `"${title}" saytdan olib tashlanadi. Yozuv arxivda qoladi va keyin tiklash mumkin — logotip fayli o'chirilmaydi.`,
                    )
                  ) {
                    void archive();
                  }
                }}
                className="a-btn a-btn-secondary a-btn-sm"
              >
                Arxivlash
              </button>
            )}
          </>
        }
      />

      {error && (
        <div className="a-card a-card-pad mb-4">
          <p className="text-[13.5px] text-[var(--color-danger)]">{error}</p>
        </div>
      )}

      {values ? <PartnerForm values={values} /> : !error ? <p className="a-hint">Yuklanmoqda…</p> : null}
    </>
  );
}
