import { company } from "@/content/company";
import type { FaqView, ServiceView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * JSON-LD for the services page.
 *
 * Three things a search engine can use and the homepage graph cannot provide:
 *
 *  · a `Service` node per offering, each pointing back at the business — this
 *    is what lets "fasad yuvish Toshkent" resolve to a service rather than to
 *    a company that happens to mention it
 *  · `FAQPage`, built from the same answers the reader sees. It is generated
 *    from the same Django rows the page renders rather than restated, so the
 *    markup can never drift from the page and claim something it does not say
 *  · a breadcrumb, because this is the first page on the site that is not the
 *    root and a two-level trail is what search results render
 *
 * No `AggregateRating`, no `Review`, no `award`: there is no review data, and
 * marking up ratings that do not exist is both a policy violation and a lie
 * told at scale.
 */
export function ServicesJsonLd({
  t,
  locale,
  companyName,
  services,
  faqs,
}: {
  t: Dictionary;
  locale: Locale;
  companyName: string;
  services: ServiceView[];
  faqs: FaqView[];
}) {
  const base = `${company.siteUrl}/${locale}`;
  const url = `${base}/xizmatlar`;
  const businessId = `${company.siteUrl}/#business`;

  const graph = [
    {
      "@type": "CollectionPage",
      "@id": `${url}#page`,
      url,
      name: `${t.servicesPage.meta.title} — ${companyName}`,
      description: t.servicesPage.meta.description,
      inLanguage: locale === "ru" ? "ru-RU" : "uz-UZ",
      isPartOf: { "@id": `${company.siteUrl}/#website` },
      about: { "@id": businessId },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: companyName, item: base },
        {
          "@type": "ListItem",
          position: 2,
          name: t.servicesPage.hero.eyebrow,
          item: url,
        },
      ],
    },
    ...services.map((service) => ({
      "@type": "Service",
      "@id": `${url}#${service.slug}`,
      name: service.title,
      description: service.description || service.summary,
      serviceType: service.short,
      provider: { "@id": businessId },
      areaServed: {
        "@type": "AdministrativeArea",
        name: company.address.region,
      },
      // Only emitted when the service actually lists inclusions —
      // outsourcing describes staffing, not a checklist of surfaces.
      ...(service.inclusions.length
        ? {
            hasOfferCatalog: {
              "@type": "OfferCatalog",
              name: service.title,
              itemListElement: service.inclusions.map((item, i) => ({
                "@type": "Offer",
                position: i + 1,
                itemOffered: { "@type": "Service", name: item },
              })),
            },
          }
        : {}),
    })),
    // Omitted entirely when there are no published questions: an empty
    // FAQPage node is a structured-data error, not a smaller answer.
    ...(faqs.length
      ? [
          {
            "@type": "FAQPage",
            "@id": `${url}#faq`,
            mainEntity: faqs.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          },
        ]
      : []),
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
