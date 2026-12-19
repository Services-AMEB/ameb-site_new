/**
 * Valeurs affichées par la démo de tri (simulation, ADR-012) : le même code remplit les champs
 * `data-v` au build (premier exemple, lisible sans JS) et dans le navigateur (autres exemples, texte libre).
 * La structure et les libellés fixes sont dans DemoTriage.astro; ici, seulement ce qui change.
 * Tout texte venu du message passe par escapeHtml; les libellés arrivent déjà typographiés.
 */
import { draftReply, escapeHtml as h, formatDate, highlight, type Category, type Lang, type Priority, type ReplyKit, type Signal, type TriageResult } from './triage.ts';

/** Libellés utilisés par le rendu (src/data/demos/triage.json → ui). */
export type ViewText = Record<
  | 'received' | 'today' | 'confidence' | 'lang' | 'tone' | 'also' | 'noSignal' | 'prioWhy' | 'deadline'
  | 'dueClient' | 'dueSla' | 'missing' | 'qty' | 'dateInfo' | 'draftIn',
  string
> & { langs: Record<Lang, string>; tones: Record<TriageResult['tone'], string> };

export interface View {
  lang: Lang;
  /** Deux-points typographié (« : » précédé d'une insécable en français). */
  colon: string;
  cats: Record<Category, { l: string; t: string }>;
  stages: Record<string, string>;
  teams: Record<string, string>;
  prio: Record<Priority, string>;
  fields: Record<'email' | 'phone' | 'amount' | 'date' | 'reference' | 'none', string>;
  u: ViewText;
}

/** Champs remplis : clé `data-v` → HTML. */
export function renderAnalysis(r: TriageResult, v: View, kit: ReplyKit, received: string): Record<string, string> {
  const { lang: L, colon: c, u } = v;
  const fr = L === 'fr';
  const q = (s: string) => (fr ? `«\u00a0${h(s)}\u00a0»` : `“${h(s)}”`);
  const n = (w: number) => (w > 0 ? '+' : '−') + String(Math.abs(w)).replace('.', fr ? ',' : '.');
  const pct = (p: number) => `${p}${fr ? '\u00a0' : ''}%`;
  const date = (d: string) => formatDate(d, L, r.received);
  const kv = (k: string, val: string) => `${k}${c} ${val}`;
  const said = (g: Signal) => (g.s < 0 ? kv(u.tone.toLowerCase(), u.tones.frustre) : q(r.text.slice(g.s, g.e)));
  const note = (s: string) => ` <span class="dt__why">(${s})</span>`;
  const e = r.entities;
  const prio = v.prio[r.priority].toLowerCase();
  const label = (k: Category) => v.cats[k].l;

  // Pistes en barres, chacune avec ses indices (un terme répété ne compte qu'une fois)
  const seen = new Set<string>();
  const unique = r.signals.filter((g) => g.k === 'c' && !seen.has(g.cat! + g.t) && seen.add(g.cat! + g.t));
  const bars = r.scores.map(({ c: k, p }) => {
    const list = unique.filter((g) => g.cat === k).map((g) => `${said(g)} ${n(g.w)}`);
    return `<li><span>${label(k)}</span><span class="dt__bv">${pct(p)}</span><span class="dt__bar" style="--w:${p}%"></span>${list[0] ? `<span class="dt__sig">${list.join(' · ')}</span>` : ''}</li>`;
  });
  const why = r.signals.filter((g) => g.k === 'p').map((g) => `${said(g)}${g.days === undefined ? '' : ` (${g.days ? u.deadline.replace('{n}', String(g.days)) : u.today})`} ${n(g.w)}`);

  // Informations repérées
  const due = r.due;
  const facts = [
    [u.received, received],
    [v.fields.email, e.email && h(e.email)],
    [v.fields.phone, e.phone && h(e.phone)],
    [v.fields.amount, h(e.amounts.join(', '))],
    [u.qty, h(e.quantities.join(', '))],
    [v.fields.reference, h(e.refs.map((x) => x.v).join(', '))],
    [v.fields.date, due && date(due.iso)],
    [u.dateInfo, e.dates.filter((d) => d !== due).map((d) => date(d.iso)).join(', ')],
  ].filter(([, x]) => x);
  const miss = `<span class="dt__why">${u.missing}</span>`;

  return {
    category: label(r.category),
    priority: v.prio[r.priority],
    meta: [
      r.confidence && kv(u.confidence, pct(r.confidence)),
      kv(u.lang, u.langs[r.lang]),
      kv(u.tone, u.tones[r.tone]),
      r.secondary[0] && kv(u.also, r.secondary.map(label).join(', ')),
    ]
      .filter(Boolean)
      .join(' · '),
    text: highlight(r.text, r.signals),
    bars: bars.join('') || `<li>${u.noSignal}</li>`,
    prio: kv(u.prioWhy.replace('{p}', prio).replace(/^./, (x) => x.toUpperCase()), why.join(' · ') || u.noSignal),
    fields: facts.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('') + (facts[1] ? '' : `<div><dt>${v.fields.none}</dt></div>`),
    contact: e.name || e.email ? h((e.name || e.email)!) : miss,
    org: e.org ? h(e.org) : miss,
    stage: v.stages[r.stage] + (r.stageWhy ? note(q(r.stageWhy)) : ''),
    team: v.teams[r.team]!,
    task: v.cats[r.category].t + (e.refs[0] ? ` · ${h(e.refs[0].v)}` : ''),
    due: date(r.taskDue) + note(due ? u.dueClient : u.dueSla.replace('{p}', prio)),
    lang: u.draftIn.replace('{lang}', u.langs[r.lang]),
    reply: h(draftReply(r, kit)),
  };
}
