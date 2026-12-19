/**
 * Moteur de la démo « Tri des demandes par IA » (simulation, ADR-012).
 * Règles déterministes et locales : aucun modèle, aucun appel réseau, aucune donnée envoyée.
 * Tout est explicable : chaque indice retenu garde sa position dans le texte et son poids.
 * Partagé par DemoTriage (rendu au build et script) et tests/unit/triage.test.ts.
 *
 * 1. Lexique pondéré (src/data/demos/triage.json) : termes FR et EN séparés par « | », poids 1 à 3,
 *    +0,5 par mot supplémentaire d'une expression; à chevauchement, l'expression la plus longue gagne.
 *    Le nom et l'organisation de l'expéditeur ne comptent pas (« Daniel Price » n'est pas un prix).
 * 2. Priorité : indices d'urgence (+1 ou +2), échéance dans un jour (+2) ou une semaine (+1), ton
 *    frustré (+2), indices de priorité faible (−2); urgente dès 2 points, faible sous 0.
 *    Négation : « pas », « aucune », « no »… juste avant un indice d'urgence (deux mots courts permis
 *    entre) en fait un indice de priorité faible (« pas urgent », « aucune urgence », « no rush »).
 * 3. Confiance : exponentielle normalisée des scores (température 2), « Autre » partant de 1,5.
 *    Intention secondaire : une autre catégorie qui atteint 3 points et la moitié du score principal.
 * 4. Dates absolues et relatives ramenées à une date réelle depuis la date de réception;
 *    la plus proche échéance alimente la priorité, la tâche et le brouillon.
 * Le module est chargé dans le navigateur : budget JS serré, d'où une écriture compacte.
 */
export const CATEGORIES = ['appel-offres', 'exposant', 'commandite', 'inscription', 'devis', 'facturation', 'soutien', 'rendez-vous', 'information', 'autre'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Scored = Exclude<Category, 'autre'>;
export type Priority = 'urgent' | 'normal' | 'faible';
export type Tone = 'frustre' | 'neutre' | 'positif';
export type Lang = 'fr' | 'en';

/** « poids:terme|terme;poids:… » (minuscules, sans accents). « = » final : mot entier; sinon racine. */
export type Tiers = string;

export interface TriageRules {
  lexicon: Record<Scored, Tiers>;
  urgent: Tiers;
  low: Tiers;
  frustrated: Tiers;
  positive: Tiers;
  /** Listes de mots séparés par des espaces. */
  negators: string;
  fillers: string;
  stopwords: Record<Lang, string>;
  notNames: string;
  orgWords: string;
  /** Termes séparés par « | » : une date précédée de l'un d'eux est une échéance. */
  dueMarkers: string;
  /** Catégorie → « étape équipe » : étape du CRM suggérée et équipe responsable. */
  route: Record<Category, string>;
  /** [catégories, étape, termes] : étape de rechange si un terme apparaît. */
  stageIf: [string, string, string][];
  /** Délai de réponse visé, en jours ouvrables (règle de la démo). */
  sla: Record<Priority, number>;
}

/** Indice retenu : c = catégorie, p = priorité, t = ton. Position -1 : sans passage (ton frustré). */
export interface Signal {
  s: number;
  e: number;
  k: 'c' | 'p' | 't';
  w: number;
  /** Terme du lexique (compté une fois, même répété). */
  t?: string;
  cat?: Category;
  /** Échéance : jours depuis la réception. */
  days?: number;
}

export interface DateHit {
  s: number;
  e: number;
  /** AAAA-MM-JJ */
  iso: string;
  /** Échéance : expression relative, ou date précédée de « avant », « date limite »… */
  due: boolean;
}

export type RefKind = 'ao' | 'f' | 'po' | 'ref';

export interface Entities {
  name?: string;
  org?: string;
  email?: string;
  phone?: string;
  amounts: string[];
  /** Quantités et dimensions : « 3 personnes », « 2 kiosques », « 10 x 10 ». */
  quantities: string[];
  refs: { v: string; k: RefKind; s: number }[];
  dates: DateHit[];
}

export interface TriageResult {
  /** Texte analysé (NFC) : les positions des indices s'y rapportent. */
  text: string;
  lang: Lang;
  category: Category;
  secondary: Category[];
  /** Pourcentage de la catégorie retenue (0 sans aucun indice). */
  confidence: number;
  /** Deux meilleures pistes (la catégorie retenue et la suivante), en pourcentage. */
  scores: { c: Category; p: number }[];
  priority: Priority;
  tone: Tone;
  stage: string;
  stageWhy?: string;
  team: string;
  signals: Signal[];
  entities: Entities;
  /** Date de réception (AAAA-MM-JJ). */
  received: string;
  /** Échéance la plus proche tirée du message. */
  due?: DateHit;
  /** Tâche : l'échéance du message, sinon le délai de réponse visé selon la priorité. */
  taskDue: string;
}

const DAY = 864e5;
const A = '[^a-z0-9]';

/** Minuscules, sans accents, apostrophes et espaces normalisées; même longueur que l'entrée. */
export function normalize(text: string): string {
  let out = '';
  for (const ch of text.split('')) {
    const n = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    out += n.length !== 1 ? ch : /[’‘]/.test(n) ? "'" : n !== '\n' && /\s/.test(n) ? ' ' : n;
  }
  return out;
}

interface Term {
  re: RegExp;
  w: number;
  t: string;
}
interface Hit {
  s: number;
  e: number;
  w: number;
  t: string;
  cat?: Category;
}

/** Terme → motif : mots intérieurs exacts (pluriel en « s » permis), dernier mot en racine. */
const term = (raw: string, w = 1): Term => {
  const words = raw.split(/[^a-z0-9]+/).filter(Boolean);
  const exact = raw.endsWith('=');
  return { re: new RegExp(`(?:^|${A})(${words.join(`s?${A}+`)}${exact ? '(?![a-z0-9])' : '[a-z0-9]*'})`, 'g'), w: w + (words.length - 1) / 2, t: raw };
};
const terms = (t: Tiers) => t.split(';').flatMap((tier) => tier.slice(2).split('|').map((x) => term(x, +tier[0]!)));
const set = (s: string) => new Set(s.split(' '));

function scan(norm: string, list: Term[], cat?: Category): Hit[] {
  const out: Hit[] = [];
  for (const tm of list) {
    for (const m of norm.matchAll(tm.re)) {
      const e = m.index + m[0].length;
      out.push({ s: e - m[1]!.length, e, w: tm.w, t: tm.t, cat });
    }
  }
  return out;
}

/** À chevauchement, la plus longue expression gagne; un même passage peut compter pour deux catégories. */
function pick(hits: Hit[]): Hit[] {
  const kept: Hit[] = [];
  for (const h of hits.sort((a, b) => b.e - b.s - a.e + a.s || b.w - a.w)) {
    if (!kept.some((o) => (o.s === h.s && o.e === h.e ? o.cat === h.cat : h.s < o.e && h.e > o.s))) kept.push(h);
  }
  return kept;
}

/** Somme des poids, chaque terme compté une fois. */
const sum = (hits: Hit[]) => [...new Map(hits.map((h) => [h.t, h.w])).values()].reduce((a, b) => a + b, 0);

type Compiled = ReturnType<typeof compile>;
const cache = new WeakMap<TriageRules, Compiled>();
function compile(r: TriageRules) {
  return {
    lex: (Object.keys(r.lexicon) as Scored[]).map((k) => [k, terms(r.lexicon[k])] as const),
    urgent: terms(r.urgent),
    low: terms(r.low),
    frus: terms(r.frustrated),
    pos: terms(r.positive),
    neg: set(r.negators),
    fill: set(r.fillers),
    fr: set(r.stopwords.fr),
    en: set(r.stopwords.en),
    notName: set(`${r.notNames} ${r.stopwords.fr} ${r.stopwords.en}`),
    org: set(r.orgWords),
    due: terms(`1:${r.dueMarkers}`),
    stageIf: r.stageIf.map(([cats, stage, list]) => [cats.split(' '), stage, terms(`1:${list}`)] as const),
  };
}
const rulesOf = (r: TriageRules) => cache.get(r) ?? cache.set(r, compile(r)).get(r)!;

/** Position du mot de négation qui précède `s` dans la même proposition, ou -1. */
function negation(norm: string, s: number, c: Compiled): number {
  const clause = norm.slice(Math.max(0, s - 48), s).split(/[.,;:!?\n]/).pop()!;
  const words = [...clause.matchAll(/[a-z0-9]+/g)].reverse();
  for (const [i, w] of words.entries()) {
    if (c.neg.has(w[0])) return s - clause.length + w.index;
    if (i > 1 || !c.fill.has(w[0])) break;
  }
  return -1;
}

/* ---------- Dates ---------- */

const day = (iso: string) => Date.parse(`${iso}T00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const dow = (t: number) => new Date(t).getUTCDay();
const ymd = (t: number) => [new Date(t).getUTCFullYear(), new Date(t).getUTCMonth(), new Date(t).getUTCDate()] as const;

/** Ajoute des jours ouvrables (0 : le jour même s'il est ouvrable, sinon le suivant). */
export function addBusinessDays(from: string, n: number): string {
  let t = day(from) - DAY;
  for (let i = -1; i < n; ) if ((t += DAY) && dow(t) % 6) i++;
  return iso(t);
}

/** Mois FR et EN, entiers ou abrégés. */
const MONTHS = 'janv?(?:ier)?|january|fevr?(?:ier)?|feb(?:ruary)?|mars?|march|avr(?:il)?|apr(?:il)?|ma[iy]|jui?n|june|juil(?:let)?|jul[y]?|aout|aug(?:ust)?|sept?(?:embre|ember)?|oct(?:obre|ober)?|nov(?:embre|ember)?|dec(?:embre|ember)?';
const month = (w: string) => 'jan fe mar a[pv] ma jui?n jui?l a[ou] sep oct nov dec'.split(' ').findIndex((k) => new RegExp(`^${k}`).test(w));
const NUMBERS: Record<string, number> = { deux: 2, two: 2, trois: 3, three: 3, quatre: 4, four: 4, cinq: 5, five: 5, six: 6, sept: 7, seven: 7, huit: 8, eight: 8, dix: 10, ten: 10 };
const NUM = Object.keys(NUMBERS).join('|');
const WEEKDAYS = 'dimanche|sunday lundi|monday mardi|tuesday mercredi|wednesday jeudi|thursday vendredi|friday samedi|saturday'.split(' ');

/** Expressions relatives : [motif, date résolue depuis la réception `t`]. */
const RELATIVE: [string, (t: number, m: RegExpMatchArray) => number][] = [
  ["aujourd'hui|today|ce matin|this morning|ce soir|tonight", (t) => t],
  ['demain|tomorrow', (t) => t + DAY],
  ['(?:la )?semaine prochaine|next week', (t) => t + ((8 - dow(t)) % 7 || 7) * DAY],
  ['(?:la )?fin du mois|end of (?:the )?month', (t) => Date.UTC(ymd(t)[0], ymd(t)[1] + 1, 0)],
  [`(?:dans|d'ici|sous|within|in) (\\d{1,2}|${NUM}) (jours?|semaines?|days?|weeks?)`, (t, m) => t + (NUMBERS[m[2]!] ?? +m[2]!) * ('sw'.includes(m[3]![0]!) ? 7 : 1) * DAY],
  ...WEEKDAYS.map((w, i): [string, (t: number) => number] => [`(?:${w})(?! (?:le )?\\d)`, (t) => t + ((i - dow(t) + 7) % 7 || 7) * DAY]),
];

function* find(norm: string, src: string) {
  for (const m of norm.matchAll(new RegExp(`(?:^|${A})(${src})(?![a-z0-9])`, 'g'))) {
    const e = m.index + m[0].length;
    yield { m, s: e - m[1]!.length, e };
  }
}

export function findDates(norm: string, ref: string, markers: Term[] = []): DateHit[] {
  const t0 = day(ref);
  const out: DateHit[] = [];
  const add = (s: number, e: number, t: number, due: boolean) => {
    if (Number.isFinite(t) && out.every((d) => e <= d.s || s >= d.e)) out.push({ s, e, iso: iso(t), due });
  };
  const absolute = (s: number, e: number, y: string | undefined, mo: number, d: number) => {
    let t = Date.UTC(y ? +y : ymd(t0)[0], mo, d);
    if (!y && t < t0) t = Date.UTC(ymd(t0)[0] + 1, mo, d);
    const before = norm.slice(Math.max(0, s - 64), s).split(/[.;!?\n]/).pop()!;
    add(s, e, mo < 0 || d < 1 || d > 31 ? NaN : t, scan(before, markers).length > 0);
  };
  for (const { m, s, e } of find(norm, `(\\d{1,2})(?:er|st|nd|rd|th)? (${MONTHS})\\.?(?:,? (\\d{4}))?`)) absolute(s, e, m[4], month(m[3]!), +m[2]!);
  for (const { m, s, e } of find(norm, `(${MONTHS})\\.? (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?`)) absolute(s, e, m[4], month(m[2]!), +m[3]!);
  for (const { m, s, e } of find(norm, '(\\d{4})-(\\d\\d)-(\\d\\d)')) absolute(s, e, m[2], +m[3]! - 1, +m[4]!);
  for (const [src, resolve] of RELATIVE) {
    for (const { m, s, e } of find(norm, src)) {
      // « depuis ce matin », « lundi dernier » : passé, pas une échéance.
      if (!/(?:depuis|since|last) $/.test(norm.slice(Math.max(0, s - 7), s)) && !/^ (?:dernier|passe)/.test(norm.slice(e))) add(s, e, resolve(t0, m), true);
    }
  }
  return out.sort((a, b) => a.s - b.s);
}

/* ---------- Entités ---------- */

const NAME = "\\p{Lu}[\\p{Ll}'’-]+(?:[ \\t]+\\p{Lu}[\\p{Ll}'’-]+){0,2}";
/** Formules d'appel ou de politesse suivies d'un nom : « Merci de votre aide, Sophie Roy ». */
const LEADS = "je m'appelle|my name is|this is|merci|cordialement|au plaisir|thanks|thank you|regards|looking forward";

function findName(text: string, norm: string, c: Compiled): { v: string; s: number } | undefined {
  const at = (i: number, lead = '') => {
    const m = new RegExp(`^${lead}(${NAME})`, 'u').exec(text.slice(i));
    if (m && !c.notName.has(normalize(m[1]!.split(/\s/)[0]!))) return { v: m[1]!, s: i + m[0].length - m[1]!.length };
  };
  let found: { v: string; s: number } | undefined;
  // Signature après un tiret long : « — Nadia Ferland ».
  for (const m of text.matchAll(/[—–] ?/g)) found ??= at(m.index + m[0].length);
  for (const { e } of find(norm, LEADS)) found = at(e, "[\\s,!.;:]*(?:\\p{Ll}[\\p{L}'’]*[\\s,!.;:]+){0,4}?") ?? found;
  return found;
}

/** Organisation : dans la signature (suite de la ligne du nom et ligne suivante), le segment qui
 * commence par une capitale et contient un mot comme « Association », « Groupe », « inc. ». */
function findOrg(text: string, c: Compiled, after = text.length): string | undefined {
  for (const seg of text.slice(after).split('\n', 2).join(',').split(/[,·|—–]|\.\s/)) {
    const v = seg.trim();
    if (/^\p{Lu}/u.test(v) && normalize(v).split(/[^a-z0-9]+/).some((w) => c.org.has(w))) return /\b(?:inc|ltd|ltée)\.$/i.test(v) ? v : v.replace(/\.$/, '');
  }
}

const REFS: [RegExp, RefKind][] = [
  [/\b(?:AO|RFP|RFQ|SEAO)[\s#:-]*\d{2,4}(?:-\d{1,5})*/g, 'ao'],
  [/\b(?:F|FA|INV)-?\d{3,6}\b/g, 'f'],
  [/\b(?:PO|BC)[\s#:-]*\d{4,10}\b/g, 'po'],
  [/(?:n°|no\.|#)\s?([A-Z]{0,3}-?\d[\d-]{2,})/g, 'ref'],
];

export function extract(text: string, ref: string, rules: TriageRules): Entities {
  const norm = normalize(text);
  const c = rulesOf(rules);
  const seen = new Set<string>();
  const refs: Entities['refs'] = [];
  for (const [re, k] of REFS) {
    for (const m of text.matchAll(re)) {
      const v = m[1] ?? m[0];
      if (!seen.has(v)) refs.push({ v, k, s: m.index + m[0].length - v.length });
      seen.add(v);
    }
  }
  const who = findName(text, norm, c);
  const amounts = text.match(/\$\s?\d{1,3}(?:,\d{3})+(?:\.\d\d)?|\$\s?\d+(?:\.\d\d)?|\b(?:\d{1,3}(?:[\s.]\d{3})+|\d+)(?:,\d\d)?\s?\$/g) ?? [];
  return {
    name: who?.v,
    org: findOrg(text, c, who && who.s + who.v.length),
    email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(text)?.[0],
    phone: /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]\d{4}\b(?:\s*(?:poste|ext\.?)\s*\d{1,5})?/.exec(text)?.[0],
    amounts: [...new Set(amounts)],
    quantities: [...find(norm, `(?:\\d{1,4}|${NUM}) (?:places?|personnes?|participants?|billets?|kiosques?|tables?|inscriptions?|seats?|people|attendees?|tickets?|booths?|exposants?|exhibitors?|membres?|members?)|\\d{1,3} ?x ?\\d{1,3}`)].map(({ s, e }) => text.slice(s, e)),
    refs: refs.sort((a, b) => a.s - b.s),
    dates: findDates(norm, ref, c.due),
  };
}

/* ---------- Tri ---------- */

export function detectLang(text: string, rules: TriageRules, fallback: Lang = 'fr'): Lang {
  const c = rulesOf(rules);
  let n = 0;
  for (const w of normalize(text).match(/[a-z]+/g) ?? []) n += +c.fr.has(w) - +c.en.has(w);
  return n > 0 ? 'fr' : n < 0 ? 'en' : fallback;
}

export interface Options {
  /** Date de réception (AAAA-MM-JJ) : sert à résoudre « demain », « vendredi »… */
  ref: string;
  /** Langue de repli si le texte ne permet pas de trancher. */
  lang?: Lang;
}

const PRIOR = 1.5;
const BONUS: Partial<Record<RefKind, [Category, number]>> = { ao: ['appel-offres', 3], f: ['facturation', 2], po: ['facturation', 1] };

export function triage(input: string, rules: TriageRules, { ref, lang = 'fr' }: Options): TriageResult {
  const text = input.normalize('NFC');
  const norm = normalize(text);
  const c = rulesOf(rules);
  const ent = extract(text, ref, rules);
  const signals: Signal[] = [];
  const sig = (h: Hit, k: Signal['k'], w = h.w, days?: number) => signals.push({ s: h.s, e: h.e, k, w, t: h.t, cat: h.cat, days });

  // Catégories (hors nom et organisation de l'expéditeur), références typées en prime
  const own: number[] = [];
  for (const v of [ent.name, ent.org]) for (let i = v ? text.indexOf(v) : -1; v && i >= 0; i = text.indexOf(v, i + 1)) own.push(i, i + v.length);
  const live = pick(c.lex.flatMap(([cat, list]) => scan(norm, list, cat))).filter((h) => !own.some((x, i) => i % 2 === 0 && h.s < own[i + 1]! && h.e > x));
  for (const r of ent.refs) {
    const b = BONUS[r.k];
    if (b) live.push({ s: r.s, e: r.s + r.v.length, w: b[1], t: r.v, cat: b[0] });
  }
  const score: Partial<Record<Category, number>> = {};
  for (const h of live) sig(h, 'c');
  for (const [cat] of c.lex) score[cat] = sum(live.filter((h) => h.cat === cat));
  const ranked = (Object.keys(score) as Category[]).filter((k) => score[k]).sort((a, b) => score[b]! - score[a]!);
  const best = score[ranked[0]!] ?? 0;
  const category: Category = best > PRIOR ? ranked[0]! : 'autre';
  const secondary = category === 'autre' ? [] : ranked.slice(1, 3).filter((k) => score[k]! >= 3 && score[k]! >= best / 2);
  const exp = (v: number) => Math.exp(v / 2);
  const z = ranked.reduce((a, k) => a + exp(score[k]!), exp(PRIOR));
  const scores = ranked.length
    ? [...ranked, 'autre' as const]
        .map((k) => ({ c: k, p: Math.min(99, Math.round((100 * exp(score[k] ?? PRIOR)) / z) || 1) }))
        .sort((a, b) => b.p - a.p || +(b.c === category) - +(a.c === category))
        .slice(0, 2)
    : [];

  // Ton : seuls les indices du ton retenu sont montrés.
  const tone = (list: Term[]) => pick(scan(norm, list)).filter((h) => negation(norm, h.s, c) < 0);
  const fr = tone(c.frus);
  const po = tone(c.pos);
  const tn: Tone = sum(fr) + (text.match(/!{2,}|\?{2,}/g)?.length ?? 0) >= 2 ? 'frustre' : sum(po) >= 2 ? 'positif' : 'neutre';
  for (const h of tn === 'frustre' ? fr : tn === 'positif' ? po : []) sig(h, 't');

  // Priorité : indices d'urgence (niés : faible), échéance proche, ton frustré
  for (const h of pick([...scan(norm, c.urgent), ...scan(norm, c.low).map((h) => ({ ...h, w: -h.w }))])) {
    const n = negation(norm, h.s, c);
    if (n < 0) sig(h, 'p');
    else if (h.w > 0) sig({ ...h, s: n }, 'p', -2);
  }
  const t0 = day(ref);
  const due = ent.dates.filter((d) => d.due && day(d.iso) >= t0).sort((a, b) => day(a.iso) - day(b.iso))[0];
  const days = due ? (day(due.iso) - t0) / DAY : 99;
  if (due && days <= 7) sig({ ...due, w: 0, t: '' }, 'p', days <= 1 ? 2 : 1, days);
  if (tn === 'frustre') signals.push({ s: -1, e: -1, k: 'p', w: 2 });
  const u = signals.reduce((a, s) => a + (s.k === 'p' ? s.w : 0), 0);
  const priority: Priority = u >= 2 ? 'urgent' : u <= -1 ? 'faible' : 'normal';

  // Étape du CRM et échéances
  const [base, team] = rules.route[category].split(' ') as [string, string];
  let stage = base;
  let stageWhy: string | undefined;
  for (const [cats, alt, list] of c.stageIf) {
    const h = cats.includes(category) && !stageWhy ? scan(norm, list)[0] : undefined;
    if (h) [stage, stageWhy] = [alt, text.slice(h.s, h.e)];
  }

  return {
    text,
    lang: detectLang(text, rules, lang),
    category,
    secondary,
    confidence: scores.find((x) => x.c === category)?.p ?? 0,
    scores,
    priority,
    tone: tn,
    stage,
    stageWhy,
    team,
    signals,
    entities: ent,
    received: ref,
    due,
    taskDue: due?.iso ?? addBusinessDays(ref, rules.sla[priority]),
  };
}

/* ---------- Présentation partagée (build et navigateur) ---------- */

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Copie du message, HTML échappé, indices dans des <mark class="k-…">. */
export function highlight(text: string, signals: Pick<Signal, 's' | 'e' | 'k'>[]): string {
  let out = '';
  let i = 0;
  for (const g of signals.filter((x) => x.s >= 0).sort((a, b) => a.s - b.s || b.e - a.e)) {
    if (g.s < i) continue;
    out += `${escapeHtml(text.slice(i, g.s))}<mark class="k-${g.k}">${escapeHtml(text.slice(g.s, g.e))}</mark>`;
    i = g.e;
  }
  return out + escapeHtml(text.slice(i));
}

export function formatDate(d: string, lang: Lang, ref?: string): string {
  const out = new Intl.DateTimeFormat(`${lang}-CA`, { weekday: 'long', day: 'numeric', month: 'long', year: ref && d.slice(0, 4) !== ref.slice(0, 4) ? 'numeric' : undefined, timeZone: 'UTC' }).format(day(d));
  return lang === 'fr' ? out.replace(/ 1 /, ' 1er ') : out;
}

/** Textes du brouillon, déjà typographiés dans leur langue. */
export interface ReplyKit {
  hi: string;
  hi0: string;
  thanks: string;
  sorry: string;
  warm: string;
  ref: string;
  qty: string;
  due: string;
  bye: string;
  sign: Record<string, string>;
  cat: Record<Category, string>;
}

/** Brouillon personnalisé, dans la langue du message. */
export function draftReply(r: TriageResult, kit: ReplyKit): string {
  const e = r.entities;
  const first = e.name?.split(' ')[0];
  const body = [kit[r.tone === 'frustre' ? 'sorry' : r.tone === 'positif' ? 'warm' : 'thanks'], ...[r.category, ...r.secondary].map((k) => kit.cat[k])];
  if (e.refs[0]) body.push(kit.ref.replace('{ref}', e.refs[0].v));
  if (e.quantities[0]) body.push(kit.qty.replace('{qty}', e.quantities.join(', ')));
  if (r.due) body.push(kit.due.replace('{date}', formatDate(r.due.iso, r.lang, r.received)));
  return [first ? kit.hi.replace('{name}', first) : kit.hi0, '', body.join(' '), '', kit.bye, kit.sign[r.team]].join('\n');
}
