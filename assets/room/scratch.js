/*
 * Scratchpad: puts the page together as the old computer and the card cabinet beside it. Everything keeps its job, only its place changes.
 */
(function () {
  'use strict';
  const K = window.Kenari, L = K.Look, UI = K.UI, el = UI.el;
  const wide = matchMedia('(min-width:1000px)');

  /* The note about data from work: on the front of the tray, on a phone on the last card. */
  function putNote() {
    const note = document.querySelector('.sp-worknote'), home = document.querySelector(wide.matches ? '.sp-rail' : '.sp-cards');
    if (note && home && note.parentNode !== home) home.append(note);
  }
  wide.addEventListener('change', putNote);

  L.after((view) => {
    const page = view.querySelector('.sp-page');
    if (!page || page.querySelector('.sp-cab')) return;
    const find = (css) => page.querySelector(css);
    const machine = find('.sp-console'), rail = find('.sp-rail'), tables = find('.sp-reflist').parentNode;

    /* the name of the page is the name plate of the machine, its lamp stands beside the knobs */
    machine.prepend(find('.sp-title'));
    machine.append(el('span', { class: 'sp-knobs', 'aria-hidden': 'true' }, find('.mc-lamp')));

    /* what is said about the practice data belongs to the cabinet with the tables */
    const cab = el('div', { class: 'sp-cab' });
    rail.before(cab);
    cab.append(find('.sp-head'), rail);
    const chip = find('.sp-practice');
    const state = () => {
      const at = chip.textContent.indexOf(': ') + 2;
      if (!chip.firstElementChild && at > 1) chip.replaceChildren(chip.textContent.slice(0, at), el('span', { class: 'sp-state', text: chip.textContent.slice(at) }));
    };
    new MutationObserver(state).observe(chip, { childList: true });
    state();

    /* the label on the front stands still, the cards behind it move */
    const cards = el('div', { class: 'sp-cards' });
    find('.sp-hint').before(cards);
    cards.append(...[...tables.children].filter((n) => n !== cards && !n.matches('.sp-reffind')));
    find('.sp-reffind').addEventListener('input', () => { cards.scrollTop = 0; });
    putNote();

    /* the numbers of the lines need a ground of their own only while letters pass under them */
    const scroll = find('.ed-scroll');
    scroll.addEventListener('scroll', () => scroll.classList.toggle('is-slid', scroll.scrollLeft > 0), { passive: true });
  });

  /* Cards are paper, and so is the piece that waits in the slot. */
  L.seen('.sp-t, .sp-list > li, .sp-links, .sp-own-h, .sp-own, .sp-hint, .sp-none, .sp-worknote, .sp-panel-h', (n) => n.classList.add('rm-paper'));
  L.seen('.sp-idle', (n) => n.classList.add('rm-fan', ...(n.parentNode.offsetWidth >= 620 ? ['is-fan'] : [])));
  /* An empty drawer says on its label what will be in it, as a full one does. */
  L.seen('.sp-panel > .sp-none:first-child', (n) => {
    n.before(el('div', { class: 'sp-panel-h rm-paper' }, el('h2', { text: /^Nothing/.test(n.textContent) ? 'Your saved queries' : 'Last 30 queries' })));
  });
})();
