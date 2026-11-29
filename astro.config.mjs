// @ts-check
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const termsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "src/content/terms");
/** @type {Map<string, string>} */
const termReviewed = new Map();
for (const name of readdirSync(termsDir)) {
  if (!name.endsWith(".json")) continue;
  const data = JSON.parse(readFileSync(path.join(termsDir, name), "utf8"));
  if (data.slug && data.reviewed) termReviewed.set(data.slug, data.reviewed);
}

/** @param {string} url */
function termLastmod(url) {
  try {
    const pathname = new URL(url).pathname;
    const match = pathname.match(/^(?:\/es)?\/terms\/([^/]+)\/?$/);
    if (!match) return undefined;
    const reviewed = termReviewed.get(match[1]);
    if (!reviewed) return undefined;
    return new Date(`${reviewed}T00:00:00.000Z`);
  } catch {
    return undefined;
  }
}

const PRODUCTION_SITE = "https://mortgagecomplianceglossary.com";
const isBuild = process.argv.includes("build");
const site = process.env.SITE_URL || (isBuild ? PRODUCTION_SITE : "http://127.0.0.1:4327");
if (isBuild && !process.env.SITE_URL) {
  console.warn(
    `\n[glossary] SITE_URL is not set; using ${PRODUCTION_SITE} for canonicals, the sitemap, and 'Cite this entry'.\n`,
  );
}
if (isBuild && /127\.0\.0\.1|localhost/.test(site)) {
  console.warn(
    `\n[glossary] Building with a local origin (${site}). Canonicals and the sitemap will not be production-ready.\n`,
  );
}

export default defineConfig({
  site,
  trailingSlash: "never",
  integrations: [
    sitemap({
      filter: (page) => !page.includes("search-index") && !page.endsWith(".json"),
      i18n: {
        defaultLocale: "en",
        locales: { en: "en", es: "es" },
      },
      serialize(item) {
        const links = item.links ?? [];
        const english = links.find((link) => link.lang === "en")?.url ?? item.url.replace(/\/es(?=\/|$)/, "") ;
        if (english && !links.some((link) => link.lang === "x-default")) {
          item.links = [...links, { url: english, lang: "x-default" }];
        }
        const lastmod = termLastmod(item.url);
        if (lastmod) item.lastmod = lastmod;
        return item;
      },
    }),
  ],
});
