import { ImageResponse } from "next/og";
import { getDictionary, isLocale, defaultLocale } from "@/content";
import { company } from "@/content/company";
import { getSettings } from "@/lib/public/queries";
import { toContact } from "@/lib/public/view";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Clean Master";

/**
 * Share card, generated from the same design language as the site: ink field,
 * hairline rail, the brand sphere clipped at the right edge.
 *
 * The company name and the phone number are read from Django like everywhere
 * else — a share card is the one surface where a stale phone number is most
 * expensive, because it is what gets forwarded.
 */
export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : defaultLocale;
  const t = getDictionary(locale);
  const contact = toContact(await getSettings(locale));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#08111F",
          padding: "72px 80px",
          position: "relative",
        }}
      >
        {/* Brand sphere, clipped by the frame */}
        <div
          style={{
            position: "absolute",
            right: -190,
            top: 120,
            width: 620,
            height: 620,
            borderRadius: 9999,
            background:
              "radial-gradient(circle at 34% 28%, #4FA5FF 0%, #087AF5 40%, #00499F 100%)",
            opacity: 0.95,
            display: "flex",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9999,
              background: "#087AF5",
              display: "flex",
            }}
          />
          <div style={{ color: "#fff", fontSize: 30, fontWeight: 600, letterSpacing: -1 }}>
            {contact.companyName}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 680 }}>
          <div
            style={{
              color: "rgba(255,255,255,0.55)",
              fontSize: 21,
              letterSpacing: 3,
              textTransform: "uppercase",
              display: "flex",
            }}
          >
            {t.hero.eyebrow}
          </div>
          <div
            style={{
              marginTop: 26,
              color: "#fff",
              fontSize: 68,
              lineHeight: 1.04,
              letterSpacing: -2.6,
              fontWeight: 500,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span>{t.hero.headline[0]}</span>
            <span style={{ color: "#4FA5FF" }}>{t.hero.headline[1]}</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.18)",
            paddingTop: 24,
            color: "rgba(255,255,255,0.7)",
            fontSize: 22,
          }}
        >
          <span>{company.address.city}</span>
          <span>{contact.phone?.display ?? ""}</span>
        </div>
      </div>
    ),
    size,
  );
}
