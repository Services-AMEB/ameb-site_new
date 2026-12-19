/**
 * Valeurs affichées par la démo de tri (simulation, ADR-012) : le même code remplit les champs
 * `data-v` au build (premier exemple, lisible sans JS) et dans le navigateur (autres exemples, texte libre).
 * La structure et les libellés fixes sont dans DemoTriage.astro; ici, seulement ce qui change.
 * Tout texte venu du message passe par escapeHtml; les libellés arrivent déjà typographiés.
 * Références et numéros (« AO-2027-014 », « 555-0187 ») insécables : jamais coupés à leur trait d'union.
 */
import { draftReply, escapeHtml as h, formatDate, highlight, type Category, type Lang, type Priority, type ReplyKit, type Signal, type TriageResult } from './triage.ts';

/** Libellés utilisés par le rendu (src/data/demos/triage.json → ui). */
export type ViewText = Record<
  | 'received' | 'today' | 'confidence' | 'lang' | 'tone' | 'also' | 'noSignal' | 'prioWhy' | 'deadline'
  | 'dueClient' | 'dueSla' | 'missing' | 'qty' | 'dateInfo' | 'dueOther',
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
  const n = (w: number) => (w > 0 ? '+' : '−') + Math.abs(w).toLocaleString(L);
  const pct = (p: number) => `${p}${fr ? '\u00a0' : ''}%`;
  const date = (d: string) => formatDate(d, L, r.received);
  const kv = (k: string, val: string) => `${k}${c} ${val}`;
  const said = (g: Signal) => (g.s < 0 ? kv(u.tone.toLowerCase(), u.tones.frustre) : q(r.text.slice(g.s, g.e)));
  const note = (s: string) => ` <span class="dt__why">(${s})</span>`;
  const e = r.entities;
  const nw = (s: string) => s.replace(/\b(?:[A-Z]+|\d+)-\d[\d-]*/g, '<span class="nw">$&</span>');
  const prio = v.prio[r.priority].toLowerCase();
  const label = (k: Category) => v.cats[k].l;

  // Une barre par catégorie qui a des indices, avec ses indices (un terme répété ne compte qu'une fois) :
  // chaque passage surligné est ainsi expliqué.
  const seen = new Set<string>();
  const unique = r.signals.filter((g) => g.k === 'c' && !seen.has(g.cat! + g.t) && seen.add(g.cat! + g.t));
  const bars = r.scores.map(({ c: k, p }) => {
    const list = unique.filter((g) => g.cat === k).map((g) => `${said(g)} ${n(g.w)}`);
    return `<li><span>${label(k)}</span><span class="dt__bv">${pct(p)}</span><span class="dt__bar" style="--w:${p}%"></span><span class="dt__sig">${list.join(' · ')}</span></li>`;
  });
  const why = r.signals.filter((g) => g.k === 'p').map((g) => `${said(g)}${g.days ? ` (${u.deadline.replace('{n}', String(g.days))})` : ''} ${n(g.w)}`);

  // Informations repérées
  const due = r.due;
  const facts = (
    [
      [u.received, [received]],
      [v.fields.email, [e.email]],
      [v.fields.phone, [e.phone]],
      [v.fields.amount, e.amounts],
      [u.qty, e.quantities],
      [v.fields.reference, e.refs.map((x) => x.v)],
      [v.fields.date, [due && date(due.iso)]],
      // Autres échéances (marqueur moins fort que celle retenue), puis dates sans marqueur d'échéance.
      [u.dueOther, e.dates.filter((d) => d !== due && d.w).map((d) => date(d.iso))],
      [u.dateInfo, e.dates.filter((d) => d !== due && !d.w).map((d) => date(d.iso))],
    ] as [string, (string | undefined)[]][]
  )
    .map(([k, x]) => [k, h(x.filter(Boolean).join(', '))])
    .filter(([, x]) => x);
  const or = (x?: string) => (x ? h(x) : `<span class="dt__why">${u.missing}</span>`);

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
    bars: nw(bars.join('')) || `<li>${u.noSignal}</li>`,
    prio: kv(u.prioWhy.replace('{p}', prio).replace(/^./, (x) => x.toUpperCase()), why.join(' · ') || u.noSignal),
    fields: nw(facts.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('') + (facts[1] ? '' : `<div><dt>${v.fields.none}</dt></div>`)),
    // Adresse : coupure permise avant « @ » seulement (fiche étroite)
    contact: e.name || !e.email ? or(e.name) : h(e.email).replace('@', '<wbr>@'),
    org: or(e.org),
    stage: v.stages[r.stage] + (r.stageWhy ? note(q(r.stageWhy)) : ''),
    team: v.teams[r.team]!,
    task: v.cats[r.category].t + (e.refs[0] ? ` · ${nw(h(e.refs[0].v))}` : ''),
    due: date(r.taskDue) + note(due ? u.dueClient : u.dueSla.replace('{p}', prio)),
    reply: nw(h(draftReply(r, kit))),
  };
}
