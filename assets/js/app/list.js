/*
 * Kenari.List: the list that comes out of the printer, one line per mission with the newest first, and the rank on the wall beside it.
 *   paint(section)   draws the list into its section of Home (#/passbook)
 *   rankUp(level)    the sign of a new rank gets screwed to the wall. Takes a level or its number and resolves with
 *                    {next, lesson, hash, finished} when the learner goes on
 *   picture(level)   a canvas of 1080x1350 with that sign, for Kenari.Share
 */
(function () {
  'use strict';
  const K = (window.Kenari = window.Kenari || {}), { UI, State } = K, el = UI.el;
  const LINES = 12, IMG = 'assets/room/img/', NAME_KEY = 'kenari.passbook.name.v1';
  /* The sister course. Linked once, from the sign that ends this course. */
  const EXCEL_URL = 'https://jeremysubiakto.github.io/kenari-excel-lab/';
  const missions = (n) => n + (n === 1 ? ' mission' : ' missions');
  const lowerFirst = (s) => String(s).charAt(0).toLowerCase() + String(s).slice(1);
  /* The last rank has the one green sign. */
  const last = (v) => v === K.levels[K.levels.length - 1];
  const done = (n) => { const p = State.levelProgress(n); return p.total > 0 && p.done === p.total; };
  /* How far the room is on the page right now, as list.css sees it. After a level the story shows what changes, and only then this moves on. */
  const room = () => +(document.documentElement.dataset.room || 0);

  /* ---------- The paper ---------- */
  let page = 0, view = 'last';
  /** One row. The day stands on the first line of the day only; for a screen reader it stands on every line. */
  function line(l, before) {
    const full = UI.stampDate(l.date, true), same = before && before.date === l.date;
    const date = el('td', { class: 'ls-d' }, same ? null : el('span', { 'aria-hidden': 'true', text: full.slice(0, 6) }), el('span', { class: 'vh', text: full }));
    if (l.kind === 'level') return el('tr', { class: 'ls-rank' }, date, el('td', { class: 'ls-t', text: 'Rank: ' + l.rank }), el('td', { class: 'ls-n' }));
    return el('tr', {}, date, el('td', { class: 'ls-t' }, el('b', { text: l.id }), ' ' + l.title), el('td', { class: 'ls-n', text: String(l.balance) }));
  }
  const blank = () => el('tr', { 'aria-hidden': 'true' }, el('td'), el('td'), el('td'));

  /* The paper ends between two holes, never through one. Measured again when the width changes and when the letters have arrived. */
  let sheet = null, width = 0;
  function trim() {
    const u = sheet && sheet.isConnected ? parseFloat(getComputedStyle(sheet).paddingLeft) : 0;
    if (!u) return;
    width = sheet.offsetWidth;
    sheet.style.paddingBottom = '0px';
    const f = ((sheet.offsetHeight / u - 0.04) % 1 + 1) % 1;
    sheet.style.paddingBottom = ((1.5 - f) % 1 * u).toFixed(1) + 'px';
  }
  const watch = window.ResizeObserver && new ResizeObserver(() => { if (sheet && sheet.offsetWidth !== width) requestAnimationFrame(trim); });
  function holes(host) {
    if (watch) { watch.disconnect(); watch.observe(host); }
    sheet = host;
    width = 0;
  }
  if (document.fonts) document.fonts.addEventListener('loadingdone', trim);

  function list(host, back) {
    const lines = State.passbook().reverse(), pages = Math.max(1, Math.ceil(lines.length / LINES)), next = State.current();
    page = Math.min(page, pages - 1);
    const body = el('tbody');
    const table = el('table', { class: 'ls-table', 'aria-labelledby': 'hmPh' },
      el('thead', {}, el('tr', {}, ['Date', 'Mission', 'Done'].map((t) => el('th', { scope: 'col', text: t })))), body);
    const count = el('span', { class: 'ls-count', 'aria-live': 'polite' });
    const older = el('button', { type: 'button', class: 'tlink', html: UI.icons.left + 'Earlier page', onClick: () => turn(1) });
    const newer = el('button', { type: 'button', class: 'tlink', html: 'Later page' + UI.icons.right, onClick: () => turn(-1) });
    function draw() {
      const part = lines.slice(page * LINES, page * LINES + LINES);
      const rows = part.map((l, i) => line(l, part[i - 1]));
      if (page === 0) rows.unshift(el('tr', { class: 'ls-wait' }, el('td'), el('td', { class: 'ls-t', colspan: '2', text: next ? 'Finish Mission ' + next.id + ' to print the ' + (lines.length ? 'next' : 'first') + ' line.' : 'Every line is printed.' })));
      /* Every page has the same height, so the keys below stay under the hand. A first page that is alone may be short on a phone. The last bar is green, the foot is white. */
      const least = pages === 1 && !UI.isWide() ? Math.max(7, rows.length | 1) : LINES + 1;
      while (rows.length < least) rows.push(blank());
      body.replaceChildren(...rows);
      count.textContent = 'Page ' + (page + 1) + ' of ' + pages;
      older.disabled = page === pages - 1;
      newer.disabled = page === 0;
      trim();
    }
    function turn(d) {
      page += d;
      draw();
      const at = d > 0 ? older : newer;
      if (at.disabled) (at === older ? newer : older).focus({ preventScroll: true });
    }
    host.append(table, el('div', { class: 'ls-foot' }, pages > 1 ? [older, count, newer] : null));
    if (back) host.append(el('div', { class: 'ls-foot is-back' }, back));
    holes(host);
    draw();
  }

  /* ---------- The finished list ---------- */
  /** Big letters as old printers made them: out of small print. The small print is the number of every mission. At this size 198 holds each of the 198 exactly once. */
  function banner(text) {
    const G = K.GLYPHS, ctx = document.createElement('canvas').getContext('2d'), W = 7.2, H = 11, rows = 21, wide = 1.0725, k = rows * H / G.cap, gap = 80;
    let x = 0;
    const shapes = [...text].map((c) => { const g = G.g[c], at = x; if (g) x += g[0] + gap; return g && [new Path2D(g[1]), at]; }).filter(Boolean);
    const cols = Math.ceil((x - gap) * k * wide / W), inside = (u, v) => shapes.some(([p, at]) => ctx.isPointInPath(p, u / k / wide - at, v / k - G.cap));
    const ids = K.lessons.map((l) => l.id);
    let id = 0, at = 0, out = '';
    for (let r = 0; r < rows; r++) {
      let run = '', from = 0, mark = 0;
      const put = () => { if (run) out += '<text x="' + (from * W).toFixed(1) + '" y="' + (r * H + 9.4).toFixed(1) + '" textLength="' + (run.length * W).toFixed(1) + '"' + (mark ? ' class="b"' : '') + '>' + run + '</text>'; run = ''; };
      for (let c = 0; c < cols; c++) {
        let hit = 0;
        for (const du of [0.2, 0.5, 0.8]) for (const dv of [0.25, 0.75]) if (inside((c + du) * W, (r + dv) * H)) hit++;
        if (hit < 3) { put(); continue; }
        if (run && mark !== id % 2) put();
        if (!run) { from = c; mark = id % 2; }
        run += ids[id][at++];
        if (at === ids[id].length) { at = 0; id = (id + 1) % ids.length; }
      }
      put();
    }
    const under = [...text].reduce((a, c) => { const g = G.g[c]; return g ? { x: a.x + g[0] + gap, d: a.d + '<path transform="translate(' + a.x + ' ' + G.cap + ')" d="' + g[1] + '"/>' } : a; }, { x: 0, d: '' }).d;
    return '<svg class="ls-big" preserveAspectRatio="xMinYMid meet" viewBox="0 0 ' + (cols * W).toFixed(1) + ' ' + rows * H + '" fill="currentColor" aria-hidden="true" focusable="false"><g class="u" transform="scale(' + (k * wide).toFixed(5) + ' ' + k.toFixed(5) + ')">' + under + '</g>' + out + '</svg>';
  }
  const readName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; } };
  const saveName = (v) => { try { localStorage.setItem(NAME_KEY, v); } catch (e) { /* storage blocked: the name lasts until the page closes */ } };
  /** The last page of the list: the number in big print, when it began and ended, and a line for the name. */
  function closing(host, toLines) {
    const lines = State.passbook(), day = (l) => UI.esc(UI.stampDate(l ? l.date : State.today()));
    const sum = el('table', { class: 'hm-sum', html: '<tbody><tr><th scope="row">Started</th><td>' + day(lines[0]) + '</td></tr><tr><th scope="row">Finished</th><td>' + day(lines[lines.length - 1]) + '</td></tr>'
      + '<tr><th scope="row">Queries run</th><td>' + State.queryCount().toLocaleString('en-US') + '</td></tr><tr class="final"><th scope="row">Done</th><td>' + UI.num(State.doneCount(), { p: 4 }) + '</td></tr></tbody>' });
    host.classList.add('is-last');
    host.append(el('h3', { text: 'The list, finished' }), el('div', { class: 'ls-end', html: banner(String(K.lessons.length)) }, sum),
      el('div', { class: 'hm-namebox' }, el('label', { for: 'hmName', text: 'This list belongs to' }),
        el('input', { class: 'hm-name', id: 'hmName', type: 'text', maxlength: '60', autocomplete: 'off', spellcheck: 'false', value: readName(), placeholder: 'Write your name here', onInput: (e) => saveName(e.target.value) }),
        el('p', { text: 'Your name stays on this device.' })),
      el('div', { class: 'hm-closing-act hm-noprint' }, el('button', { type: 'button', class: 'tlink', text: 'See every printed line', dataset: { swap: '1' }, onClick: toLines }),
        el('button', { type: 'button', class: 'tlink', text: 'Print this list', onClick: () => window.print() })));
    holes(host);
  }

  /* ---------- The rank on the wall ---------- */
  /* Where the next plate will hang somebody has drawn its outline on the wall, with a cross for every screw. */
  const MARKS = '<svg viewBox="0 0 400 120" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" focusable="false"><g vector-effect="non-scaling-stroke">'
    + ['M3 9.5C120 6.2 270 9.8 398 7', 'M391.5 2.5C393.4 40 390.8 84 392.6 117', 'M397 111.6C290 114.6 130 110.2 2 113', 'M8.6 118C6.4 86 9.8 38 7.4 3'].map((d) => '<path vector-effect="non-scaling-stroke" d="' + d + '"/>').join('') + '</g></svg><i></i><i></i><i></i><i></i>';
  /** What hangs on the wall, in the order of the list: the place for the next plate, the rank you have, the ones before it. */
  function side() {
    const nr = State.nextRank(), rank = State.rank(), have = K.levels.find((v) => v.rank === rank);
    const mark = nr && el('div', { class: 'ls-mark', html: MARKS }, el('p', {}, el('span', { class: 'vh', text: have ? 'Next rank: ' : 'No rank yet. The first: ' }), el('b', {}, nr.rank, el('span', { class: 'vh', text: ', ' })), el('span', { text: missions(nr.left) + ' away' })));
    const plate = have && el('div', { class: 'ls-plate rm-plate' + (last(have) ? ' is-green' : '') }, el('p', {}, el('span', { class: 'vh', text: 'Your rank: ' }), el('span', { class: 'ls-plate-l', text: 'Level ' + have.n }), el('b', { class: 'ls-plate-r', text: rank })));
    const past = K.levels.filter((v) => v !== have && done(v.n)).reverse();
    return el('div', { class: 'ls-side' }, mark, plate, past.length ? el('ul', { class: 'ls-tags', 'aria-label': 'Levels done' }, past.map((v) => el('li', {}, v.rank))) : null);
  }

  /* ---------- The section ---------- */
  function paint(sec) {
    const finished = !State.nextRank();
    const head = el('div', { class: 'hm-sec-head hm-noprint' }, el('h2', { id: 'hmPh', text: finished ? 'The finished list' : 'The list' }), el('p', { text: finished ? 'Every mission. Put your name on it.' : 'One line per mission.' }));
    const top = el('div', { class: 'ls-top' }, el('div', { class: 'ls-in' }, head, el('i', { class: 'ls-pic', 'aria-hidden': 'true' })));
    const paper = el('div', { class: 'ls-paper' });
    /* From the last page to the lines and back: the focus and the place on the page stay with the visitor. */
    const turn = (to) => () => {
      view = to;
      page = 0;
      paint(sec);
      const key = sec.querySelector('[data-swap]');
      if (key) key.focus({ preventScroll: true });
      if (sec.querySelector('.ls-paper').getBoundingClientRect().top < 0) sec.scrollIntoView({ block: 'start' });
    };
    if (finished && view === 'last') closing(paper, turn('lines'));
    else list(paper, finished ? el('button', { type: 'button', class: 'tlink', text: 'Back to the last page', dataset: { swap: '1' }, onClick: turn('last') }) : null);
    sec.replaceChildren(top, el('div', { class: 'ls-in ls-body' }, paper, side()));
    /* The picture is only fetched when it is about to be seen. Opened directly, that is now. */
    const near = () => top.classList.add('is-near');
    if (/passbook/.test(location.hash)) near();
    else UI.near(top, near, { rootMargin: '700px' });
  }
  document.addEventListener('kenari:route', () => { page = 0; view = 'last'; });

  /* ---------- The new rank: a sign gets screwed to the wall ---------- */
  const SPACING = 0.035;   /* between the letters of a sign, as in list.css */
  const face = (name) => getComputedStyle(document.documentElement).getPropertyValue(name);
  /** How wide a name is in the capitals of the signs, counted in letter sizes: the whole name, and its longest word. So every sign gets letters as big as its plate allows. */
  const ruler = document.createElement('canvas').getContext('2d');
  function widths(name, spacing) {
    const text = String(name).toUpperCase(), wide = (t) => ruler.measureText(t).width / 100 + t.length * spacing;
    ruler.font = '600 100px ' + face('--f-display');
    return { name: wide(text), word: Math.max(...text.split(' ').map(wide)) };
  }
  function rankUp(levelOrN) {
    const level = typeof levelOrN === 'number' ? K.levels.find((v) => v.n === levelOrN) : levelOrN;
    if (!level) return Promise.resolve({ next: null, lesson: State.current(), hash: '#/' });
    return new Promise((resolve) => {
      const nr = State.nextRank(), finished = !nr;
      const next = K.levels.find((v) => v.n > level.n && !done(v.n)) || (nr ? nr.level : null);
      const lesson = next ? next.lessons.find((m) => !State.isDone(m.id)) || next.lessons[0] : null;
      const hash = lesson ? '#/m/' + lesson.id : '#/passbook';
      const heldBack = !finished && State.rank() !== level.rank && nr.level.n < level.n;
      const total = level.lessons.length;

      const go = el('button', { type: 'button', class: 'key canary big rk-go' },
        el('span', { class: 'rk-go-t' },
          el('span', { class: 'rk-go-b', text: next ? 'On to Level ' + next.n + ': ' + next.title : 'Open the finished list' }),
          el('span', { class: 'rk-go-s', text: next ? 'Next rank: ' + next.rank : 'Every level is done' })),
        el('span', { html: UI.icons.arrow }));
      const share = K.Share ? el('button', { type: 'button', class: 'key rm-dark rk-share', text: 'Share this rank', onClick: () => K.Share.rank(level) }) : null;
      const title = el('h2', { class: 'rk-rank', id: 'rkTitle' }, el('small', { class: 'vh', text: 'New rank: ' }), el('span', { class: 'rk-lv', text: 'Level ' + level.n }), ' ', level.rank);
      const plate = el('div', { class: 'rk-plate' + (last(level) ? ' is-last' : '') }, title, [0, 1, 2, 3].map(() => el('i', { class: 'rk-screw', 'aria-hidden': 'true' })));
      /* The letters as they stand there, also where somebody spaces them further apart. Measured again when the font arrives late. */
      const fit = () => {
        const s = getComputedStyle(title), w = widths(level.rank, (parseFloat(s.letterSpacing) || 0) / parseFloat(s.fontSize));
        plate.style.setProperty('--name', w.name.toFixed(3));
        plate.style.setProperty('--word', w.word.toFixed(3));
      };
      const sheet = el('div', { class: 'rk-sheet', tabindex: '-1' },
        el('div', { class: 'rk-copy' },
          el('p', { class: 'rk-label vh', text: 'Level ' + level.n + ' done, ' + total + ' of ' + total + ' missions' }),
          el('div', { class: 'rk-wall' }, plate),
          el('div', { class: 'rk-below' },
            el('p', { class: 'rk-can', text: finished && last(level) ? 'You build the monthly numbers alone now, and you passed the exam without help.' : 'You can now ' + lowerFirst(level.goal) }),
            heldBack ? el('p', { class: 'rk-held', text: 'Your rank stays ' + State.rank() + ' until you finish Level ' + nr.level.n + ' too.' }) : null,
            el('div', { class: 'rk-act' }, go, share),
            finished ? el('p', { class: 'rk-foot rk-xl' }, 'Next, the same idea for Excel: ', el('a', { href: EXCEL_URL, target: '_blank', rel: 'noopener', text: 'Kenari Excel Lab' }), '.') : null)));
      const dlg = el('dialog', { class: 'rk', 'aria-labelledby': 'rkTitle' }, sheet);
      document.body.append(dlg);
      fit();
      if (document.fonts) document.fonts.addEventListener('loadingdone', fit);

      let closed = false;
      const finish = () => {
        if (closed) return;
        closed = true;
        if (document.fonts) document.fonts.removeEventListener('loadingdone', fit);
        if (dlg.open) dlg.close();
        dlg.remove();
        resolve({ next, lesson, hash, finished });
      };
      go.addEventListener('click', finish);
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); finish(); });
      try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
      UI.announce('Level ' + level.n + ' done. New rank: ' + level.rank + '.');
      sheet.focus({ preventScroll: true });

      /* The sign comes to the wall. The moment it meets it has the sound, then the screws go in and the key has the focus. */
      const land = () => {
        if (closed) return;
        UI.sound.thunk();
        plate.classList.remove('is-coming');
        UI.anim(plate, [{ transform: 'none' }, { transform: 'translateY(2px) rotate(.12deg)', offset: 0.2 }, { transform: 'translateY(-.6px)', offset: 0.55 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
        plate.querySelectorAll('.rk-screw').forEach((s, i) => UI.anim(s, [{ opacity: 0, transform: 'scale(1.8) rotate(-430deg)' }, { opacity: 1, transform: 'scale(1) rotate(-350deg)', offset: 0.18 }, { opacity: 1, transform: 'none' }], { duration: 640, delay: 60 + 80 * i, easing: 'cubic-bezier(.2,.6,.3,1)' }));
        go.focus({ preventScroll: true });
      };
      if (UI.motionOK()) {
        plate.classList.add('is-coming');
        UI.anim(plate, [{ opacity: 0, transform: 'translate(-16px,-74px) scale(1.36) rotate(-2.6deg)' }, { opacity: 1, transform: 'translate(-14px,-62px) scale(1.3) rotate(-2.2deg)', offset: 0.16 }, { transform: 'translate(-3px,-9px) scale(1.045) rotate(-.5deg)', offset: 0.76 }, { opacity: 1, transform: 'none' }], { duration: 370, delay: 50, easing: 'cubic-bezier(.45,.05,.75,.75)' });
      }
      setTimeout(land, UI.motionOK() ? 420 : 0);
      if (share) K.Share.prepare(level);
    });
  }
  /* the same pictures as in list.css */
  const wall = (tall) => IMG + 'place-rank-' + (room() < 5 ? 'damp' : room() < 7 ? 'withered' : 'dry') + (tall ? '-tall' : '') + '.webp';
  /* The wall must be there when the sign comes: it is fetched as soon as a level is done. */
  let ranks = State.stamps().length;
  State.onChange(() => {
    const n = State.stamps().length;
    if (n > ranks) new Image().src = wall(matchMedia('(max-aspect-ratio:4/5)').matches);
    ranks = n;
  });

  /* ---------- The picture people share: the sign on the wall, as they have just seen it ---------- */
  /* null for a picture that does not arrive, or not soon. Then its part is painted by hand, so there is always something to share. */
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); setTimeout(ok, 8000, null); i.src = src; });
  /* The letters are on the page already. Wait for them, but never long: a blocked font host draws in the fallback letters. */
  const fonts = (name) => document.fonts ? Promise.race([Promise.all([document.fonts.load('600 60px "Barlow Condensed"', name), document.fonts.load('400 28px "IBM Plex Mono"', 'abc')]).catch(() => null), new Promise((ok) => setTimeout(ok, 3000))]) : null;
  function plainWall(g, W, H, line) {
    const [a, b, c, d] = room() >= 5 ? ['#CDB98F', '#EAD8BC', '#396641', '#032B22'] : ['#B09A68', '#D8C6A4', '#0E533C', '#02352B'];
    const fill = (from, to, one, two) => { const s = g.createLinearGradient(0, from, 0, from + (to - from) * 0.4); s.addColorStop(0, one); s.addColorStop(1, two); g.fillStyle = s; g.fillRect(0, from, W, to - from); };
    fill(0, line, a, b);
    fill(line, H, c, d);
  }
  /* The same sign as in the picture: its edge at 40, its line at 81 of the 180 px of a corner, which here are b. */
  function plainSign(g, x, y, w, h, b, ground, ink) {
    const e = b * 40 / 180, c = b * 97 / 180, r = b * 0.09;
    g.save();
    g.shadowColor = 'rgba(20,16,6,.5)'; g.shadowBlur = 16; g.shadowOffsetX = 5; g.shadowOffsetY = 9;
    g.fillStyle = ground;
    g.beginPath();
    g.moveTo(x + e + r, y + e);
    [[x + w - e, y + e, x + w - e, y + h - e], [x + w - e, y + h - e, x + e, y + h - e], [x + e, y + h - e, x + e, y + e], [x + e, y + e, x + w - e, y + e]].forEach((p) => g.arcTo(...p, r));
    g.closePath(); g.fill();
    g.restore();
    g.strokeStyle = ink; g.lineWidth = b * 16 / 180;
    g.beginPath();
    for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2; g.arc(i % 3 ? x + w - c : x + c, i > 1 ? y + h - c : y + c, b * 63 / 180, t + 1.843, t - 0.272, true); }
    g.closePath(); g.stroke();
  }
  function plainScrew(g, z) {
    g.fillStyle = '#B9B6AB'; g.beginPath(); g.arc(0, 0, z * 0.42, 0, 7); g.fill();
    g.strokeStyle = '#7C7A70'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#35342E'; g.fillRect(-z * 0.3, -z * 0.045, z * 0.6, z * 0.09);
  }
  async function picture(level) {
    const got = State.stamps().find((s) => s.n === level.n), name = String(level.rank).toUpperCase(), sign = face('--f-display'), mono = face('--f-mono');
    const green = last(level), [back, plate, screw] = await Promise.all([load(wall(true)), load(IMG + 'plate-rank' + (green ? '-green' : '') + '.webp'), load(IMG + 'screw.webp'), fonts(name)]);
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), W = cv.width = 1080, H = cv.height = 1350;
    g.imageSmoothingQuality = 'high';
    if (back) {
      /* the painted line of the wall lies at 55.6 % of the picture, here it comes at 70 % */
      const k = back.width / W;
      g.drawImage(back, 0, back.height * 0.556 - H * 0.7 * k, back.width, H * k, 0, 0, W, H);
    } else plainWall(g, W, H, H * 0.7);
    const dark = g.createLinearGradient(0, 950, 0, 1050);
    dark.addColorStop(0, 'rgba(1,28,22,0)'); dark.addColorStop(1, 'rgba(1,28,22,.58)');
    g.fillStyle = dark; g.fillRect(0, 950, W, H - 950);
    const [x, y, w, h, b, s] = [62, 190, 956, 552, 150, 180], cut = (n) => [0, s, n - s], to = (n) => [0, b, n - b], len = (n, c) => [c, n - c * 2, c];
    if (plate) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.drawImage(plate, cut(plate.width)[i], cut(plate.height)[j], len(plate.width, s)[i], len(plate.height, s)[j], x + to(w)[i], y + to(h)[j], len(w, b)[i], len(h, b)[j]);
    else plainSign(g, x, y, w, h, b, green ? '#2A5F4B' : '#DED6C4', green ? '#E9E1CB' : '#28624E');
    [[-24, 0, 0], [12, 1, 0], [38, 0, 1], [-7, 1, 1]].forEach(([turn, r, d]) => { const o = b * 0.544, z = b * 0.29; g.save(); g.translate(r ? x + w - o : x + o, d ? y + h - o : y + o); g.rotate(turn * Math.PI / 180); if (screw) g.drawImage(screw, -z / 2, -z / 2, z, z); else plainScrew(g, z); g.restore(); });
    const put = (text, font, px, gap, colour, at) => { g.font = font.replace('#', px); g.fillStyle = colour; if ('letterSpacing' in g) g.letterSpacing = gap + 'px'; g.textAlign = 'center'; g.fillText(text, W / 2 + gap / 2, at); };
    /* One line or two, whichever gives the bigger letters. One line has the room between the two sides, two lines only that between the corner arcs. */
    const wide = widths(name, 'letterSpacing' in g ? SPACING : 0), one = Math.min(236, 720 / wide.name), two = Math.min(164, 636 / wide.word);
    const lines = one >= two ? [name] : name.split(' '), size = Math.max(one, two);
    const head = lines.length > 1 ? 80 : 92, top = y + h / 2 - (head + size * (0.7 + 0.98 * (lines.length - 1))) / 2;
    put('LEVEL ' + level.n, '600 #px ' + sign, 52, 5, green ? '#F3ECD6' : '#123A31', top + 36);
    lines.forEach((t, i) => put(t, '600 #px ' + sign, size, size * SPACING, green ? '#F3ECD6' : '#14231F', top + head + size * (0.7 + 0.98 * i)));
    put('Kenari Collection SQL Lab', '600 #px ' + sign, 58, 0.6, '#F4EBD6', 1094);
    put('jeremysubiakto.github.io/kenari-sql-lab', '400 #px ' + mono, 30, 0, '#EDE4CC', 1154);
    put(UI.stampDate((got && got.date) || State.today()), '400 #px ' + mono, 30, 0, '#EDE4CC', 1226);
    return cv;
  }

  K.List = { paint, rankUp, picture };
})();
