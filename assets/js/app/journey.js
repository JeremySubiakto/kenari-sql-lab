/*
 * Kenari.Journey: a steel shelf with ten binders, one per level, and the list of the levels on a sheet below it.
 *   paint(section)   draws both into its section of Home (#/journey)
 * The shelf is a picture of two bays (img/ten-a-*, img/ten-b-*): side by side on a wide page, one above the other on a phone.
 * A finished level stands clean, the others are damp, and the one you are at is pulled out. Pointing at a binder pulls it out as well.
 * Every picture is there twice: by day, and with -n by the light of the lamp for the dark theme.
 * All measures are metres of the shelf, counted from the upper left corner of the picture of a bay; in the CSS --m is one metre in px.
 */
(function () {
  'use strict';
  const K = (window.Kenari = window.Kenari || {}), { UI, State } = K, el = UI.el, root = document.documentElement;
  const IMG = 'assets/room/img/ten-';
  /* the middle of every binder */
  const SLOT = [0.1201, 0.2293, 0.3384, 0.4476, 0.5899, 0.1367, 0.2459, 0.355, 0.4641, 0.5733];
  /* how far the head of a pulled out binder stands beside that: it leans, and it comes nearer. For the tag. */
  const HEAD = [-0.0139, -0.004, 0.0042, 0.003, 0.0133, -0.015, -0.0044, 0.0037, 0.0007, 0.0119];
  /* where the cut-outs lie: x, y, width, height */
  const CUT = {
    '0-clean': [0.0735, 0.2436, 0.1102, 0.3781], '0-damp': [0.0735, 0.2436, 0.1102, 0.3781], '0-out': [0.0452, 0.2029, 0.1989, 0.4561], '0-out-damp': [0.0452, 0.2328, 0.1984, 0.4261],
    '1-clean': [0.1825, 0.2436, 0.1102, 0.3781], '1-damp': [0.1825, 0.2436, 0.1102, 0.3781], '1-out': [0.1492, 0.2029, 0.2057, 0.4561], '1-out-damp': [0.1481, 0.2679, 0.2063, 0.3911],
    '2-clean': [0.2916, 0.2436, 0.1102, 0.3781], '2-damp': [0.2916, 0.2436, 0.1102, 0.3781], '2-out': [0.26, 0.2685, 0.1972, 0.3905], '2-out-damp': [0.26, 0.2667, 0.2034, 0.3922],
    '3-clean': [0.3837, 0.2436, 0.1108, 0.3781], '3-damp': [0.3837, 0.2436, 0.1108, 0.3781], '3-out': [0.3741, 0.2023, 0.1786, 0.4566], '3-out-damp': [0.3713, 0.2673, 0.1837, 0.3916],
    '4-clean': [0.5262, 0.2436, 0.1102, 0.3781], '4-damp': [0.5262, 0.2436, 0.1102, 0.3781], '4-out': [0.5262, 0.2685, 0.1385, 0.4165], '4-out-damp': [0.525, 0.2673, 0.1419, 0.4177],
    '5-clean': [0.0899, 0.2436, 0.1102, 0.3781], '5-damp': [0.0899, 0.2436, 0.1102, 0.3781], '5-out': [0.0486, 0.2685, 0.2114, 0.3905], '5-out-damp': [0.048, 0.2594, 0.2131, 0.3996],
    '6-clean': [0.1989, 0.2436, 0.1108, 0.3781], '6-damp': [0.1989, 0.2436, 0.1108, 0.3781], '6-out': [0.1661, 0.2685, 0.2198, 0.3905], '6-out-damp': [0.1633, 0.2673, 0.2232, 0.3916],
    '7-clean': [0.3001, 0.2436, 0.1096, 0.3781], '7-damp': [0.3001, 0.2436, 0.1096, 0.3781], '7-out': [0.2758, 0.2023, 0.2261, 0.4566], '7-out-damp': [0.2741, 0.2023, 0.2272, 0.4566],
    '8-clean': [0.4007, 0.2436, 0.1102, 0.3781], '8-damp': [0.4007, 0.2436, 0.1102, 0.3781], '8-out': [0.3905, 0.2023, 0.2187, 0.4566], '8-out-damp': [0.3888, 0.2029, 0.2198, 0.4561],
    '9-clean': [0.5098, 0.2436, 0.1102, 0.3781], '9-damp': [0.5098, 0.2436, 0.1102, 0.3781], '9-out': [0.5019, 0.2018, 0.1639, 0.4832], '9-out-damp': [0.5024, 0.2018, 0.1684, 0.4826]
  };
  const TICK = '<svg class="jn-tick" viewBox="0 0 34 30" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 16.5c2.6 2.6 4.6 5.6 6.4 9.6C14.4 16.4 21.6 8 31 3"/></svg>';
  const ARROW = '<svg viewBox="0 0 34 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M31.5 4.5C22 3.2 11.5 6 4 12M10.5 13.6 4 12l3-7"/></svg>';

  const missions = (n) => n + (n === 1 ? ' mission' : ' missions');
  /* Levels 0 to 3 are enough for a start: on the wide shelf the note hangs under the bookend, on a phone it is a line on the sheet. */
  const ENOUGH = 'Levels 0 to 3 are enough to read most everyday queries.';

  /* a picture that does not arrive is simply not there: the numbers and the cards below say everything as well */
  const pic = (cls) => { const n = el('img', { class: cls, alt: '', draggable: 'false' }); n.addEventListener('error', () => { n.hidden = true; }); n.addEventListener('load', () => { n.hidden = false; }); return n; };
  const file = (name) => IMG + name + (root.dataset.theme === 'light' ? '' : '-n') + '.webp';
  const place = (img, name) => { ['--x', '--y', '--w', '--h'].forEach((k, i) => img.style.setProperty(k, CUT[name][i])); img.src = file(name); return img; };
  const outName = (s) => s.n + (s.clean ? '-out' : '-out-damp');
  /* Ready when it is here, or when it is clear that it does not come. The load event, not decode(): that one waits for a frame, and a page in a background tab has none. */
  const ready = (img) => new Promise((r) => { if (img.complete) r(); else { img.addEventListener('load', r); img.addEventListener('error', r); } });
  const fetched = (src) => { const n = new Image(); n.src = src; return ready(n); };

  /* how the shelf looked when it was last on the screen, in this visit: level -> finished */
  const seen = new Map();

  /* ---------- The shelf ---------- */
  /* Only the shelf that is on the page follows the theme and the room. */
  let again = null;
  new MutationObserver(() => { if (again) again(); }).observe(root, { attributes: true, attributeFilter: ['data-rm-dry', 'data-theme'] });

  function shelf(levels, here) {
    const bays = ['a', 'b'].map((k, b) => {
      const bay = el('div', { class: 'jn-bay is-' + k });
      bay.pic = pic('jn-pic');
      bay.pic.addEventListener('load', () => bay.classList.add('is-in'));
      bay.append(bay.pic);
      levels.slice(b * 5, b * 5 + 5).forEach((s) => {
        s.bay = bay;
        s.a = el('a', {
          class: 'hm-stn' + (s.clean ? ' done' : '') + (s.i === here ? ' here' : ''), href: s.href, style: { '--x': SLOT[s.n], '--dx': HEAD[s.n] },
          'aria-label': 'Level ' + s.n + ', ' + s.v.title + '. Rank: ' + s.v.rank + '. ' + s.done + ' of ' + s.total + ' missions done.' + (s.i === here ? ' You are here.' : '')
        }, el('b', { class: 'jn-n', 'aria-hidden': 'true', text: String(s.n) }),
        s.i === here ? el('span', { class: 'hm-here', text: 'You are here' }) : null,
        el('span', { class: 'hm-stn-l' }, el('b', { text: s.v.rank }), el('span', { text: s.clean ? 'Done' : s.done + ' of ' + s.total })));
        bay.append(s.a);
      });
      return bay;
    });
    levels[3].a.after(el('p', { class: 'jn-note', text: ENOUGH }));
    const rack = el('div', { class: 'jn-rack' }, bays);

    /* the pictures */
    let near = false, visible = false, filled = false, round = 0;
    /* it fades in when it is there, not before; by then the pointer may have gone on */
    const pull = (s, on) => {
      s.want = on;
      if (on && !s.out) { s.out = place(pic('jn-out'), outName(s)); s.bay.append(s.out); }
      if (!s.out) return;
      if (on) ready(s.out).then(() => { void s.out.offsetWidth; if (s.want) s.out.classList.add('is-on'); });
      else s.out.classList.remove('is-on');
    };
    /* The rusty shelf is painted with damp binders, the new one with clean ones: only the others need a strip of their own.
       A level finished since the shelf was last on the screen starts damp and turns clean (look).
       Everything for one state of the shelf is fetched first and then shown at once. When the two bays are there, the strips get a quarter of a second more. */
    const fill = () => {
      if (!near) return;
      const dry = K.Look.dry(), mine = ++round;
      const bases = bays.map((bay, b) => file('ab'[b] + (dry ? '-dry' : '-damp')));
      const strips = levels.map((s) => {
        const turns = s.clean && seen.get(s.n) === false && UI.motionOK();
        return { turns, name: turns ? (dry ? '-damp' : '-clean') : s.clean !== dry ? (s.clean ? '-clean' : '-damp') : '' };
      });
      const small = [];
      levels.forEach((s, i) => { if (strips[i].name) small.push(fetched(file(s.n + strips[i].name))); if (s.out) small.push(fetched(file(outName(s)))); });
      Promise.all(bases.map(fetched)).then(() => Promise.race([Promise.all(small), new Promise((r) => setTimeout(r, 250))])).then(() => {
        if (mine !== round && filled) return;   /* a newer state is on its way; an empty shelf takes the older one for the moment */
        bays.forEach((bay, b) => { bay.pic.src = bases[b]; });
        levels.forEach((s, i) => {
          const { name, turns } = strips[i];
          if (s.out) s.out.src = file(outName(s));
          if (s.strip && s.name === name) { s.strip.src = file(s.n + name); return; }
          if (s.strip) s.strip.remove();
          s.name = name;
          s.strip = name ? place(pic('jn-strip' + (turns ? (dry ? ' is-old' : ' is-new') : '')), s.n + name) : null;
          if (s.strip) s.bay.append(s.strip);
        });
        if (here >= 0) pull(levels[here], true);
        filled = true;
        look();
      });
    };
    /* both have to be there, in whatever order: the pictures, and somebody who looks at them */
    const look = () => {
      if (!filled || !visible) return;
      void rack.offsetWidth;   /* a new strip has to exist damp before it can turn clean */
      levels.forEach((s) => { seen.set(s.n, s.clean); if (s.strip) s.strip.classList.add('is-on'); });
    };
    const begin = () => { near = true; fill(); setTimeout(() => bays.forEach((bay) => bay.classList.add('is-late')), 2500); };
    if (/^#\/journey/.test(location.hash)) begin(); else UI.near(rack, begin, { rootMargin: '600px' });
    UI.near(rack, () => { visible = true; look(); }, { threshold: 0.4 });
    again = () => { if (rack.isConnected) fill(); };

    /* pointing at a binder, or reaching it with the Tab key, pulls it out */
    const at = (e) => { const a = e.target.closest && e.target.closest('.hm-stn'); return a ? levels.findIndex((s) => s.a === a) : -1; };
    const move = (e, on) => { const i = at(e); if (i >= 0 && i !== here && !(e.relatedTarget && levels[i].a.contains(e.relatedTarget))) pull(levels[i], on); };
    let warm = false;
    rack.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      if (!warm) { warm = true; levels.forEach((s) => { new Image().src = file(outName(s)); }); }
      move(e, true);
    });
    rack.addEventListener('pointerout', (e) => { if (e.pointerType !== 'touch') move(e, false); });
    rack.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) move(e, true); });
    rack.addEventListener('focusout', (e) => move(e, false));
    return el('div', { class: 'hm-route jn' }, rack);
  }

  /* ---------- The sheet: one list of ten ---------- */
  function sheet(levels, here) {
    const tape = (side) => el('i', { class: 'rm-tape is-' + side, 'aria-hidden': 'true' });
    return el('div', { class: 'hm-jl jn-index' }, tape('left'), tape('right'), el('ol', { class: 'hm-jl-g' }, levels.map((s) => el('li', { class: 'hm-jl-row' + (s.clean ? ' done' : '') + (s.i === here ? ' here' : '') },
      el('a', { href: s.href }, el('b', { class: 'jn-no', 'aria-hidden': 'true', text: String(s.n) }),
        el('span', { class: 'hm-jl-b' },
          s.i === here ? el('span', { class: 'hm-here inline rm-hand', html: ARROW + '<span>You are here</span>' }) : null,
          el('span', { class: 'hm-jl-top', text: 'Level ' + s.n + ', ' + missions(s.total) }),
          el('span', { class: 'hm-jl-title', text: s.v.title }),
          el('span', { class: 'hm-jl-tag', text: s.v.tagline }),
          el('span', { class: 'hm-jl-rank' }, s.clean ? 'Rank earned: ' : 'Rank: ', el('b', { text: s.v.rank })),
          el('span', { class: 'hm-jl-prog', html: '<span>' + s.done + ' of ' + s.total + '</span>' + (s.clean ? TICK : '') }))),
      s.n === 3 ? el('p', { class: 'jn-note is-line', text: ENOUGH }) : null))));
  }

  function paint(section) {
    const cur = State.current(), here = cur ? K.levels.indexOf(cur.level) : -1;
    const levels = K.levels.map((v, i) => {
      const p = State.levelProgress(v.n);
      return { i, v, n: v.n, done: p.done, total: p.total, clean: p.total > 0 && p.done === p.total, href: '#/m/' + (v.lessons.find((m) => !State.isDone(m.id)) || v.lessons[0]).id };
    });
    section.replaceChildren(
      el('div', { class: 'hm-sec-head' }, el('h2', { id: 'hmJh', text: 'The journey' }), el('p', { text: 'Ten levels and ' + K.lessons.length + ' missions. Nothing is locked, start where you like.' })),
      shelf(levels, here), sheet(levels, here));
  }

  K.Journey = { paint };
})();
