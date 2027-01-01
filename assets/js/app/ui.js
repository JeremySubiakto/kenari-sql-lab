/*
 * Kenari.UI: small DOM functions and the parts every screen uses.
 * Sections: small functions, SQL highlight, rich text and glossary, code block, result table (ledger), toast and copy,
 * dialogs, dot digits, icons, level mark and stamp, sound, theme, Copy for AI.
 */
(function () {
  'use strict';
  const K = (window.Kenari = window.Kenari || {});

  /* ---------- Small functions ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** el('button', {class:'key', onClick: fn, 'aria-label': 'x', dataset:{a:1}, style:{...}, html:'<b>'}, child, 'text', [more]) */
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class' || k === 'className') node.className = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k === 'style' && typeof v === 'object') {
        for (const [p, q] of Object.entries(v)) {
          if (p.startsWith('--')) node.style.setProperty(p, q); else node.style[p] = q;
        }
      } else if (/^on[A-Z]/.test(k)) node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, v);
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else node.append(c.nodeType ? c : document.createTextNode(String(c)));
    };
    children.forEach(add);
    return node;
  }
  const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || '');
  const coarse = () => matchMedia('(pointer: coarse)').matches;
  /** 1000px and wider is the desktop layout. Below that, the phone layout. */
  const isWide = () => matchMedia('(min-width: 1000px)').matches;
  const whenIdle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 30));
  /** Runs fn once, as soon as target comes into view, or at once where the browser cannot tell. A target that leaves the page before that is let go. */
  const waiting = new Set();
  function near(target, fn, options) {
    if (!window.IntersectionObserver) { fn(); return; }
    const w = { target, io: new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) { w.io.disconnect(); waiting.delete(w); fn(); } }, options) };
    waiting.add(w);
    w.io.observe(target);
  }
  document.addEventListener('kenari:route', () => waiting.forEach((w) => { if (!w.target.isConnected) { w.io.disconnect(); waiting.delete(w); } }));

  /** Run an entrance animation, then cancel it, so the element's own style is always the final state. */
  function anim(node, frames, opts) {
    if (!motionOK() || !node) return null;
    const a = node.animate(frames, Object.assign({ fill: 'both' }, opts));
    setTimeout(() => { try { a.cancel(); } catch (e) { /* already gone */ } }, (opts.delay || 0) + opts.duration + 30);
    return a;
  }

  /* ---------- SQL highlight ---------- */
  const SQL_KEYWORDS = 'SELECT FROM WHERE AND OR NOT IN IS NULL BETWEEN LIKE GLOB ORDER BY ASC DESC NULLS FIRST LAST LIMIT OFFSET GROUP HAVING JOIN LEFT RIGHT INNER OUTER FULL CROSS NATURAL ON USING AS DISTINCT UNION ALL INTERSECT EXCEPT CASE WHEN THEN ELSE END WITH RECURSIVE INSERT INTO VALUES UPDATE SET DELETE CREATE TEMP TEMPORARY TABLE VIEW INDEX UNIQUE TRIGGER DROP ALTER ADD COLUMN RENAME TO IF PRIMARY KEY FOREIGN REFERENCES DEFAULT CHECK CONSTRAINT BEGIN COMMIT ROLLBACK TRANSACTION SAVEPOINT RELEASE EXISTS OVER PARTITION ROWS RANGE UNBOUNDED PRECEDING FOLLOWING CURRENT ROW FILTER WINDOW EXPLAIN QUERY PLAN PRAGMA ANALYZE REPLACE'.split(' ');
  const SQL_FUNCTIONS = 'COUNT SUM TOTAL AVG MIN MAX ROUND COALESCE NULLIF IFNULL IIF CAST TRIM LTRIM RTRIM UPPER LOWER LENGTH SUBSTR SUBSTRING INSTR ABS PRINTF FORMAT STRFTIME DATE TIME DATETIME JULIANDAY UNIXEPOCH RANK DENSE_RANK ROW_NUMBER PERCENT_RANK CUME_DIST LAG LEAD NTILE FIRST_VALUE LAST_VALUE NTH_VALUE GROUP_CONCAT STRING_AGG TYPEOF RANDOM SIGN'.split(' ');
  const KW = new Set(SQL_KEYWORDS), FN = new Set(SQL_FUNCTIONS);

  /** opts.mark: the word to mark as the one to fix. opts.active: index of the selected blank. */
  function hl(sql, opts) {
    const o = opts || {};
    /* Every character lands in one group. A digit followed by letters, like 2026x, reads as a word. */
    const re = /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^']|'')*'?)|(_{3,})|(\d+[A-Za-z_][A-Za-z0-9_]*)|(\d+(?:\.\d+)?)|("[^"\n]*"?|[A-Za-z_][A-Za-z0-9_]*)|([^\sA-Za-z0-9_'"]+)|(\s+)/g;
    let m, out = '', blank = -1, marked = false;
    const text = String(sql == null ? '' : sql);
    const blankHtml = (b) => { blank++; return '<span class="t-blank' + (o.active === blank ? ' on' : '') + '" data-blank="' + blank + '">' + b + '</span>'; };
    while ((m = re.exec(text))) {
      const [all, com, str, bl, oddWord, num, wordOnly, pun, sp] = m;
      const word = oddWord || wordOnly;
      if (!all) { re.lastIndex++; continue; }
      if (o.mark && !marked && !com && !str && all.toLowerCase() === String(o.mark).toLowerCase()) {
        out += '<span class="t-err">' + esc(all) + '</span>';
        marked = true;
        continue;
      }
      if (com) out += '<span class="t-com">' + esc(com) + '</span>';
      else if (str) {
        /* A blank inside quotes is still a blank, the same as in the editor and KenariCheck.hasBlanks. */
        out += '<span class="t-str">' + str.split(/(_{3,})/).map((part, i) => (i % 2 ? blankHtml(part) : esc(part))).join('') + '</span>';
      }
      else if (bl) out += blankHtml(bl);
      else if (num) out += '<span class="t-num">' + num + '</span>';
      else if (word) {
        const up = word.toUpperCase();
        if (KW.has(up)) out += '<span class="t-kw">' + esc(word) + '</span>';
        else if (FN.has(up)) out += '<span class="t-fn">' + esc(word) + '</span>';
        else out += esc(word);
      } else if (pun) out += '<span class="t-pun">' + esc(pun) + '</span>';
      else if (sp) out += sp;
    }
    return out;
  }

  /* ---------- Rich text and glossary ---------- */
  function rich(html, opts) {
    const host = el(opts && opts.inline ? 'span' : 'div', { class: 'rich' });
    host.innerHTML = String(html == null ? '' : html).replace(/\[\[([^\]]+)\]\]/g, (all, inner) => {
      if (inner.startsWith('demo:')) return '<div class="demo-host" data-demo="' + esc(inner.slice(5).trim()) + '"></div>';
      const bar = inner.indexOf('|');
      const label = bar >= 0 ? inner.slice(0, bar) : inner;
      const term = bar >= 0 ? inner.slice(bar + 1) : inner;
      return '<button type="button" class="term" data-term="' + esc(term.trim()) + '" aria-haspopup="dialog" aria-expanded="false">' + label + '</button>';
    });
    host.querySelectorAll('[data-demo]').forEach((d) => {
      try { if (K.Demos) K.Demos.render(d.dataset.demo, d); } catch (e) { console.error(e); }
    });
    if (!isWide()) host.querySelectorAll('table.plain').forEach(scrollTable);
    return host;
  }

  /** Below 1000px: a table wider than the screen scrolls inside its own box, with the same More columns cue as a result. */
  function scrollTable(table) {
    if (!table.parentNode || table.closest('.rich-tbl')) return;
    const box = el('div', { class: 'rich-tbl', tabindex: '0', role: 'region', 'aria-label': 'Table. Swipe sideways to see every column.' });
    const more = el('button', {
      type: 'button', class: 'lg-morecols', hidden: true, html: 'More columns' + ICONS.right,
      onClick: () => box.scrollBy({ left: box.clientWidth * 0.7, behavior: motionOK() ? 'smooth' : 'auto' })
    });
    const frame = el('div', { class: 'rich-frame' }, box, more);
    table.replaceWith(frame);
    box.append(table);
    /* A column of sentences keeps a readable width. The table scrolls instead of squeezing it to a word per line. */
    table.querySelectorAll('td').forEach((td) => td.classList.toggle('long', (td.textContent || '').length > 40));
    const check = () => {
      const room = box.scrollWidth - box.clientWidth;
      frame.classList.toggle('can-scroll', room > 2);
      const left = room - box.scrollLeft;
      more.hidden = !(left > 2);
      frame.classList.toggle('has-more', left > 2);
    };
    box.addEventListener('scroll', check, { passive: true });
    if (window.ResizeObserver) { const ro = new ResizeObserver(check); ro.observe(box); ro.observe(table); }
  }

  const KOL_GRADES = [
    ['Kol 1', 'Lancar', '0'],
    ['Kol 2', 'Dalam Perhatian Khusus', '1 to 90'],
    ['Kol 3', 'Kurang Lancar', '91 to 120'],
    ['Kol 4', 'Diragukan', '121 to 180'],
    ['Kol 5', 'Macet', 'Over 180']
  ];
  const KOL_NAMES = new Set(['kol', 'collectibility', 'kolektibilitas']);

  function kolTable() {
    return '<table class="pop-table"><thead><tr><th scope="col">Grade</th><th scope="col">Name</th><th scope="col">Days past due</th></tr></thead><tbody>'
      + KOL_GRADES.map((g) => '<tr><td class="n">' + g[0] + '</td><td>' + g[1] + '</td><td class="d">' + g[2] + '</td></tr>').join('')
      + '</tbody></table>';
  }

  let popEl = null, popTerm = null;
  function closePop(refocus) {
    if (!popEl) return;
    popEl.remove();
    popEl = null;
    if (popTerm) {
      popTerm.setAttribute('aria-expanded', 'false');
      if (refocus) popTerm.focus({ preventScroll: true });
    }
    popTerm = null;
  }
  /* On a phone a glossary term opens a sheet from the bottom, with a close button in thumb reach. */
  function openTermSheet(btn) {
    const name = btn.dataset.term;
    const found = K.term ? K.term(name) : null;
    const body = el('div', { class: 'term-body' });
    if (found) body.append(rich(found.def));
    else body.append(el('p', { text: 'This word is not in the glossary yet. The Cheat sheet has the full list.' }));
    if (KOL_NAMES.has(name.toLowerCase())) body.insertAdjacentHTML('beforeend', kolTable());
    btn.setAttribute('aria-expanded', 'true');
    openDialog('sheet paper term-sheet', {
      title: found ? found.term : name,
      body,
      actions: [{ label: 'Close', value: undefined, autofocus: true }],
      onClose: () => btn.setAttribute('aria-expanded', 'false')
    });
  }
  function openPop(btn) {
    closePop();
    if (coarse() && !isWide()) { openTermSheet(btn); return; }
    const name = btn.dataset.term;
    const found = K.term ? K.term(name) : null;
    const pop = el('div', { class: 'pop', role: 'dialog', 'aria-label': name, tabindex: '-1' });
    pop.append(el('span', { class: 'pop-t', text: found ? found.term : name }));
    if (found) pop.append(rich(found.def));
    else pop.append(el('p', { text: 'This word is not in the glossary yet. The Cheat sheet has the full list.' }));
    if (KOL_NAMES.has(name.toLowerCase())) pop.insertAdjacentHTML('beforeend', kolTable());
    /* A dialog sits in the top layer, so the popover must live inside it to be seen. */
    (btn.closest('dialog') || document.body).append(pop);
    const r = btn.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = (window.visualViewport && visualViewport.height) || innerHeight;
    const left = Math.max(12, Math.min(r.left + r.width / 2 - pw / 2, vw - pw - 12));
    const above = r.bottom + 10 + ph > vh - 8 && r.top - 10 - ph > 8;
    pop.style.left = left + 'px';
    pop.style.top = (above ? r.top - 10 - ph : r.bottom + 10) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    popEl = pop;
    popTerm = btn;
    pop.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.term');
    if (btn) {
      e.preventDefault();
      if (popTerm === btn) closePop(true); else openPop(btn);
      return;
    }
    if (popEl && !popEl.contains(e.target)) closePop();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && popEl) { e.stopPropagation(); e.preventDefault(); closePop(true); }
  }, true);
  document.addEventListener('focusin', (e) => {
    if (popEl && !popEl.contains(e.target) && e.target !== popTerm) closePop();
  });
  document.addEventListener('scroll', (e) => {
    if (popEl && !(e.target.nodeType === 1 && popEl.contains(e.target))) closePop();
  }, true);
  window.addEventListener('resize', () => closePop());

  /* ---------- Code block ---------- */
  function code(sql, opts) {
    const o = opts || {};
    const box = el('div', { class: 'codeblock' + (o.copy ? ' has-copy' : '') + (o.class ? ' ' + o.class : '') });
    box.append(el('pre', { html: hl(sql), tabindex: '0', 'aria-label': o.label || 'SQL code' }));
    if (o.copy) box.append(el('button', { type: 'button', class: 'cb-copy', text: 'Copy', onClick: () => copy(String(sql).trim(), 'Copied the query.') }));
    return box;
  }

  /* ---------- Ledger ---------- */
  const group = (v) => {
    const s = String(v), dot = s.indexOf('.');
    const whole = dot >= 0 ? s.slice(0, dot) : s;
    return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009') + (dot >= 0 ? s.slice(dot) : '');
  };
  /* Floating point noise is hidden. The raw value stays in the title. */
  const tidy = (v) => (Number.isInteger(v) ? v : +v.toFixed(6));
  function cellHtml(v, col) {
    if (v === null || v === undefined) return '<td><span class="null">NULL</span></td>';
    if (typeof v === 'number') {
      const big = !/_id$/i.test(col) && Math.abs(v) >= 100000;
      const shown = tidy(v);
      const needsTitle = big || shown !== v;
      return '<td class="num"' + (needsTitle ? ' title="' + v + '"' : '') + '>' + (big ? group(shown) : shown) + '</td>';
    }
    if (v instanceof Uint8Array) return '<td><span class="null">BLOB</span></td>';
    return '<td>' + esc(v) + '</td>';
  }
  function tableHtml(res, max) {
    if (!res.columns.length) return '<p class="lg-more">No table came back.</p>';
    const shown = res.rows.slice(0, max);
    const nums = res.columns.map((c, j) => shown.some((r) => typeof r[j] === 'number'));
    const th = res.columns.map((c, j) => '<th scope="col"' + (nums[j] ? ' class="num"' : '') + '>' + esc(c) + '</th>').join('');
    const body = shown.length
      ? shown.map((r, i) => '<tr style="--i:' + Math.min(i, 20) + '"><td class="rn">' + (i + 1) + '</td>' + r.map((v, j) => cellHtml(v, res.columns[j])).join('') + '</tr>').join('')
      : '<tr style="--i:0"><td class="rn"></td><td class="none" colspan="' + res.columns.length + '">No rows came back.</td></tr>';
    return '<table class="lg"><thead><tr><th class="rn" scope="col">No.</th>' + th + '</tr></thead><tbody>' + body + '</tbody></table>';
  }
  const toTSV = (res) => [res.columns.join('\t')]
    .concat(res.rows.map((r) => r.map((v) => (v === null || v === undefined ? '' : String(v).replace(/[\t\n]/g, ' '))).join('\t')))
    .join('\n');
  const rowsWord = (n) => n.toLocaleString('en-US') + (n === 1 ? ' row' : ' rows');

  /**
   * The printed result table.
   * opts: max (200), compact, animate, title, copy (true: Copy for Excel in the foot), foot (true),
   *       kept: {of: 502} ends the count as "37 rows kept, of 502", actions: [nodes] added to the foot,
   *       label: name for screen readers, onPrinted().
   * The element also has: .printed (Promise), .finish() fast-forwards the print, .setResult(result)
   * swaps the table in place (Compare), .foot, .scroller, .tsv().
   * To add a verdict band, ledger.prepend(band): rows scroll in their own box below it.
   */
  function ledger(result, opts) {
    const o = Object.assign({ max: 200, copy: true, foot: true }, opts || {});
    let res = result || { columns: [], rows: [] };
    const root = el('div', { class: 'paper ledger' + (o.compact ? ' compact' : '') });
    if (o.title) root.append(el('div', { class: 'lg-title', text: o.title }));
    const scroller = el('div', { class: 'lg-scroll', tabindex: '0', role: 'region', 'aria-label': o.label || o.title || 'Query result' });
    const wrap = el('div', { class: 'lg-wrap' });
    scroller.append(wrap);
    const moreCols = el('button', {
      type: 'button', class: 'lg-morecols', hidden: true, html: 'More columns' + ICONS.right,
      onClick: () => scroller.scrollBy({ left: scroller.clientWidth * 0.7, behavior: motionOK() ? 'smooth' : 'auto' })
    });
    root.append(el('div', { class: 'lg-frame' }, scroller, moreCols));
    let count = null;
    if (o.foot) {
      count = el('span', { class: 'lg-count' });
      root.foot = el('div', { class: 'lg-foot' }, count, el('span', { class: 'sp' }));
      if (o.copy) root.foot.append(el('button', { type: 'button', class: 'tlink', text: 'Copy for Excel', onClick: () => copy(toTSV(res), 'Copied. Paste it straight into Excel.') }));
      (o.actions || []).forEach((a) => root.foot.append(a));
      root.append(root.foot);
    }
    const countText = (n) => {
      if (o.kept && o.kept.of != null && n !== o.kept.of) {
        if (!isWide()) return n.toLocaleString('en-US') + ' of ' + o.kept.of.toLocaleString('en-US') + ' rows';
        return rowsWord(n).replace(/rows?$/, (w) => w + ' kept, of ' + o.kept.of.toLocaleString('en-US'));
      }
      return rowsWord(n);
    };
    const render = () => {
      let html = tableHtml(res, o.max);
      if (res.rows.length > o.max) html += '<p class="lg-more">Showing the first ' + o.max + ' of ' + res.rows.length.toLocaleString('en-US') + ' rows.' + (res.truncated ? ' The database found even more, so it stopped counting there.' : '') + '</p>';
      wrap.innerHTML = html;
      if (count) count.textContent = res.columns.length ? countText(res.rows.length) : '';
      checkCols();
    };
    function checkCols() {
      const ths = wrap.querySelectorAll('th');
      const last = ths[ths.length - 1];
      const hidden = last ? last.getBoundingClientRect().right - scroller.getBoundingClientRect().right : 0;
      moreCols.hidden = !(hidden > 2);
      moreCols.parentNode.classList.toggle('has-more', hidden > 2);
    }
    scroller.addEventListener('scroll', checkCols, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(checkCols).observe(scroller);
    render();

    root.scroller = scroller;
    root.tsv = () => toTSV(res);
    root.setResult = (next, more) => { res = next; Object.assign(o, more || {}); scroller.scrollTop = 0; scroller.scrollLeft = 0; root.finish(); render(); };
    let done = null, timer = 0, ticker = 0;
    root.printed = new Promise((r) => { done = r; });
    root.finish = () => {
      clearTimeout(timer);
      clearInterval(ticker);
      root.classList.remove('printing');
      if (count) count.textContent = countText(res.rows.length);
      if (done) { done(); done = null; if (o.onPrinted) o.onPrinted(); }
    };
    if (o.animate && motionOK() && res.rows.length) {
      /* The line feed is capped at 20 rows and under a second, so Next can appear within 1.4 seconds. */
      const n = Math.min(res.rows.length, 20);
      const step = Math.min(34, 620 / n);
      const dur = 60 + n * step + 96;
      root.style.setProperty('--step', step + 'ms');
      root.classList.add('printing');
      sound.print(n);
      if (count) {
        let i = 0;
        const total = res.rows.length;
        count.textContent = rowsWord(0);
        ticker = setInterval(() => {
          i++;
          count.textContent = rowsWord(Math.round(total * Math.min(1, i / n)));
          if (i >= n) clearInterval(ticker);
        }, step);
      }
      timer = setTimeout(root.finish, dur);
    } else {
      root.finish();
    }
    return root;
  }

  /* ---------- Toast and clipboard ---------- */
  let toastEl = null, toastTimer = 0;
  /** message: text, or a Node for rich content. opts.ms sets how long it stays. */
  function toast(message, opts) {
    if (toastEl) toastEl.remove();
    const t = el('div', { class: 'toast', role: 'status' });
    if (message && message.nodeType) t.append(message); else t.textContent = String(message);
    const host = document.querySelector('dialog[open]');
    (host || document.body).append(t);
    /* The dialog may close with this very click. The message stays. */
    if (host) host.addEventListener('close', () => { if (toastEl === t) document.body.append(t); }, { once: true });
    toastEl = t;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.remove(); if (toastEl === t) toastEl = null; }, (opts && opts.ms) || 4200);
    return t;
  }
  async function writeClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      try {
        const a = el('textarea', { style: { position: 'fixed', opacity: '0' } });
        a.value = text;
        (document.querySelector('dialog[open]') || document.body).append(a);
        a.select();
        const ok = document.execCommand('copy');
        a.remove();
        return ok;
      } catch (e2) { return false; }
    }
  }
  /** Copies, toasts label (or a default), and resolves to true or false. */
  async function copy(text, label) {
    const before = document.activeElement;
    const ok = await writeClipboard(text);
    if (before && before.focus && document.activeElement !== before) before.focus({ preventScroll: true });
    toast(ok ? (label || 'Copied.') : 'Your browser blocked the clipboard, so nothing was copied.');
    return ok;
  }

  /* ---------- Dialogs ---------- */
  const CLOSE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  const openDialogs = new Set();
  /* Below 1000px each dialog gets a history entry, so Android's back key closes the sheet instead of leaving the screen.
     An entry that outlived its dialog (a link in a sheet went somewhere else) is stepped over on the way back. */
  const backEntries = [];
  let backSeq = 0;
  function backOpen(close) {
    if (isWide()) return null;
    const entry = { idx: ((history.state && history.state.kenariDlg) || 0) + 1, id: ++backSeq, close, popped: false };
    try { history.pushState({ kenariDlg: entry.idx, kenariDlgId: entry.id }, ''); } catch (e) { return null; }
    backEntries.push(entry);
    return entry;
  }
  function backClosed(entry) {
    const i = backEntries.indexOf(entry);
    if (i < 0) return;
    backEntries.splice(i, 1);
    if (entry.popped) return;
    /* Later, because a tapped link closes its sheet first and navigates after. Then this entry is no longer on top, and stays put. */
    setTimeout(() => { if (history.state && history.state.kenariDlgId === entry.id) history.back(); }, 0);
  }
  window.addEventListener('popstate', (e) => {
    const st = e.state;
    const idx = (st && st.kenariDlg) || 0;
    backEntries.slice().reverse().forEach((x) => { if (x.idx > idx) { x.popped = true; x.close(undefined); } });
    if (st && st.kenariDlgId && !backEntries.some((x) => x.id === st.kenariDlgId)) history.back();
  });
  /** The Back button should not leave a dialog hanging over the next screen. */
  function closeDialogs() {
    [...openDialogs].forEach((close) => close(undefined));
    document.querySelectorAll('dialog.rk[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true })));
  }
  function openDialog(cls, o) {
    const before = document.activeElement;
    const dlg = el('dialog', { class: cls + (o.wide ? ' wide' : ''), 'aria-label': o.title || 'Dialog' });
    let settled = false, resolve = null, backEntry = null;
    const closed = new Promise((r) => { resolve = r; });
    const close = (value) => {
      if (settled) return;
      settled = true;
      openDialogs.delete(close);
      if (backEntry) backClosed(backEntry);
      if (dlg.open) dlg.close();
      dlg.remove();
      if (o.onClose) o.onClose(value);
      if (before && before.isConnected && before.focus) before.focus({ preventScroll: true });
      resolve(value);
    };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(undefined); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(undefined); });
    dlg.append(el('div', { class: 'dlg-h' },
      el('h2', { text: o.title || '' }),
      el('button', { type: 'button', class: 'dlg-x', 'aria-label': 'Close', html: CLOSE_ICON, onClick: () => close(undefined) })));
    const bodyBox = el('div', { class: 'dlg-b' });
    if (typeof o.body === 'string') bodyBox.append(rich(o.body)); else if (o.body) bodyBox.append(o.body);
    dlg.append(bodyBox);
    if (o.actions && o.actions.length) {
      dlg.append(el('div', { class: 'dlg-a' }, o.actions.map((a) => {
        const kind = a.primary ? 'key canary' : a.danger ? 'key danger' : 'ghost';
        const b = el('button', {
          type: 'button', class: kind, text: a.label, 'data-autofocus': a.primary || a.autofocus ? '1' : null,
          onClick: () => { const r = a.onClick ? a.onClick(close) : undefined; if (r !== false && !a.keepOpen) close(a.value); }
        });
        return b;
      })));
    }
    document.body.append(dlg);
    dlg.showModal();
    openDialogs.add(close);
    backEntry = backOpen(close);
    const auto = dlg.querySelector('[data-autofocus]');
    if (auto) auto.focus();
    return { el: dlg, body: bodyBox, close, closed };
  }
  /** {title, body (string or Node), actions:[{label, primary, danger, value, onClick(close), keepOpen, autofocus}], wide} -> {el, body, close(value), closed} */
  const modal = (o) => openDialog('modal', o);
  /** Same as modal, sliding up from the bottom: {title, body, onClose}. */
  const sheet = (o) => openDialog('sheet', o);
  /** {title, body, confirm:'Reset progress', cancel:'Keep my progress', danger:true} -> Promise<boolean> */
  function confirmInPage(o) {
    const opts = o || {};
    const m = modal({
      title: opts.title || 'Are you sure?',
      body: opts.body || '',
      actions: [
        { label: opts.cancel || 'Go back', value: false, autofocus: true },
        { label: opts.confirm || 'Yes, continue', value: true, primary: !opts.danger, danger: !!opts.danger }
      ]
    });
    return m.closed.then((v) => v === true);
  }

  const setTitle = (text) => { document.title = text ? text + ' | Kenari SQL Lab' : 'Kenari Collection SQL Lab: learn SQL for free'; };
  /* An open modal dialog hides the rest of the page from screen readers, #live included,
     so while one is open the words go to a quiet region inside it. */
  const announce = (text) => {
    const open = document.querySelectorAll('dialog[open]');
    const top = open.length ? open[open.length - 1] : null;
    let live = document.getElementById('live');
    if (top) {
      live = top.querySelector(':scope > .dlg-live');
      if (!live) { live = el('div', { class: 'vh dlg-live', role: 'status', 'aria-live': 'polite' }); top.append(live); }
    }
    if (!live) return;
    live.textContent = '';
    setTimeout(() => { live.textContent = text; }, 30);
  };

  /* ---------- Dot digits, drawn 5x7: only on glass, as on the number of a mission ---------- */
  const F5 = {
    '0': '01110 10001 10011 10101 11001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110',
    '2': '01110 10001 00001 00010 00100 01000 11111', '3': '11111 00010 00100 00010 00001 10001 01110',
    '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
    '6': '00110 01000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000',
    '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00010 01100',
    'A': '01110 10001 10001 11111 10001 10001 10001', 'B': '11110 10001 10001 11110 10001 10001 11110',
    'C': '01110 10001 10000 10000 10000 10001 01110', 'D': '11100 10010 10001 10001 10001 10010 11100',
    'E': '11111 10000 10000 11110 10000 10000 11111', 'F': '11111 10000 10000 11110 10000 10000 10000',
    'G': '01110 10001 10000 10111 10001 10001 01111', 'H': '10001 10001 10001 11111 10001 10001 10001',
    'I': '01110 00100 00100 00100 00100 00100 01110', 'J': '00111 00010 00010 00010 00010 10010 01100',
    'K': '10001 10010 10100 11000 10100 10010 10001', 'L': '10000 10000 10000 10000 10000 10000 11111',
    'M': '10001 11011 10101 10101 10001 10001 10001', 'N': '10001 10001 11001 10101 10011 10001 10001',
    'O': '01110 10001 10001 10001 10001 10001 01110', 'P': '11110 10001 10001 11110 10000 10000 10000',
    'Q': '01110 10001 10001 10001 10101 10010 01101', 'R': '11110 10001 10001 11110 10100 10010 10001',
    'S': '01111 10000 10000 01110 00001 00001 11110', 'T': '11111 00100 00100 00100 00100 00100 00100',
    'U': '10001 10001 10001 10001 10001 10001 01110', 'V': '10001 10001 10001 10001 10001 01010 00100',
    'W': '10001 10001 10001 10101 10101 10101 01010', 'X': '10001 10001 01010 00100 01010 10001 10001',
    'Y': '10001 10001 10001 01010 00100 00100 00100', 'Z': '11111 00001 00010 00100 01000 10000 11111',
    '.': '00 00 00 00 00 11 11', ':': '00 11 11 00 11 11 00', '-': '000 000 000 111 000 000 000',
    '+': '000 000 010 111 010 000 000', '/': '00001 00001 00010 00100 01000 10000 10000', '#': '01010 01010 11111 01010 11111 01010 01010'
  };
  function dmPath(str, ox, oy) {
    let x = ox || 0, d = '';
    const y0 = oy || 0;
    for (const ch of String(str).toUpperCase()) {
      if (ch === ' ') { x += 2; continue; }
      const g = F5[ch];
      if (!g) { x += 2; continue; }
      const rows = g.split(' ');
      rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) if (row[c] === '1') d += 'M' + (x + c + 0.5) + ' ' + (y0 + r + 0.5) + 'h0';
      });
      x += rows[0].length + 1;
    }
    return { d, w: Math.max(0, x - 1 - (ox || 0)) };
  }
  /** Dot digits for a small glass window, as an HTML string. p is the pitch of the dots: 7 of them are the height. */
  function dots(str, p) {
    const { d, w } = dmPath(str), k = p || 3;
    return '<svg class="dm" viewBox="0 0 ' + w + ' 7" width="' + (w * k) + '" height="' + (7 * k) + '" aria-hidden="true" focusable="false"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width=".92" stroke-linecap="round"/></svg>';
  }
  /** A number on a wall, a key or paper: lettering for the eye, and the same once more for a screen reader. A seventh of its height is p. */
  function num(str, o) {
    return '<span class="rm-num" aria-hidden="true" style="--h:' + 7 * ((o && o.p) || 3) + 'px">' + esc(str) + '</span><span class="vh">' + esc(str) + '</span>';
  }
  /** The number of a mission on its glass, with unlit dots behind the lit ones. */
  function qd(str, p) {
    const pitch = p || 4;
    const m = dmPath(str, 1, 1);
    const cols = m.w + 2, rows = 9;
    let off = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) off += 'M' + (c + 0.5) + ' ' + (r + 0.5) + 'h0';
    return '<span class="qd" role="img" aria-label="Mission ' + esc(str) + '"><svg viewBox="0 0 ' + cols + ' ' + rows + '" width="' + (cols * pitch) + '" height="' + (rows * pitch) + '" aria-hidden="true"><path class="off" d="' + off + '" fill="none" stroke="currentColor" stroke-width=".8" stroke-linecap="round"/><path class="lit" d="' + m.d + '" fill="none" stroke="currentColor" stroke-width=".86" stroke-linecap="round"/></svg></span>';
  }

  /* ---------- Icons: inline, no emoji ---------- */
  const ICONS = {
    arrow: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    left: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    right: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    down: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M1.5 3.5h9L6 9z"/></svg>',
    up: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5"/></svg>',
    check: '<svg class="ico" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6.5l2.6 2.6L10 3.2"/></svg>',
    hook: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 1.5v6.5a2 2 0 0 0 2 2h8M10 7l3 3-3 3"/></svg>',
    shield: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.2l6.5 2.4v5c0 4-2.7 6.8-6.5 8.2-3.8-1.4-6.5-4.2-6.5-8.2v-5z"/><path d="M7 10l2.2 2.2L13.2 8"/></svg>',
    out: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>'
  };

  /* ---------- Level marks and the office stamp ---------- */
  const TICK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5l2.6 2.6L10 3.2"/></svg>';
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  /** A Date or 'YYYY-MM-DD' as "05 NOV 2026", or "05 NOV 26" when short. */
  function stampDate(when, short) {
    const d = when instanceof Date ? when : (when ? new Date(String(when).split('-').map(Number)[0], Number(String(when).split('-')[1]) - 1, Number(String(when).split('-')[2])) : new Date());
    return String(d.getDate()).padStart(2, '0') + ' ' + MON[d.getMonth()] + ' ' + (short ? String(d.getFullYear()).slice(2) : d.getFullYear());
  }
  /** The back of binder n with its number: clean with a tick when the level is done, damp before. HTML. */
  function levelMark(n, size) {
    const p = K.State.levelProgress(n), done = p.total > 0 && p.done === p.total;
    return '<span class="rm-lv' + (done ? ' is-done' : '') + '" aria-hidden="true" style="--s:' + (size || 96) + 'px;--b:url(\'' + new URL('assets/room/img/binder-' + (done ? '' : 'damp-') + n + '.webp', document.baseURI).href + '\')"><b>' + n + '</b>' + (done ? TICK : '') + '</span>';
  }
  function jolt(node, k) {
    const s = k || 1;
    anim(node, [
      { transform: 'translateY(0) rotate(0)' },
      { transform: 'translateY(' + (4 * s) + 'px) rotate(' + (0.24 * s) + 'deg)', offset: 0.14 },
      { transform: 'translateY(' + (-1.4 * s) + 'px) rotate(' + (-0.08 * s) + 'deg)', offset: 0.42 },
      { transform: 'translateY(' + (0.5 * s) + 'px) rotate(0)', offset: 0.7 },
      { transform: 'translateY(0) rotate(0)' }
    ], { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }
  /**
   * The office stamp lands in host (which must be position:relative). It falls fast, lands hard, and the paper takes the weight.
   * opts: size (the square it stands in, 150), left and top of that square in px, jolt (what shakes, default the nearest .paper, false for nothing),
   *       onImpact(el), still (no motion).
   * Returns the stamp element.
   */
  function stamp(host, opts) {
    const o = opts || {}, size = o.size || 150, wide = Math.round(size * 1.2), rot = -6;
    const node = el('div', {
      class: 'stamp-fx',
      style: { width: wide + 'px', height: wide / 2 + 'px', left: (o.left || 0) - (wide - size) / 2 + 'px', top: (o.top || 0) + (size - wide / 2) / 2 + 'px', transform: 'rotate(' + rot + 'deg)' },
      html: '<span class="rm-stamp" aria-hidden="true"><span><b>DONE</b><small>' + stampDate(new Date()) + '</small></span></span>'
    });
    host.append(node);
    const paper = o.jolt === false ? null : (o.jolt || host.closest('.paper') || host);
    if (o.still || !motionOK()) {
      if (!o.still) sound.thunk();
      if (o.onImpact) o.onImpact(node);
      return node;
    }
    const dur = 400;
    anim(node, [
      { transform: 'translateY(-60px) scale(2.5) rotate(' + (rot - 10) + 'deg)', opacity: 0, offset: 0 },
      { transform: 'translateY(-40px) scale(2.05) rotate(' + (rot - 7) + 'deg)', opacity: 0.32, offset: 0.34 },
      { transform: 'translateY(0) scale(.95) rotate(' + rot + 'deg)', opacity: 1, offset: 0.68, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: 'translateY(0) scale(1.014) rotate(' + rot + 'deg)', opacity: 1, offset: 0.84 },
      { transform: 'translateY(0) scale(1) rotate(' + rot + 'deg)', opacity: 1, offset: 1 }
    ], { duration: dur, easing: 'cubic-bezier(.62,0,.96,.42)' });
    setTimeout(() => {
      sound.thunk();
      if (paper) jolt(paper);
      if (o.onImpact) o.onImpact(node);
      setTimeout(() => node.classList.add('settled'), 90);
    }, dur * 0.68);
    return node;
  }

  /* ---------- Sound: off by default, short and quiet ---------- */
  const sound = {
    ctx: null,
    ready() {
      if (!K.State || !K.State.settings().sound) return false;
      try {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
      } catch (e) { return false; }
    },
    thunk() {
      if (!this.ready()) return;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.13);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 0.22);
      const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      n.buffer = b;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1400;
      const g2 = c.createGain();
      g2.gain.value = 0.09;
      n.connect(f).connect(g2).connect(c.destination);
      n.start(t);
    },
    print(rows) {
      if (!this.ready()) return;
      const c = this.ctx, t0 = c.currentTime;
      for (let r = 0; r < Math.min(rows, 20); r++) {
        const o = c.createOscillator(), g = c.createGain(), t = t0 + r * 0.034;
        o.type = 'square';
        o.frequency.value = 1500 + (r % 3) * 120;
        g.gain.setValueAtTime(0.012, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
        o.connect(g).connect(c.destination);
        o.start(t);
        o.stop(t + 0.03);
      }
    }
  };

  /* ---------- Theme ---------- */
  /** Reads the saved theme and sets data-theme and the colour of the browser's own bar. */
  function applyTheme() {
    const mode = K.State ? K.State.settings().theme : 'system';
    const dark = mode === 'dark' || (mode !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    const root = document.documentElement;
    const changed = root.getAttribute('data-theme') !== (dark ? 'dark' : 'light');
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#47493A' : '#CFC19B');
    if (changed) document.dispatchEvent(new CustomEvent('kenari:theme', { detail: { dark } }));
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (K.State && K.State.settings().theme === 'system') applyTheme();
  });

  /* ---------- Copy for AI ---------- */
  const plainOf = (html) => String(html == null ? '' : html)
    .replace(/\[\[demo:[^\]]+\]\]/g, ' ')
    .replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1')
    .replace(/<\/(p|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

  function tablesFor(sql, fallbackAll) {
    const schema = KenariData.SCHEMA;
    const used = schema.filter((t) => new RegExp('\\b' + t.t + '\\b', 'i').test(sql || ''));
    const list = used.length ? used : (fallbackAll ? schema : []);
    return list.map((t) => '- ' + t.t + ' (' + t.c.map((c) => c[0]).join(', ') + ')').join('\n');
  }
  function outcomeText(outcome) {
    if (outcome == null) return 'I have not run it yet.';
    if (typeof outcome === 'string') return outcome;
    switch (outcome.kind) {
      case 'blanks': return 'I still have blanks to fill in.';
      case 'empty': return 'The editor is empty.';
      case 'timeout': return 'The query was stopped after 8 seconds.';
      case 'engine': return 'The database engine did not respond.';
      case 'error': return plainOf(outcome.error.title + '. ' + outcome.error.plain) + '\nThe database said: ' + outcome.error.raw;
      case 'checked': {
        const v = outcome.verdict || {};
        const last = outcome.results && outcome.results[outcome.results.length - 1];
        const rows = last ? ' My result has ' + rowsWord(last.rows.length) + ' and these columns: ' + last.columns.join(', ') + '.' : '';
        return plainOf(v.state === 'pass' ? 'It passed the check. I would like to understand why it works.' : (v.title || '') + '. ' + (v.body || '')) + rows;
      }
      default: return String(outcome);
    }
  }
  /**
   * Copies a tutoring prompt, toasts what was copied, and offers the claude.ai link.
   * kind: 'mission' | 'review' | 'scratch'. lesson and sql as you would expect.
   * outcome: a string, or the object Kenari.evaluate returned. The learner's text never goes in a URL.
   */
  function copyForAI(o) {
    const opt = o || {};
    const sql = opt.sql || '';
    let prompt;
    let said;
    if (opt.kind === 'scratch') {
      prompt = 'I am practicing SQL on Kenari SQL Lab (SQLite, in my browser). Please explain this query line by line in plain English, then tell me one way to make it better.\n\n'
        + 'Tables:\n' + tablesFor(sql, true) + '\n\nMy query:\n' + sql + '\n\nWhat happened:\n' + outcomeText(opt.outcome);
      said = 'Copied. Paste it into an AI assistant. Remove customer data first if it holds anything from work.';
    } else {
      const l = opt.lesson || {};
      prompt = 'I am learning SQL on Kenari SQL Lab (SQLite). Please tutor me. Do not give me the final query. Point me to the part to look at, and ask me one question at a time.\n\n'
        + 'Mission ' + l.id + ': ' + l.title + '\n'
        + 'The request: ' + plainOf(l.task || l.question) + '\n\n'
        + 'Tables:\n' + tablesFor(l.solution, true) + '\n\n'
        + 'My query:\n' + sql + '\n\nWhat happened:\n' + outcomeText(opt.outcome);
      said = 'Copied, with the task, the tables and your query.';
    }
    return writeClipboard(prompt).then((ok) => {
      const body = el('span', {}, ok ? said + ' ' : 'Your browser blocked the clipboard, so nothing was copied. ');
      if (ok) body.append(el('a', { href: 'https://claude.ai/new', target: '_blank', rel: 'noopener noreferrer', text: 'Open claude.ai' }));
      toast(body, { ms: 7000 });
      return ok;
    });
  }

  K.UI = {
    el, esc, hl, code, rich, ledger, toast, stamp, modal, sheet, confirmInPage, closeDialogs, setTitle, announce, copyForAI,
    plainOf, toTSV,
    /* Extras other screens need */
    SQL_KEYWORDS, SQL_FUNCTIONS, KOL_GRADES, icons: ICONS, motionOK, coarse, isWide, whenIdle, near, anim, scrollTable,
    runKeys: () => (isMac() ? '\u2318 Enter' : 'Ctrl Enter'),
    dots, num, qd, levelMark, stampDate, sound, applyTheme
  };
})();
