/* ===== journal-book.js (review/src/js/journal-book.js) ===== */
/* The homepage Journal's book: shut until it is asked to open (2026-10-12, repaired; it used to open by itself as the
   page came to it). Styles, layers and the one geometry: review/src/css/journal-book.css. The book's own engine
   (assets/journal.js: pages, turning leaves, reader, search, filters) is not touched and is asked for nothing but two
   class names it already sets.

   ONE MACHINE, four states: CLOSED, OPENING, OPEN, CLOSING, and one number, the pose (0 shut to 1 open), which only
   ever moves from where it is: the cover has one engine, and it never jumps.
     - It starts CLOSED, wherever the page is loaded and whatever comes back from the history.
     - OPENING is asked for by the visitor and by nothing else: the Read button (click, tap, Enter, Space). Not by the
       page's position, not by a pointer or the focus landing on the book, not by a filter, the search or the contents.
     - OPEN: the book is the open book it always was; nothing of the cover is there.
     - CLOSING happens by itself in one case only: the visitor scrolls DOWN and really leaves the open book (its foot
       has gone above the lower two thirds of what the header leaves of the screen). Once begun it is finished even if
       the visitor turns back; what they come back to is the shut book and Read. Read pressed while it is still closing
       opens it again from where the cover is. Leaving over the top (scrolling UP and away) closes nothing.
   What the page's position decides, and all it decides: whether Read is shown (the shut book stands in the middle band
   of what the header leaves of the screen, with a little slack so it does not flicker), and that one way out.
   A way out is a scroll the visitor made (a wheel, a finger, a key, a press of the pointer just before, and the page's
   own gliding after it), going down past a little noise. A layout that changes under a still page (Our Story's chart
   shutting above, a picture arriving, a window resized, the browser putting the page back) moves the book on the
   screen and is read for Read's sake, but is never a way out and never opens anything.
   While the visitor is using the open book (a leaf turning, a finger or pointer down on it, a field with the focus, the
   contents list or a story open) a way out is remembered, not acted on; when they have let go it is looked at again,
   and acted on only if the book is still left behind.
   Shut, nothing in the book can be reached: its pages, its turning corners and the pager are inert; the filters, the
   search and the contents stay live and change what will be read, without opening anything.
   Reduced motion: the same machine, the pose set at once. A browser without the separate rotate and translate
   properties: the same machine, the cover fading instead of turning (class lid-2d). Without script: the open book.
   THE SEA behind the open book (review/src/js/journal-sea.js, 2026-10-12) has no clock of its own: every pose written
   here is handed to it as the same one number, and that is all it ever goes by.

   THE OPENING IS SLOW (2026-10-12, evening): a whole opening takes OPEN_MS, 3.6 seconds, and the pose runs evenly
   through it: the pose IS the share of that time, and every part of the book has its own curve over it (CURVES
   below: the board's slow lift and its way over, three loose leaves following it in a fan, the book's way to its
   open place, its tilt, the shadows). Each curve starts and ends level, so nothing jerks at either end and nothing
   is eased twice. Nothing is left over for afterwards: when the pose is 1 the book stands exactly as it rests, and
   taking the cover's parts away changes no pixel. Closing keeps its own, shorter time (CLOSE_MS) and its own soft
   start and stop over the same curves. An opening picked up half-way (Read pressed while the book is shutting) starts
   gently from where the book is and then goes on at the opening's pace.
   THE LOOSE LEAVES are built here, only while the cover moves, with the turning leaves' own parts (leaf, strip, face,
   slice: assets/journal.css gives them their bow, review/src/css/journal-book.css their paper), so they are the
   same sheets as the pages at rest. The last of them carries a copy of the real left page on its back; the live left
   page takes its place in the very frame that leaf lies flat (class lid-left; two copies are never shown one over
   the other). Where there are no loose leaves (a phone's one page, a flat cover, reduced motion) the live left
   page is simply there. The turning leaves of assets/journal.js are marked here too (the
   outermost strip gets "end": the sheet's deckle reaches past it).
   THE BOARD, LANDED, IS THE LEFT HALF and stays: on a desk it is not exchanged for another layer at rest. */
(() => {
  'use strict';
  const root = document.querySelector('.jb.jb-home');
  if (!root) return;
  const book = root.querySelector('.book'), stage = root.querySelector('.jb-stage'), lid = root.querySelector('.book-lid'), read = root.querySelector('.jb-read');
  if (!book || !stage || !lid || !read || !window.requestAnimationFrame) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const D3 = !!(window.CSS && CSS.supports && CSS.supports('rotate', 'y 10deg') && CSS.supports('translate', '1px 0'));
  const nav = document.querySelector('.nav');
  const pages = root.querySelector('.book-pages'), pager = root.querySelector('.jb-pager'), contents = root.querySelector('.jb-browse');
  const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v), seg = (v, a, b) => clamp((v - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const OPEN_MS = 3600, CLOSE_MS = 1050;
  // a smooth curve through points [pose, value], rising or falling, level at both ends (no overshoot between points)
  function curve(pts) {
    const n = pts.length, x = pts.map(q => q[0]), y = pts.map(q => q[1]), d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
    for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) continue; const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i]; m[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]); }
    return v => {
      if (v <= x[0]) return y[0]; if (v >= x[n - 1]) return y[n - 1];
      let i = 0; while (v > x[i + 1]) i++;
      const h = x[i + 1] - x[i], t = (v - x[i]) / h, t2 = t * t, t3 = t2 * t;
      return y[i] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + y[i + 1] * (3 * t2 - 2 * t3) + h * m[i + 1] * (t3 - t2);
    };
  }
  /* CURVES: what each part does over the pose (0 shut to 1 open; in an opening the pose is the share of 3.6 s)
       the board    lifts slowly and visibly from the first moment (6 degrees after a third of a second, 18 at 0.7 s),
                    swings over through the middle, and is down at 2.8 s
       the leaves   three, each starting as the board has cleared it and coming down a little after the one before,
                    close behind the board (when the board stands upright the last leaf is already a third of the
                    way up, so the right page is being uncovered as the left half arrives: the book is never open
                    and empty); the last lies flat at 3.4 s, with the left page on its back
       the book     slides from its shut place to its open one under the swinging board
       the tilt     nearly flat while the board stands, the resting tilt as the last leaf lies down */
  const LA = curve([[0, 0], [0.04, 1.4], [0.1, 6], [0.19, 18], [0.33, 50], [0.47, 96], [0.6, 143], [0.7, 171], [0.78, 180]]);
  const FLY = [
    curve([[0.2, 0], [0.26, 3], [0.38, 40], [0.5, 96], [0.62, 146], [0.73, 172], [0.82, 180]]),
    curve([[0.23, 0], [0.3, 3], [0.42, 36], [0.55, 96], [0.68, 148], [0.79, 173], [0.88, 180]]),
    curve([[0.26, 0], [0.34, 3], [0.46, 32], [0.6, 94], [0.74, 150], [0.86, 174], [0.95, 180]])
  ];
  const BX = curve([[0.02, 0], [0.2, 0.1], [0.5, 0.55], [0.75, 0.93], [0.9, 1]]);
  const TK = curve([[0.5, 0], [0.62, 0.1], [0.8, 0.6], [0.92, 0.93], [0.985, 1]]);
  const FLY_N = 8;                     // strips in a loose leaf

  /* ---------- the pose ---------- */
  const memo = {};
  const put = (k, v) => { if (memo[k] !== v) { memo[k] = v; book.style.setProperty(k, v); } };
  let shut = null, rest = null;
  // shut: nothing in the book can be reached
  function hush(on) { for (const el of [pages, pager].concat(Array.from(root.querySelectorAll('.book-turn')))) { if (!el) continue; if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); } }
  /* ---------- the loose leaves (a desk's book only): the turning leaves' own parts, so the same sheets ---------- */
  const fly = root.querySelector('.book-fly');
  let leaves = null, stale = false, left = null;
  const el = (cls) => { const d = document.createElement('div'); d.className = cls; return d; };
  const blank = side => () => { const d = el('pg pg-' + side + ' pg-blank'); d.setAttribute('aria-hidden', 'true'); return d; };
  // Every leaf, the book's own turning ones too, is marked and measured as it is made:
  //   - its outermost strip gets "end" (the sheet's deckle shows past it);
  //   - its strips are made a whole number of pixels wide (--pitch), its page keeps its true width (--pgw), and what
  //     the whole-pixel strips leave over of the page is told too (--rem). Why: a browser lays a TURNED element on a
  //     whole pixel and drops the fraction of its place. A leaf is twelve strips, each hinged on the one before and
  //     each a twelfth of the page wide, which is never a whole number: while the leaf had any bow at all, every
  //     strip stood a fraction of a pixel short (or over), and twelve of them added up to several pixels. So a leaf
  //     coming down was narrower than the page it is, and in the last frame, as the bow came to nothing and it was
  //     taken away, the page "grew" and its picture frame moved. With whole pixels there is nothing to drop.
  //     (Whole CSS pixels where the screen's pixels are a whole multiple of them, which then are whole on both
  //     counts; else whole screen pixels.)
  const mark = leaf => {
    const all = leaf.querySelectorAll('.strip'); if (all.length) all[all.length - 1].classList.add('end');
    const dpr = window.devicePixelRatio || 1, n = +leaf.style.getPropertyValue('--n') || 12, w = pages ? parseFloat(getComputedStyle(pages).width) * (book.classList.contains('single') ? 1 : 0.5) : 0;
    if (!(w > 0)) return;
    const pitch = Math.abs(dpr - Math.round(dpr)) < 0.01 ? Math.round(w / n) : Math.round(w * dpr / n) / dpr;
    leaf.style.setProperty('--pitch', pitch + 'px'); leaf.style.setProperty('--pgw', w + 'px'); leaf.style.setProperty('--rem', (w - n * pitch).toFixed(3) + 'px');
  };
  function leafOf(n, front, back) {
    const leaf = el('leaf leaf-r'); leaf.setAttribute('aria-hidden', 'true'); leaf.style.setProperty('--n', n);
    let parent = leaf;
    for (let i = 0; i < n; i++) {
      const st = el('strip');
      for (const [cls, make, off] of [['front', front, i], ['back', back, n - 1 - i]]) {
        const f = el('face ' + cls), sl = el('slice');
        sl.style.left = 'calc((100% - var(--ov)) * ' + (-off) + ')';
        sl.appendChild(make()); f.appendChild(sl); st.appendChild(f);
      }
      parent.appendChild(st); parent = st;
    }
    mark(leaf);
    return leaf;
  }
  // the real left page as it stands now, copied for the last leaf's back (a picture of it: it takes no touch, no focus)
  const leftCopy = () => {
    const live = pages && pages.querySelector(':scope > .pg-l');
    return () => { if (!live) return blank('l')(); const d = live.cloneNode(true); d.setAttribute('aria-hidden', 'true'); d.removeAttribute('id'); for (const n of d.querySelectorAll('[id]')) n.removeAttribute('id'); return d; };
  };
  const wants = () => !!fly && D3 && !book.classList.contains('single') && !RM.matches;
  function buildFly() {
    if (!fly) return;
    fly.textContent = ''; leaves = null; stale = false;
    if (!wants()) return;
    fly.setAttribute('inert', '');
    leaves = [blank('l'), blank('l'), leftCopy()].map((back, k) => { const lf = leafOf(FLY_N, blank('r'), back); lf.classList.add('fly-' + (k + 1)); lf.memo = {}; fly.appendChild(lf); return lf; });
  }
  function dropFly() { if (fly && leaves) fly.textContent = ''; leaves = null; }
  const putOn = (lf, k, v) => { if (lf.memo[k] !== v) { lf.memo[k] = v; lf.style.setProperty(k, v); } };

  function pose(c) {
    const la = LA(c);                                                      // the board: a slow lift, then over
    put('--la', la.toFixed(2));
    put('--bx', BX(c).toFixed(4));                                         // the book's way from its shut place to its open one
    const br = ease(seg(la, 3, 44));
    put('--br', br.toFixed(4));                                            // the right block's outer part coming out from under the lifting board
    put('--brz', Math.pow(br, 24).toFixed(4));                             // ...and coming down into the block's own plane as it arrives
    put('--bl', ease(seg(la, 115, 180)).toFixed(3));                       // the ground shadow under the half the board lands as
    put('--sp', (1 - ease(seg(la, 64, 140))).toFixed(3));
    put('--ls', (seg(la, 0, 16) * (1 - seg(la, 34, 100))).toFixed(3));     // the board's shadow on the leaf under it
    put('--lo', D3 ? (1 - seg(la, 96, 150)).toFixed(3) : (1 - ease(c)).toFixed(3));
    const un = D3 ? seg(la, 0.4, 5) : 1;                                   // what lies under the board: not painted until it has begun to lift
    put('--un', un.toFixed(3));
    put('--tk', TK(c).toFixed(4));                                         // the book's tilt: flat-ish while the board stands, the resting tilt at the end
    // the loose leaves: angle, bow, shade, and which lies on which (the first is the top one on the right, the last on the left)
    const ang = FLY.map(f => Math.min(f(c), la));
    if (leaves) leaves.forEach((lf, k) => {
      const a = ang[k], u = a / 180, bend = 20 * Math.sin(2 * Math.PI * u) * (u < 0.5 ? 1 : 0.72) + 7 * Math.sin(Math.PI * u);
      putOn(lf, '--a', a.toFixed(2)); putOn(lf, '--b', (bend / (FLY_N - 1)).toFixed(2));
      putOn(lf, '--sf', (Math.round(Math.min(1, a / 90) * 10) / 20).toFixed(2)); putOn(lf, '--sb', (Math.round(Math.min(1, (180 - a) / 90) * 11) / 20).toFixed(2));
      putOn(lf, '--fade', un.toFixed(3));
      // which lies on which: on the right the first is the top one, on the left the last; and the last, landed, lies
      // exactly in the live left page's own plane (a strip stands 1.2px up, the page 0.6: so -0.6), so that the
      // copy on its back and the live page are one picture to the pixel
      // (the height is given to the leaf's first strip, as a number: the leaf itself has no transform of its own, like
      // a turning leaf of the book's engine, so both are laid on the same pixels)
      putOn(lf, '--fz', (1.2 + (0.6 - 0.3 * k) * (1 - u) + (-0.9 + 0.15 * k) * u).toFixed(3) + 'px');
    });
    // their shadows on the two pages: soft, and nothing once they lie flat
    const sin = a => Math.sin(Math.PI * a / 180), has = !!leaves;
    put('--oc', has ? (0.62 * sin(ang[2])).toFixed(3) : '0'); put('--ol', has ? (0.55 * sin(ang[0]) * seg(ang[0], 60, 110)).toFixed(3) : '0');
    // A leaf that has come down is taken out of sight in the very frame it lies flat (what is under it is the same
    // paper), and the last one hands over to the live left page in that same frame: the hand-over is the end of the
    // leaf's own movement, never a change in a book that already lies still. (The browser lays a turned strip and an
    // unturned page on whole pixels each in its own way: up to a pixel apart. Seen at rest that would be a tick.)
    if (has) leaves.forEach((lf, k) => putOn(lf, 'visibility', ang[k] >= 179.995 ? 'hidden' : 'visible'));
    // the live left page is the left page once the last leaf lies flat; with no loose leaves (the book at rest, reduced
    // motion), once the left half itself is down. Shut, there is no left page at all: only the cover
    const lf3 = has ? ang[2] >= 179.995 : !D3 || la >= 179.995;
    if (lf3 !== left) { left = lf3; root.classList.toggle('lid-left', lf3); }
    const s = c < 0.93, r = c >= 0.9995;
    if (s !== shut) { shut = s; root.classList.toggle('lid-shut', s); hush(s); }
    if (r !== rest) { rest = r; root.classList.toggle('lid-rest', r); }
    const sea = window.__journalSea;                                       // the water behind the book goes by this pose and nothing else
    if (sea) sea.pose(c);
  }

  /* ---------- the machine ---------- */
  let state = 'closed', cur = 0, from = 0, to = 0, t0 = 0, dur = 0, raf = 0, frozen = null, byKeys = false, pending = false, soft = 0;
  // an opening runs evenly (the curves do the easing); one picked up half-way starts gently over its first part (soft)
  const even = p => (soft ? (p < soft ? p * p / (2 * soft) : p - soft / 2) / (1 - soft / 2) : p);
  function step(now) {
    raf = 0;
    if (frozen !== null) return;
    const p = dur > 0 ? clamp((now - t0) / dur) : 1;
    cur = p >= 1 ? to : from + (to - from) * (to ? even(p) : inOut(p));
    pose(cur);
    if (p < 1) { raf = requestAnimationFrame(step); return; }
    state = to === 1 ? 'open' : 'closed';
    settled();
  }
  function go(target) {
    if (to === target && (state === 'opening' || state === 'closing')) return;
    const moving = state === 'opening' || state === 'closing';
    from = cur; to = target; t0 = performance.now();
    soft = target && from > 0.001 ? 0.3 : 0;
    dur = RM.matches ? 0 : target ? OPEN_MS * Math.max(0.12, Math.abs(to - from)) / (1 - soft / 2) : CLOSE_MS * Math.max(0.34, Math.abs(to - from));
    if (!moving || stale || !leaves) { buildFly(); pose(cur); }           // the loose leaves, as the book stands now
    state = target ? 'opening' : 'closing';
    read.setAttribute('aria-expanded', String(!!target));
    looked();
    if (!raf) raf = requestAnimationFrame(step);
  }
  function settled() {
    pending = false;
    if (ARCH) keep(state === 'open');   // the Journal's own page: whether the book stands open, for this tab (see the wiring)
    dropFly();                           // at rest, shut or open, there are no loose leaves: the pages are the pages
    if (state === 'open' && byKeys) {   // opened from the keyboard: the focus goes to a control of the open book that stands in sight
      const order = [root.querySelector('.jb-arrow.next'), root.querySelector('.jb-arrow.prev'), contents].filter(b => b && !b.disabled);
      if (order[0]) order[0].focus({ preventScroll: true });
    }
    byKeys = false;
    looked();
  }
  const ARCH = root.dataset.mode === 'archive', KEY = 'plti-journal-open';
  const kept = () => { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } }, keep = on => { try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (e) { /* no storage: the book starts shut */ } };
  const open = keys => { if (state === 'open' || state === 'opening') return; byKeys = !!keys; go(1); };
  const close = () => { if (state === 'closed' || state === 'closing') return; byKeys = false; go(0); };

  /* ---------- what the page's place says: Read, and the way out ---------- */
  let ready = false;
  function place() {
    const r = stage.getBoundingClientRect(), b = read.getBoundingClientRect(), vh = innerHeight || 1, nb = nav ? nav.getBoundingClientRect().bottom : 76, room = Math.max(1, vh - nb);
    const seen = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, nb)) / Math.max(1, Math.min(r.height, room));
    // a screen too short for the shut book and Read together (a phone held sideways): there the reading place is where
    // Read itself is whole on the screen under as much of the book as the screen holds; "short" says so, "low" how far
    // Read's foot is below the foot of the screen (negative: it is inside)
    return { off: (r.top + r.height / 2 - (nb + room / 2)) / room, seen, out: r.bottom <= nb + room * 0.32, h: r.height, short: b.bottom - r.top > room - 6, low: b.bottom - vh, high: nb - b.top };
  }
  // Read: shown while the shut (or shutting) book stands in the middle band; a little slack either way keeps it steady
  function looked() {
    const p = place(), shutNow = state === 'closed' || state === 'closing';
    const mid = ready ? Math.abs(p.off) <= 0.19 && p.seen >= 0.5 : Math.abs(p.off) <= 0.075 && p.seen >= 0.62;
    const low = ready ? p.low <= 26 && p.high <= 0 && p.seen >= 0.4 : p.low <= -8 && p.high <= -40 && p.seen >= 0.55;
    const want = shutNow && p.h > 0 && (p.short ? low : mid);
    if (want !== ready) { ready = want; root.classList.toggle('read-ready', want); if (want) read.removeAttribute('tabindex'); else read.setAttribute('tabindex', '-1'); }
  }
  // the visitor is using the open book
  let down = false;
  function held() {
    if (down || book.classList.contains('turning') || book.classList.contains('lift')) return true;
    if (contents && contents.getAttribute('aria-expanded') === 'true') return true;
    const a = document.activeElement;
    if (a && a !== document.body && root.contains(a) && a.matches('input,textarea,select,[contenteditable]')) return true;
    return !!document.querySelector('.reader.open');
  }
  // a way out: a scroll of the visitor's own, going down, that has left the open book behind
  let lastY = window.scrollY, downBy = 0, upBy = 0, goingDown = false, userUntil = 0;
  const touched = () => { userUntil = performance.now() + 1500; };
  function scrolled() {
    const y = window.scrollY, d = y - lastY, now = performance.now(); lastY = y;
    if (d > 0) { downBy += d; upBy = 0; if (downBy > 18) goingDown = true; } else if (d < 0) { upBy -= d; downBy = 0; if (upBy > 18) goingDown = false; }
    const mine = now < userUntil; if (mine) userUntil = Math.max(userUntil, now + 320);   // the page's own gliding after the gesture is the gesture still
    looked();
    if (mine && goingDown && d > 0 && (state === 'open' || state === 'opening') && place().out) { if (held()) pending = true; else close(); }
  }
  // the visitor has let go of the book: a way out that was waiting is looked at again
  function released() { if (!pending || held()) return; pending = false; if (state === 'open' && place().out) close(); }

  /* ---------- wiring ---------- */
  root.classList.add('lid-on');
  if (!D3) root.classList.add('lid-2d');
  read.hidden = false; read.setAttribute('tabindex', '-1');
  pose(0);
  looked();
  // (2026-10-13) The Journal's own page, come back to: a visitor who has opened the book there and goes into a story
  // (its own page, a reload inside it, the browser's Back, the menu's Journal link) finds the book open when they
  // return, at once: the opening is not played a second time for someone who has already opened it. "Opened and not shut again"
  // is remembered for this tab only (settled() below writes it); a first visit, and every visit to the homepage's
  // book, finds the shut book.
  if (ARCH && kept() === '1') { cur = from = to = 1; state = 'open'; read.setAttribute('aria-expanded', 'true'); pose(1); settled(); }
  read.addEventListener('click', e => { if (!ready) return; open(e.detail === 0); });
  addEventListener('scroll', scrolled, { passive: true });
  for (const n of ['wheel', 'touchstart', 'touchmove', 'keydown', 'pointerdown']) addEventListener(n, touched, { passive: true, capture: true });
  for (const n of ['resize', 'pageshow', 'page:layout']) addEventListener(n, looked, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(looked).observe(stage);
  book.addEventListener('pointerdown', () => { down = true; }, { passive: true });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (down) { down = false; released(); } }, { passive: true });
  root.addEventListener('focusout', () => setTimeout(released, 0));
  if ('MutationObserver' in window) {
    // the book's own turning leaves (assets/journal.js): the outermost strip is marked, so the sheet's deckle shows past
    // it; and a left page put in anew (a filter, a search) makes the copy on the last loose leaf an old one
    if (pages) new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.classList.contains('leaf')) mark(n); else if (n.classList.contains('pg')) stale = true; } }).observe(pages, { childList: true });
    const mo = new MutationObserver(released);
    mo.observe(book, { attributes: true, attributeFilter: ['class'] });
    if (contents) mo.observe(contents, { attributes: true, attributeFilter: ['aria-expanded'] });
    const rd = document.querySelector('.reader'); if (rd) mo.observe(rd, { attributes: true, attributeFilter: ['class'] });
  }
  if (RM.addEventListener) RM.addEventListener('change', () => { if (state === 'opening' || state === 'closing') { cur = to; pose(cur); state = to ? 'open' : 'closed'; settled(); } });
  window.__journalBook = {
    state: () => { const p = place(); return { state, open: cur, ready, shut, rest, left, leaves: leaves ? leaves.length : 0, held: held(), pending, goingDown, off: p.off, seen: p.seen, out: p.out }; },
    ms: { open: OPEN_MS, close: CLOSE_MS },
    open: () => open(false), close,
    // for the tests: hold the cover at one pose (null lets it go on to where it was going)
    // (let go at the very pose it was going to, it has arrived: it does not sit out the rest of its time)
    force: v => { frozen = v; if (v === null) { from = cur; t0 = performance.now(); if (cur === to) dur = 0; if (!raf && (state === 'opening' || state === 'closing')) raf = requestAnimationFrame(step); } else { cur = v; pose(v); } }
  };
})();
;
/* ===== journal-sea.js (review/src/js/journal-sea.js) ===== */
/* The local sea behind the homepage Journal's open book (2026-10-12). Styles: review/src/css/journal-book.css (the
   last block). The two layers and their measures: review/scenarios/redesign-journal-bake-sea.js, data-sea on the
   section (review/journal-lib.js). Brief and reference: review/redesign-2026-10-10/refs/journal-sea/.

   ONE STILL LAYER, ONE NUMBER. A canvas lies in the section's own flat layout, under the heading, the filters, the
   book and its controls, and over the page's paper. It is no child of the book and never turns or travels with it.
   What it shows is decided by one number only: the book's own pose, 0 shut to 1 open, handed over by the book's own
   machine every time it writes a pose (journal-book.js, pose(c) calls __journalSea.pose(c)). Nothing here has a clock,
   a timer, a transition or a loop of its own, and nothing here reads the scroll, the pointer or the cover's angle: so
   the water opens with the book, draws back with it, turns round with it from wherever it is, and stands still when
   the book stands still. Shut (0), nothing is drawn at all.

   WHAT IS DRAWN is the supplied layer, pixel for pixel in its own proportions (never stretched), laid round the REAL
   open book: the layer was painted for a book that fills its picture, and the page's book is smaller and stands
   closer to its controls, so the layer is laid in pieces that each keep their size:
     - its left and right halves stand out at the page's blue edges (the two bays rise beside the heading and run
       into the edge's pigment, as in the reference); what is between them is behind the book, filled by the layer's
       own middle; where two pieces meet they fade into each other over a few pixels, behind the book's binding;
     - its lower shore is drawn up so that its lowest tongue ends just above the controls: the part taken out is
       water behind the book, and the join is a slow fade at the book's mid-height (two-page book only);
     - the upright layer (one-page book) is simply fitted between the filters and the controls.
   Then, and only on this layer: a soft keep-out round the heading and the filters as they really stand (measured, not
   assumed), another above the controls, and a fade into the page's blue edge on either side. The paper seen there is
   the page's own paper, not a patch.

   THE OPENING (all from the one number c): the water spreads from a point behind the book, low in it, as a soft
   uneven oval. It keeps behind the book as the book really stands at that pose: the shut book is its cover in the
   middle; opening, the book grows to the right first (its right block comes out) and to the left only when the
   board has come over, so the oval's middle leans a little to the right meanwhile and comes back (LEAN), and its
   width goes by a measured curve (MAIN) that keeps the water just past the book's edge until the book lies open, and
   then lets it run out to the whole layer by c = 0.86. Upwards it is slower: it climbs the two high bays beside the
   heading a little later, from about c = 0.5 to c = 0.93 (one oval, its upper half on its own measure: its edge is
   always a curve, never a level line). From 0.935 the layer stands whole: no edge of the oval is ever the water's
   edge, the painted shore is. Closing is the same picture run back.
   (2026-10-12, evening: the book's opening takes 3.6 seconds now and its pose runs evenly through that time, so these
   shares are shares of the opening: no water while the cover is only lifting, about 0.65 s; a first rim of it
   comes out from behind the opening book at about 1 s and widens steadily ahead of the book's edge; it has spread
   sideways and down by about 3.1 s; the two bays fill from about 1.8 s to 3.35 s; then it stands. There is still no
   clock here: the same c, read at other places.)

   LOADING: the layer is fetched and decoded when the section comes near, and laid when the layout is known. A book
   opened before that simply opens without the sea (nothing flashes in half-way); the next opening has it. Without the
   file, without a canvas, without this script: the book as it was.
   The layout is read again (never the pose) when the window, the type or anything above changes: page:layout,
   resize, the fonts, the section's own boxes. */
(() => {
  'use strict';
  const root = document.querySelector('.jb.jb-home');
  if (!root || !root.dataset.sea || !window.requestAnimationFrame) return;
  let D; try { D = JSON.parse(root.dataset.sea); } catch (e) { return; }
  const q = s => root.querySelector(s);
  const book = q('.book'), body = q('.book-body .bb-r'), kicker = q('.jb-kicker'), title = q('.jb-title'), filter = q('.jfilter'), bar = q('.jb-bar');
  if (!book || !body || !title || !bar) return;
  const holder = document.createElement('div'), cv = document.createElement('canvas');
  const ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  holder.className = 'jb-sea'; holder.setAttribute('aria-hidden', 'true'); holder.appendChild(cv);
  root.insertBefore(holder, root.firstChild);
  const SINGLE = matchMedia('(max-width: 820px)');           // the one-page book (journal.css, journal-book.css)
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  /* ---------- the layout, in the section's own coordinates (layout boxes: no transform is read) ---------- */
  const lay = el => { let x = 0, y = 0, n = el; while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
  const num = v => parseFloat(v) || 0;
  function measure() {
    const W = root.offsetWidth, H = root.offsetHeight, single = SINGLE.matches, cs = getComputedStyle(root);
    if (W < 200 || H < 200 || !book.offsetWidth) return null;
    // the open book's real outline: the book picture's box, where that picture is solid; the one-page book stands a
    // little to the left of its box when open (--m-shift); at rest the book leans back a few degrees about its middle
    const b = lay(body), bk = lay(book), sol = single ? D.bookM : D.book, dx = single ? num(cs.getPropertyValue('--m-shift')) / 100 * bk.w : 0, lean = Math.cos((single ? 6 : 9) * Math.PI / 180), my = bk.y + bk.h / 2;
    const B = { x0: b.x + sol[0] * b.w + dx, x1: b.x + sol[2] * b.w + dx, y0: my + (b.y + sol[1] * b.h - my) * lean, y1: my + (b.y + sol[3] * b.h - my) * lean };
    // the heading and the filters as they stand: the words' own width, the chips from first to last
    const keep = [], m = single ? 12 : 30, t = lay(title), f = filter && filter.offsetHeight ? lay(filter) : null, k = kicker && kicker.offsetHeight ? lay(kicker) : null;
    // (the words' own width, measured in their own type: the heading's box is as wide as its column, and its boxes on the
    // screen cannot be read while the page's arrival is moving them. On more than one line it is taken as wide as its box)
    // (while the page's arrival is drawing the heading in, the heading holds its words twice over: they are counted once)
    const ts = getComputedStyle(title); let words = (title.textContent || '').replace(/\s+/g, ' ').trim(), tw = t.w;
    for (const sep of ['', ' ']) { const n = (words.length - sep.length) / 2; if (n > 2 && n === Math.floor(n) && words.slice(0, n) + sep + words.slice(0, n) === words) words = words.slice(0, n); }
    try { ctx.save(); ctx.font = `${ts.fontStyle} ${ts.fontWeight} ${ts.fontSize} ${ts.fontFamily}`; const one = ctx.measureText(words).width * 1.03 + (parseFloat(ts.letterSpacing) || 0) * words.length; ctx.restore(); if (one > 20 && t.h < (parseFloat(ts.lineHeight) || parseFloat(ts.fontSize) * 1.2) * 2 - 4) tw = Math.min(t.w, one); } catch (e) { /* as wide as its box */ }
    const top = (k ? k.y : t.y) - m * 0.7;
    keep.push({ x0: t.x + (t.w - tw) / 2 - m, x1: t.x + (t.w + tw) / 2 + m, y0: top, y1: t.y + t.h + m * 0.4 });
    let wide = false;
    if (f) {
      const chips = Array.from(filter.querySelectorAll('.chip')).filter(c => c.offsetWidth).map(lay);
      wide = filter.scrollWidth > filter.clientWidth + 4;
      const x0 = wide || !chips.length ? 0 : Math.min.apply(0, chips.map(c => c.x)) - m, x1 = wide || !chips.length ? W : Math.max.apply(0, chips.map(c => c.x + c.w)) + m;
      keep.push({ x0, x1, y0: Math.min(f.y - m * 0.3, t.y + t.h), y1: f.y + f.h + m * 0.45 });
    }
    const yC = lay(bar).y - (single ? 5 : 9);                // nothing of the sea from here down: the controls stand on paper
    const reach = clamp(Math.max(W * 0.05 - 8, (W - 1112) / 2 - 14), 14, 190);   // the page's blue edge (page-ground.css, --pg-reach)
    return { W, H, single, B, keep, wide, yC, reach };
  }

  /* ---------- the layer laid round the book: made once per layout, kept whole ---------- */
  let img = null, imgKey = '', full = null, geo = null, sig = '', dpr = 1;
  const runAt = (L, v) => { const c = L.clear; if (!c.length) return [0, L.w]; const i = clamp(Math.round(v / 20), 0, c.length - 1); return [c[i][1], c[i][2]]; };
  function compose(G) {
    const L = G.single ? D.tall : D.wide, { W, H, B, keep, yC, reach } = G;
    const bw = B.x1 - B.x0, bayTop = Math.min(L.bay[0], L.bay[1]);
    let s, oyT, oyB, yLow;
    if (G.single) {
      // fitted between the filters (or, where the filters leave the sides free, from a little above the heading) and the controls
      const yTop = G.wide ? keep[keep.length - 1].y1 + 4 : Math.max(10, keep[0].y0 - 26);
      yLow = yC - 1; s = clamp((yLow - yTop) / (L.low - bayTop), 0.3, 1.1); oyT = oyB = yTop - s * bayTop;
    } else {
      // the layer's own book is 1265 wide and its top edge at row 307: laid so on the real book; the lower shore drawn up
      s = clamp(bw / 1265, 0.4, 1.05); oyT = Math.max(B.y0 - s * 307, 8 - s * bayTop);
      yLow = Math.min(yC - 2, B.y1 + 30); oyB = Math.min(oyT, yLow - s * L.low);
    }
    // the halves stand at the page's blue edges; each steps further out if its bay would come under the heading or the filters
    const edge = reach > 24 ? reach * 0.45 : 0; let xL = edge, xR = W - edge;
    if (s * L.w > xR - xL) { const o = (s * L.w - (xR - xL)) / 2; xL -= o; xR += o; }
    for (const z of keep) { if (z.x0 <= 2 && z.x1 >= W - 2) continue;
      for (let y = z.y0; y <= z.y1; y += 6) { const v = (y - oyT) / s; if (v < 0 || v >= L.shore) continue; const r = runAt(L, v);
        xL = Math.min(xL, z.x0 - s * r[0]); xR = Math.max(xR, z.x1 + s * (L.w - r[1])); } }
    const gap = (xR - s * L.w / 2) - (xL + s * L.w / 2);    // between the halves, behind the book: the layer's own middle
    const yA = Math.max(0, Math.floor(Math.min(oyT, oyB) + s * bayTop) - 6), yB = Math.min(H, Math.ceil(yLow) + 8), h = yB - yA;
    if (h < 40) return null;
    dpr = Math.min(window.devicePixelRatio || 1, 2); if (W * h * dpr * dpr > 7e6) dpr = Math.sqrt(7e6 / (W * h));
    const px = v => Math.round(v * dpr);
    // 1. the layer in one row: left half, right half, the middle between them
    const strip = canvas(px(W), px(s * L.h)), sc = strip.getContext('2d'); sc.imageSmoothingQuality = 'high';
    const piece = (u0, u1, x, rampL, rampR, fromRow) => {    // columns u0..u1 of the layer with their left edge at x; an edge can fade in over "ramp" px; rows from "fromRow" down only
      const w = (u1 - u0) * s, t = canvas(px(w) + 2, strip.height), tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high';
      if (fromRow) { tc.beginPath(); tc.rect(0, px(fromRow * s), t.width, t.height); tc.clip(); }
      tc.drawImage(img, u0, 0, u1 - u0, L.h, 0, 0, px(w), strip.height);
      if (rampL || rampR) { tc.globalCompositeOperation = 'destination-in'; const g = tc.createLinearGradient(0, 0, px(w), 0), a = clamp(rampL / w, 0, 0.5), b = clamp(rampR / w, 0, 0.5);
        g.addColorStop(0, rampL ? 'rgba(0,0,0,0)' : '#000'); if (rampL) g.addColorStop(a, '#000'); if (rampR) g.addColorStop(1 - b, '#000'); g.addColorStop(1, rampR ? 'rgba(0,0,0,0)' : '#000');
        tc.fillStyle = g; tc.fillRect(0, 0, t.width, t.height); }
      sc.drawImage(t, px(x), 0); t.width = 0;
    };
    const JOIN = 28, half = L.w / 2;
    if (gap > 2) {
      piece(0, half, xL, 0, 0); piece(half, L.w, xR - s * half, 0, 0);
      // the middle again, between them: only from a little under the book's top edge down (above that the middle is the
      // heading's clear headland, and a wide middle would bring the bays' inner shores in beside the filters)
      const span = Math.min(L.w, (gap + 2 * JOIN) / s); piece(half - span / 2, half + span / 2, W / 2 - span * s / 2, JOIN, JOIN, Math.max(1, (B.y0 + 14 - oyT) / s));
    } else {                                                 // the halves overlap: each is cut at the binding, the right one fading in over the left
      const uc = clamp((W / 2 + JOIN / 2 - xL) / s, 0, L.w), ud = clamp(L.w - (xR - (W / 2 - JOIN / 2)) / s, 0, L.w);
      piece(0, uc, xL, 0, 0); piece(ud, L.w, W / 2 - JOIN / 2, JOIN, 0);
    }
    // 2. laid in height: the upper part by the book's top, the lower shore drawn up, a slow fade between them behind the book
    const out = canvas(px(W), px(h)), oc = out.getContext('2d'); oc.imageSmoothingQuality = 'high';
    const drop = oyT - oyB;
    if (drop > 4) {
      const ys = (B.y0 + B.y1) / 2, hs = Math.min(64, (B.y1 - B.y0) * 0.2);
      oc.save(); oc.beginPath(); oc.rect(0, 0, out.width, px(ys + hs - yA)); oc.clip(); oc.drawImage(strip, 0, px(oyT - yA)); oc.restore();
      const t = canvas(out.width, out.height), tc = t.getContext('2d'); tc.drawImage(strip, 0, px(oyB - yA));
      tc.globalCompositeOperation = 'destination-in'; const g = tc.createLinearGradient(0, px(ys - hs - yA), 0, px(ys + hs - yA)); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000');
      tc.fillStyle = g; tc.fillRect(0, 0, t.width, t.height); oc.drawImage(t, 0, 0); t.width = 0;
    } else oc.drawImage(strip, 0, px(oyT - yA));
    strip.width = 0;
    // 3. kept clear, on this layer only: the heading and the filters, the controls, the page's two blue edges, the section's own top
    oc.globalCompositeOperation = 'destination-out';
    const K = 14, soft = canvas(Math.ceil(W / K) + 2, Math.ceil(h / K) + 2), kc = soft.getContext('2d');   // drawn small and laid large: its edges come out soft (about 20px)
    kc.fillStyle = '#000';
    for (const z of keep) { const r = Math.min(34, (z.y1 - z.y0) / 2) / K, x = z.x0 / K, y = (z.y0 - yA) / K, w = (z.x1 - z.x0) / K, hh = (z.y1 - z.y0) / K;
      kc.beginPath(); kc.moveTo(x + r, y); kc.arcTo(x + w, y, x + w, y + hh, r); kc.arcTo(x + w, y + hh, x, y + hh, r); kc.arcTo(x, y + hh, x, y, r); kc.arcTo(x, y, x + w, y, r); kc.closePath(); kc.fill(); }
    oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high'; oc.drawImage(soft, 0, 0, soft.width, soft.height, 0, 0, px(soft.width * K), px(soft.height * K)); soft.width = 0;
    const band = (x0, y0, x1, y1, fromSolid) => { const g = oc.createLinearGradient(px(x0), px(y0), px(x1), px(y1)); g.addColorStop(0, fromSolid ? '#000' : 'rgba(0,0,0,0)'); g.addColorStop(1, fromSolid ? 'rgba(0,0,0,0)' : '#000'); return g; };
    oc.fillStyle = band(0, yC - 14 - yA, 0, yC - yA, false); oc.fillRect(0, px(yC - 14 - yA), out.width, out.height);
    oc.fillStyle = band(0, 0 - yA, 0, 14 - yA, true); oc.fillRect(0, 0, out.width, Math.max(0, px(14 - yA)));
    if (edge) { const a = reach * 0.14, b = reach * 0.82;
      oc.fillStyle = band(a, 0, b, 0, true); oc.fillRect(0, 0, px(b), out.height);
      oc.fillStyle = band(W - b, 0, W - a, 0, false); oc.fillRect(px(W - b), 0, out.width, out.height); }
    oc.globalCompositeOperation = 'source-over';
    // where the opening starts and how far it has to reach: sideways, downwards, upwards as far as the book's top edge
    // (Ru1: with the oval at its full width its upper edge stands there beside the book), and upwards to the bays' tops
    const O = { x: (B.x0 + B.x1) / 2, y: B.y0 + (B.y1 - B.y0) * 0.62 }, yG = B.y0 + (B.y1 - B.y0) * 0.05;
    return { out, yA, h, W, s, xL, xR, gap, oyT, oyB, yLow, O, lean: G.single ? 0 : 0.135 * (B.x1 - B.x0), Rx: 1.6 * Math.max(O.x, W - O.x) + 40, Rd: 1.6 * (yB - O.y) + 40, Ru1: (O.y - yG) * 1.14, Ru: 1.3 * (O.y - yA) + 12 };   // (Ru: the upper edge just past the layer's top corners at the end, so the bays fill slowly)
  }

  /* ---------- the pose: the one number, turned into the picture ---------- */
  // the spreading water's edge is a little uneven, always in the same way: an oval and six smaller ones on its rim
  // MAIN: the oval's width and its reach downwards over the pose (shares of its full reach), a smooth line through
  // these points: behind the shut cover, just past the opening book's edge, then out to the whole layer
  const MAIN = (pts => { const n = pts.length, x = pts.map(q => q[0]), y = pts.map(q => q[1]), d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
    for (let i = 1; i < n - 1; i++) { const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i]; if (d[i - 1] * d[i] > 0) m[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]); }
    return v => { if (v <= x[0]) return y[0]; if (v >= x[n - 1]) return y[n - 1]; let i = 0; while (v > x[i + 1]) i++; const h = x[i + 1] - x[i], t = (v - x[i]) / h, t2 = t * t, t3 = t2 * t; return y[i] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + y[i + 1] * (3 * t2 - 2 * t3) + h * m[i + 1] * (t3 - t2); };
  })([[0.18, 0], [0.3, 0.2], [0.42, 0.31], [0.5, 0.39], [0.58, 0.48], [0.66, 0.58], [0.74, 0.72], [0.8, 0.86], [0.86, 1]]);
  const RIM = [[0, 0, 1, 1], [0.5, 0.58, 0.5, 0.5], [1.85, 0.6, 0.47, 0.47], [2.9, 0.62, 0.46, 0.5], [3.95, 0.58, 0.5, 0.46], [5.0, 0.6, 0.48, 0.5], [5.8, 0.57, 0.5, 0.48]];
  const MS = 3;                                              // the mask is drawn at a third of the size: it is a soft thing
  let mask = null, cur = 0, live = false, shown = false;
  const oval = (g, x, y, rx, ry, softPx) => {
    if (rx < 0.5 || ry < 0.5) return;
    g.save(); g.translate(x, y); g.scale(rx, ry);
    const e = clamp(softPx / Math.min(rx, ry), 0.02, 0.7), gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, '#000'); gr.addColorStop(1 - e, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 6.2832); g.fill(); g.restore();
  };
  const hide = () => { if (shown) { shown = false; cv.style.visibility = 'hidden'; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); } };
  // (2026-10-13) A phone draws the spreading water for every second pose only, and the last pose always: the spreading
  // is a soft, slow thing, and drawing it sixty times a second was part of what made the book's opening stutter on
  // a phone's graphics chip. The water at rest, and the first and the last of an opening, are drawn as before.
  let odd = false, tail = 0;
  function paint(force) {
    const c = cur;
    if (!full || !live || c <= 0.18) return hide();
    const F = full;
    if (SINGLE.matches && force !== true && shown && c < 0.935) {
      odd = !odd;
      if (odd) { clearTimeout(tail); tail = setTimeout(() => paint(true), 70); return; }   // skipped: drawn after all if no pose follows
    }
    clearTimeout(tail);
    if (!shown) { shown = true; cv.style.visibility = 'visible'; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, cv.width, cv.height);
    if (c >= 0.935) { ctx.drawImage(F.out, 0, 0); return; }
    const k = dpr / MS, m = mask.getContext('2d');
    // the spreading water: one oval about the point behind the binding; its lower half and its width go by "main", its
    // upper half is lower at first (to the book's top by main) and climbs the rest, the two bays, by "upper"
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, mask.width, mask.height); m.setTransform(k, 0, 0, k, 0, -F.yA * k);
    const main = MAIN(c), upper = smooth(0.5, 0.93, c), rx = F.Rx * main, rd = F.Rd * main, ru = F.Ru1 * main + (F.Ru - F.Ru1) * upper;
    const ox = F.O.x + F.lean * smooth(0.12, 0.4, c) * (1 - smooth(0.44, 0.62, c));          // LEAN: the middle of the book as it stands now
    for (const r of RIM) { const sn = Math.sin(r[0]), ry = sn < 0 ? ru : rd, x = ox + Math.cos(r[0]) * rx * r[1], y = F.O.y + sn * ry * r[1];
      if (r[1]) { oval(m, x, y, rx * r[2], ry * r[3], 26); continue; }
      m.save(); m.beginPath(); m.rect(0, F.yA, F.W, F.O.y - F.yA + 0.5); m.clip(); oval(m, x, y, rx, ru, 26); m.restore();          // the oval's upper half
      m.save(); m.beginPath(); m.rect(0, F.O.y, F.W, F.yA + F.h - F.O.y); m.clip(); oval(m, x, y, rx, rd, 26); m.restore(); }     // and its lower half
    // the layer, seen through what the mask leaves
    ctx.imageSmoothingEnabled = true; ctx.drawImage(mask, 0, 0, mask.width, mask.height, 0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(F.out, 0, 0); ctx.globalCompositeOperation = 'source-over';
  }
  // called by the book's machine with every pose it writes (journal-book.js)
  function pose(c) {
    c = +c || 0;
    if (c <= 0.0005) live = false;                           // shut: this opening is over
    else if (!live && cur <= 0.0005) { live = !!full; ask(); }   // leaving the shut pose: with the sea only if it lies ready now (and the layout is looked at once more)
    cur = c; paint();
  }

  /* ---------- laying and re-laying (the layout only: never the pose) ---------- */
  function relay() {
    const G = measure();
    if (!G || !img) return;
    const key = JSON.stringify([G.W, G.H, G.single, G.wide, Math.round(G.yC), Math.round(G.reach)].concat([G.B.x0, G.B.x1, G.B.y0, G.B.y1].map(Math.round), G.keep.map(z => [z.x0, z.x1, z.y0, z.y1].map(Math.round)), imgKey));
    if (key === sig) return;
    sig = key; geo = G;
    const F = compose(G);
    if (full) full.out.width = 0;
    full = F;
    if (!F) return hide();
    cv.width = F.out.width; cv.height = F.out.height; cv.style.top = F.yA + 'px'; cv.style.width = F.W + 'px'; cv.style.height = F.h + 'px';
    mask = canvas(cv.width / MS, cv.height / MS);
    shown = true; hide(); paint();
  }
  let asked = 0;
  const ask = () => { if (!img) return; clearTimeout(asked); asked = setTimeout(() => requestAnimationFrame(relay), 90); };
  // the layer's file: the wide one for the two-page book, the upright one for the one-page book; fetched when the section is near
  let near = false, loading = '';
  function fetchLayer() {
    if (!near) return;
    const L = SINGLE.matches ? D.tall : D.wide, key = L.file;
    if (key === imgKey || key === loading || !(SINGLE.matches ? root.dataset.seaTall : root.dataset.seaWide)) return;
    loading = key;
    const i = new Image(); i.decoding = 'async';
    const done = () => { if (loading !== key) return; loading = ''; if (!i.naturalWidth) return; img = i; imgKey = key; sig = ''; requestAnimationFrame(relay); setTimeout(ask, 1200); };
    i.onload = () => (i.decode ? i.decode().then(done, done) : done()); i.onerror = () => { if (loading === key) loading = ''; };
    i.src = (SINGLE.matches ? root.dataset.seaTall : root.dataset.seaWide) || '';   // the address as the page gives it, whole (never put together here)
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near = true; fetchLayer(); } }, { rootMargin: '150% 0px 150% 0px' }).observe(root);
    // the section coming onto the screen: its heading has arrived (the page's own arrival moves and sizes it on the way), so the layout is read again
    new IntersectionObserver(() => { ask(); setTimeout(ask, 1100); }, { threshold: [0, 0.35, 0.7] }).observe(root);
  } else { near = true; fetchLayer(); }
  for (const n of ['resize', 'orientationchange', 'page:layout', 'pageshow']) addEventListener(n, ask, { passive: true });
  if (SINGLE.addEventListener) SINGLE.addEventListener('change', () => { fetchLayer(); ask(); });
  if (window.ResizeObserver) { const ro = new ResizeObserver(ask); for (const el of [root, book, title, filter, bar]) if (el) ro.observe(el); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ask, () => {});

  window.__journalSea = { pose, state: () => ({ c: cur, live, shown, ready: !!full, file: imgKey, geo: full ? { yA: full.yA, h: full.h, s: +full.s.toFixed(4), xL: Math.round(full.xL), xR: Math.round(full.xR), gap: Math.round(full.gap), oyT: Math.round(full.oyT), oyB: Math.round(full.oyB), yLow: Math.round(full.yLow), O: full.O, dpr: +dpr.toFixed(3) } : null, lay: geo }) };
  // the book's machine is already running (it starts shut): take its pose as it stands
  const jb = window.__journalBook;
  if (jb && jb.state) pose(jb.state().open);
})();
