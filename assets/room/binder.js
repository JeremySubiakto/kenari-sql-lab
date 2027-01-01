/*
 * The cheat sheet: a ring binder that lies open on the desk. assets/js/app/sheet.js draws the page and runs the search. This file puts its pieces
 * in the order they have here: the picture with the title, then the binder: search, divider tabs, and one page for each part.
 */
(function () {
  'use strict';
  const K = window.Kenari, L = K.Look, UI = K.UI, el = UI.el;
  const deco = (cls) => el('i', { class: cls, 'aria-hidden': 'true' });

  /* A dictionary has its letters in the margin: the words of one letter stand together. The search still hides every word by itself. */
  function byLetter(list) {
    let words = null, at = '';
    for (const word of [...list.children]) {
      const letter = word.querySelector('dt').textContent.trim()[0].toUpperCase();
      if (letter !== at) {
        at = letter;
        words = el('dl', { class: 'cs-gl' });
        list.before(el('div', { class: 'bi-letter' }, el('b', { 'aria-hidden': 'true', text: letter }), words));
      }
      words.append(word);
    }
    list.remove();
  }

  /* A field that is taken out of the page loses its focus. moveBefore keeps it, where the browser has it. */
  const move = (to, node) => { if (to.moveBefore) to.moveBefore(node, null); else to.append(node); };

  L.after((view) => {
    const page = view.querySelector('.cs'), book = page && page.querySelector('.cs-grid');
    if (!book || book.classList.contains('bi-book')) return;
    const find = page.querySelector('.cs-find'), nav = page.querySelector('.cs-nav'), input = find.querySelector('input'), typing = document.activeElement === input;
    page.classList.remove('wrap');
    page.prepend(deco('bi-desk'));
    page.querySelector('.tl-head').classList.add('rm-place', 'is-binder');
    book.classList.add('bi-book');
    const head = el('div', { class: 'bi-head' }, deco('bi-strip'));
    book.prepend(deco('bi-cover'), head);
    move(head, find);
    head.append(nav);
    if (typing && document.activeElement !== input) input.focus({ preventScroll: true });
    /* The binder is open at its first page. While you scroll, sheet.js marks the page you are on. */
    if (!nav.querySelector('[aria-current]')) nav.querySelector('button').setAttribute('aria-current', 'true');
    byLetter(page.querySelector('.cs-gl'));
    for (const sheet of page.querySelectorAll('.cs-sec,.cs-none')) {
      sheet.classList.add('rm-paper', 'bi-page');
      sheet.after(deco('bi-gap'));
    }
    /* A search from far down: the results begin at the top of the binder, so that is where it goes. On a phone sheet.js does this. */
    const toResults = () => {
      const first = UI.isWide() && input.value.trim() && page.querySelector('.bi-page:not([hidden])');
      if (first && first.getBoundingClientRect().top < 0) first.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    const watch = new MutationObserver(toResults);
    for (const node of page.querySelectorAll('.cs-found,.cs-none')) watch.observe(node, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  });
})();
