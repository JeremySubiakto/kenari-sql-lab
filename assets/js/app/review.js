/*
 * Kenari.Review: the short daily review (route #/review). Up to five finished missions come back:
 * the request and an empty editor, through Kenari.Mission.mount in review mode. Solving one moves it
 * one step on (1, 3, 7, 16, 35 days), and "I don't remember this one" sends it back to the first step.
 * This module owns the schedule: it calls State.recordReview. Mission only reports what happened.
 */
(function () {
  'use strict';
  const K = (window.Kenari = window.Kenari || {});
  const INTERVALS = [1, 3, 7, 16, 35];
  const A_DAY = 5;   /* as in State.dueReviews */
  const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];   /* a sentence does not begin with a digit */

  /* This tab's review so far, so a learner who wanders off and returns sees the same slip. */
  let session = null;

  const parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const longDate = (s) => parse(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = (s) => parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const missions = (n) => n + (n === 1 ? ' mission' : ' missions');

  /* "tomorrow" or "on Monday 4 January" */
  const onDay = (date, State) => (date === State.addDays(State.today(), 1) ? 'tomorrow' : 'on ' + longDate(date));

  function reviewableLessons(State) {
    return K.lessons.filter((l) => State.isDone(l.id) && State.lesson(l.id).srs);
  }

  /**
   * The days from tomorrow on, each with the missions that come back on it: a Map from the date to its lessons.
   * At most five a day: what does not fit waits for the day after, as State.dueReviews does it. What is still open today is left out.
   */
  function plan(State) {
    const due = (l) => State.lesson(l.id).srs.due;
    const open = new Set(State.dueReviews());
    const waiting = reviewableLessons(State).filter((l) => !open.has(l)).sort((a, b) => (due(a) < due(b) ? -1 : due(a) > due(b) ? 1 : a.index - b.index));
    const days = new Map();
    let day = State.today();
    while (waiting.length) {
      day = State.addDays(day, 1);
      if (due(waiting[0]) > day) day = due(waiting[0]);
      days.set(day, waiting.splice(0, Math.min(A_DAY, waiting.filter((l) => due(l) <= day).length)));
    }
    return days;
  }
  /** For every mission the day on which it really comes back. */
  const backDays = (State) => new Map([...plan(State)].flatMap(([day, list]) => list.map((l) => [l.id, day])));
  /** Due, but over today's five. */
  const waitingNow = (State) => reviewableLessons(State).filter((l) => State.lesson(l.id).srs.due <= State.today()).length;
  function leftOver(n) {
    if (n === 1) return 'One more mission waits for tomorrow.';
    return n + ' more missions ' + (n > A_DAY ? 'are waiting. The next five come tomorrow.' : 'wait for tomorrow.');
  }

  /** How far a mission has come, as five small marks. */
  function boxMarks(box) {
    const { UI } = K;
    const b = box || 1;
    return UI.el('span', { class: 'rv-marks', role: 'img', 'aria-label': 'Step ' + b + ' of ' + INTERVALS.length, title: 'Step ' + b + ' of ' + INTERVALS.length },
      INTERVALS.map((_, i) => UI.el('i', { class: i < b ? 'on' : '' })));
  }

  /** Five steps on the board, one per interval. */
  function shelf(State, always) {
    const { UI } = K;
    const el = UI.el;
    const counts = INTERVALS.map(() => 0);
    reviewableLessons(State).forEach((l) => { counts[Math.min(INTERVALS.length, State.lesson(l.id).srs.box || 1) - 1]++; });
    const total = counts.reduce((a, b) => a + b, 0);
    if (!total && !always) return null;
    return el('section', { class: 'rv-shelf', 'aria-labelledby': 'rv-shelf-h' },
      el('h2', { id: 'rv-shelf-h', text: total ? 'When each one comes back' : 'How it works' }),
      el('p', { class: 'rv-sub' }, 'Solved: the card moves one step to the right and comes back later. ', el('br'), 'Not solved: it goes back to 1 day.'),
      el('ol', { class: 'rv-boxes' }, INTERVALS.map((days, i) => el('li', { class: counts[i] ? 'has' : '' },
        total ? el('span', { class: 'rv-box-n', html: UI.num(String(counts[i]), { p: 3 }) }) : null,
        el('span', { class: 'rv-box-l', text: days === 1 ? 'Back in 1 day' : 'Back in ' + days + ' days' })))));
  }

  /** The next five days on which something comes back. */
  function comingUp(State) {
    const { UI } = K;
    const el = UI.el;
    const days = [...plan(State)].slice(0, 5);
    if (!days.length) return null;
    /* Something had to move to a later day. */
    const crowded = days.some(([day, list]) => list.some((l) => State.lesson(l.id).srs.due < day));
    return el('section', { class: 'rv-coming', 'aria-labelledby': 'rv-coming-h' },
      el('h2', { id: 'rv-coming-h', text: 'Next reviews' }),
      crowded ? el('p', { class: 'rv-sub', text: 'Five a day at most. The rest waits.' }) : null,
      el('ul', { class: 'rv-lines' }, days.map(([day, list]) => {
        const names = list.slice(0, 3).map((l) => l.id + ' ' + l.title).join(', ') + (list.length > 3 ? ', and ' + (list.length - 3) + ' more' : '');
        return el('li', {},
          el('span', { class: 'rv-line-d', text: shortDate(day) }),
          el('span', { class: 'rv-line-n', text: missions(list.length) }),
          el('span', { class: 'rv-line-t', text: names }));
      })));
  }

  function render(container) {
    const { UI, State } = K;
    const el = UI.el;
    UI.setTitle('Review');
    const root = document.documentElement;
    const page = el('div', { class: 'rv' });
    container.append(page);
    let stopMission = null;
    let leaveMission = null;
    let alive = true;

    if (session && session.date !== State.today()) session = null;

    const stopCurrent = () => {
      if (leaveMission) leaveMission();
      leaveMission = null;
      if (stopMission) { try { stopMission(); } catch (e) { console.error(e); } }
      stopMission = null;
      delete root.dataset.reviewing;
    };

    /* ---------- Nothing due ---------- */
    function showCalm() {
      stopCurrent();
      const next = State.nextReviewDate();
      const t = State.today();
      const cur = State.current();
      const waiting = waitingNow(State);
      const did = State.reviewedToday();
      const wrap = el('div', { class: 'wrap wrap-narrow rv-calm' });

      if (!next) {
        wrap.append(
          el('header', { class: 'tl-head' },
            el('h1', { class: 'page-title', text: 'Nothing to review yet' }),
            el('p', { class: 'page-lead', text: 'A finished mission comes back here the next day, then after 3, 7, 16 and 35 days. Quizzes do not come back.' })),
          cur ? el('a', { class: 'key canary big rv-go', href: '#/m/' + cur.id }, State.doneCount() ? 'Continue: Mission ' + cur.id + ' ' + cur.title : 'Start Mission ' + cur.id, el('span', { html: UI.icons.arrow })) : null,
          shelf(State, true));
      } else {
        const thatDay = reviewableLessons(State).filter((l) => State.lesson(l.id).srs.due === next).length;
        wrap.append(el('header', { class: 'tl-head' },
          el('h1', { class: 'page-title', text: did ? 'Today\'s review is done' : 'Nothing to review today' }),
          el('p', { class: 'page-lead' },
            waiting
              ? 'Five a day is enough. ' + leftOver(waiting)
              : 'Your next review is ' + onDay(next, State) + (next === State.addDays(t, 1) ? ', ' + longDate(next) : '') + ', with ' + missions(Math.min(thatDay, A_DAY)) + '.')));
        wrap.append(el('div', { class: 'rv-calm-act' },
          cur ? el('a', { class: 'key rv-go', href: '#/m/' + cur.id }, 'Continue: Mission ' + cur.id + ' ' + cur.title, el('span', { html: UI.icons.arrow })) : el('a', { class: 'key rv-go', href: '#/scratchpad', text: 'Open the Scratchpad' })));
        const s = shelf(State);
        if (s) wrap.append(s);
        const c = comingUp(State);
        if (c) wrap.append(c);
      }
      page.replaceChildren(wrap);
    }

    /* ---------- Start ---------- */
    function showStart(due) {
      stopCurrent();
      const did = session ? session.done.length : State.reviewedToday();
      const first = due[0];
      const startBtn = el('button', { type: 'button', class: 'key canary big rv-go', onClick: showMission },
        did ? 'Continue with ' + first.id + ' ' + first.title : 'Start with ' + first.id + ' ' + first.title,
        el('span', { html: UI.icons.arrow }));
      const wrap = el('div', { class: 'wrap wrap-narrow rv-start' },
        el('header', { class: 'tl-head' },
          el('h1', { class: 'page-title', text: did ? 'Continue your review' : 'Today\'s review' }),
          el('p', { class: 'page-lead', text: (did
            ? COUNT[due.length] + (due.length === 1 ? ' mission is' : ' missions are') + ' left for today.'
            : COUNT[due.length] + (due.length === 1 ? ' finished mission comes back today, so you do not forget it.' : ' finished missions come back today, so you do not forget them.'))
            + ' You see the request again, without the lesson. Hints open after two failed runs.' })),
        /* The button comes before the list, so it is on screen on a short laptop too. */
        el('div', { class: 'rv-start-act' }, startBtn),
        el('ol', { class: 'rv-due' }, due.map((l) => {
          const s = State.lesson(l.id);
          return el('li', {},
            el('span', { class: 'rv-due-id', text: l.id }),
            el('span', { class: 'rv-due-t' }, el('b', { text: l.title }), el('small', { text: 'Level ' + l.level.n + ', ' + l.level.title })),
            el('span', { class: 'rv-due-h' }, boxMarks(s.srs && s.srs.box)));
        })));
      const s = shelf(State);
      if (s) wrap.append(s);
      page.replaceChildren(wrap);
      if (!UI.coarse()) startBtn.focus({ preventScroll: true });
    }

    /* ---------- One mission ---------- */
    function ensureSession() {
      if (!session) session = { date: State.today(), done: [] };
      return session;
    }
    function settle(lesson, ok) {
      const s = ensureSession();
      if (s.done.some((d) => d.id === lesson.id)) return;
      State.recordReview(lesson.id, ok);
      s.done.push({ id: lesson.id, title: lesson.title, ok });
      if (K.Header && K.Header.refresh) K.Header.refresh();
    }
    function advance() {
      if (!alive) return;
      const due = State.dueReviews();
      if (due.length) showMission();
      else showSummary();
    }

    function showMission() {
      stopCurrent();
      const due = State.dueReviews();
      if (!due.length) { showSummary(); return; }
      const lesson = due[0];
      const s = ensureSession();
      const doneCount = s.done.length;
      const total = doneCount + due.length;
      const seenBefore = State.lesson(lesson.id).answerSeen;
      let settled = false;

      const pips = el('span', { class: 'rv-pips', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => {
        const d = s.done[i];
        return el('i', { class: d ? (d.ok ? 'ok' : 'back') : i === doneCount ? 'now' : '' });
      }));
      const giveUp = el('button', {
        type: 'button', class: 'plain rv-giveup', text: 'I don\'t remember this one',
        onClick: () => {
          if (settled) return;
          settled = true;
          settle(lesson, false);
          UI.toast('No problem. Mission ' + lesson.id + ' comes back ' + onDay(backDays(State).get(lesson.id), State) + '.');
          advance();
        }
      });
      /* On a phone the site header and tabs step aside during a review, so the strip carries the way out. */
      const backBtn = el('button', {
        type: 'button', class: 'iconbtn rv-back', 'aria-label': 'Leave the review for now', html: UI.icons.left,
        onClick: () => {
          stopCurrent();
          const left = State.dueReviews();
          if (left.length) showStart(left);
          else showSummary();
        }
      });
      const strip = el('div', { class: 'rv-strip' },
        backBtn,
        el('b', { class: 'rv-pos', text: 'Review ' + (doneCount + 1) + ' of ' + total }),
        pips,
        el('span', { class: 'sp' }),
        giveUp);
      const host = el('div', { class: 'rv-host' });
      page.replaceChildren(el('div', { class: 'rv-flow' }, strip, host));
      root.dataset.reviewing = '1';

      const moreAfter = due.length - 1;
      const onDone = (info) => {
        if (settled) return;
        settled = true;
        /* A pass after opening the answer in this review does not count as remembering it. */
        const sawAnswer = (info && (info.answerSeen || info.gaveUp)) || (!seenBefore && State.lesson(lesson.id).answerSeen);
        const ok = !(info === false || (info && info.ok === false)) && !sawAnswer;
        settle(lesson, ok);
      };
      try {
        stopMission = K.Mission.mount(host, lesson, {
          mode: 'review',
          onDone,
          onNext: advance,
          nextLabel: moreAfter > 0 ? 'Next review' : 'Finish the review'
        });
      } catch (e) {
        console.error(e);
        host.append(el('p', { class: 'page-lead', text: 'This mission could not open. Your progress is safe. Reload the page to try again.' }));
      }
      /* Once it has passed, giving up no longer makes sense. A pass also counts if they leave before pressing Next. */
      const ms = host.querySelector('.ms');
      const isPassed = () => !!ms && ms.classList.contains('is-passed');
      let watch = null;
      if (ms && window.MutationObserver) {
        watch = new MutationObserver(() => { giveUp.hidden = isPassed(); });
        watch.observe(ms, { attributes: true, attributeFilter: ['class'] });
      }
      leaveMission = () => {
        if (watch) watch.disconnect();
        if (isPassed()) onDone({ ok: true });
      };
    }

    /* ---------- Summary ---------- */
    function showSummary() {
      stopCurrent();
      const done = session ? session.done : [];
      if (!done.length) { showCalm(); return; }
      const held = done.filter((d) => d.ok).length;
      const back = done.length - held;
      const next = State.nextReviewDate();
      const t = State.today();
      const waiting = waitingNow(State);
      const cur = State.current();
      const days = backDays(State), tomorrow = State.addDays(t, 1);
      const day = (id) => days.get(id) || tomorrow;
      const soon = done.every((d) => d.ok || day(d.id) === tomorrow) ? 'tomorrow' : 'in the next days';

      const lead = back === 0
        ? (held === 1 ? 'You still know it. It comes back later.' : 'You still know ' + (held === 2 ? 'both' : 'all ' + held) + '. They come back later.')
        : held === 0
          ? 'No problem. ' + (back === 1 ? 'It comes back ' : 'They come back ') + soon + '.'
          : 'You still know ' + held + ' of ' + done.length + '. The ' + (back === 1 ? 'other one comes' : 'other ' + back + ' come') + ' back ' + soon + '.';

      const slip = el('div', { class: 'paper rv-slip' },
        el('div', { class: 'rv-slip-h' },
          el('h2', { tabindex: '-1', text: 'Review slip' }),
          el('span', { class: 'rv-slip-date', text: UI.stampDate(t) })),
        el('table', { class: 'rv-slip-t' },
          el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Mission' }), el('th', { scope: 'col', text: 'Result' }), el('th', { scope: 'col', class: 'r', text: 'Back on' }))),
          el('tbody', {}, done.map((d) => el('tr', {},
            el('td', {}, el('span', { class: 'rv-slip-id', text: d.id }), ' ', d.title),
            el('td', { class: d.ok ? 'ok' : 'back', text: d.ok ? 'Done' : 'Not yet' }),
            el('td', { class: 'r', text: shortDate(day(d.id)) }))))),
        el('p', { class: 'rv-slip-foot' }, el('span', { text: done.length + (done.length === 1 ? ' review' : ' reviews') + ' done today.' })),
        held === done.length ? el('div', { class: 'rv-slip-stamp' }) : null);
      if (held === done.length) slip.classList.add('has-stamp');

      /* said already when something comes back tomorrow */
      const nextLine = waiting ? leftOver(waiting) : next && !(back && soon === 'tomorrow') ? 'Your next review is ' + onDay(next, State) + '.' : '';

      const wrap = el('div', { class: 'wrap wrap-narrow rv-sum' },
        el('header', { class: 'tl-head' },
          el('h1', { class: 'page-title', text: 'Today\'s review is done' }),
          el('p', { class: 'page-lead', text: lead })),
        slip,
        nextLine ? el('p', { class: 'rv-next', text: nextLine }) : null,
        el('div', { class: 'rv-start-act' }, cur
          ? el('a', { class: 'key canary big rv-go', href: '#/m/' + cur.id }, 'Continue: Mission ' + cur.id + ' ' + cur.title, el('span', { html: UI.icons.arrow }))
          : el('a', { class: 'key canary big rv-go', href: '#/', text: 'Back to the home page' })));
      const sh = shelf(State);
      if (sh) wrap.append(sh);
      page.replaceChildren(wrap);

      const stampHost = slip.querySelector('.rv-slip-stamp');
      if (stampHost) {
        UI.stamp(stampHost, { size: 104, jolt: slip, still: !UI.motionOK() });
      }
      UI.announce('Review done. ' + lead);
      const h = slip.querySelector('h2');
      if (h) h.focus({ preventScroll: true });
    }

    /* ---------- Open ---------- */
    const due = State.dueReviews();
    if (due.length) showStart(due);
    else if (session && session.done.length) showSummary();
    else showCalm();

    return () => {
      alive = false;
      stopCurrent();
    };
  }

  K.Review = {
    /** After progress is reset or restored, this tab's review so far no longer applies. */
    forget() { session = null; },
    render
  };
})();
