/* Review, About and page not found: small additions to pages that assets/js/app/review.js and main.js draw. No key is moved while it may have the focus. */
(function () {
  'use strict';
  const K = window.Kenari, L = K.Look, UI = K.UI, el = UI.el;
  const deco = (cls) => el('i', { class: cls, 'aria-hidden': 'true' });

  /* The cork behind the papers on a phone, the light over them on a laptop. */
  L.seen('.rv > .wrap', (page) => page.append(deco('rv-cork'), deco('rv-sun')));

  /* "Back in 35 days": the days are what one looks for, so they are a word of their own. The step comes first, then how many are there. */
  L.seen('.rv-boxes', (list) => {
    for (const li of list.children) {
      const label = li.querySelector('.rv-box-l'), count = li.querySelector('.rv-box-n');
      const m = label && /^(.*?)\s+(\d+)\s+(days?)$/.exec(label.textContent);
      if (m) label.replaceChildren(m[1] + ' ', el('b', {}, el('span', { text: m[2] }), ' ' + m[3]));
      if (!count) continue;
      const n = parseInt((count.querySelector('.rm-num') || count).textContent, 10) || 0;   /* the number stands there twice, once for the eye and once for a screen reader */
      li.append(label, n ? el('div', { class: 'rv-pile' }, ...Array.from({ length: n > 5 ? 2 : n > 1 ? 1 : 0 }, () => deco('rv-under')), count) : count);
    }
  });

  /* About: the title goes to the wall with the sign, the sheet hangs on the green wall below it. */
  L.after((view) => {
    const book = view.querySelector('.ab-book'), h1 = book && book.querySelector('h1');
    if (!h1) return;
    const wall = el('div', { class: 'ab-wall' });
    book.before(el('header', { class: 'rm-place is-sign ab-head' }, h1), wall);
    wall.append(book);
    book.prepend(deco('rm-tape'), deco('rm-tape'));
  });
})();
