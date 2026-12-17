/**
 * Exports the frontend's authored content to JSON for the Django backend.
 *
 * ── WHY THIS EXISTS ─────────────────────────────────────────────────────────
 * §123 makes content migration the precondition for switching the site onto
 * the backend: the public page must look identical the moment it starts
 * reading from the API instead of from these dictionaries. Retyping ~700 lines
 * of bilingual copy into a Python fixture would guarantee it does not — a
 * dropped sentence here, a different dash there.
 *
 * So the copy is exported from the single source it already has. The output is
 * committed, which means the backend's seed command needs no Node at all; this
 * script is only re-run when the frontend copy changes.
 *
 *   npx tsx scripts/export-seed-content.mjs
 *
 * Writes: Backend/apps/core/management/commands/data/cleanmaster_seed.json
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { uz } from "../src/content/uz.ts";
import { ru } from "../src/content/ru.ts";
import { company } from "../src/content/company.ts";
import { SERVICES } from "../src/content/services.ts";
import { activePartners } from "../src/content/partners.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
// Front/scripts -> Front -> repository root, which is where Backend/ lives.
const root = path.resolve(here, "..", "..");
const target = path.join(
  root,
  "Backend/apps/core/management/commands/data/cleanmaster_seed.json",
);

/** uz + ru for one field, as the backend's `<field>_uz` / `<field>_ru` pair. */
const pair = (uzValue, ruValue) => ({ uz: uzValue ?? "", ru: ruValue ?? "" });

const payload = {
  // Regenerate with: npx tsx scripts/export-seed-content.mjs
  _generated_from: "src/content/{uz,ru,company,services,partners}.ts",

  company: {
    name: company.name,
    phone_primary: company.phone.display,
    phone_secondary: company.phoneSecondary.display,
    email: company.email.display,
    telegram_url: company.social.telegram,
    instagram_url: company.social.instagram,
    site_url: company.siteUrl,
    working_hours: pair(company.hours, company.hours),
    address: pair(uz.footer.addressLine, ru.footer.addressLine),
    default_seo_title: pair(uz.meta.title, ru.meta.title),
    default_seo_description: pair(uz.meta.description, ru.meta.description),
    footer_tagline: pair(uz.footer.tagline, ru.footer.tagline),
    copyright: pair(uz.footer.rights, ru.footer.rights),
    hero_title: pair(uz.hero.headline.join(" "), ru.hero.headline.join(" ")),
    hero_subtitle: pair(uz.hero.subtitle, ru.hero.subtitle),
    hero_cta_label: pair(uz.hero.ctaPrimary, ru.hero.ctaPrimary),
  },

  services: SERVICES.map((meta, index) => {
    const u = uz.servicesPage.services[meta.key];
    const r = ru.servicesPage.services[meta.key];
    return {
      code_key: meta.key,
      slug: meta.slug,
      number: meta.number,
      layout: meta.layout,
      order: index,
      title: pair(u.title, r?.title),
      short_title: pair(u.short, r?.short),
      summary: pair(u.summary, r?.summary),
      description: pair(u.description, r?.description),
      inclusions: (u.inclusions ?? []).map((title, i) => ({
        order: i,
        title: pair(title, r?.inclusions?.[i]),
      })),
      object_types: u.objectTypes ?? [],
    };
  }),

  object_types: (uz.servicesPage.objectTypes.items ?? []).map((title, i) => ({
    order: i,
    title: pair(title, ru.servicesPage.objectTypes.items?.[i]),
  })),

  stats: (uz.trust.stats ?? []).map((stat, i) => ({
    order: i,
    value: pair(stat.display, ru.trust.stats?.[i]?.display),
    label: pair(stat.label, ru.trust.stats?.[i]?.label),
    count_to: stat.countUp ?? null,
    suffix: stat.suffix ?? "",
  })),

  process_steps: (uz.process.steps ?? []).map((step, i) => ({
    order: i,
    number: step.num ?? "",
    title: pair(step.title, ru.process.steps?.[i]?.title),
    description: pair(step.desc, ru.process.steps?.[i]?.desc),
  })),

  faqs: (uz.servicesPage.faq.items ?? []).map((item, i) => ({
    order: i,
    question: pair(item.q, ru.servicesPage.faq.items?.[i]?.q),
    answer: pair(item.a, ru.servicesPage.faq.items?.[i]?.a),
  })),

  navigation: (uz.nav.links ?? []).map((link, i) => ({
    area: "header",
    order: i,
    url: link.href,
    label: pair(link.label, ru.nav.links?.[i]?.label),
  })),

  seo_entries: [
    {
      path: "/",
      title: pair(uz.meta.title, ru.meta.title),
      description: pair(uz.meta.description, ru.meta.description),
    },
    {
      path: "/xizmatlar",
      title: pair(uz.servicesPage.meta.title, ru.servicesPage.meta.title),
      description: pair(
        uz.servicesPage.meta.description,
        ru.servicesPage.meta.description,
      ),
    },
  ],

  // Logos are NOT exported as files here — the seed command imports them from
  // /public through the media pipeline so a migrated asset is indistinguishable
  // from an uploaded one.
  partners: activePartners().map((partner, i) => ({
    order: i,
    name: partner.name,
    logo_path: partner.logo,
    website: partner.website ?? "",
    monochrome: partner.monochrome ?? false,
    description: pair(partner.shortDescription?.uz, partner.shortDescription?.ru),
    category: pair(partner.category?.uz, partner.category?.ru),
  })),
};

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

const counts = Object.entries(payload)
  .filter(([, value]) => Array.isArray(value))
  .map(([key, value]) => `${key}: ${value.length}`)
  .join(", ");

console.log(`Yozildi: ${path.relative(root, target)}`);
console.log(counts);
