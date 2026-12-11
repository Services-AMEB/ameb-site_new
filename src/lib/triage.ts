/**
 * Moteur de tri de la démo « IA appliquée » (simulation, ADR-012).
 * Règles déterministes côté navigateur : aucun appel à un modèle, aucune donnée envoyée.
 * Partagé par le composant DemoTriage et les tests unitaires.
 */
export const CATEGORIES = ['devis', 'facturation', 'soutien', 'rendez-vous', 'inscription', 'autre'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Priority = 'urgent' | 'normal' | 'faible';

export interface TriageRules {
  /** Mots-clés sans accents, en minuscules, FR et EN confondus (préfixes de mots). */
  keywords: Record<Exclude<Category, 'autre'>, string[]>;
  urgent: string[];
  low: string[];
}

export interface Extracted {
  email?: string;
  phone?: string;
  amount?: string;
  date?: string;
  reference?: string;
}

export interface TriageResult {
  category: Category;
  priority: Priority;
  extracted: Extracted;
}

/** Minuscules, sans accents, apostrophes normalisées. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}

/** Vrai si `kw` apparaît au début d'un mot (ou comme expression) dans `norm`. */
function has(norm: string, kw: string): boolean {
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}`).test(norm);
}

export function classify(text: string, rules: TriageRules): Pick<TriageResult, 'category' | 'priority'> {
  const norm = normalize(text);
  let category: Category = 'autre';
  let best = 0;
  for (const cat of CATEGORIES) {
    if (cat === 'autre') continue;
    const score = rules.keywords[cat].filter((kw) => has(norm, kw)).length;
    if (score > best) {
      best = score;
      category = cat;
    }
  }
  let priority: Priority = 'normal';
  if (rules.urgent.some((kw) => has(norm, kw))) priority = 'urgent';
  else if (rules.low.some((kw) => has(norm, kw))) priority = 'faible';
  return { category, priority };
}

const MONTHS =
  'janvier|fevrier|février|mars|avril|mai|juin|juillet|aout|août|septembre|octobre|novembre|decembre|décembre|january|february|march|april|may|june|july|august|september|october|november|december';
const DAYS = 'lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow';

export function extract(text: string): Extracted {
  const out: Extracted = {};
  const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(text);
  if (email) out.email = email[0];
  const phone = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}/.exec(text);
  if (phone) out.phone = phone[0].trim();
  const amount = /(?:\$\s?\d[\d\s\u00a0\u202f,.]*\d|\d[\d\s\u00a0\u202f,.]*\s?\$)/.exec(text);
  if (amount) out.amount = amount[0].trim();
  const date =
    new RegExp(`\\b\\d{1,2}(?:er)?\\s+(?:${MONTHS})\\b`, 'i').exec(text) ??
    new RegExp(`\\b(?:${MONTHS})\\s+\\d{1,2}\\b`, 'i').exec(text) ??
    /\b\d{4}-\d{2}-\d{2}\b/.exec(text) ??
    new RegExp(`\\b(?:avant\\s+|d'ici\\s+|by\\s+|before\\s+)?(?:${DAYS})\\b`, 'i').exec(text);
  if (date) out.date = date[0];
  const ref = /(?:\bn°|\bno\.|#)\s?([A-Z]{0,3}-?\d[\d-]{2,})/i.exec(text);
  if (ref?.[1]) out.reference = ref[1];
  return out;
}

export function triage(text: string, rules: TriageRules): TriageResult {
  return { ...classify(text, rules), extracted: extract(text) };
}
