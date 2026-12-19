/**
 * Exécution simulée des démos « flux » (WorkflowCanvas, ADR-012) : aucun appel réseau.
 *
 * Le serveur rend l'état final (tous les nœuds exécutés, journal complet); le CSS masque ce que le
 * scénario coché n'exécute pas (`data-if` / `data-on`). Ce script ajoute « Exécuter le flux »
 * (nœud par nœud, environ 450 ms chacun; instantané si le mouvement est réduit ou coupé, même en
 * cours d'exécution), « Pas à pas », « Réinitialiser » et l'inspection d'un nœud (paramètres,
 * dernière sortie). Le journal réutilise les entrées rendues par le serveur : rien n'est recalculé ici.
 */
const STEP_MS = 450;
const SAY_MS = 60;

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)');
const instant = () => reduce().matches || document.documentElement.dataset.motion === 'paused';

/** Prépare la démo n° `k`; renvoie ce qu'il faut faire quand la préférence de mouvement change. */
function setup(root: HTMLElement, k: number): (() => void) | undefined {
  const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s);
  const qa = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  const log = q('[data-log]');
  const tools = q('[data-tools]');
  const runBtn = q<HTMLButtonElement>('[data-run]');
  const stepBtn = q<HTMLButtonElement>('[data-step]');
  const resetBtn = q<HTMLButtonElement>('[data-reset]');
  if (!log || !tools || !runBtn || !stepBtn || !resetBtn) return undefined;

  const entries = [...log.children] as HTMLElement[];
  const nodes = qa('[data-node]');
  /** Liaisons dans l'ordre du rendu : `data-e` d'une entrée du journal donne leurs indices. */
  const edges = qa<SVGElement>('.wf__svg path');
  const scroller = log.parentElement;
  const empty = q('[data-log-empty]');
  const params = q('[data-params]');
  const out = q('[data-out]');
  const outEmpty = q('[data-out-empty]');
  const frame = q('[data-frame]');
  const live = q('[data-live]');
  const stages = qa('[data-stage-bar] > li');
  const stageName = q('[data-stage-name]');
  const dTitle = q('[data-dtitle]');
  const dApp = q('[data-dapp]');
  const s = q('[data-wf-strings]')?.dataset ?? {};

  const node = (id = '') => nodes.find((n) => n.dataset.node === id);
  const flag = (f: string) => !!q(`[data-flag="${f}"]:checked`);
  /** Condition de scénario d'un élément (« a !b ») : vraie si chaque drapeau est dans l'état voulu. */
  const ok = (el: Element) =>
    (el.getAttribute('data-if') ?? el.getAttribute('data-on') ?? '')
      .split(' ')
      .every((t) => !t || (t.startsWith('!') ? !flag(t.slice(1)) : flag(t)));

  /** Annonce : la zone est vidée puis remplie un peu plus tard, pour qu'un même texte soit relu. */
  let sayTimer = 0;
  const say = (text = '') => {
    if (!live) return;
    window.clearTimeout(sayTimer);
    live.textContent = '';
    sayTimer = window.setTimeout(() => {
      live.textContent = text;
    }, SAY_MS);
  };

  let plan: HTMLElement[] = [];
  let done = 0;
  let pending = -1;
  let timer = 0;
  /** Exécution animée en cours (minuterie active). */
  let auto = false;
  let selected = nodes[0]?.dataset.node ?? '';

  const stop = () => {
    window.clearTimeout(timer);
    auto = false;
  };

  /** Étapes du CRM : seules celles que l'occasion a réellement atteintes sont pleines; la dernière est l'étape courante. */
  const setStages = (list: HTMLElement[]) => {
    const got = list.map((e) => Number(e.dataset.stage)).filter((n) => Number.isFinite(n));
    const cur = got.length ? got[got.length - 1]! : -1;
    stages.forEach((li, j) => {
      li.toggleAttribute('data-x', got.includes(j));
      if (j === cur) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    if (stageName) stageName.textContent = stages[cur]?.textContent?.trim() || s.stageNone || '';
  };

  const executed = () => (root.classList.contains('is-live') ? ([...log.children] as HTMLElement[]) : entries.filter(ok));

  const select = (id: string) => {
    selected = id;
    for (const n of nodes) n.querySelector('button')?.setAttribute('aria-pressed', String(n.dataset.node === id));
    // Inspecteur : titre, outil et paramètres du nœud (contenu rendu par le serveur, variantes comprises).
    const n = node(id);
    if (n) {
      if (dTitle) dTitle.innerHTML = n.querySelector('.wf-title')?.innerHTML ?? '';
      if (dApp) dApp.innerHTML = n.querySelector('.wf-card > :nth-child(2)')?.innerHTML ?? '';
      if (params) params.innerHTML = n.querySelector(':scope > dl')?.innerHTML ?? '';
    }
    const last = executed()
      .filter((e) => e.dataset.n === id)
      .pop();
    const dl = last?.querySelector('dl');
    out?.replaceChildren(...(dl ? [dl.cloneNode(true)] : []));
    if (outEmpty) outEmpty.hidden = !!dl;
  };

  /** Efface l'état d'exécution : hors `.is-live`, le CSS montre l'état final du scénario coché. */
  const wipe = () => {
    for (const n of nodes) delete n.dataset.st;
    for (const e of edges) e.classList.remove('is-x');
  };

  /** État final du scénario coché (celui du rendu serveur). */
  const showFinal = () => {
    stop();
    pending = -1;
    root.classList.remove('is-live');
    wipe();
    log.replaceChildren(...entries);
    if (empty) empty.hidden = true;
    setStages(entries.filter(ok));
    select(selected);
  };

  /** Flux prêt à s'exécuter : rien d'exécuté, journal vide. */
  const clear = () => {
    stop();
    pending = -1;
    done = 0;
    plan = entries.filter(ok);
    root.classList.add('is-live');
    wipe();
    log.replaceChildren();
    if (empty) empty.hidden = false;
    setStages([]);
    select(selected);
  };

  /** Défile le canevas (pas la page) pour garder le nœud en vue, s'il déborde de son cadre. */
  const follow = (n: HTMLElement | undefined) => {
    if (!n || !frame || frame.scrollWidth <= frame.clientWidth) return;
    const a = n.getBoundingClientRect();
    const b = frame.getBoundingClientRect();
    const dx = a.left + a.width / 2 - (b.left + b.width / 2);
    if (Number.isFinite(dx)) frame.scrollLeft += dx;
  };

  const start = (k: number) => {
    const e = plan[k];
    if (!e) return;
    for (const i of (e.dataset.e ?? '').split(' ')) {
      const p = i ? edges[Number(i)] : undefined;
      if (p && ok(p)) p.classList.add('is-x');
    }
    const n = node(e.dataset.n);
    if (n) n.dataset.st = 'run';
    follow(n);
    pending = k;
  };

  const finish = (k: number) => {
    const e = plan[k];
    if (!e) return;
    const n = node(e.dataset.n);
    if (n) n.dataset.st = 'done';
    log.append(e);
    if (empty) empty.hidden = true;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    setStages([...log.children] as HTMLElement[]);
    select(e.dataset.n ?? '');
    done = k + 1;
    pending = -1;
  };

  /** Termine d'un coup ce qui reste à exécuter. */
  const finishAll = () => {
    stop();
    if (pending >= 0) finish(pending);
    while (done < plan.length) {
      start(done);
      finish(done);
    }
  };

  /** Horodatage et nœud d'une entrée du journal, tels qu'affichés (variantes masquées exclues). */
  const heading = (k: number) =>
    [...(plan[k]?.children ?? [])]
      .filter((c): c is HTMLElement => c instanceof HTMLElement && c.tagName !== 'DL')
      .map((c) => c.innerText)
      .join(' ');

  const tick = () => {
    if (pending >= 0) finish(pending);
    if (done >= plan.length) {
      stop();
      say(s.done);
      return;
    }
    start(done);
    auto = true;
    timer = window.setTimeout(tick, STEP_MS);
  };

  runBtn.addEventListener('click', () => {
    clear();
    if (instant()) {
      finishAll();
      say(s.done);
      return;
    }
    say(s.start);
    tick();
  });

  stepBtn.addEventListener('click', () => {
    stop();
    if (pending >= 0) finish(pending);
    else {
      if (!root.classList.contains('is-live') || done >= plan.length) clear();
      start(done);
      finish(done);
    }
    const msg = (s.stepped ?? '')
      .replace('{i}', String(done))
      .replace('{n}', String(plan.length))
      .replace('{node}', heading(done - 1));
    say(done >= plan.length ? `${msg} ${s.done ?? ''}` : msg);
  });

  resetBtn.addEventListener('click', () => {
    clear();
    say(s.cleared);
  });

  // Les nœuds ne sont interactifs qu'avec le script (sans JS : `disabled`, rien à inspecter).
  // Description de chaque bouton : ses paramètres (la `<dl>` qui le suit; identifiants posés ici, budget HTML).
  nodes.forEach((n, i) => {
    const b = n.querySelector('button');
    const d = n.querySelector(':scope > dl');
    if (!b) return;
    if (d) {
      d.id = `wf${k}-d${i}`;
      b.setAttribute('aria-describedby', d.id);
    }
    b.disabled = false;
    b.addEventListener('click', () => select(n.dataset.node ?? ''));
  });

  // Changer de scénario ou de déclencheur : on montre l'état final correspondant.
  root.addEventListener('change', showFinal);

  select(selected);
  tools.hidden = false;

  // Mouvement réduit ou coupé pendant une exécution animée : on la termine aussitôt.
  return () => {
    if (!auto || !instant()) return;
    finishAll();
    say(s.done);
  };
}

export function initFlows(): void {
  const hooks = [...document.querySelectorAll<HTMLElement>('[data-wf]')].map((root, k) => setup(root, k)).filter((f): f is () => void => !!f);
  if (!hooks.length) return;
  const update = () => {
    for (const f of hooks) f();
  };
  document.addEventListener('ameb:motion', update);
  const mq = reduce();
  // Safari antérieur à 14 : MediaQueryList n'a que addListener.
  if (typeof mq.addEventListener === 'function') mq.addEventListener('change', update);
  else (mq as unknown as { addListener(cb: typeof update): void }).addListener(update);
}
