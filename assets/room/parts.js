/*
 * Parts inside the pages: the few things the style sheet cannot do alone.
 */
(function () {
  'use strict';
  const K = window.Kenari, L = K.Look, el = K.UI.el;

  /* The query of a demo is there to read, so it is printed. */
  L.seen('.demo-sql:not(.or-box)', (n) => n.classList.add('rm-listing'));

  /* NULL in a column of numbers stands where the numbers stand. */
  L.seen('.lg', (table) => {
    const heads = table.tHead ? [...table.tHead.rows[0].cells] : [];
    heads.forEach((h, i) => {
      if (h.classList.contains('num')) for (const row of table.tBodies[0].rows) if (row.cells[i] && row.cells[i].firstElementChild) row.cells[i].classList.add('num');
    });
  });

  /* The key More columns stands in the line under the rows, never on them: in the foot behind the number of rows, or beside the words that
     stand there. ui.js shows it and puts it away at the last column. is-wide: the table is wider than its box, so the key keeps its place there
     and nothing moves. A table a little too wide first lets the numbers of its rows go (is-bare; the foot has the count), on a laptop then some of
     the air between its columns (is-close). If it is still too wide, it stays as it is. */
  const phone = matchMedia('(max-width:999px)');
  L.seen('.ledger', (led) => {
    const key = led.querySelector('.lg-morecols'), box = led.querySelector('.lg-scroll'), count = led.querySelector('.lg-count'), words = led.nextElementSibling;
    let line = count && count.parentNode;
    if (count) count.after(key);
    else {
      line = words && words.matches('.tk-more') ? words : el('div', { class: 'lg-foot lg-only' });
      if (line !== words) led.append(line);
      line.append(key);
    }
    const over = () => box.scrollWidth - box.clientWidth;
    const look = () => {
      led.classList.remove('is-bare', 'is-close');
      if (over() > 2) {
        led.classList.add('is-bare');
        if (!phone.matches && over() > 2) led.classList.add('is-close');
        if (over() > 2) led.classList.remove('is-bare', 'is-close');
      }
      line.classList.toggle('is-wide', over() > 2);
      box.dispatchEvent(new Event('scroll'));   /* ui.js looks again */
    };
    look();
    new MutationObserver(look).observe(box.firstElementChild, { childList: true });
    if (window.ResizeObserver) { let wide = box.clientWidth; new ResizeObserver(() => { if (box.clientWidth !== wide) { wide = box.clientWidth; requestAnimationFrame(look); } }).observe(box); }
  });

  /* Order missions: the strip the database got stuck on sticks out of the stack. The database names the word, the first line that has it is meant. */
  L.seen('.ms[data-type="order"] .ms-slip', (slip) => {
    /* On a phone the strips that are left lie under the note: the first of them has to be in view. */
    if (phone.matches) slip.closest('.ms').querySelector('.ms-upper').scrollTop = 0;
    const said = /near "([^"]+)"/.exec((slip.querySelector('.help-raw') || slip).textContent);
    if (!said) return;
    const word = said[1].toLowerCase();
    const line = [...slip.closest('.ms').querySelectorAll('.ms-built .ms-line code')].find((n) => n.textContent.toLowerCase().split(/[^a-z0-9_]+/).includes(word));
    if (!line) return;
    line.closest('li').classList.add('is-stuck');
    /* In a low glass it may be out of sight. */
    requestAnimationFrame(() => {
      const box = line.closest('.ms-edbox'), b = box.getBoundingClientRect(), r = line.getBoundingClientRect();
      if (phone.matches && (r.top < b.top || r.bottom > b.bottom)) box.scrollTop += r.top + r.height / 2 - b.top - b.height / 2;
    });
  });
})();
