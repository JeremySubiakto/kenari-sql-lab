/*
 * Kenari.Look: how the room is hung over the pages. html[data-room] (0 to 10) says how far the room is.
 *   Look.after(fn)   fn(view, hash) runs after every route, once the page is drawn
 *   Look.seen(css, fn)   fn(element) runs once for every element that matches, now and whenever one appears (results, dialogs, toasts)
 */
(function () {
  'use strict';
  const K = window.Kenari = window.Kenari || {};
  const root = document.documentElement;
  const after = [], seen = [];
  function room() {
    const n = K.Story.roomState();
    root.dataset.room = n;
    return n;
  }
  function sweep(node) {
    if (node.nodeType !== 1) return;
    for (const s of seen) {
      const hits = [...(node.matches(s.css) ? [node] : []), ...node.querySelectorAll(s.css)];
      for (const h of hits) if (!s.done.has(h)) { s.done.add(h); try { s.fn(h); } catch (e) { console.error(e); } }
    }
  }
  K.Look = {
    room,
    after: (fn) => { after.push(fn); },
    seen: (css, fn) => { seen.push({ css, fn, done: new WeakSet() }); if (document.body) sweep(document.body); }
  };
  document.addEventListener('kenari:route', (e) => {
    room();
    const view = document.getElementById('view');
    for (const fn of after) { try { fn(view, e.detail.hash); } catch (x) { console.error(x); } }
  });
  /* The editor writes its coloured words anew with every key: nobody looks for anything in there. */
  new MutationObserver((list) => { for (const m of list) if (!m.target.closest('.ed')) for (const n of m.addedNodes) sweep(n); }).observe(document.body, { childList: true, subtree: true });
})();
