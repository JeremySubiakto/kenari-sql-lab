/*
 * The room, shared by every page: how dry it is, the walls and the floor, and what is printed on paper.
 *   Look.dry()   true from room 5 on (html[data-rm-dry])
 * Code that is there to read or to copy is printed on paper (.rm-listing). The glass is only where somebody types.
 */
(function () {
  'use strict';
  const K = window.Kenari, L = K.Look, UI = K.UI, root = document.documentElement;
  const IMG = 'assets/room/img/';
  const el = UI.el;
  const hush = (cls, ...kids) => el('div', { class: cls, 'aria-hidden': 'true' }, ...kids);

  /* ---------- How far the room is ---------- */
  const dry = L.dry = () => +(root.dataset.room || 0) >= 5;
  /* The water goes first (room 3 and 4 dry slowly), at 5 the walls are painted, as in the pictures. */
  let known = false;
  function weather() {
    const n = +(root.dataset.room || 0);
    if (root.dataset.room && !known) { known = true; root.toggleAttribute('data-rm-painted', n >= 5); }
    else if (n < 5) root.removeAttribute('data-rm-painted');
    root.toggleAttribute('data-rm-drying', n >= 3);
    root.toggleAttribute('data-rm-dry', n >= 5);
    root.style.setProperty('--rm-dryness', n >= 5 ? 1 : n >= 3 ? (n - 2) * 0.25 : 0);
  }
  new MutationObserver(weather).observe(root, { attributes: true, attributeFilter: ['data-room'] });
  weather();

  /* ---------- The wall and the floor ---------- */
  document.body.prepend(hush('rm-wall-dry'));
  const floor = hush('rm-floor', el('i'));
  document.getElementById('view').after(floor);
  /* Its pictures load when it comes near. It is watched from the first route on: before that no page says that it has no floor. */
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting && e.target.offsetHeight)) { floor.classList.add('is-near'); io.disconnect(); } }, { rootMargin: '500px' });
    document.addEventListener('kenari:route', () => io.observe(floor), { once: true });
  } else floor.classList.add('is-near');

  /* ---------- Printer paper: from 620px the holes show ---------- */
  if (window.ResizeObserver) {
    const ro = new ResizeObserver((list) => { for (const e of list) e.target.classList.toggle('is-fan', e.target.offsetWidth >= 620); });
    L.seen('.ledger:not(.compact), .ms-sheet, .sp-solo, .rm-fan', (n) => { if (n.offsetWidth >= 620) n.classList.add('is-fan'); ro.observe(n); });
  }
  L.seen('.codeblock, .ms-ex-mc', (n) => n.classList.add('rm-listing'));
  /* A pressed key needs its picture before the first press. */
  UI.whenIdle(() => ['key-down', 'key-yellow-down', 'key-dark-down'].forEach((n) => { new Image().src = IMG + n + '.webp'; }));
})();
