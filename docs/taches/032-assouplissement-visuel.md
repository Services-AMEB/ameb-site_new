# Tâche 032 — Assouplissement visuel (jetons et ADR-012)

- Statut : fait
- Branche : `claude/magical-curie-2l5j6q`

## Objectif
Permettre une direction plus moderne (sections sombres, dégradés subtils, bento) sans perdre les garde-fous du brief.

## Fichiers
`docs/decisions/ADR-012-assouplissement-visuel.md`, `src/styles/tokens.css`, `docs/brief.md` (§4, renvoi).

## Critères d’acceptation
- Nouveaux jetons : `--ink-950/900/800`, `--jade-400`, `--on-dark-2`, `--alert-100`, `--amber-*`, `--grad-*`, `--radius-xl`, `--shadow-2`, `--shadow-dark`, `--fs-display`, `--fs-eyebrow`.
- Contrastes texte ≥ 4,5:1 vérifiés (ADR-012).

## Vérification
```bash
npm run lint && npm run check
```
