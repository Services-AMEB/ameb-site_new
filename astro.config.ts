// @ts-check
import { defineConfig, envField } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';
import { LOCALES, NOINDEX_ROUTES, ROUTES, HTML_LANG, findRoute } from './src/i18n/routes.ts';
import { satteri } from '@astrojs/markdown-satteri';
import { typoFrPlugin } from './src/lib/remark-typo.ts';
import ogImages from './scripts/og-images.ts';

// Aperçus de branche (Workers Builds, ADR-011) : toute branche autre que main est une préproduction,
// jamais indexée. WORKERS_CI_BRANCH est fourni par Cloudflare; SITE_ENV explicite garde la priorité.
const ciBranch = process.env.WORKERS_CI_BRANCH;
if (ciBranch && ciBranch !== 'main' && !process.env.SITE_ENV) process.env.SITE_ENV = 'dev';

const env = { ...loadEnv('', process.cwd(), ''), ...process.env };
const SITE = env.SITE_URL || 'https://ameb.ca';

const excluded = new Set(
  NOINDEX_ROUTES.flatMap((key) => LOCALES.map((lang) => new URL(ROUTES[key][lang], SITE).href)),
);

export default defineConfig({
  site: SITE,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  compressHTML: true,
  prefetch: false,
  devToolbar: { enabled: false },

  // SITE_ENV=dev (préproduction) : noindex sur toutes les pages et robots.txt « Disallow: / ».
  env: {
    schema: {
      SITE_ENV: envField.enum({ context: 'server', access: 'public', values: ['production', 'dev'], default: 'production' }),
    },
  },

  i18n: {
    locales: [...LOCALES],
    defaultLocale: 'fr',
    routing: { prefixDefaultLocale: false, redirectToDefaultLocale: false },
  },

  markdown: {
    processor: satteri({ mdastPlugins: [typoFrPlugin] }),
  },

  // CSS compilé pour les navigateurs encore répandus (ADR-021, correction du propriétaire : rien ne bougeait
  // dans Safari). L'imbrication CSS native n'existe que depuis Safari 16.5 : en deçà, toute règle imbriquée
  // (`&.is-on`, `@media` imbriqué…) est ignorée. La cible ci-dessous la fait dérouler en CSS classique.
  // Plancher Safari 15.4 : première version avec @layer, sans quoi rien ne s'appliquerait de toute façon.
  vite: {
    build: { cssTarget: ['safari15.4', 'ios15.4', 'chrome111', 'edge111', 'firefox113'] },
  },

  integrations: [
    sitemap({
      filter: (page) => !excluded.has(page),
      serialize(item) {
        // Slugs localisés : on relie chaque URL à son équivalent via routes.ts.
        const match = findRoute(new URL(item.url).pathname);
        if (match) {
          item.links = LOCALES.map((lang) => ({
            url: new URL(ROUTES[match.key][lang], SITE).href,
            lang: HTML_LANG[lang],
          }));
        }
        return item;
      },
    }),
    ogImages(),
  ],
});
