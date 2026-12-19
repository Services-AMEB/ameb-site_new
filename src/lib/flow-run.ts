/**
 * Exécution simulée des démos « flux » (WorkflowCanvas, ADR-012) : aucun appel réseau.
 *
 * Le serveur rend l'état final (tous les nœuds exécutés, journal complet); le CSS masque ce que le
 * scénario coché n'exécute pas (`data-if` / `data-on`). Ce script ajoute « Exécuter le flux »
 * (nœud par nœud, environ 450 ms chacun; instantané si le mouvement est réduit ou coupé),
 * « Pas à pas », « Réinitialiser » et l'inspection d'un nœud (paramètres, dernière sortie).
 * Le journal réutilise les entrées rendues par le serveur : rien n'est recalculé ici.
 */
const STEP_MS = 450;

const instant = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused';

function setup(root: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s);
  const qa = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  const log = q('[data-log]');
  const tools = q('[data-tools]');
  const runBtn = q<HTMLButtonElement>('[data-run]');
  const stepBtn = q<HTMLButtonElement>('[data-step]');
  const resetBtn = q<HTMLButtonElement>('[data-reset]');
  if (!log || !tools || !runBtn || !stepBtn || !resetBtn) return;

  const entries = [...log.children] as HTMLElement[];
  const nodes = qa('[data-node]');
  /** Liaisons dans l'ordre du rendu : `data-e` d'une entrée du journal donne leurs indices. */
  const edges = qa<SVGElement>('.wf-edge');
  const details = qa('[data-detail]');
  const scroller = log.parentElement;
  const empty = q('[data-log-empty]');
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
  const say = (text = '') => {
    if (live) live.textContent = text;
  };

  let plan: HTMLElement[] = [];
  let done = 0;
  let pending = -1;
  let timer = 0;
  let selected = nodes[0]?.dataset.node ?? '';

  const stop = () => window.clearTimeout(timer);

  const setStage = (i: number) => {
    stages.forEach((li, j) => {
      li.toggleAttribute('data-on', j <= i);
      if (j === i) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    if (stageName) stageName.textContent = stages[i]?.textContent?.trim() || s.stageNone || '';
  };

  const executed = () => (root.classList.contains('is-live') ? ([...log.children] as HTMLElement[]) : entries.filter(ok));

  const select = (id: string) => {
    selected = id;
    for (const n of nodes) n.querySelector('button')?.setAttribute('aria-pressed', String(n.dataset.node === id));
    // En-tête de l'inspecteur : titre et outil du nœud (contenu rendu par le serveur, variantes comprises).
    const n = node(id);
    if (n && dTitle) dTitle.innerHTML = n.querySelector('.wf-title')?.innerHTML ?? '';
    if (n && dApp) dApp.innerHTML = n.querySelector('.wf-app')?.innerHTML ?? '';
    for (const d of details) d.hidden = d.dataset.detail !== id;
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
    setStage(stages.length - 1);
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
    setStage(-1);
    select(selected);
  };

  /** Défile le canevas (pas la page) pour garder le nœud en vue. */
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
    const st = Number(e.dataset.stage);
    if (e.dataset.stage && Number.isFinite(st)) setStage(st);
    select(e.dataset.n ?? '');
    done = k + 1;
    pending = -1;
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
    timer = window.setTimeout(tick, STEP_MS);
  };

  runBtn.addEventListener('click', () => {
    clear();
    if (instant()) {
      while (done < plan.length) {
        start(done);
        finish(done);
      }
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

  for (const n of nodes) n.querySelector('button')?.addEventListener('click', () => select(n.dataset.node ?? ''));

  // Changer de scénario ou de déclencheur : on montre l'état final correspondant.
  root.addEventListener('change', showFinal);

  select(selected);
  tools.hidden = false;
}

export function initFlows(): void {
  for (const root of document.querySelectorAll<HTMLElement>('[data-wf]')) setup(root);
}
