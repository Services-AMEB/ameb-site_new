/**
 * Rappel du réseau du hero dans le reste de l'accueil (tâche 045, ESSAI : trois variantes à comparer
 * sur l'aperçu, une seule sera gardée). Même idée que le hero (ADR-021) : un sol vu en perspective,
 * des nœuds et des liaisons tracés sur le sol puis projetés; ici tout est dessiné en points (effet tramé).
 * Chaque point est un segment de longueur quasi nulle à bout rond (« M x y h.01 ») : un seul <path> par
 * classe de points (taille et intensité), calculé au build, aucune image ni dépendance.
 */

export type DotClass = 'near' | 'mid' | 'far';
export interface Layer {
  w: number;
  h: number;
  /** Chemins par classe de points. */
  d: Partial<Record<DotClass, string>>;
}

type P = { x: number; y: number };
type G = { gx: number; gz: number };
interface Floor {
  vpx: number;
  hor: number;
  depth: number;
  spread: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Générateur pseudo-aléatoire déterministe (mêmes points à chaque build). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const project = (f: Floor, { gx, gz }: G): P => ({ x: f.vpx + (gx * f.spread) / gz, y: f.hor + f.depth / gz });
const cls = (gz: number): DotClass => (gz < 1.9 ? 'near' : gz < 3.6 ? 'mid' : 'far');

class Dots {
  private out: Record<DotClass, string[]> = { near: [], mid: [], far: [] };
  constructor(
    private w: number,
    private h: number,
  ) {}
  add(p: P, c: DotClass) {
    if (p.x < 1 || p.y < 1 || p.x > this.w - 1 || p.y > this.h - 1) return;
    this.out[c].push(`M${r1(p.x)} ${r1(p.y)}h.01`);
  }
  layer(): Layer {
    const d: Layer['d'] = {};
    for (const c of ['near', 'mid', 'far'] as const) if (this.out[c].length) d[c] = this.out[c].join('');
    return { w: this.w, h: this.h, d };
  }
}

/** Courbe tracée sur le sol (cubique de a vers b, tangentes vers l'avant), projetée puis semée de points
 * espacés à l'écran selon la profondeur : serrés au loin, plus espacés au premier plan. */
function groundCurve(dots: Dots, f: Floor, a: G, b: G, gap = 6, from = 0, to = 1, shift: P = { x: 0, y: 0 }) {
  const steps = 240;
  const c1 = { gx: a.gx, gz: a.gz + (b.gz - a.gz) * 0.45 };
  const c2 = { gx: b.gx, gz: b.gz - (b.gz - a.gz) * 0.45 };
  let prev: P | undefined;
  let run = gap;
  for (let i = Math.round(from * steps); i <= Math.round(to * steps); i++) {
    const t = i / steps;
    const u = 1 - t;
    const g = {
      gx: u * u * u * a.gx + 3 * u * u * t * c1.gx + 3 * u * t * t * c2.gx + t * t * t * b.gx,
      gz: u * u * u * a.gz + 3 * u * u * t * c1.gz + 3 * u * t * t * c2.gz + t * t * t * b.gz,
    };
    const q = project(f, g);
    const p = { x: q.x + shift.x, y: q.y + shift.y };
    if (prev) run += Math.hypot(p.x - prev.x, p.y - prev.y);
    const step = gap * Math.min(1.6, Math.max(0.55, 2.2 / Math.sqrt(g.gz)));
    if (run >= step) {
      dots.add(p, cls(g.gz));
      run = 0;
    }
    prev = p;
  }
}

/** Nœud : ellipse aplatie par la perspective, tracée en points. */
function node(dots: Dots, f: Floor, g: G, shift: P = { x: 0, y: 0 }) {
  const q = project(f, g);
  const p = { x: q.x + shift.x, y: q.y + shift.y };
  const rx = 44 / g.gz;
  const n = Math.max(8, Math.round(rx * 1.1));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    dots.add({ x: p.x + Math.cos(a) * rx, y: p.y + Math.sin(a) * rx * 0.36 }, cls(g.gz));
  }
}

/** Ligne de points droite (horizon, rangée du sol), de plus en plus clairsemée vers `fadeTo`. */
function row(dots: Dots, y: number, x0: number, x1: number, gap: number, c: DotClass, fade = 0) {
  let x = x0;
  let k = gap;
  while (x <= x1) {
    dots.add({ x, y }, c);
    k *= 1 + fade;
    x += k;
  }
}

/* ---------- Réseau du sol (rangées de nœuds, ramifications et jonctions), comme le hero ---------- */
interface Net {
  nodes: G[];
  links: [G, G][];
}

/** Rangées [profondeur, nombre de nœuds, demi-largeur]; chaque nœud rejoint un ou deux nœuds de la rangée suivante. */
function network(seed: number, rows: [number, number, number][]): Net {
  const rnd = rng(seed);
  const grid: G[][] = rows.map(([gz, n, span]) =>
    Array.from({ length: n }, (_, i) => ({
      gx: n === 1 ? 0 : -span + (i * 2 * span) / (n - 1) + (rnd() - 0.5) * (span / n),
      gz: gz * (0.94 + rnd() * 0.12),
    })),
  );
  const links: [G, G][] = [];
  for (let r = 0; r < grid.length - 1; r++) {
    const here = grid[r]!;
    const next = grid[r + 1]!;
    for (const [i, a] of here.entries()) {
      const j = Math.round((i * (next.length - 1)) / Math.max(1, here.length - 1));
      links.push([a, next[j]!]);
      const k = j + (rnd() < 0.5 ? -1 : 1);
      if (rnd() < 0.5 && next[k]) links.push([a, next[k]]);
    }
  }
  return { nodes: grid.flat(), links };
}

const ROWS: [number, number, number][] = [
  [6.5, 6, 4.2],
  [3.9, 5, 3.2],
  [2.5, 5, 2.4],
  [1.6, 4, 1.6],
  [1.1, 3, 1.1],
];

/* ---------- A : réseau en pointillés qui raconte (éparpillé → relié → convergent) ---------- */

/** A, « Ce qui ralentit vos équipes » : le réseau, mais ses liaisons s'interrompent (rien n'est relié). */
export function aScattered(): Layer {
  // Bande du haut de la section, à droite du titre : rien sous les paragraphes
  const w = 1100;
  const h = 260;
  const f: Floor = { vpx: 760, hor: 28, depth: 220, spread: 300 };
  const dots = new Dots(w, h);
  const rnd = rng(11);
  row(dots, f.hor, 300, w, 6, 'far');
  const net = network(21, ROWS);
  for (const g of net.nodes) node(dots, f, g);
  for (const [a, b] of net.links) {
    // Chaque liaison part d'un nœud et s'arrête avant l'autre : des bouts qui ne se rejoignent pas
    const cut = 0.2 + rnd() * 0.3;
    if (rnd() < 0.5) groundCurve(dots, f, a, b, 6, 0, cut);
    else groundCurve(dots, f, a, b, 6, 1 - cut, 1);
  }
  return dots.layer();
}

/** A, « Comment ameb vous aide » : le même réseau, entièrement relié. */
export function aLinked(): Layer {
  const w = 1100;
  const h = 250;
  const f: Floor = { vpx: 780, hor: 26, depth: 210, spread: 290 };
  const dots = new Dots(w, h);
  row(dots, f.hor, 300, w, 6, 'far');
  const net = network(21, ROWS);
  for (const g of net.nodes) node(dots, f, g);
  for (const [a, b] of net.links) groundCurve(dots, f, a, b);
  return dots.layer();
}

/** A, appel final : les branches convergent vers un seul nœud, au centre, sous le bouton. */
export function aConverge(): Layer {
  const w = 1600;
  const h = 460;
  const f: Floor = { vpx: 800, hor: 30, depth: 390, spread: 560 };
  const dots = new Dots(w, h);
  row(dots, f.hor, 0, w, 6, 'far');
  const net = network(41, [
    [7, 9, 6.5],
    [4, 7, 4.2],
    [2.4, 5, 2.4],
    [1.5, 3, 1.1],
    [1.05, 1, 0],
  ]);
  for (const g of net.nodes) node(dots, f, g);
  for (const [a, b] of net.links) groundCurve(dots, f, a, b);
  return dots.layer();
}

/* ---------- B : bandes de fondu entre les sections (tramé ordonné, immobile) ---------- */

/** B : en haut d'une section, le sol se dissout en rangées de points de plus en plus clairsemées,
 * traversées par quelques liaisons du réseau qui s'y perdent. */
export function bBand(seed: number): Layer {
  const w = 1600;
  const h = 180;
  const dots = new Dots(w, h);
  for (let i = 0; i < 13; i++) {
    const gap = 6 + i * i * 0.8;
    const c: DotClass = i < 3 ? 'near' : i < 7 ? 'mid' : 'far';
    row(dots, 4 + i * 13, ((i % 2) * gap) / 2, w, gap, c);
  }
  const f: Floor = { vpx: 1150, hor: -160, depth: 320, spread: 520 };
  const net = network(seed, [
    [2.6, 5, 3.4],
    [1.5, 4, 2.4],
    [0.95, 3, 1.6],
  ]);
  for (const [a, b] of net.links) groundCurve(dots, f, a, b, 7);
  return dots.layer();
}

/* ---------- C : explosion du réseau (fragments qui s'écartent, puis reformés) ---------- */

/** C : le réseau du hero découpé en fragments (chaque liaison, chaque nœud) écartés du point de fuite
 * selon `burst` (0 = réseau formé), répartis en trois profondeurs qui glissent chacune à sa vitesse. */
export function cBurst(burst: number, seed: number): Record<DotClass, Layer> {
  const w = 1600;
  const h = 720;
  const f: Floor = { vpx: 1000, hor: 60, depth: 520, spread: 420 };
  const layers = { near: new Dots(w, h), mid: new Dots(w, h), far: new Dots(w, h) };
  const rnd = rng(seed);
  const net = network(seed, ROWS);
  const center = { x: f.vpx, y: f.hor };
  const away = (g: G): P => {
    const p = project(f, g);
    const k = burst * (0.25 + rnd() * 0.6);
    return { x: (p.x - center.x) * k + (rnd() - 0.5) * burst * 60, y: (p.y - center.y) * k * 0.7 + (rnd() - 0.5) * burst * 40 };
  };
  const depth = (): DotClass => (['near', 'mid', 'far'] as const)[Math.floor(rnd() * 3)]!;
  for (const [a, b] of net.links) {
    const mid = { gx: (a.gx + b.gx) / 2, gz: (a.gz + b.gz) / 2 };
    groundCurve(layers[depth()], f, a, b, 6, 0, 1, away(mid));
  }
  for (const g of net.nodes) node(layers[depth()], f, g, away(g));
  return { near: layers.near.layer(), mid: layers.mid.layer(), far: layers.far.layer() };
}
