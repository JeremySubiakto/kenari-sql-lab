/*
 * Kenari.Story: the story between the missions. A picture fills the screen, somebody speaks, you press Next.
 *   opening()     your first day. Plays once, on a first visit that starts on Home, and ends inside the old screen, on Mission 0.1.
 *   levelEnd()    after a level: one thing in the room changes for good, then the next caller is on the phone.
 *   roomState()   how many levels are done, 0 to 10. picture(roomName(n)) is the room as it looks then; Home shows it.
 * Pictures: assets/story/<name>.webp (wide) and <name>-tall.webp (upright screens).
 * localStorage 'kenari.story.v1' keeps what has been shown: { open: 1, room: 3 }.
 */
(function () {
  'use strict';
  const K = window.Kenari = window.Kenari || {};
  const KEY = 'kenari.story.v1';
  const DIR = 'assets/story/';
  const TALL = '(max-aspect-ratio: 4/5)';
  /* A phone cuts off the sides of a tall picture. Where that hides somebody, another part of it stays. */
  const TALL_AT = { s8: '8% 46%' };

  const OPENING = [
    { pic: 'room-0', alt: 'A flooded basement office with shelves full of files, a broken ceiling, and one old computer under a yellow umbrella.', text: 'Your first day. The data room is in the basement.' },
    { pic: 's2', alt: 'The computer from near. A note on it says: do not turn off, it won’t come back on.', right: true, text: 'This is the only computer that reaches the data. Don’t turn it off.' },
    { pic: 's3', alt: 'A red phone on the desk is ringing. The computer waits behind it.', right: true, who: 'Citra, upstairs', text: 'Are you the new one? I need the list of customers who haven’t paid. Before five.' },
    { pic: 's4', alt: 'You at the computer, hands up. It answers: near give, syntax error. Near please, syntax error.', right: true, text: 'It doesn’t understand you. It only understands SQL.' },
    { pic: 's5', alt: 'A note under the keyboard: They will call. They always call. I learned it here: kenari-sql-lab. Start at level 0. Tono.', slim: true, text: 'Under the keyboard is a note from the last one who sat here.' },
    { pic: 's6', alt: 'The old screen shows Kenari SQL Lab, level 0.', text: 'You open it.', next: 'Start level 0', go: '#/m/0.1', into: { wide: [50, 50], tall: [50, 38] } }
  ];

  const ROOM_ALT = 'The basement office as it looks now.';
  const ROOM = ['',
    'Somebody replaced the lamp. Now you can see the desk.',
    'They fixed the ceiling. You can fold the umbrella.',
    'The water is gone. Nobody says where it went.',
    'Somebody sorted the files.',
    'New paint. The sign is finally true.',
    'The rain stopped. You can hear the street.',
    'The plant made it.',
    'Tasya has a desk here now. She says it’s quiet.',
    'A rug, a fan, a pin board. It’s a real office now.',
    'The phone rings. You know what to do.'
  ];
  /* Who calls when a level starts. */
  const CALLS = {
    1: ['Citra, Head of Collection', 'The staff list first. After that I have a few more.'],
    2: ['Bu Ratna, Portfolio Manager', 'Don’t send me rows. I need totals.'],
    3: ['Fitri, Desk Call lead', 'I have loan numbers and no names. I can’t phone a number.'],
    4: ['Citra, Head of Collection', 'This one takes two steps. Maybe three.'],
    5: ['Citra, Head of Collection', 'Who’s first, who’s last, and who’s getting worse?'],
    6: ['Bu Ratih, Head of Collection Operations', 'A customer who always pays on time got a warning letter. Find out why.'],
    7: ['Dian, Finance', 'Finance has one number and you have another. One of us is wrong.'],
    8: ['Maya, UAT lead', 'From today you don’t only read the tables. You change them. Carefully, please.'],
    9: ['Citra, Head of Collection', 'The directors want to know how we’re doing. I need all of it.']
  };
  const END = { pic: 's8', alt: 'You at the dry, bright desk with the phone at your ear. The printer runs, and the list flows across the floor.', who: 'Citra, upstairs', text: 'How did you do that so fast?', next: 'Hang up' };

  /* ---------- What has been shown ---------- */
  let kept = null;
  function seen() {
    if (!kept) { try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { kept = {}; } }
    return kept;
  }
  function keep(part) {
    kept = Object.assign({}, seen(), part);
    try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* storage blocked: it is remembered until the tab closes */ }
  }

  /* ---------- The room ---------- */
  function roomState() {
    return K.levels.filter((l) => { const p = K.State.levelProgress(l.n); return p.total > 0 && p.done >= p.total; }).length;
  }
  const roomName = (n) => 'room-' + Math.max(0, Math.min(10, n));
  const file = (name, tall) => DIR + name + (tall ? '-tall' : '') + '.webp';
  const isTall = () => matchMedia(TALL).matches;
  /** The wide picture, or in a scene on an upright screen the tall one. */
  function picture(name, alt, tall) {
    const img = K.UI.el('img', { src: file(name, tall), alt: alt || '', draggable: 'false' });
    if (tall && TALL_AT[name]) img.style.objectPosition = TALL_AT[name];
    return img;
  }
  function warm(name) {
    if (name) new Image().src = file(name, isTall());
  }

  /* ---------- The player ---------- */
  let playing = null;
  function play(scenes) {
    if (playing) return playing;
    if (!scenes.length) return Promise.resolve('none');
    const { UI } = K;
    const el = UI.el;
    playing = new Promise((resolve) => {
      const back = document.activeElement;
      const pics = el('div', { class: 'st-pics' });
      const who = el('p', { class: 'st-who' });
      const text = el('p', { class: 'st-text', id: 'stText' });
      const next = el('button', { type: 'button', class: 'key canary st-next', onClick: () => step(1) });
      const skip = el('button', { type: 'button', class: 'st-skip', text: 'Skip', onClick: () => finish('skip') });
      const box = el('div', { class: 'st-box', 'aria-live': 'polite' }, who, text, el('div', { class: 'st-act' }, next));
      const root = el('div', { class: 'st', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'stText' }, pics, box, skip);
      const others = [...document.body.children].filter((n) => n.nodeType === 1 && n.tagName !== 'SCRIPT');
      let at = -1, over = false, turn = 0;

      function layer(name, alt, ms) {
        const n = el('div', { class: 'st-pic' }, picture(name, alt, isTall()));
        const img = n.querySelector('img');
        const old = [...pics.children];
        const mine = ++turn;
        const show = () => {
          if (over || mine !== turn) return;
          pics.append(n);
          const fade = UI.anim(n, [{ opacity: old.length ? 0 : 0.001 }, { opacity: 1 }], { duration: UI.motionOK() ? ms : 1, easing: 'ease' });
          const clean = () => old.forEach((x) => x.remove());
          if (fade && fade.finished) fade.finished.then(clean, clean); else setTimeout(clean, ms);
        };
        /* A picture that is late never blocks the story: the last one stays, the words go on, and it comes in when it arrives. */
        const ready = new Promise((r) => { if (img.complete && img.naturalWidth) r(); else { img.onload = r; img.onerror = r; } })
          .then(() => (img.decode ? Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 400))]) : null)).then(() => { if (img.naturalWidth) show(); });
        return Promise.race([ready, new Promise((r) => setTimeout(r, 2500))]);
      }

      function paint(s) {
        box.classList.toggle('is-right', !!s.right);
        box.classList.toggle('is-slim', !!s.slim);
        who.hidden = !s.who;
        who.textContent = s.who || '';
        text.textContent = s.text || '';
        next.replaceChildren(s.next || (at === scenes.length - 1 ? 'Go on' : 'Next'));
        skip.hidden = scenes.length < 2;
        next.focus({ preventScroll: true });
      }

      function step(d) {
        if (over) return;
        const to = at + d;
        if (to < 0) return;
        if (to >= scenes.length) { finish('end'); return; }
        at = to;
        const s = scenes[at];
        paint(s);
        if (s.from && d > 0) {
          layer(s.from, '', 300).then(() => setTimeout(() => { if (scenes[at] === s) layer(s.pic, s.alt, 1300); }, 450));
        } else layer(s.pic, s.alt, 420);
        if (scenes[at + 1]) { warm(scenes[at + 1].from); warm(scenes[at + 1].pic); }
      }

      function finish(how) {
        if (over) return;
        over = true;
        const s = scenes[at];
        others.forEach((n) => { n.inert = false; });
        const close = () => {
          root.remove();
          turned.removeEventListener('change', onTurn);
          document.documentElement.classList.remove('st-open', 'st-cover');
          playing = null;
          if (back && back.isConnected && back !== document.body) { try { back.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
          resolve(how);
        };
        if (how === 'end' && s && s.go) K.navigate(s.go);
        box.hidden = skip.hidden = true;
        document.documentElement.classList.remove('st-open', 'st-cover');
        /* The last picture of the opening: the camera goes into the old screen, and the page is what stands there. */
        if (how === 'end' && s && s.into && UI.motionOK()) {
          const p = isTall() ? s.into.tall : s.into.wide;
          pics.style.transformOrigin = p[0] + '% ' + p[1] + '%';
          const zoom = UI.anim(pics, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(2.6)', opacity: 1, offset: 0.62 }, { transform: 'scale(4.4)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' });
          UI.anim(root, [{ backgroundColor: 'rgba(4,19,26,1)' }, { backgroundColor: 'rgba(4,19,26,0)' }], { duration: 900, easing: 'ease-in', fill: 'forwards' });
          if (zoom && zoom.finished) zoom.finished.then(close, close); else setTimeout(close, 900);
          return;
        }
        const fade = UI.motionOK() ? UI.anim(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease', fill: 'forwards' }) : null;
        if (fade && fade.finished) fade.finished.then(close, close); else close();
      }

      const turned = matchMedia(TALL);
      const onTurn = () => { if (!over && scenes[at]) layer(scenes[at].pic, scenes[at].alt, 1); };
      turned.addEventListener('change', onTurn);
      pics.addEventListener('click', () => step(1));
      root.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); finish('skip'); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
        e.stopPropagation();
      });
      document.body.append(root);
      document.documentElement.classList.add('st-open');
      document.documentElement.classList.remove('st-cover');
      others.forEach((n) => { n.inert = true; });
      step(1);
    });
    return playing;
  }

  function opening() {
    return play(OPENING).then((how) => { keep({ open: 1 }); return how; });
  }

  /** Called when a visit starts. Somebody who already has progress knows the course, so the story waits behind a link on Home. */
  function start() {
    const home = /^#?\/?$/.test(location.hash);
    const first = !seen().open && K.State.doneCount() === 0;
    if (!(home && first) || /[?&]nostory\b/.test(location.search)) {
      if (!seen().open && !first) keep({ open: 1, room: roomState() });
      document.documentElement.classList.remove('st-cover');
      return;
    }
    opening();
  }

  function levelEnd() {
    const to = roomState();
    const from = Math.min(seen().room == null ? to - 1 : seen().room, to - 1);
    const cur = K.State.current();
    const list = [];
    if (to > from && to > 0) list.push({ pic: roomName(to), from: roomName(Math.max(0, to - 1)), alt: ROOM_ALT, text: ROOM[to] });
    const call = cur && CALLS[cur.level.n];
    if (call && K.State.levelProgress(cur.level.n).done === 0) list.push({ pic: roomName(to), alt: ROOM_ALT, who: call[0], text: call[1], next: 'Answer' });
    if (!cur) list.push(END);
    keep({ room: to });
    return play(list);
  }

  K.Story = { start, opening, levelEnd, play, picture, roomState, roomName, ROOM_ALT, seen, data: { OPENING, ROOM, CALLS } };
})();
