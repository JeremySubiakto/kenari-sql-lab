/*
 * Kenari.Home: the picture of the room with whoever calls, the strip with rank and numbers, then the Journey (Kenari.Journey) and the list (Kenari.List).
 * Routes #/, #/journey and #/passbook are one page. On a phone Home ends in two teasers, and each opens its own tab.
 * Every count and title comes from the lesson files through Kenari.levels and Kenari.lessons.
 */
(function () {
  'use strict';
  const K = (window.Kenari = window.Kenari || {});
  const missions = (n) => n + (n === 1 ? ' mission' : ' missions');

  /* ---------- The red phone ---------- */
  let rang = null;
  /** Two rings of three hops as soon as a new call comes into view, then the phone is still. Without motion it simply shows that it rings. */
  function ring(phone, call) {
    if (rang === call) return;
    if (!K.UI.motionOK()) { rang = call; phone.classList.add('is-ringing'); return; }
    const beats = [240, 150, 240, 150, 240, 900, 240, 150, 240, 150, 260];
    let at = 0;
    const hop = () => {
      phone.classList.toggle('is-ringing', at < beats.length && at % 2 === 0);
      if (at < beats.length && phone.isConnected) setTimeout(hop, beats[at++]);
    };
    const start = () => {
      if (rang === call) return;
      rang = call;
      const img = new Image();
      img.onload = () => setTimeout(hop, 350);
      img.src = 'assets/room/img/phone-ring.webp';
    };
    K.UI.near(phone, start, { threshold: 0.6 });
  }

  function render(container) {
    const { UI, State, Engine } = K;
    const el = UI.el;
    const deco = (cls, ...kids) => el('span', { class: cls, 'aria-hidden': 'true' }, ...kids);
    const stops = [];
    let gone = false;

    const modeNow = () => (!State.nextRank() ? 'done' : State.doneCount() === 0 ? 'new' : 'back'), mode = modeNow();
    const total = K.lessons.length;

    /* ---------- The room as it looks now, and who is on the phone ---------- */
    const callBox = el('div', { class: 'hm-call' });
    const roomPic = el('div', { class: 'hm-room-pic' });
    const hero = el('section', { class: 'hm-room', 'aria-labelledby': 'hmPromise', dataset: { mode } }, roomPic, callBox);
    /** The first sentence of the next request, as the caller says it. Of a question, the sentence that asks. */
    function firstSentence(task, asks) {
      const t = UI.plainOf(task || '').replace(/\s+/g, ' ').trim();
      const q = asks && /(?:^|[.!?:]\s+)([^.!?:]{6,110}\?)/.exec(t);
      if (q) return q[1].replace(/^["“]/, '');
      const m = /^.{12,110}?[.?](?=\s|$)/.exec(t);
      return m ? m[0] : '';
    }
    function paintCall() {
      const cur = State.current();
      const go = el('div', { class: 'hm-cta' }, el('a', { class: 'hm-slip canary', href: cur ? '#/m/' + cur.id : '#/passbook' },
        el('span', { class: 'hm-slip-t' },
          el('small', { text: !cur ? 'Every mission done' : State.doneCount() === 0 ? 'Start' : 'Continue' }),
          el('b', { text: cur ? 'Mission ' + cur.id + ' ' + cur.title : 'Open the finished list' })),
        el('span', { class: 'hm-slip-a', html: UI.icons.arrow })));
      const again = () => el('button', { type: 'button', class: 'hm-again', text: 'Watch the beginning', onClick: () => K.Story.opening() });
      if (mode === 'new') {
        callBox.replaceChildren(el('h1', { id: 'hmPromise' }, 'Learn SQL ', el('br'), 'in the basement.'), el('p', { class: 'hm-call-p', text: 'You start from zero. Free, no account.' }), go, again());
        return;
      }
      const phone = el('i', { class: 'rm-phone hm-phone', 'aria-hidden': 'true' });
      /* Level 0 has nobody on the phone yet: Tono left a note. */
      const says = cur && firstSentence(cur.task || cur.question, !cur.task), note = !!cur && cur.id.startsWith('0.');
      const who = says && !note ? /^([^,]+), (.+)$/.exec(cur.from || '') : null, calls = !note && (!cur || !!(says && cur.from));
      callBox.className = 'hm-call ' + (note ? 'rm-note' : 'rm-slip') + (calls ? ' is-calling' : '');
      if (!cur) callBox.replaceChildren(el('h1', { id: 'hmPromise', text: 'All ' + total + ' done.' }), el('p', { class: 'hm-call-p', text: 'The phone still rings. You know what to do.' }), go, again(), phone);
      else {
        callBox.replaceChildren(...[
          note && says ? el('p', { class: 'hm-call-who', text: 'Tono’s note' }) : who ? el('p', { class: 'hm-call-who' }, el('b', { text: who[1] }), el('span', { class: 'hm-comma', text: ', ' }), el('span', { text: who[2] })) : calls ? el('p', { class: 'hm-call-who', text: cur.from }) : null,
          el('h1', { id: 'hmPromise', class: 'is-call' + (note ? ' rm-hand' : ''), text: says || 'Level ' + cur.level.n + ', ' + cur.level.title }), go, calls ? phone : null].filter(Boolean));
      }
      if (calls) ring(phone, cur ? cur.id : 'all');
    }
    let roomShown = -1;
    function paintRoom() {
      const n = K.Story.roomState();
      if (n === roomShown) return;
      roomShown = n;
      const pic = K.Story.picture(K.Story.roomName(n), K.Story.ROOM_ALT);
      /* On a phone the Journey hides this picture, and a hidden lazy picture is never loaded. */
      if (!/^#?\/?$/.test(location.hash)) (pic.querySelector('img') || pic).loading = 'lazy';
      roomPic.replaceChildren(pic);
      K.Look.room();
    }

    /* ---------- The strip: digits of light behind small windows. One number for the eye, one for a screen reader. ---------- */
    const stats = mode === 'new' ? null : el('div', { class: 'hm-stats' });
    const digits = (n, places) => deco('hm-win', el('span', { class: 'hm-dots', style: { '--c': Math.max(places, String(n).length) * 6 - 1 }, html: UI.dots(n, 4) }));
    function paintStats() {
      if (!stats) return;
      const done = State.doneCount(), due = State.dueReviews().length, st = State.streak(), nr = State.nextRank();
      const dl = el('dl', { class: 'hm-acct', 'aria-label': 'Your progress' });
      const cell = (label, cls, ...dd) => dl.append(el('div', { class: cls }, el('dt', { text: label }), ...dd));
      cell('Rank', 'hm-acct-rank', el('dd', { class: 'hm-rank rm-paper' }, el('b', { text: State.rank() }), el('span', { class: 'hm-rank-next', text: nr ? missions(nr.left) + ' to ' + nr.rank : 'Every level done' })));
      cell('Streak', null, el('dd', {}, digits(st.days, 2), el('span', { class: 'vh', text: st.days + (st.days === 1 ? ' day' : ' days') }), ' ',
        el('span', { class: 'hm-week', 'aria-hidden': 'true', html: st.last7.map((on, i) => '<i class="' + (on ? 'on' : '') + (i === 6 ? ' today' : '') + '"></i>').join('') })));
      cell('Done', null, el('dd', {}, digits(done, 3), el('span', { class: 'vh', text: String(done) }), ' ', el('span', { class: 'hm-of', text: 'of ' + total })));
      cell('Reviews due', 'hm-acct-due' + (due ? '' : ' is-zero'), el('dd', {}, digits(due, 1), el('span', { class: 'vh', text: String(due) }), ' ', due ? el('a', { class: 'plain', href: '#/review', text: 'Review now' }) : el('span', { text: 'today' })));
      stats.replaceChildren(el('div', { class: 'hm-acct-host' }, dl, deco('hm-case', el('i'))));
    }

    /* ---------- On a phone: ten backs on a short shelf, and the end of the printed list ---------- */
    const teasers = el('div', { class: 'hm-teasers' });
    function paintTeasers() {
      const cur = State.current(), lvl = cur ? cur.level : K.levels[K.levels.length - 1], p = State.levelProgress(lvl.n);
      const go = () => el('span', { class: 'hm-tz-go', html: UI.icons.right });
      const shelf = deco('hm-shelf', deco('hm-backs', K.levels.map((v, i) => {
        const q = State.levelProgress(v.n);
        return el('i', { class: (q.total && q.done === q.total ? 'is-done' : '') + (cur && v === lvl ? ' is-here' : ''), style: { '--i': i } }, el('b', { text: String(v.n) }));
      })), deco('rm-board'));
      const journeyCard = el('a', { class: 'hm-tz hm-tz-j', href: '#/journey', 'aria-label': 'Open the Journey. ' + (cur ? 'You are on Level ' + lvl.n + ', ' + lvl.title + '.' : 'Every level is done.') },
        el('span', { class: 'hm-tz-h' }, el('b', { text: 'The journey' }), go()), shelf,
        el('span', { class: 'hm-tz-s', text: cur ? 'Level ' + lvl.n + ', ' + lvl.title + ': ' + p.done + ' of ' + p.total + ' done' : 'Every level is done' }));
      const lines = State.passbook().filter((l) => l.kind !== 'level').slice(-2);
      const listCard = el('a', { class: 'paper hm-tz hm-tz-p', href: '#/passbook', 'aria-label': 'Open the list. Done ' + State.doneCount() + '.' },
        el('span', { class: 'hm-tz-h' }, el('b', { text: 'The list' }), go()),
        lines.length
          ? el('span', { class: 'hm-tz-lines' }, lines.map((l) => el('span', { class: 'hm-tz-l' },
            el('span', { class: 'hm-tz-d', text: UI.stampDate(l.date, true).slice(0, 6) }),
            el('span', { class: 'hm-tz-t' }, el('b', { text: l.id }), ' ' + l.title),
            el('span', { class: 'hm-tz-b', text: String(l.balance) }))))
          : el('span', { class: 'hm-tz-s', text: 'Each finished mission prints a line here.' }), deco('rm-tape'));
      teasers.replaceChildren(journeyCard, listCard);
      UI.near(shelf, () => shelf.classList.add('is-near'), { rootMargin: '240px' });
    }

    /* ---------- The page ---------- */
    const journey = el('section', { class: 'hm-sec hm-journey', id: 'journey', 'aria-labelledby': 'hmJh' });
    const passbook = el('section', { class: 'hm-sec hm-passbook', id: 'passbook', 'aria-labelledby': 'hmPh' });
    const foot = el('footer', { class: 'hm-foot' }, el('p', { text: 'Everything runs in your browser. No account.' }));
    const page = el('div', { class: 'hm' }, hero, stats, teasers, journey, passbook, foot);
    container.append(page);
    /** Draws everything again. Whoever stands on a link or writes in a field stays there. */
    const paint = () => {
      const all = () => [...page.querySelectorAll('a,button,input')], was = document.activeElement, at = all().indexOf(was), caret = at < 0 ? null : was.selectionStart;
      paintRoom();
      paintCall();
      paintStats();
      paintTeasers();
      K.Journey.paint(journey);
      K.List.paint(passbook);
      const now = at < 0 ? null : all()[at];
      if (!now) return;
      now.focus({ preventScroll: true });
      if (caret != null && now.setSelectionRange) now.setSelectionRange(caret, caret);
    };
    paint();

    /* The engine warms up at idle, so the first Run answers fast. */
    UI.whenIdle(() => { if (!gone) { try { Engine.ready.catch(() => {}); } catch (e) { /* reported by status */ } } });

    /* ---------- When progress changes (another tab, a restore), or the page comes back into view on another day ---------- */
    const progressSig = () => [State.today(), State.doneCount(), State.passbook().length, State.dueReviews().length, State.streak().days, (State.current() || {}).id].join('|');
    let sig = progressSig();
    let changeTimer = 0;
    const onProgress = () => {
      changeTimer = 0;
      if (gone) return;
      const next = progressSig();
      if (next === sig) return;
      sig = next;
      if (modeNow() !== mode) K.refresh(); else paint();
    };
    const soon = () => { if (!changeTimer) changeTimer = setTimeout(onProgress, 60); };
    stops.push(State.onChange(soon));
    document.addEventListener('visibilitychange', soon);
    stops.push(() => { clearTimeout(changeTimer); document.removeEventListener('visibilitychange', soon); });

    return () => {
      gone = true;
      stops.forEach((fn) => { try { fn(); } catch (e) { /* nothing to stop */ } });
    };
  }

  K.Home = { render };
})();
