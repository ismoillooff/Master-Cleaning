import { company } from "@/content/company";
import type { ContactView, ServiceCardView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * JSON-LD for the corporate site.
 *
 * LocalBusiness (not plain Organization) because the search intent is
 * geographic — "cleaning Tashkent", "ofis tozalash" — and it is what surfaces
 * the phone number, hours and service area in results.
 *
 * ── THE FACTS COME FROM THE SAME PLACE THE PAGE DOES ─────────────────────
 * Telephone, e-mail, address and the service catalogue are the admin's,
 * passed in as props. Structured data that disagrees with the visible page is
 * worse than none: Google treats the mismatch as a quality signal, and the
 * number a searcher dials would be the one nobody updated.
 *
 * The administrative envelope — locality, region, postcode, coordinates,
 * founding year — stays in `company.ts`. Django has no field for any of it
 * and it does not change when an editor publishes.
 */
export function StructuredData({
  t,
  locale,
  contact,
  services,
}: {
  t: Dictionary;
  locale: Locale;
  contact: ContactView;
  services: ServiceCardView[];
}) {
  const url = `${company.siteUrl}/${locale}`;

  const graph = [
    {
      "@type": "ProfessionalService",
      "@id": `${company.siteUrl}/#business`,
      name: contact.companyName,
      description: t.meta.description,
      url,
      telephone: contact.phone?.display,
      email: contact.email?.display,
      foundingDate: String(company.foundedYear),
      priceRange: "$$",
      address: {
        "@type": "PostalAddress",
        streetAddress: contact.address,
        addressLocality: company.address.city,
        addressRegion: company.address.region,
        postalCode: company.address.postalCode,
        addressCountry: company.address.country,
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: company.geo.latitude,
        longitude: company.geo.longitude,
      },
      openingHoursSpecification: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
        opens: "00:00",
        closes: "23:59",
      },
      areaServed: {
        "@type": "AdministrativeArea",
        name: company.address.region,
      },
      sameAs: contact.social.map((item) => item.href),
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: t.services.label,
        itemListElement: services.map((service, i) => ({
          "@type": "Offer",
          position: i + 1,
          itemOffered: {
            "@type": "Service",
            name: service.title,
            description: service.summary,
            url: `${url}/xizmatlar/${service.slug}`,
          },
        })),
      },
    },
    {
      "@type": "WebSite",
      "@id": `${company.siteUrl}/#website`,
      url: company.siteUrl,
      name: contact.companyName,
      inLanguage: locale === "ru" ? "ru-RU" : "uz-UZ",
      publisher: { "@id": `${company.siteUrl}/#business` },
    },
  ];

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
      }}
    />
  );
}
