/**
 * public/_redirects (tâche 038) : chaque ancienne adresse redirige de façon permanente vers une
 * page qui existe dans la table des routes, et aucune page actuelle n'est redirigée.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROUTES, LOCALES, type RouteKey } from '../../src/i18n/routes.ts';

const lines = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));
const current = new Set<string>((Object.keys(ROUTES) as RouteKey[]).flatMap((k) => LOCALES.map((lang) => ROUTES[k][lang])));

test('redirections : format « source destination 301 »', () => {
  assert.ok(lines.length > 0);
  for (const line of lines) assert.match(line, /^\/\S* \/\S* 301$/, line);
});

test('redirections : chaque destination est une page existante', () => {
  for (const line of lines) {
    const [, to] = line.split(' ');
    assert.ok(current.has(to!), `${line} : destination inconnue`);
  }
});

test('redirections : aucune page actuelle n’est redirigée', () => {
  for (const line of lines) {
    const [from] = line.split(' ');
    const base = from!.replace(/\*$/, '');
    for (const path of current) assert.ok(!(path === from || (from!.endsWith('*') && path.startsWith(base))), `${line} masque ${path}`);
  }
});
