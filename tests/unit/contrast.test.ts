/**
 * Contraste du thème sombre « encre » (ADR-017).
 * Les fonds sont des paliers unis (plus de dégradé ni de verre), mais la scène silo (ADR-014) garde les
 * siens : axe ne sait pas les mesurer (« à vérifier »), on calcule donc ici chaque couleur de texte
 * contre chaque fond. Les valeurs viennent de src/styles/tokens.css : changer un jeton relance la vérification.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

type Rgb = [number, number, number];

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
// Thème par défaut seulement : .theme-light redéfinit les jetons pour les fenêtres de démo.
const dark = css.slice(0, css.search(/^\s*\.theme-light\s*\{/m));
const raw = new Map<string, string>();
for (const m of dark.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) if (!raw.has(m[1]!)) raw.set(m[1]!, m[2]!.trim());

function token(name: string): Rgb {
  let value = raw.get(name);
  for (let i = 0; value?.startsWith('var(') && i < 5; i++) value = raw.get(value.slice(4, -1).trim());
  const hex = value?.match(/^#([0-9a-f]{6})$/i)?.[1];
  assert.ok(hex, `jeton ${name} : couleur hexadécimale attendue (reçu « ${value} »)`);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/** Superpose une couleur semi-transparente sur un fond opaque. */
const over = (top: Rgb, alpha: number, base: Rgb) => base.map((c, i) => top[i]! * alpha + c * (1 - alpha)) as Rgb;

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const white = token('--white');

const ALL = ['--color-heading', '--color-text', '--color-text-2', '--color-muted', '--color-link', '--color-danger'];

/** Chaque palier du thème et les textes qu'on y pose. */
const BACKGROUNDS: Record<string, { bg: Rgb; texts: string[] }> = {
  'page (--bg)': { bg: token('--bg'), texts: ALL },
  'section alternée (--bg-alt)': { bg: token('--bg-alt'), texts: ALL },
  'carte (--surface)': { bg: token('--surface'), texts: ALL },
  'carte survolée, élément en relief (--surface-2)': { bg: token('--surface-2'), texts: ALL },
  'pastille (--color-tint)': { bg: token('--color-tint'), texts: ALL },
  'pied de page (--bg-deep)': { bg: token('--bg-deep'), texts: [...ALL, '--color-on-strong-2'] },
  // Scène silo (ADR-014, inchangée) : fond le plus clair de sa fenêtre.
  'scène silo (--cosmos-800)': { bg: token('--cosmos-800'), texts: ALL },
};

for (const [label, { bg, texts }] of Object.entries(BACKGROUNDS)) {
  test(`contraste ≥ 4,5:1 sur ${label}`, () => {
    for (const name of texts) {
      const r = ratio(token(name), bg);
      assert.ok(r >= 4.5, `${name} sur ${label} : ${r.toFixed(2)}:1`);
    }
  });
}

test('contraste ≥ 4,5:1 : texte blanc sur les fonds d’action', () => {
  const pairs: [string, Rgb, Rgb][] = [
    ['blanc sur bouton (--color-action)', white, token('--color-action')],
    ['blanc sur bouton survolé (--color-action-hover)', white, token('--color-action-hover')],
    // Tuiles d'outils du hero écrites en toutes lettres (ADR-017) : encre foncée sur la couleur de la marque.
    ['--tool-word sur Zapier', token('--tool-word'), token('--brand-zapier')],
    ['--tool-word sur Rewst', token('--tool-word'), token('--brand-rewst')],
    ['blanc sur brique reliée (--jade-700 + reflet de 10 %)', white, over(white, 0.1, token('--jade-700'))],
    ['blanc sur brique en silo (ardoise + 16 % de blanc)', white, over(white, 0.16, over(token('--slate-600'), 0.46, token('--cosmos-900')))],
  ];
  for (const [label, fg, bg] of pairs) {
    const r = ratio(fg, bg);
    assert.ok(r >= 4.5, `${label} : ${r.toFixed(2)}:1`);
  }
});

test('contraste ≥ 3:1 : contours de champ et anneau de focus sur le fond de page', () => {
  for (const name of ['--color-control-line', '--color-focus']) {
    const r = ratio(token(name), token('--surface'));
    assert.ok(r >= 3, `${name} sur --surface : ${r.toFixed(2)}:1`);
  }
});
