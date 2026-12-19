/**
 * Collections de contenu (Markdown + avant-propos YAML), une entrée par langue :
 * src/content/<collection>/{fr,en}/<clé>.md — même nom de fichier dans les deux langues.
 *
 * Les schémas valident la structure au build : une clé manquante, une liste de
 * la mauvaise longueur ou un titre SEO trop long font échouer la compilation.
 * La typographie française est appliquée à l'affichage (src/lib/content.ts).
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { ICONS } from './components/icons/lucide';
import { DEMO_KEYS, FAMILY_KEYS } from './lib/services';

const iconNames = Object.keys(ICONS) as [keyof typeof ICONS, ...(keyof typeof ICONS)[]];
const icon = z.enum(iconNames);

const str = () => z.string().trim().min(1);
const titleText = z.object({ title: str(), text: str() });
const qa = z.object({ q: str(), a: str() });

/** Métadonnées SEO : title ≤ 60 caractères, description ≤ 155. */
const seo = {
  title: str().max(60, 'title : 60 caractères au maximum'),
  description: str().max(155, 'description : 155 caractères au maximum'),
};

const services = defineCollection({
  loader: glob({ pattern: '{fr,en}/*.md', base: './src/content/services' }),
  schema: z.object({
    ...seo,
    order: z.number().int(),
    icon,
    family: z.enum(FAMILY_KEYS),
    demo: z.enum(DEMO_KEYS),
    /** Libellé court (menus, cartes). */
    name: str(),
    /** Une phrase pour la liste des services. */
    summary: str().max(160),
    h1: str(),
    lead: str(),
    pains: z.array(titleText).length(3),
    capabilities: z.array(titleText).min(4).max(6),
    faq: z.array(qa).length(4),
  }),
});

/**
 * Situations types (page Enjeux) : des exemples présentés comme tels, sans client ni résultat chiffré.
 * Avant → ce qu'on met en place → après, trois points chacun.
 */
const situations = defineCollection({
  loader: glob({ pattern: '{fr,en}/*.md', base: './src/content/situations' }),
  schema: z.object({
    order: z.number().int(),
    name: str(),
    context: str().max(160),
    /** Systèmes réellement livrés (tâche 041), décrits sans client ni chiffre. */
    scope: z.array(str()).length(3),
    automated: z.array(str()).length(3),
    visible: z.array(str()).length(3),
  }),
});

const blogue = defineCollection({
  loader: glob({ pattern: '{fr,en}/*.md', base: './src/content/blogue' }),
  schema: z.object({
    ...seo,
    h1: str(),
    lead: str(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    readingMinutes: z.number().int().positive(),
  }),
});

/* ---------- Pages fixes : un schéma par page (union discriminée sur « page ») ---------- */

const base = { ...seo, h1: str(), lead: str() };

const accueil = z.object({
  page: z.literal('accueil'),
  ...seo,
  hero: z.object({
    eyebrow: str(),
    h1: str(),
    lead: str(),
    proof: str(),
  }),
  problems: z.object({
    h2: str(),
    items: z.array(z.object({ title: str(), text: str(), icon })).length(4),
    /** Coût du statu quo, en une ligne : avant + montant calculé + après. */
    cost: z.object({ before: str(), after: str(), link: str() }),
    link: str(),
  }),
  help: z.object({
    h2: str(),
    lead: str(),
    steps: z.array(titleText).length(3),
    link: str(),
  }),
  demo: z.object({ h2: str(), lead: str(), link: str() }),
});

const enjeux = z.object({
  page: z.literal('enjeux'),
  ...base,
  segments: z
    .array(
      z.object({
        id: z.enum(['pme', 'grandes-entreprises']),
        h2: str(),
        lead: str(),
        problems: z.array(titleText).length(3),
        response: z.object({ title: str(), points: z.array(str()).length(3) }),
      }),
    )
    .length(2),
  situations: z.object({ h2: str(), lead: str(), note: str() }),
});

const diagnostic = z.object({
  page: z.literal('diagnostic'),
  ...base,
  deliverables: z.object({ h2: str(), items: z.array(z.object({ title: str(), text: str(), icon })).length(4) }),
  process: z.object({ h2: str(), steps: z.array(str()).length(4) }),
  form: z.object({ h2: str(), lead: str() }),
  faq: z.array(qa).length(4),
});

const outils = z.object({
  page: z.literal('outils'),
  ...base,
  tools: z.array(z.object({ route: z.enum(['outils/calculateur-ressaisie', 'outils/autoevaluation']), title: str(), text: str(), icon })).length(2),
});

const calculateur = z.object({
  page: z.literal('calculateur'),
  ...base,
  howTo: z.object({ h2: str(), items: z.array(str()).min(2).max(5) }),
  next: titleText,
});

const autoevaluation = z.object({
  page: z.literal('autoevaluation'),
  ...base,
  intro: z.object({ h2: str(), items: z.array(str()).min(2).max(4) }),
  next: titleText,
});

const approche = z.object({
  page: z.literal('approche'),
  ...base,
  position: z.object({ h2: str(), paragraphs: z.array(str()).min(2).max(3) }),
  steps: z.object({
    h2: str(),
    items: z.array(z.object({ text: str(), details: z.array(str()).min(2).max(4) })).length(4),
  }),
  tools: z.object({ h2: str(), text: str(), points: z.array(str()).length(3) }),
  receive: z.object({ h2: str(), items: z.array(z.object({ title: str(), text: str(), icon })).length(3) }),
});

const confiance = z.object({
  page: z.literal('confiance'),
  ...base,
  commitments: z.object({ h2: str(), items: z.array(z.object({ text: str(), icon })).length(4) }),
  sensitive: z.object({ h2: str(), paragraphs: z.array(str()).min(1).max(3) }),
  rprp: z.object({ h2: str(), text: str(), email: z.email() }),
});

const contact = z.object({
  page: z.literal('contact'),
  ...base,
  details: z.object({ h2: str(), email: z.email(), area: str() }),
  form: z.object({ h2: str(), lead: str() }),
  booking: titleText,
});

const index = z.object({
  page: z.enum(['services', 'ressources', '404', 'styleguide']),
  ...base,
  note: z.string().optional(),
});

const prose = z.object({
  page: z.enum(['confidentialite', 'accessibilite', 'mentions-legales']),
  ...base,
  updated: z.coerce.date(),
  /** Mention affichée en tête de page (facultative). */
  review: str().optional(),
});

const pages = defineCollection({
  loader: glob({ pattern: '{fr,en}/*.md', base: './src/content/pages' }),
  schema: z.discriminatedUnion('page', [
    accueil,
    enjeux,
    diagnostic,
    outils,
    calculateur,
    autoevaluation,
    approche,
    confiance,
    contact,
    index,
    prose,
  ]),
});

export const collections = { services, situations, blogue, pages };
