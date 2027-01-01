/*
 * The mission at the desk. On a laptop the computer stands on the right: the request is taped to it, the query is on its glass, and
 * what comes back comes out of the slot below it, where the tables lie before the first run. The document follows the eye, so Tab
 * goes down the screen: request, computer, hints, tables, paper. Below 1000px everything is in its old place, in three steps.
 * The heights are worked out once per mission (fit), so the computer keeps its size and its place when the paper comes (layPaper).
 */
(function () {
  'use strict';
  const K = window.Kenari, L = K.Look, UI = K.UI, el = UI.el;
  const wide = matchMedia('(min-width:1000px)');

  /* A node that moves leaves a mark behind, so it can come home. */
  const marks = new WeakMap();
  const away = (node, put) => { if (!node || marks.has(node)) return; const m = document.createComment(''); node.before(m); marks.set(node, m); put(node); };
  const home = (node) => { const m = node && marks.get(node); if (m) { m.replaceWith(node); marks.delete(node); } };
  /* Who is typing while things move keeps the cursor. */
  function still(move) {
    const a = document.activeElement, at = a && /^(TEXTAREA|INPUT)$/.test(a.tagName) ? [a.selectionStart, a.selectionEnd, a.selectionDirection] : null;
    move();
    if (!a || a === document.body || !a.isConnected || document.activeElement === a) return;
    a.focus({ preventScroll: true });
    if (at) a.setSelectionRange(...at);
  }

  /* A box with more below says so (data-more); the style sheet draws the shade over its lower edge. rest: how much of its end is only air. */
  function watchMore(box, rest) {
    const look = () => box.toggleAttribute('data-more', box.scrollHeight - box.clientHeight - box.scrollTop > (rest || 6));
    box.addEventListener('scroll', look, { passive: true });
    if (window.ResizeObserver) { const ro = new ResizeObserver(look); ro.observe(box); [...box.children].forEach((c) => ro.observe(c)); }
    look();
  }

  const soften = (t) => {
    if (t.nodeType !== 3) return;
    const parts = document.createDocumentFragment();
    t.data.split(/([_(,])(?! )/).forEach((x, i) => { parts.append(x); if (i % 2) parts.append(el('wbr')); });
    t.replaceWith(parts);
  };
  /* A table wider than the sheet may break its names after _ ( and , first. If that is not enough it scrolls in its own box, as on a phone;
     here Tab stops at it only while it does. */
  function scrolls(table) {
    UI.scrollTable(table);
    const box = table.parentNode, frame = box.parentNode;
    let soft = false;
    const look = () => {
      const over = box.scrollWidth - box.clientWidth > 2;
      if (over && !soft) { soft = true; table.querySelectorAll('code').forEach((c) => [...c.childNodes].forEach(soften)); return; }
      box.tabIndex = over ? 0 : -1;
    };
    box.setAttribute('aria-label', 'Table');
    if (window.ResizeObserver) { const ro = new ResizeObserver(look); ro.observe(box); ro.observe(table); } else look();
  }

  let now = null;
  /* The first empty line says where the strips are. */
  const where = (li) => { const t = li.lastElementChild; t.textContent = t.textContent.replace(/(above|below)$/, now.front ? 'below' : 'above'); };
  const hintsOut = (s) => { if (s.hints && s.hints.parentNode.matches('.ms-mc')) away(s.hints, (n) => s.low.before(n)); };
  function arrange() {
    const s = now;
    if (!s || s.quiz || !s.ms.isConnected || wide.matches === s.low.isConnected) return;
    still(() => {
      if (wide.matches) {
        s.tables.before(s.low);
        away(s.dock, (n) => s.low.before(n));
        away(s.tables, (n) => s.low.append(n));
        hintsOut(s);
        if (!s.watched) { s.watched = true; watchMore(s.low, 34); }
      } else {
        [s.bar, s.strips, s.hints, s.tables, s.dock].forEach(home);
        s.low.remove();
        s.front = false;
        s.ms.querySelectorAll('.ms-line-empty').forEach(where);
      }
    });
  }

  /* ---------- Who gets the height ---------- */
  /* Windows from 860, 740, 660 and 600px on begin with step 0, 2, 3 and 4, lower ones with 5. lines: of the query before the run; rows: of the answer after it. */
  const STEP = [[860, 0, 10, 7], [740, 2, 9, 6], [660, 3, 8, 6], [600, 4, 6, 5], [0, 5, 5, 4]];
  const LAST = 5;
  const clamp = (min, v, max) => Math.max(min, Math.min(v, max));

  /* How high the paper is with r rows. Every letter of its table is as wide as the next, so this is known before it is printed. */
  function paperOf(s, v) {
    const t = s.answer, pane = s.low.clientWidth - 68, room = pane - (pane >= 620 ? 60 : 0), text = s.words * v.font * .49, silent = s.silent || t && !t.columns.length;
    const ch = s.letter || (s.letter = (() => { const p = s.ms.querySelector('.ed-probe'); return (p && p.getBoundingClientRect().width / 40) || 9; })());
    const len = (x) => (x == null ? 5 : String(x).length + (typeof x === 'number' && Math.abs(x) >= 1e5 ? 1 : 0));
    const table = t ? t.columns.reduce((sum, c, j) => sum + 16 + ch * t.rows.slice(0, 200).reduce((m, r) => Math.max(m, len(r[j])), len(c)), 12) : 300;
    const side = !silent && room - table >= 222, all = t ? t.rows.length : 9;
    if (!silent && !side && !s.step) v = Object.assign({}, v, { th: 28, row: 26, pf: 32, pe: 8 });
    const around = v.pt + v.pf + v.pe - v.case * .19 + (s.many ? 26 : 0), lines = (width) => Math.ceil(text / width);
    if (silent) return () => around + 58 + Math.max(1, lines(room - 170)) * 21;
    const words = side ? Math.min(170, 30 + Math.ceil((text + 240) / (Math.min(330, room - table - 16) - 24)) * 21 + (s.step < 2 ? 26 : 0)) : [0, 47, 52][Math.ceil((text + 100) / (room - 134))] || 74;
    return (r) => { const rows = v.th + r * v.row + (r < all ? 6 : 0); return around + (side ? Math.max(rows, words) : rows + words); };
  }

  function fit() {
    const s = now;
    if (!s || !wide.matches || !s.ms.isConnected) return;
    try { plan(s); } catch (e) {
      /* then the style sheet decides by the window alone */
      console.error(e);
      for (let i = 0; i <= LAST; i++) s.ms.classList.remove('msc-f' + i);
      s.ms.style.removeProperty('--msc-lines');
    }
  }
  function plan(s) {
    const H = s.pane.clientHeight, [, first, LINES, ROWS] = STEP.find((x) => innerHeight >= x[0]);
    const dress = (f) => { s.step = f; for (let i = 0; i <= LAST; i++) s.ms.classList.toggle('msc-f' + i, i <= f); };
    if (s.quiz || !H) { dress(first); return; }
    const css = getComputedStyle(s.ms), set = (k, v) => s.ms.style.setProperty('--msc-' + k, v);
    const sizes = () => { const v = {}; for (const k of ['font', 'top', 'rim', 'bar', 'lh', 'pad', 'jaw', 'foot', 'case', 'over', 'low', 'pt', 'th', 'row', 'pf', 'pe']) v[k] = parseFloat(css.getPropertyValue('--msc-' + k)) || 0; return v; };
    const open = (yes) => { if (!s.stub) return; s.ticket.classList.toggle('stub-open', yes); s.stub.hidden = !yes; };
    const n = Math.max(s.lines, s.grown), r = s.answer ? Math.max(s.answer.rows.length, s.many ? ROWS : 0) : ROWS, sum = Math.floor((H - 322) / 28);
    let v, free, need, strips, lines, front = false, sample = false;
    /* the slip, its text in one paragraph where it has to be tight */
    const slip = (f) => {
      dress(f);
      sample = !!s.stub && (s.asked == null ? f === 0 && s.opens : s.asked);
      open(sample);
      /* a sample with more columns than its half of the slip can show waits behind its button */
      const box = sample && s.asked == null && s.stub.querySelector('.lg-scroll');
      if (box && box.scrollWidth - box.clientWidth > 2) open(sample = false);
      s.ticket.classList.toggle('msc-runs', f > 0 && !sample && !s.hasTable);
      set('slip', 'none');
      const high = s.ticket.offsetHeight, most = H * (sample ? .46 : s.hasTable || s.hasList ? .38 : .27);
      if (high > most) set('slip', Math.round(most) + 'px');
      v = sizes();
      need = paperOf(s, v);
      free = H - v.top - Math.min(high, most) - v.rim - v.bar - v.jaw - v.foot - v.case - 2 * v.pad;
    };
    const rowsBeside = (q) => { const left = free - q * v.lh; let k = 0; while (k < r && need(k + 1) <= left) k++; return k; };
    /* whoever opens the sample wants to read it: then the usual number of rows is enough, and the computer keeps its size */
    const wish = (q) => Math.min(r, s.asked ? ROWS : Math.max(ROWS, sum - q)), least = Math.min(n, Math.floor((H * .4 - 8) / 26));

    /* more of a long query, as long as the answer keeps its rows */
    const more = () => { while (lines < n && free - (lines + 1) * v.lh >= v.low && rowsBeside(lines + 1) >= wish(lines + 1)) lines++; };

    if (s.order) {
      /* every strip keeps its place to the end: above the glass if the paper still has room below, or else in front of the computer */
      const tiles = s.strips.querySelector('.ms-tiles');
      set('strips', '0px');
      tiles.classList.add('msc-all');
      const tries = [[first, false], [Math.max(first, 1), false]];
      for (let f = first; f <= LAST; f++) tries.push([f, true]);
      for (const [f, inFront] of tries) {
        front = inFront;
        s.ms.classList.toggle('msc-front', front);
        slip(f);
        if (front) free += v.over;
        strips = tiles.offsetHeight + parseFloat(getComputedStyle(s.strips).paddingTop) + parseFloat(getComputedStyle(s.strips).paddingBottom);
        lines = s.lines;
        const left = free - lines * v.lh - (front ? 0 : strips);
        if (left >= Math.max(v.low, need(Math.min(r, ROWS)), front ? strips + 14 : 0)) break;
      }
      tiles.classList.remove('msc-all');
      set('strips', front ? '0px' : Math.ceil(strips) + 'px');
      still(() => { if (front) away(s.strips, (node) => s.low.prepend(node)); else home(s.strips); });
      if (front !== s.front) { s.front = front; s.ms.querySelectorAll('.ms-line-empty').forEach(where); }
    } else {
      for (let f = first; f <= LAST; f++) {
        slip(f);
        free += v.over;
        lines = clamp(4, n, LINES);
        if (free - lines * v.lh >= v.low && rowsBeside(lines) >= wish(lines)) {
          more();
          if (first || f > 3 || lines >= least) break;
        }
        if (f < LAST) continue;
        /* not everything fits: four rows of the answer first, then the query, then the rest of the rows */
        while (lines > 4 && (free - lines * v.lh < v.low || rowsBeside(lines) < Math.min(r, 4))) lines--;
      }
      /* and a free line to go on writing, if nothing else needs the place */
      if (lines === n && rowsBeside(n + 1) >= wish(n) && free - (n + 1) * v.lh >= Math.max(v.low, s.low.scrollHeight)) lines++;
      s.most = Math.floor((free - Math.max(v.low, need(Math.min(r, 4)))) / v.lh);
    }

    /* what was tried out becomes true */
    if (s.stub && (s.toggle.getAttribute('aria-expanded') === 'true') !== sample) { open(!sample); s.mine = true; s.toggle.click(); s.mine = false; }
    still(() => { if (s.step >= 2) away(s.bar, (node) => s.keys.querySelector('.sp').before(node)); else home(s.bar); });
    s.shown = lines;
    set('lines', lines);
    s.pane.classList.toggle('msc-scrolls', free - lines * v.lh - (s.order && !front ? strips : 0) < v.low - 1);
    layPaper();
  }

  /* While somebody writes more lines than the glass shows, it grows as long as the paper keeps its place. It never shrinks again. */
  function grow() {
    const s = now, t = s && s.ms.querySelector('.ms-edhost textarea');
    if (!t || !wide.matches) return;
    const written = t.value.split('\n').length, lines = Math.min(written, s.most || 0);
    if (written <= Math.max(s.lines, s.grown) || lines <= s.shown) return;
    s.grown = s.shown = lines;
    s.ms.style.setProperty('--msc-lines', lines);
    layPaper();
  }

  /* The glass opens at the first line of the query, or with the first blank in the second line, never with half a line. */
  function openGlass(s) {
    const box = s.ms.querySelector('.ms-edhost .ed-scroll'), code = box && box.querySelector('.ed-hl');
    if (!box || !wide.matches || s.touched) return;
    const css = getComputedStyle(code), lh = parseFloat(css.lineHeight), blank = code.querySelector('.t-blank'), t = box.querySelector('textarea');
    const hidden = box.querySelectorAll('.ed-g div').length > s.shown, at = blank ? Math.round((blank.getBoundingClientRect().top - code.getBoundingClientRect().top - parseFloat(css.paddingTop)) / lh) : 0;
    if (hidden && !blank && document.activeElement === t) t.setSelectionRange(0, 0);
    box.scrollTop = hidden && at > s.shown - 2 ? (at - 1) * lh : 0;
  }
  /* More of the query above or below: the style sheet lets the outermost line fade. The line with the cursor never stands there. */
  function watchGlass(box) {
    const look = () => {
      box.toggleAttribute('data-above', box.scrollTop > 3);
      box.toggleAttribute('data-below', box.scrollHeight - box.clientHeight - box.scrollTop > 3);
    };
    const ed = box.closest('.ed');
    const clear = () => {
      if (!ed || !wide.matches) return;
      const code = box.querySelector('.ed-hl'), lh = parseFloat(getComputedStyle(code).lineHeight), i = +ed.style.getPropertyValue('--ed-line') || 0;
      const top = Math.round(box.scrollTop / lh), shown = Math.round((box.clientHeight - 2 * parseFloat(getComputedStyle(code).paddingTop)) / lh);
      if (i && i <= top) box.scrollTop = (i - 1) * lh;
      else if (i + 1 < box.querySelectorAll('.ed-g div').length && i >= top + shown - 1) box.scrollTop = (i + 2 - shown) * lh;
    };
    box.addEventListener('scroll', look, { passive: true });
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (now && now.touched) clear(); look(); }); ro.observe(box); if (box.firstElementChild) ro.observe(box.firstElementChild); }
    look();
    if (!ed) return;
    ed.addEventListener('input', grow);
    ed.addEventListener('keyup', () => requestAnimationFrame(clear));
  }

  /* ---------- The paper ---------- */
  /* It has the place in front of the computer, never more. Words and rows below each other if they fit; else the words beside the rows
     (msc-side), or a tight head over a wide table (msc-tight), whichever hides less. Hints lie on the words, so then they stand beside. */
  function layPaper() {
    const s = now, sheet = s && s.ms.querySelector('.ms-sheet');
    if (!sheet || s.quiz) return;
    const q = (css) => sheet.querySelector(css), put = (k, v) => (v ? sheet.style.setProperty('--msc-' + k, v) : sheet.style.removeProperty('--msc-' + k));
    const is = (...form) => { sheet.classList.remove('msc-side', 'msc-tight', 'msc-hinted', 'msc-beside'); sheet.classList.add(...form); };
    is(); put('rows'); put('words'); put('head');
    const text = q('.ms-band-t'), tables = sheet.querySelectorAll('.lg'), tray = sheet.parentNode;
    if (!wide.matches || !tables.length) return;
    const high = (css) => [...sheet.querySelectorAll(css)].reduce((sum, n) => sum + n.offsetHeight, 0);
    const room = tray.clientHeight - parseFloat(getComputedStyle(tray).paddingBottom), pass = sheet.dataset.state === 'pass';
    let rows = high('.lg') + high('.lg-title');
    const hinted = tables.length === 1 && s.hints && !s.hints.hidden;
    if (!hinted && high('.vband') + rows + high('.lg-foot') <= room) return;
    const body = tables[0].tBodies[0], all = body.rows.length, box = q('.lg-scroll'), head = () => tables[0].tHead.offsetHeight, row = () => (all ? body.rows[0].offsetHeight : 1);
    const whole = () => clamp(0, Math.floor((box.clientHeight - head() + 1) / row()), all);
    /* what stays hidden: after a right answer the rows count, before it the words, and then six rows are enough */
    const hidden = () => { const words = Math.max(0, text.scrollHeight - text.clientHeight - 2); return pass ? words * .6 + (all - whole()) * row() : words * 2 + Math.max(0, Math.min(rows, 190) - box.clientHeight); };
    const end = () => { const k = whole(), high = head() + k * row(); if (tables.length === 1 && k && k < all) put('rows', high + Math.min(6, box.clientHeight - high) + box.offsetHeight - box.clientHeight + 'px'); };
    let side = Infinity, words = 0;
    if (tables.length === 1) {
      is('msc-side');
      const t = tables[0], width = q('.vband').offsetWidth + q('.lg-frame').offsetWidth;
      t.style.width = 'auto';
      const bar = box.offsetWidth - box.clientWidth;   /* a scroll bar that takes room, as on Windows */
      words = width - t.offsetWidth - 16 - bar;
      t.style.width = '';
      if (hinted) {
        const note = (words < 256 ? clamp(264, Math.round(width * .46), 320) : Math.min(words, 400)) + 'px';
        is('msc-side', 'msc-hinted');
        put('words', note);
        s.ms.style.setProperty('--msc-hint-w', note);
        end();
        return;
      }
      put('words', Math.min(words, 330) + 'px');
      if (words + bar >= (pass ? 216 : 200)) side = hidden();
    }
    is('msc-tight');
    if (tables.length > 1) {
      /* several results: beside each other if they are narrow enough */
      is('msc-tight', 'msc-beside');
      tables.forEach((t) => { t.style.width = 'auto'; });
      const total = [...tables].reduce((sum, t) => sum + Math.max(t.offsetWidth, 190) + 38, 0);
      tables.forEach((t) => { t.style.width = ''; });
      if (total <= q('.ms-results').clientWidth) rows = Math.max(...[...tables].map((t) => t.offsetHeight)) + (high('.lg-title') + high('.lg-foot')) / tables.length;
      else is('msc-tight');
    }
    /* the words of the caller stay above the shade when more text follows them */
    const win = pass && q('.ms-win'), said = win ? win.getBoundingClientRect().bottom - text.getBoundingClientRect().top + text.scrollTop : 0;
    put('head', Math.max(pass ? (text.scrollHeight - said > 8 ? Math.max(48, said + 8) : 48) : 44, room - high('.lg-foot') - (q('.vband').offsetHeight - text.offsetHeight) - Math.min(rows, head() + (pass ? 9 : 2) * row())) + 'px');
    if (side <= hidden()) is('msc-side');
    end();
  }

  /* A note about an error is as wide as it has to be to show all of its words. The rest is for the tables, if that is enough for them;
     a column the note points at always keeps its place. */
  function laySlip() {
    const s = now, slip = s && s.ms.querySelector('.ms-slip'), body = slip && slip.querySelector('.ms-slip-b');
    if (!s || s.quiz || !wide.matches) return;
    const wanted = s.ms.querySelector('.ms-tables .col.want'), pane = s.low.clientWidth, two = body && s.hints && !s.hints.hidden;
    const set = (w) => s.ms.style.setProperty('--msc-note-w', w + '%');
    const alone = pane < 620 && !wanted && !s.front;
    s.ms.classList.toggle('msc-alone', alone);
    if (two || alone || !body) { set(two ? 54 : alone ? 97 : s.front ? 46 : 60); return; }
    for (const w of wanted ? [58, 62] : [60, 64, 68]) { set(w); if (body.scrollHeight - body.clientHeight < 3) break; }
  }

  /* ---------- A question ---------- */
  /* Short answers lie two by two if the window is too low for one below the other. Once somebody has chosen, they stay where they are. */
  function layCards() {
    const s = now, box = s && s.quiz && s.ms.querySelector('.ms-choices'), up = s && s.ms.querySelector('.ms-upper');
    if (!box || box.querySelector('.is-right,.is-wrong')) return;
    box.classList.remove('msc-pairs');
    box.classList.toggle('msc-pairs', wide.matches && up.scrollHeight - up.clientHeight > 16 && [...box.querySelectorAll('.ms-choice-b>.rich')].every((c) => c.textContent.length < 37));
  }

  /* Texts that scroll in a box end softly while there is more. */
  L.seen('.ms-slip-b,.ms-sheet .ms-band-t,.ms-ticket>.tk-main,.is-quiz .ms-upper', (box) => { if (wide.matches) watchMore(box, box.matches('.tk-main,.ms-upper') ? 20 : 6); });
  L.seen('.ms-edhost .ed-scroll,.ms[data-type="order"] .ms-edhost', watchGlass);

  L.seen('.ms-line-empty', (li) => { if (now && now.front) where(li); });

  /* The pictures of the first result, asked for when the database is there, so that the paper, the stamp and the other lamp come at once. */
  let asked = false;
  function pictures() {
    if (asked) return;
    asked = true;
    for (const n of ['fan-tear', 'stamp-ink', 'stamp-mask', 'lamp-amber', 'lamp-green', 'note'].concat(wide.matches ? ['fan-left', 'fan-right'] : [])) new Image().src = 'assets/room/img/' + n + '.webp';
  }

  L.seen('.ms', (ms) => {
    const q = (css) => ms.querySelector(css), id = (ms.getAttribute('aria-label') || '').replace(/^Mission /, ''), lesson = K.lessonById(id) || {};
    const count = (t) => (t ? String(t).split('\n').length : 0), typed = q('.ms-edhost textarea');
    const results = (String(lesson.solution || '').replace(/--.*/g, '').match(/(^|;)\s*(SELECT|WITH)\b/gi) || []).length;
    const s = now = {
      ms, quiz: ms.classList.contains('is-quiz'), order: ms.dataset.type === 'order', pane: q('.ms-do'), ticket: q('.ms-ticket'), dock: q('.ms-dock'), bar: q('.ms-bar'), keys: q('.ms-keys'),
      tables: q('.ms-tables'), hints: q('.ms-hints'), strips: q('.ms-tilewrap'), low: el('div', { class: 'msc-low' }), toggle: q('.ms-stub-t'), stub: q('.ms-stub-b'),
      hasTable: !!q('.tk-task table'), hasList: !!q('.tk-task :is(ul,ol)'), words: 14 + UI.plainOf(lesson.win).length + (lesson.mode === 'state' ? 150 : 0),
      lines: ms.dataset.type === 'order' ? (lesson.lines || []).length : Math.max(count(lesson.starter), count(lesson.solution), typed ? count(typed.value) : 0),
      silent: lesson.mode === 'state' && !results, many: results > 1, answer: null, asked: null, grown: 0, shown: 0, step: 0, front: false
    };
    s.opens = !!s.toggle && s.toggle.getAttribute('aria-expanded') === 'true';
    for (const e of ['keydown', 'pointerdown', 'wheel', 'input']) s.dock.addEventListener(e, () => { s.touched = true; }, { passive: true });
    /* What somebody asks for is noted before the key does its work: the sample is drawn in between, and that lays everything out again. */
    if (s.stub && s.toggle) {
      s.ticket.addEventListener('click', (e) => { if (!s.mine && wide.matches && s.toggle.contains(e.target)) s.asked = s.toggle.getAttribute('aria-expanded') !== 'true'; }, true);
      s.toggle.addEventListener('click', () => { if (!s.mine && wide.matches && now === s) fit(); });
    }
    const learn = q('.ms-learn-in');
    if (learn) {
      const row = el('div', { class: 'msc-row' }), dots = q('.ms-dots');
      dots.before(row);
      row.append(dots, q('.ms-prog'));
      learn.append(el('div', { class: 'msc-sheet rm-sheet' }, [...learn.children].filter((n) => n !== row && !n.matches('.ms-where'))));
      /* a short piece of code stays in one piece, a long one may go on in the next line */
      learn.querySelectorAll('.rich code').forEach((c) => c.classList.toggle('msc-long', c.textContent.length > 22));
      if (wide.matches) learn.querySelectorAll('.ms-teach table.plain').forEach(scrolls);
    }
    if (s.tables) s.tables.classList.add('rm-card');
    /* a sign like -- or <> never breaks in two */
    ms.querySelectorAll('.rich code').forEach((c) => c.classList.toggle('msc-tiny', c.textContent.length < 5));
    /* A request that brings a table: its words in one piece, so that the table can stand beside all of them. */
    const grid = wide.matches && q('.ms-ticket .tk-task .rich>table');
    if (grid) {
      const words = el('div', { class: 'msc-words' });
      let part = null;
      for (const node of [...grid.parentNode.childNodes]) {
        if (node === grid) part = null;
        else if (node.nodeName === 'P') { words.append(node); part = null; }
        else { if (!part) words.append(part = el('p')); part.append(node); }
      }
      grid.before(words);
    }
    /* Level 0: the note of the one who sat here before. */
    const who = q('.ms-ticket .tk-top>span:last-child');
    if (who && /^0\./.test(id)) { ms.classList.add('msc-note'); who.replaceChildren(el('span', { class: 'msc-hand', text: who.querySelector('b').textContent + '’s note' })); }
    /* What to do with the strips stands on the slip, as its last line. */
    const todo = q('.ms-tilewrap .ms-sub');
    if (todo) q('.ms-ticket .tk-main').append(todo);
    arrange();
    if (s.hints) new MutationObserver(() => { laySlip(); layPaper(); }).observe(s.hints, { attributes: true, attributeFilter: ['hidden'] });
    /* The answer is asked for when a mission opens, and for the next one in advance, so the heights are right from the first picture on. */
    if (lesson.solution && !s.quiz) {
      K.expected(lesson).then((t) => { s.answer = t || { columns: [], rows: [] }; if (now === s) { fit(); openGlass(s); } pictures(); }, () => {});
      const next = K.nextLesson(id);
      if (next && next.solution) UI.whenIdle(() => { if (now === s) K.expected(next).catch(() => {}); });
    }
    fit();
    layCards();
    requestAnimationFrame(() => requestAnimationFrame(() => { if (now === s) openGlass(s); }));
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (now !== s) ro.disconnect(); else if (s.quiz) { fit(); layCards(); } else fit(); }); ro.observe(s.pane); if (s.ticket) ro.observe(s.ticket); }
  });
  wide.addEventListener('change', () => { arrange(); fit(); layPaper(); layCards(); });
  window.addEventListener('resize', laySlip);
  L.seen('.tk-stub .ledger', fit);
  L.seen('.ms-q-feed .ledger', layCards);

  /* The paper comes out of the slot, line by line. A note with help is taped to the case. */
  L.seen('.ms-sheet,.ms-slip', (paper) => {
    if (!wide.matches || now && now.quiz) return;
    /* Open hints would lie on the words that say what is wrong, so they step back. The key Hint brings them again. */
    if (paper.matches('.ms-sheet') && now && now.hints && !now.hints.hidden) {
      const inside = now.hints.contains(document.activeElement);
      now.hints.querySelector('.ms-hints-h .plain').click();
      if (inside) now.keys.querySelector('.ms-run').focus({ preventScroll: true });
    }
    paper.getAnimations().forEach((a) => a.cancel());
    if (paper.matches('.ms-sheet')) { layPaper(); UI.anim(paper, [{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: 340, easing: 'steps(12,end)' }); }
    else { laySlip(); requestAnimationFrame(laySlip); UI.anim(paper, [{ transform: 'translateY(-14px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 160, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
  });
  /* The target can be wider than your own result. */
  L.seen('.ms-sheet .lg', layPaper);

  /* The request is always in view here. What the paper hides are the tables, so the link says that. */
  L.seen('.ms-pin-low', (link) => {
    const name = () => { if (wide.matches && now && !now.quiz && link.textContent === 'See the request') link.textContent = now.ms.querySelector('.ms-tables-t') ? 'Tables you need' : 'Tables'; };
    name();
    new MutationObserver(name).observe(link, { childList: true });
  });

  /* A column that a note points at, with "Use this one" or by its name in a hint, comes into view on the card beside the note. */
  const show = (find) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const box = now && now.low, col = box && box.isConnected && find();
    if (!col || !box.contains(col)) return;
    const b = box.getBoundingClientRect(), c = col.getBoundingClientRect();
    if (c.top < b.top + 24 || c.bottom > b.bottom - 34) box.scrollTop += c.top - b.top - b.height * .4;
  }));
  L.seen('.msc-low .use-this', (tag) => show(() => tag.closest('.col')));
  L.seen('.ms-hint', () => { if (now && now.low.isConnected) { hintsOut(now); show(() => now.low.querySelector('.col.hinted')); } });
})();
