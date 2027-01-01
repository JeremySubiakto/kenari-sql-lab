/*
 * Kenari.Share: "Share this rank". Kenari.List draws the picture on this device, a PNG of 1080x1350.
 * This file keeps it, opens the share sheet with it or saves it. Nothing is uploaded.
 */
(function () {
  'use strict';
  const K = (window.Kenari = window.Kenari || {});

  const SITE = 'Kenari Collection SQL Lab';
  const FAILED = 'The image could not be made on this browser.';

  const toLevel = (v) => (typeof v === 'number' ? (K.levels || []).find((L) => L.n === v) : v) || null;

  async function make(level) {
    const canvas = await K.List.picture(level);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The canvas gave no image.'))), 'image/png');
    });
  }

  /* One picture is kept, so a tap can share at once with the one made while the sheet settled. */
  let kept = null;
  function keyOf(level) {
    return level.n + '|' + K.State.passbook().length;
  }
  /** Resolves with the PNG as a Blob. */
  function image(levelOrN) {
    const level = toLevel(levelOrN);
    if (!level) return Promise.reject(new Error('No such level.'));
    const key = keyOf(level);
    if (kept && kept.key === key) return kept.promise;
    const entry = { key, blob: null, promise: null };
    entry.promise = make(level).then((blob) => { entry.blob = blob; return blob; });
    entry.promise.catch(() => { if (kept === entry) kept = null; });
    kept = entry;
    return entry.promise;
  }
  /** Starts the picture once the sheet has settled, so the tap that shares it does not wait. */
  function prepare(levelOrN) {
    setTimeout(() => K.UI.whenIdle(() => { image(levelOrN).catch(() => {}); }), 1200);
  }

  function save(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.hidden = true;
    (document.querySelector('dialog[open]') || document.body).append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function deliver(blob, level) {
    const name = 'kenari-rank-' + level.n + '.png';
    let file = null;
    try { file = new File([blob], name, { type: 'image/png' }); } catch (e) { file = null; }
    let can = false;
    try { can = !!(file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch (e) { can = false; }
    if (!can) { save(blob, name); return Promise.resolve('downloaded'); }
    return navigator.share({ files: [file], title: SITE }).then(() => 'shared', (e) => {
      if (e && e.name === 'AbortError') return 'cancelled';
      /* The share sheet would not open: the picture still reaches the learner, as a download. */
      save(blob, name);
      return 'downloaded';
    });
  }

  let busy = false;
  /**
   * Makes the picture (or takes the one already made), then opens the share sheet with it,
   * or downloads it where this browser cannot share files.
   * Resolves with 'shared', 'cancelled', 'downloaded', 'failed' or 'busy'.
   */
  function rank(levelOrN) {
    const level = toLevel(levelOrN);
    if (!level || busy) return Promise.resolve('busy');
    busy = true;
    const done = (r) => { busy = false; return r; };
    /* When the picture is ready, share in this same tap, as Safari asks. */
    const ready = kept && kept.key === keyOf(level) && kept.blob;
    let got;
    try {
      got = ready ? deliver(ready, level) : image(level).then((blob) => deliver(blob, level), () => {
        K.UI.toast(FAILED);
        return 'failed';
      });
    } catch (e) {
      got = Promise.reject(e);
    }
    return got.then(done, () => done('failed'));
  }

  K.Share = { image, prepare, rank };
})();
