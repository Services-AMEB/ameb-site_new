/**
 * Moteur de la démo « Tri des demandes par IA » (simulation, ADR-012).
 * Règles déterministes et locales : aucun modèle, aucun appel réseau, aucune donnée envoyée.
 * Tout est explicable : chaque indice retenu garde sa position dans le texte et son poids.
 * Partagé par DemoTriage (rendu au build et script) et tests/unit/triage.test.ts.
 *
 * 1. Lexique pondéré (src/data/demos/triage.json) : termes FR et EN séparés par « | », poids 1 à 4
 *    (4 : demande explicite, « devis pour », « notre paiement », « infolettre »; elle l'emporte sur le
 *    sujet, « gala », « kiosque »), +0,5 par mot supplémentaire; à chevauchement, l'expression la
 *    plus longue gagne. Égalité : l'ordre des clés du lexique, voulu (facturation, devis, soutien,
 *    rendez-vous, puis les sujets). Le nom, l'organisation et le courriel de l'expéditeur ne comptent pas.
 * 2. Priorité : indices d'urgence (+1 ou +2), échéance dans un jour (+2) ou une semaine (+1), ton
 *    frustré (+2), indices de priorité faible (−2); urgente dès 2 points, faible sous 0.
 *    Négation : « pas », « aucune », « no »… juste avant un indice d'urgence (deux mots courts permis
 *    entre) en fait un indice de priorité faible (« pas urgent », « aucune urgence », « no rush »).
 * 3. Confiance : part des indices (score / (somme des scores + 1,5)), plafonnée à 95 %.
 *    Intention secondaire : une demande d'action (facturation, devis, soutien, rendez-vous) qui atteint
 *    3 points et la moitié du score principal; un simple sujet (« pour le kiosque ») n'en est pas une.
 * 4. Dates absolues et relatives ramenées à une date réelle depuis la date de réception. Sans année,
 *    une date passée reste dans l'année (l'an prochain au-delà de six mois) et n'est pas une échéance.
 *    Échéance : date précédée d'un marqueur (« date limite » pèse plus que « avant »), ou
 *    « aujourd'hui », « demain ». La plus forte est citée au client; la plus proche fixe la tâche et
 *    la priorité. Une date sans marqueur est seulement « mentionnée » (rencontre, rappel).
 * 5. Nom : après une présentation (« je m'appelle »), un tiret de signature ou une formule de politesse,
 *    un nom qui termine sa ligne ou que suit une virgule; sinon, une ligne faite d'un prénom et d'un nom.
 *    Dans le doute, aucun nom (« Bonjour, »).
 * Le module est chargé dans le navigateur : budget JS serré, d'où une écriture compacte.
 */
export const CATEGORIES = ['appel-offres', 'exposant', 'inscription', 'devis', 'facturation', 'soutien', 'rendez-vous', 'information', 'autre'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Scored = Exclude<Category, 'autre'>;
export type Priority = 'urgent' | 'normal' | 'faible';
export type Tone = 'frustre' | 'neutre' | 'positif';
export type Lang = 'fr' | 'en';

/** « poids:terme|terme;poids:… » (minuscules, sans accents). « = » final : mot entier; sinon racine. */
export type Tiers = string;

export interface TriageRules {
  /** L'ordre des clés départage les égalités. */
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
  /** Marqueurs d'échéance : leur poids fait la force de l'échéance qui suit. */
  dueMarkers: Tiers;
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
  /** Force de l'échéance (poids du marqueur qui précède); 0 : date seulement mentionnée. */
  w: number;
}

export type RefKind = 'ao' | 'f' | 'po';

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
  /** Pourcentage de la catégorie retenue (0 pour « Autre »). */
  confidence: number;
  /** Chaque catégorie qui a des indices, en pourcentage, la retenue en tête. */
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
  /** Échéance citée au client : la plus forte, puis la plus proche. */
  due?: DateHit;
  /** Tâche : l'échéance la plus proche, sinon le délai de réponse visé selon la priorité. */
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

/** Jours de la semaine (FR|EN), du dimanche au samedi. */
const WD = 'dimanche|sunday lundi|monday mardi|tuesday mercredi|wednesday jeudi|thursday vendredi|friday samedi|saturday';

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
    notName: set(`${r.notNames} ${r.stopwords.fr} ${r.stopwords.en} ${WD.replace(/\|/g, ' ')}`),
    org: set(r.orgWords),
    due: terms(r.dueMarkers),
    stageIf: r.stageIf.map(([cats, stage, list]) => [cats, stage, terms(`1:${list}`)] as const),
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

/** Ajoute des jours ouvrables (0 : le jour même s'il est ouvrable, sinon le suivant). */
export function addBusinessDays(from: string, n: number): string {
  let t = day(from) - DAY;
  for (let i = -1; i < n; ) if ((t += DAY) && dow(t) % 6) i++;
  return iso(t);
}

/** Mois FR et EN, entiers ou abrégés (le point n'est pris qu'après une abréviation : « janv. »). */
const MONTHS = 'janv?(?:ier|\\.)?|january,fevr?(?:ier|\\.)?|feb(?:ruary|\\.)?,mar(?:s|ch|\\.)?,avr(?:il|\\.)?|apr(?:il|\\.)?,ma[iy],ju(?:in|ne?),juil(?:let|\\.)?|jul(?:y|\\.)?,aout|aug(?:ust|\\.)?,sept?(?:embre|ember|\\.)?,oct(?:obre|ober|\\.)?,nov(?:embre|ember|\\.)?,dec(?:embre|ember|\\.)?'.split(',');
/** Nombres en lettres, à leur rang. */
const NUMS = ',,deux|two,trois|three,quatre|four,cinq|five'.split(',');
const NUM = NUMS.slice(2).join('|');
/** Rang du motif de `list` qui couvre tout le mot `w` (mois 0 à 11, nombre 2 à 5), ou -1. */
const rank = (list: string[], w: string) => list.findIndex((p) => RegExp(`^(?:${p})$`).test(w));

/** Expressions relatives : [motif, date résolue depuis la réception `t`]. Les deux premières sont des échéances. */
const RELATIVE: [string, (t: number, m: RegExpMatchArray) => number][] = [
  ["aujourd'hui|today", (t) => t],
  ['demain|tomorrow', (t) => t + DAY],
  ['(?:la )?semaine prochaine|next week', (t) => t + ((8 - dow(t)) % 7 || 7) * DAY],
  // Jour 0 du mois suivant (mois de 1 à 12 dans la date ISO) : le dernier du mois.
  ['(?:la )?fin du mois|end of (?:the )?month', (t) => Date.UTC(+iso(t).slice(0, 4), +iso(t).slice(5, 7), 0)],
  [`(?:dans|d'ici|sous|within|in) (\\d{1,2}|${NUM}) (jours?|semaines?|days?|weeks?)`, (t, m) => t + (+m[2]! || rank(NUMS, m[2]!)) * ('sw'.includes(m[3]![0]!) ? 7 : 1) * DAY],
  ...WD.split(' ').map((w, i): [string, (t: number) => number] => [`(?:${w})(?! (?:le )?\\d)`, (t) => t + ((i - dow(t) + 7) % 7 || 7) * DAY]),
];

function* find(norm: string, src: string) {
  for (const m of norm.matchAll(new RegExp(`(?:^|${A})(${src})(?![a-z0-9])`, 'g'))) {
    const e = m.index + m[0].length;
    yield { m, s: e - m[1]!.length, e };
  }
}

export function findDates(norm: string, ref: string, markers: Term[] = []): DateHit[] {
  const t0 = day(ref);
  const Y = +ref.slice(0, 4);
  const out: DateHit[] = [];
  /** Poids du plus fort marqueur d'échéance dans la proposition qui précède la date (ou dans la date). */
  const force = (s: number, e: number) => Math.max(0, ...scan(norm.slice(Math.max(0, s - 64), s).split(/[.;!?\n]/).pop()! + norm.slice(s, e), markers).map((h) => h.w));
  const add = (s: number, e: number, t: number, w: number) => {
    if (Number.isFinite(t) && out.every((d) => e <= d.s || s >= d.e)) out.push({ s, e, iso: iso(t), w: t < t0 ? 0 : w });
  };
  const absolute = (s: number, e: number, y: string | undefined, mo: number, d: number) => {
    let t = Date.UTC(y ? +y : Y, mo, d);
    if (!y && t < t0 - 183 * DAY) t = Date.UTC(Y + 1, mo, d);
    add(s, e, mo < 0 || d < 1 || d > 31 ? NaN : t, force(s, e));
  };
  // « 12 mars », « 1er février 2027 », « March 12, 2027 »
  const M = `(${MONTHS.join('|')})`;
  for (const { m, s, e } of find(norm, `(?:(\\d{1,2})(?:er|st|nd|rd|th)? ${M}|${M} (\\d{1,2})(?:st|nd|rd|th)?)(?:,? (\\d{4}))?`)) absolute(s, e, m[6], rank(MONTHS, m[3] ?? m[4]!), +(m[2] ?? m[5])!);
  for (const { m, s, e } of find(norm, '(\\d{4})-(\\d\\d)-(\\d\\d)')) absolute(s, e, m[2], +m[3]! - 1, +m[4]!);
  for (const [i, [src, resolve]] of RELATIVE.entries()) {
    for (const { m, s, e } of find(norm, src)) {
      // « depuis lundi », « lundi dernier » : passé, pas une date à retenir.
      if (!/(?:depuis|since|last) $/.test(norm.slice(Math.max(0, s - 7), s)) && !/^ (?:dernier|passe)/.test(norm.slice(e))) add(s, e, resolve(t0, m), force(s, e) || +(i < 2));
    }
  }
  return out.sort((a, b) => a.s - b.s);
}

/* ---------- Entités ---------- */

/** Mot d'un nom propre : « Côté », « Jean-François », « O'Neil ». */
const W = "\\p{Lu}\\p{Ll}*(?:[-'’]\\p{Lu}\\p{Ll}+)*";
/** Un à trois mots, particule permise avant le nom de famille (« Anne de Tilly »). */
const NAME = `(${W}(?:[ \\t]+(?:(?:d[eu]|des|de la|van|von) )?${W})?(?:[ \\t]+${W})?)`;
/** Un nom de signature termine sa ligne, ou il est suivi d'une virgule, d'un tiret, de « de », « from »… */
const END = '(?=[ \\t]*(?:[,(·|—–\\n]|$|(?:de|du|chez|from|at|of) ))';
/** Ce qui précède un nom : présentation, tiret de signature, formule de politesse (« Merci, Karim »,
 * « Au plaisir,\nIsabelle Gagnon »). */
const LEADS = "je m'appelle|my name is|—|–|merci|cordialement|au plaisir|salutations|thanks|thank you|regards|cheers|looking forward";
/** Organisation : suite de mots à capitale (« Plein Air Exemple inc. »), introduite par « chez », « de la part de »… */
const ORG = "\\p{Lu}[\\p{L}'’&-]*(?: (?:d[eu]s? |de la |et )?\\p{Lu}[\\p{L}'’&-]*)*(?: inc\\.?)?";
const AT = "chez|de la part d[eu]|au nom d[eu]|on behalf of|work(?:ing)? (?:at|for)";

/** Correspondance de `src` exactement à la position `i` de `text`. */
const sticky = (text: string, src: string, i: number) => {
  const re = RegExp(src, 'uy');
  re.lastIndex = i;
  return re.exec(text);
};

function findName(text: string, norm: string, c: Compiled): { v: string; s: number } | undefined {
  // Refusé : formule (« Bonne journée »), jour de la semaine, ou nom qui contient « Groupe », « inc »…
  const ok = (m: RegExpExecArray | null) => {
    const v = m?.[1];
    if (v && !normalize(v).split(/\s+/).some((w, i) => c.org.has(w) || (!i && c.notName.has(w)))) return { v, s: m!.index + m![0].length - v.length };
  };
  let r: { v: string; s: number } | undefined;
  for (const { e } of find(norm, LEADS)) r ??= ok(sticky(text, `[^\\S\\n]*[,!]?\\s*${NAME}${END}`, e));
  // Ligne faite d'un prénom et d'un nom (« Sophie Roy », « Karim Benali, OBNL Exemple »).
  for (const m of text.matchAll(RegExp(`^[ \\t]*${NAME}(?=[ \\t]*(?:,|$))`, 'gmu'))) if (/\s/.test(m[1]!)) r ??= ok(m);
  return r;
}

/** Organisation : dans la signature (suite de la ligne du nom et ligne suivante, ou les deux dernières
 * lignes s'il n'y a pas de nom), le segment qui
 * commence par une capitale et contient un mot comme « Association », « Groupe », « inc. »;
 * sinon, après « chez », « de la part de », « I work at »… */
function findOrg(text: string, norm: string, c: Compiled, after = text.length): string | undefined {
  for (const seg of text.slice(after).split('\n', 2).join(',').split(/[,·|—–]|\.\s/)) {
    const v = seg.trim();
    const w = normalize(v).split(/[^a-z0-9]+/);
    // Point final retiré, sauf après une abréviation (« inc. »).
    if (/^\p{Lu}/u.test(v) && !c.notName.has(w[0]!) && w.some((x) => c.org.has(x))) return v.replace(/(\p{L}{4})\.$/u, '$1');
  }
  for (const { e } of find(norm, AT)) {
    const m = sticky(text, ` (?:(?:la|le|the) |l['’])?(${ORG})`, e);
    if (m) return m[1];
  }
}

const REFS: [RegExp, RefKind][] = [
  [/\b(?:AO|RFP|RFQ|SEAO)[\s#:-]*\d{2,4}(?:-\d{1,5})*/g, 'ao'],
  [/\b(?:F|FA|INV)-?\d{3,6}\b/g, 'f'],
  [/\b(?:PO|BC)[\s#:-]*\d{4,10}\b/g, 'po'],
];

export function extract(text: string, ref: string, rules: TriageRules): Entities {
  const norm = normalize(text);
  const c = rulesOf(rules);
  const seen = new Set<string>();
  const refs: Entities['refs'] = [];
  for (const [re, k] of REFS) {
    for (const m of text.matchAll(re)) {
      const v = m[0];
      if (!seen.has(v)) refs.push({ v, k, s: m.index });
      seen.add(v);
    }
  }
  const who = findName(text, norm, c);
  // Signature sans nom (« — Service de la comptabilité, Association Exemple ») : deux dernières lignes.
  const nl = text.lastIndexOf('\n');
  const sign = who ? who.s + who.v.length : nl < 0 ? text.length : text.lastIndexOf('\n', nl - 1) + 1;
  const amounts = text.match(/\$\s?\d+(?:,\d{3})*(?:\.\d\d)?|\b\d+(?:[\s.]\d{3})*(?:,\d\d)?\s?\$/g) ?? [];
  return {
    name: who?.v,
    org: findOrg(text, norm, c, sign),
    email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(text)?.[0],
    phone: /(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]\d{4}\b(?:\s*(?:poste|ext\.?)\s*\d{1,5})?/.exec(text)?.[0],
    amounts: [...new Set(amounts)],
    quantities: [...find(norm, `(?:\\d{1,4}|${NUM}) (?:(?:place|personne|participant|billet|kiosque|table|seat|attendee|ticket|booth)s?|people)|\\d{1,3} ?x ?\\d{1,3}`)].map(({ s, e }) => text.slice(s, e)),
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

  // Catégories (hors nom et organisation de l'expéditeur : l'indice ne doit tomber dans aucune de
  // leurs occurrences), références typées en prime
  const live = pick(c.lex.flatMap(([cat, list]) => scan(norm, list, cat))).filter((h) => ![ent.name, ent.org, ent.email].some((v) => v && text.slice(Math.max(0, h.e - v.length), h.s + v.length).includes(v)));
  for (const r of ent.refs) {
    const b = BONUS[r.k];
    if (b) live.push({ s: r.s, e: r.s + r.v.length, w: b[1], t: r.v, cat: b[0] });
  }
  const score: Partial<Record<Category, number>> = {};
  for (const h of live) sig(h, 'c');
  for (const [cat] of c.lex) score[cat] = sum(live.filter((h) => h.cat === cat));
  // Tri stable : à égalité, l'ordre des clés du lexique.
  const ranked = (Object.keys(score) as Category[]).filter((k) => score[k]).sort((a, b) => score[b]! - score[a]!);
  const best = score[ranked[0]!] ?? 0;
  const category: Category = best > PRIOR ? ranked[0]! : 'autre';
  // Intention secondaire : une demande d'action, pas un simple sujet (« notre paiement pour le kiosque »).
  const secondary = category === 'autre' ? [] : ranked.slice(1, 3).filter((k) => score[k]! >= 3 && score[k]! >= best / 2 && 'facturation devis soutien rendez-vous'.includes(k));
  const z = ranked.reduce((a, k) => a + score[k]!, PRIOR);
  const scores = ranked.map((k) => ({ c: k, p: Math.min(95, Math.round((100 * score[k]!) / z)) }));

  // Ton : seuls les indices du ton retenu sont montrés.
  const tone = (list: Term[]) => pick(scan(norm, list)).filter((h) => negation(norm, h.s, c) < 0);
  const fr = tone(c.frus);
  const po = tone(c.pos);
  const tn: Tone = sum(fr) + text.split(/[!?]{2,}/).length - 1 >= 2 ? 'frustre' : sum(po) >= 2 ? 'positif' : 'neutre';
  for (const h of tn === 'frustre' ? fr : tn === 'positif' ? po : []) sig(h, 't');

  // Priorité : indices d'urgence (niés : faible), échéance proche, ton frustré
  for (const h of pick([...scan(norm, c.urgent), ...scan(norm, c.low).map((h) => ({ ...h, w: -h.w }))])) {
    const n = negation(norm, h.s, c);
    if (n < 0) sig(h, 'p');
    else if (h.w > 0) sig({ ...h, s: n }, 'p', -2);
  }
  const t0 = day(ref);
  // Échéances (jamais passées) : la plus proche pour la tâche et la priorité, la plus forte pour le client.
  const dues = ent.dates.filter((d) => d.w).sort((a, b) => day(a.iso) - day(b.iso));
  const next = dues[0];
  const days = next ? (day(next.iso) - t0) / DAY : 99;
  if (days <= 7) sig({ ...next!, w: 0, t: '' }, 'p', days <= 1 ? 2 : 1, days);
  if (tn === 'frustre') signals.push({ s: -1, e: -1, k: 'p', w: 2 });
  const u = signals.reduce((a, s) => a + (s.k === 'p' ? s.w : 0), 0);
  const priority: Priority = u >= 2 ? 'urgent' : u <= -1 ? 'faible' : 'normal';

  // Étape du CRM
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
    confidence: category === 'autre' ? 0 : scores[0]!.p,
    scores,
    priority,
    tone: tn,
    stage,
    stageWhy,
    team,
    signals,
    entities: ent,
    received: ref,
    due: [...dues].sort((a, b) => b.w - a.w)[0],
    taskDue: next?.iso ?? addBusinessDays(ref, rules.sla[priority]),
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
  const out = new Date(day(d)).toLocaleDateString(`${lang}-CA`, { weekday: 'long', day: 'numeric', month: 'long', year: ref && d.slice(0, 4) !== ref.slice(0, 4) ? 'numeric' : undefined, timeZone: 'UTC' });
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
  /** Rencontre : plages proposées autour d'une date mentionnée. */
  meet: string;
  today: string;
  bye: string;
  sign: Record<string, string>;
  cat: Record<Category, string>;
}

/** Brouillon personnalisé, dans la langue du message. */
export function draftReply(r: TriageResult, kit: ReplyKit): string {
  const e = r.entities;
  const first = e.name?.split(' ')[0];
  const cats = [r.category, ...r.secondary];
  const body = [kit[r.tone === 'frustre' ? 'sorry' : r.tone === 'positif' ? 'warm' : 'thanks'], ...cats.map((k) => kit.cat[k])];
  if (e.refs[0]) body.push(kit.ref.replace('{ref}', e.refs[0].v));
  if (e.quantities[0]) body.push(kit.qty.replace('{qty}', e.quantities.join(', ')));
  // Échéance du client; sinon, pour une rencontre, la date qu'il mentionne.
  const d = r.due ?? (cats.includes('rendez-vous') ? e.dates.find((x) => x.iso > r.received) : undefined);
  if (d) body.push(kit[r.due ? 'due' : 'meet'].replace('{date}', d.iso === r.received ? kit.today : formatDate(d.iso, r.lang, r.received)));
  return [first ? kit.hi.replace('{name}', first) : kit.hi0, '', body.join(' '), '', kit.bye, kit.sign[r.team]].join('\n');
}
