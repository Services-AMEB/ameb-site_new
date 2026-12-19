/**
 * Modèle des démos « flux » (WorkflowCanvas, façon outil d'automatisation, n8n par exemple) : calculé à la compilation.
 *
 * Entrée : nœuds placés sur une grille (colonne, rangée), liaisons et déroulé de l'exécution
 * (`run`, dans l'ordre, avec ses variantes). Sortie : textes localisés et typographiés, tracés SVG
 * des liaisons, position des étiquettes « Oui / Non » et, pour chaque élément, la condition de
 * scénario qui l'active (`data-if` / `data-on`, lue par le CSS sans JS et par flow-run.ts).
 *
 * Scénarios : des drapeaux binaires (« a », « b ») portés par des cases cochées du composant;
 * une étape `if: "a"` ne s'exécute que si le drapeau « a » est coché (« !a » : s'il ne l'est pas).
 * Variantes de texte (selon un déclencheur choisi, par exemple) : un tableau de traductions, indexé
 * comme les boutons radio `data-vi` du composant; les variantes identiques sont regroupées
 * (`data-v="0 2"`, lu avec `~=`) pour alléger le HTML.
 *
 * Géométrie en unités de grille (sans unité) : le composant les multiplie par `--wf-u`
 * (1 px à la taille de police par défaut, proportionnel à la police choisie par la personne).
 */
import type { IconName } from '../components/icons/lucide';
import type { Lang } from '../i18n/routes';
import { colon, typo } from './typo';

export type L = { fr: string; en: string };
/** Texte : neutre (identique dans les deux langues), traduit, ou une traduction par variante. */
export type RawText = string | L | L[];
/** Valeur d'une paire : texte, ou indice d'étape du CRM (`stages`). */
export type RawVal = RawText | number;
export type Kind = 'trigger' | 'action' | 'wait' | 'condition' | 'end';
export type Branch = 'yes' | 'no';

export interface RawNode {
  id: string;
  kind: Kind;
  icon: string | string[];
  app: RawText;
  title: RawText;
  /** Colonne, rangée (fractions permises). */
  at: [number, number];
  /** Largeur relative (1 par défaut). */
  w?: number;
  /** Retrait dans la liste verticale (téléphone) : nœud d'une branche. */
  ind?: 1;
  params: [KeyRef, RawVal][];
}
/** Clé d'une paire (dans `keys`), ou une clé par variante. */
export type KeyRef = string | string[];
export type RawEdge = [string, string] | [string, string, Branch | 'loop' | 'wrap'];
export interface RawStep {
  n: string;
  /** Jour relatif (« Jour 4 ») de base; les délais conditionnels (`add`) décalent la suite. */
  d?: number;
  /** Horodatage textuel (« La veille »), à la place de `d`. */
  t?: RawText;
  add?: number;
  if?: string;
  br?: Branch;
  /** Étape du CRM atteinte après ce nœud (indice dans `stages`). */
  stage?: number;
  out: [KeyRef, RawVal][];
}
export interface RawFlow {
  keys: Record<string, L>;
  stages?: L[];
  nodes: RawNode[];
  edges: RawEdge[];
  run: RawStep[];
}

/** Morceau de texte affiché; `v` : variantes (déclencheurs, « 0 2 »), `if` : condition de scénario. */
export type Seg = { text: string; v?: string; if?: string };
export type Pair = [Seg[], Seg[]];
export interface FlowNode {
  id: string;
  kind: Kind;
  icons: { name: IconName; v?: string }[];
  app: Seg[];
  title: Seg[];
  params: Pair[];
  on?: string;
  /** Colonne et rangée de la grille (la position vient du CSS : marge + indice × pas). */
  c: number;
  r: number;
  w: number;
  ind: boolean;
  /** Liaison d'arrivée droite, depuis la colonne précédente, tracée en CSS par le nœud (pas de SVG). */
  inS: boolean;
  /** Arrivée par une branche de condition : étiquette et position (relative au nœud). */
  br?: { kind: Branch; x: number; y: number };
  /** Liaison de retour (boucle) : titre du nœud visé. */
  loop?: Seg[];
}
/** Liaison tracée en SVG (courbe, branche « Non », boucle, retour à la ligne). */
export interface FlowEdge {
  d: string;
  on?: string;
}
export interface FlowStep {
  n: string;
  time: Seg[];
  title: Seg[];
  br?: Branch;
  out: Pair[];
  if?: string;
  e: string;
  stage?: number;
}
export interface Flow {
  nodes: FlowNode[];
  edges: FlowEdge[];
  steps: FlowStep[];
  /** Pour chaque étape du CRM (`stages`) : scénarios où elle est atteinte (`data-on`). */
  stageOn: (string | undefined)[];
  width: number;
  height: number;
}

/** Géométrie (unités de grille) : marge, pas de colonne et de rangée, carte, voie des boucles. */
export const GRID = { pad: 24, col: 156, row: 100, w: 124, h: 76, lane: 14 } as const;

type Combo = Record<string, boolean>;

const isL = (x: unknown): x is L => typeof x === 'object' && x !== null && 'fr' in x;

/** Variantes identiques regroupées, dans l'ordre : [valeur, « 0 2 »]; une seule valeur : pas de variante. */
function group<T>(xs: T[]): [T, string | undefined][] {
  const m = new Map<T, number[]>();
  xs.forEach((x, i) => m.set(x, [...(m.get(x) ?? []), i]));
  return m.size < 2 ? xs.slice(0, 1).map((x) => [x, undefined]) : [...m].map(([x, is]) => [x, is.join(' ')]);
}

export function segs(raw: RawText, lang: Lang): Seg[] {
  if (typeof raw === 'string') return [{ text: typo(raw, lang) }];
  if (isL(raw)) return [{ text: typo(raw[lang], lang) }];
  return group(raw.map((r) => typo(r[lang], lang))).map(([text, v]) => ({ text, v }));
}

const passes = (cond: string | undefined, c: Combo) =>
  (cond ?? '').split(' ').every((t) => !t || (t.startsWith('!') ? !c[t.slice(1)] : !!c[t]));

/** Conjonction minimale (« a !b ») qui décrit exactement `set` parmi `among`; sinon erreur de données. */
function conj(set: Combo[], among: Combo[], flags: string[], what: string): string | undefined {
  if (set.length === among.length) return undefined;
  const tokens = flags.flatMap((f) => (set.every((c) => c[f]) ? [f] : set.every((c) => !c[f]) ? [`!${f}`] : []));
  const cond = tokens.join(' ');
  if (among.filter((c) => passes(cond, c)).length !== set.length) throw new Error(`flow-model : ${what} ne se décrit pas par une conjonction de drapeaux`);
  return cond;
}

const r = (n: number) => Math.round(n);

export function buildFlow(raw: RawFlow, lang: Lang, dayTpl: string): Flow {
  const key = (k: KeyRef): Seg[] => {
    const ls = (Array.isArray(k) ? k : [k]).map((x) => {
      const l = raw.keys[x];
      if (!l) throw new Error(`flow-model : clé inconnue ${x}`);
      return { fr: l.fr + colon('fr'), en: l.en + colon('en') };
    });
    return segs(ls, lang);
  };
  const val = (v: RawVal): Seg[] => {
    if (typeof v !== 'number') return segs(v, lang);
    const s = raw.stages?.[v];
    if (!s) throw new Error(`flow-model : étape ${v} inconnue`);
    return segs(s, lang);
  };
  const pairs = (list: [KeyRef, RawVal][]): Pair[] => list.map(([k, v]) => [key(k), val(v)]);

  // Scénarios : toutes les combinaisons des drapeaux utilisés.
  const flags = [...new Set(raw.run.flatMap((s) => (s.if ?? '').split(' ').filter(Boolean).map((t) => t.replace('!', ''))))].sort();
  let combos: Combo[] = [{}];
  for (const f of flags) combos = combos.flatMap((c) => [{ ...c, [f]: false }, { ...c, [f]: true }]);

  const nodeUse = new Map<string, Combo[]>();
  const edgeUse = new Map<number, Combo[]>();
  const stepEdges = raw.run.map(() => new Set<number>());
  const stepDays = raw.run.map(() => new Map<number, Combo[]>());
  const stageUse = new Map<number, Combo[]>();

  for (const c of combos) {
    const plan = raw.run.map((s, i) => ({ s, i })).filter(({ s }) => passes(s.if, c));
    let shift = 0;
    plan.forEach(({ s, i }, k) => {
      if (!nodeUse.get(s.n)?.includes(c)) nodeUse.set(s.n, [...(nodeUse.get(s.n) ?? []), c]);
      if (s.stage !== undefined && !stageUse.get(s.stage)?.includes(c)) stageUse.set(s.stage, [...(stageUse.get(s.stage) ?? []), c]);
      shift += s.add ?? 0;
      if (s.d !== undefined) {
        const day = s.d + shift;
        stepDays[i]!.set(day, [...(stepDays[i]!.get(day) ?? []), c]);
      }
      const prev = plan[k - 1];
      if (!prev) return;
      const ei = raw.edges.findIndex(([from, to]) => from === prev.s.n && to === s.n);
      if (ei < 0) throw new Error(`flow-model : aucune liaison ${prev.s.n} → ${s.n}`);
      stepEdges[i]!.add(ei);
      if (!edgeUse.get(ei)?.includes(c)) edgeUse.set(ei, [...(edgeUse.get(ei) ?? []), c]);
    });
  }

  const KINDS: Kind[] = ['trigger', 'action', 'wait', 'condition', 'end'];
  for (const n of raw.nodes) {
    if (!KINDS.includes(n.kind) || n.at.length !== 2) throw new Error(`flow-model : nœud ${n.id} mal décrit (type ou position)`);
  }

  // Géométrie
  const box = new Map(
    raw.nodes.map((n) => [n.id, { x: GRID.pad + n.at[0] * GRID.col, y: GRID.pad + n.at[1] * GRID.row, w: Math.round(GRID.w * (n.w ?? 1)) }]),
  );
  const B = (id: string) => {
    const b = box.get(id);
    if (!b) throw new Error(`flow-model : nœud inconnu ${id}`);
    return b;
  };
  const { h, lane } = GRID;
  const R = 8;
  const chips = new Map<string, { kind: Branch; x: number; y: number }>();
  const loops = new Map<string, string>();
  let width = 0;
  let height = 0;
  for (const b of box.values()) {
    width = Math.max(width, b.x + b.w + GRID.pad);
    height = Math.max(height, b.y + h + GRID.pad);
  }

  /** Mêmes scénarios (combinaisons identiques). */
  const same = (x: Combo[] = [], y: Combo[] = []) => x.length === y.length && x.every((c) => y.includes(c));
  /** Nœuds dont la liaison d'arrivée droite est tracée en CSS (allège le SVG et le HTML). */
  const inS = new Set<string>();
  /** Indice dans le SVG de chaque liaison tracée en SVG (indice de `raw.edges` → indice du chemin). */
  const svgIndex = new Map<number, number>();

  const edges: FlowEdge[] = [];
  raw.edges.forEach(([from, to, kind], i) => {
    const a = B(from);
    const b = B(to);
    const used = edgeUse.get(i);
    if (!used) throw new Error(`flow-model : liaison ${from} → ${to} jamais parcourue`);
    const x2 = b.x;
    const y2 = b.y + h / 2;
    let x1 = a.x + a.w;
    let y1 = a.y + h / 2;
    let d: string;
    if (kind === 'no') {
      x1 = a.x + a.w / 2;
      y1 = a.y + h;
      d = `M${r(x1)} ${y1}C${r(x1)} ${r(y1 + (y2 - y1) * 0.8)} ${r(x2 - (x2 - x1) * 0.5)} ${y2} ${x2} ${y2}`;
      chips.set(to, { kind, x: r(x1 - 6 - b.x), y: r(y1 + 6 - b.y) });
    } else if (kind === 'loop' || kind === 'wrap') {
      const xa = x1 + (kind === 'loop' ? 12 : 26);
      const xb = x2 - (kind === 'loop' ? 12 : 16);
      const ly = kind === 'loop' ? Math.max(a.y, b.y) + h + lane : b.y - 22;
      const up = ly > y2 ? -R : R;
      d =
        `M${x1} ${y1}H${xa - R}Q${xa} ${y1} ${xa} ${y1 + R}V${ly - R}Q${xa} ${ly} ${xa - R} ${ly}` +
        `H${xb + R}Q${xb} ${ly} ${xb} ${ly + up}V${y2 - up}Q${xb} ${y2} ${xb + R} ${y2}H${x2}`;
      width = Math.max(width, xa + lane);
      height = Math.max(height, ly + lane);
      if (kind === 'loop') loops.set(from, to);
    } else {
      if (kind === 'yes') chips.set(to, { kind, x: r((x1 + x2) / 2 - b.x), y: r(y1 - 4 - b.y) });
      // Droite vers la colonne suivante, parcourue exactement quand le nœud d'arrivée s'exécute : tracée en CSS.
      if (y1 === y2 && x2 - x1 === GRID.col - GRID.w && !inS.has(to) && same(used, nodeUse.get(to))) {
        inS.add(to);
        return;
      }
      const k = Math.max((x2 - x1) / 2, 28);
      d = y1 === y2 ? `M${x1} ${y1}H${x2}` : `M${x1} ${y1}C${r(x1 + k)} ${y1} ${r(x2 - k)} ${y2} ${x2} ${y2}`;
    }
    // Port d'entrée : pastille neutre dessinée par le nœud d'arrivée (CSS), commune à toutes ses liaisons entrantes.
    svgIndex.set(i, edges.length);
    edges.push({ d, on: conj(used, combos, flags, `la liaison ${from} → ${to}`) });
  });

  const titleOf = new Map(raw.nodes.map((n) => [n.id, segs(n.title, lang)]));
  const nodes: FlowNode[] = raw.nodes.map((n) => {
    const b = B(n.id);
    const used = nodeUse.get(n.id);
    if (!used) throw new Error(`flow-model : nœud ${n.id} jamais exécuté`);
    const icons = (Array.isArray(n.icon) ? n.icon : [n.icon]) as IconName[];
    const loopTo = loops.get(n.id);
    return {
      id: n.id,
      kind: n.kind,
      icons: group(icons).map(([name, v]) => ({ name, v })),
      app: segs(n.app, lang),
      title: titleOf.get(n.id)!,
      params: pairs(n.params),
      on: conj(used, combos, flags, `le nœud ${n.id}`),
      c: n.at[0],
      r: n.at[1],
      w: b.w,
      ind: !!n.ind,
      inS: inS.has(n.id),
      br: chips.get(n.id),
      loop: loopTo ? titleOf.get(loopTo) : undefined,
    };
  });

  const steps: FlowStep[] = raw.run.map((s, i) => {
    let time: Seg[];
    if (s.t !== undefined) time = segs(s.t, lang);
    else {
      const groups = [...stepDays[i]!.entries()];
      const among = groups.flatMap(([, cs]) => cs);
      const own = new Set((s.if ?? '').split(' '));
      time = groups.map(([day, cs]) => {
        const cond = conj(cs, among, flags, `le jour de l'étape ${i + 1}`)
          ?.split(' ')
          .filter((t) => !own.has(t))
          .join(' ');
        return { text: dayTpl.replace('{n}', String(day)), if: cond || undefined };
      });
    }
    return {
      n: s.n,
      time,
      title: titleOf.get(s.n)!,
      br: s.br,
      out: pairs(s.out),
      if: s.if,
      e: [...stepEdges[i]!].flatMap((ei) => (svgIndex.has(ei) ? [svgIndex.get(ei)!] : [])).join(' '),
      stage: s.stage,
    };
  });

  const stageOn = (raw.stages ?? []).map((_, i) => {
    const used = stageUse.get(i);
    if (!used) throw new Error(`flow-model : étape du CRM ${i} jamais atteinte`);
    return conj(used, combos, flags, `l'étape du CRM ${i}`);
  });

  return { nodes, edges, steps, stageOn, width, height };
}
