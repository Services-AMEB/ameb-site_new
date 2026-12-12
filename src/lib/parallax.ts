/**
 * Parallaxe au pointeur : écrit --mx et --my (−0,5 à 0,5) sur l'élément; le CSS décide
 * quelles couches bougent et de combien. Jamais de texte, jamais d'écouteur de défilement.
 * Inactif en mouvement réduit, en pause (html[data-motion="paused"]) et au toucher.
 */
export function pointerParallax(el: HTMLElement): void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  let frame = 0;
  el.addEventListener('pointermove', (e) => {
    if (reduce.matches || !fine.matches || document.documentElement.dataset.motion === 'paused') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  });
  el.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    el.style.setProperty('--mx', '0');
    el.style.setProperty('--my', '0');
  });
}
