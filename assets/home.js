/* ===== motion.js (review/src/js/motion.js) ===== */
/* =====================================================================================================================
   motion.js: the one motion system for the sections outside the two films. Styles: review/src/css/motion.css.
   It never looks inside .film, listens passively only, never calls preventDefault and never scrolls anything, with
   one exception at the end of the file: a page opened on a fragment (#journal, #faq, #contact ...) that has come to
   rest beside its target is sent to it (LANDING below).
   Everything is visible without it. When it runs it adds "m-on" to <html>, and only then are entrances armed.
   If anything in it fails, "m-on" comes off again and the page stands still and complete.

   MARKUP (SPEC section 4)
     data-m="mask"     a headline. At reveal time it is split into its rendered lines and each line slides up through
                       its own mask (760ms, 85ms apart); the original markup is put back when the last line lands.
     data-m="rise"     paragraphs, labels, metadata, controls: opacity and 16px upward, 560ms.
     data-m="frame"    a photograph's frame: opacity, 30px upward, a settling turn under 2 degrees, 980ms; every <img>
                       inside eases from scale 1.03 to 1.
     data-m="draw"     a rule: scaleX from the left, 900ms (data-m-from="center" or "right" moves the origin). On an SVG
                       shape, or an <svg>/<g> of shapes, the strokes draw instead (stroke-dashoffset).
     data-m="write"    an inline <svg>: the handwriting protocol below.
     data-m-group      on a container: its data-m descendants reveal once, in DOM order, 100ms apart, when the
                       container enters the screen. Without a group an element reveals when it enters itself.
     data-m-delay="150"   extra milliseconds for that element.
     data-m-manual     on a group or an element: armed, but scrolling never reveals it (and a group does not take
                       such a member along); call __motion.reveal(el) when it is time.
     .m-float[data-float] > .m-tilt > .m-breathe   (L.float in review/sections/_lib.js) entrance on the outer layer,
                       pointer tilt on the middle one (fine pointers only), slow breathing on the inner one.
   Nothing nests: a data-m inside a data-m="mask" headline or inside a data-m="write" svg is ignored.

   WHEN
     A group or a lone element comes in as soon as any part of it is above a line one tenth of the screen up from the
     bottom edge (so a very tall one never waits), once. What is on screen at load comes in at once, in order. What is
     already above the screen when first met (a jump, a page opened on an anchor) is shown without an entrance.
     Separate things that arrive in the same frame follow each other 90ms apart. In a swipe row the waiting cards
     beside the one that comes in come in with it. Under prefers-reduced-motion everything has "m-in" from the start.

   CLASSES YOU MAY READ
     html.m-on     motion is armed (never under prefers-reduced-motion)
     html.m-hold   idle motion is suspended (somebody called hold, or the phone menu is open)
     .m-in         this element has been revealed; it keeps the class for good (reveal once, never replay)
     .hw-play      a handwriting svg is being written;  .hw-done  it is finished

   HANDWRITING PROTOCOL (data-m="write", SPEC section 6)
     <svg data-m="write" viewBox="0 0 400 160" role="img" aria-label="Sorrento, Positano, Amalfi">
       <defs>
         <mask id="hw-a" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="160">
           <path class="hw-pen" pathLength="1" d="M..." fill="none" stroke="#fff" stroke-width="26"
                 stroke-linecap="round" stroke-linejoin="round" data-dur="900" data-gap="120"/>
         </mask>
       </defs>
       <path class="hw-line" pathLength="1" d="M..." fill="none" stroke="currentColor" data-dur="1400"/>
       <text mask="url(#hw-a)" style="font-family:var(--script)">Sorrento</text>
     </svg>
     - A pen is an element with class "hw-pen": the stroke path inside a <mask>, pathLength="1", travelling through
       the word in writing direction, wide enough to uncover the letters. A route line is an element with class
       "hw-line", pathLength="1", drawn in the open. (An svg with no "hw-pen" at all: every path, polyline and line
       inside its masks is taken as a pen.)
     - Without this script, or before it runs, nothing is dashed: the masks are whole and the text is complete.
     - Armed (html.m-on, the svg has class "m-arm"): pens and lines are dashed to nothing and not painted, so the
       masked text is hidden and the route is not there yet. Nothing else in the svg is touched.
     - On entry, after document.fonts.ready: the lines draw first, then the pens, each in DOM order, from
       stroke-dashoffset 1 to 0. Each lasts its data-dur (ms, default 900) and starts when the one before it ends,
       after its own data-gap (ms, default 120; the first starts at once). The svg carries "m-in" and "hw-play".
     - At the end the svg gets class "hw-done": the dashes are gone and every element inside it that carries a mask
       attribute is unmasked (mask:none), so the text is whole whatever the pen covered.
     - prefers-reduced-motion: "hw-done" at once, nothing is drawn.
     - A fallback trigger of your own must run only when window.__motion is absent. This file defines
       window.__motion synchronously, before anything in it can fail.

   API
     window.__motion.hold(reason)     suspend idle motion (breathing pauses, tilt returns to neutral). Reasons are
     window.__motion.release(reason)  kept in a set: every hold needs its release. The phone menu holds by itself.
     window.__motion.refresh(root)    arm data-m elements and floating photographs added after load (root optional).
     window.__motion.reveal(el)       reveal now: a group, one element, or everything still waiting inside el.

   LANDING (a page opened on a fragment; the last block of this file, independent of everything above)
     The browser aims at the fragment while the page is still settling. On a first visit the web fonts swap in a moment
     later and re-wrap the text above the target (the sections before the Journal come out 114px shorter on a desk,
     175px on a phone); <html> scrolls smoothly, the glide keeps its old aim, and the page comes to rest past the
     target, its heading under the fixed bar. So the page is watched until it stands still: if the target is then not
     where its fragment puts it, the page is sent there by its own scroll-behavior (a short glide; a jump under
     reduced motion), and looked at again when that has stopped. The browser goes first, and while the page moves it
     is only read: the browser's own glide is never cut. The watch ends when the page has loaded, its fonts are in and
     the target is in place (or six seconds after the load). Nothing is done after the visitor has touched the page (a
     wheel, a finger, a key, a press of the pointer); on a reload or a step through the history (the browser restores
     the place); for the films' own anchors (#top, #ways, and #destinations while film two runs: main.js lands those
     on the films' resting points); or for a target inside the overlapping sections while they are on (html.stk:
     stack.js lands those itself, on a section's holding point).
   ===================================================================================================================== */
(() => {
  'use strict';
  const W = window, D = document, html = D.documentElement;

  /* ---------- the public handle: defined first, so it is there even if the rest cannot run ---------- */
  const holds = new Set();
  const hooks = { hold: null, refresh: null, reveal: null };
  const reasonOf = r => (r === undefined || r === null || r === '' ? 'default' : String(r));
  const syncHold = () => {
    const on = holds.size > 0;
    if (html.classList.contains('m-hold') !== on) html.classList.toggle('m-hold', on);
    if (hooks.hold) hooks.hold(on);
  };
  W.__motion = {
    hold(reason) { holds.add(reasonOf(reason)); syncHold(); },
    release(reason) { holds.delete(reasonOf(reason)); syncHold(); },
    refresh(root) { if (hooks.refresh) hooks.refresh(root); },
    reveal(el) { if (hooks.reveal) hooks.reveal(el); }
  };

  /* ---------- fail open: any error takes "m-on" off, and with it every held start state ---------- */
  let dead = false, teardown = null;
  const failOpen = err => {
    if (dead) return;
    dead = true;
    hooks.hold = hooks.refresh = hooks.reveal = null;
    try { html.classList.remove('m-on'); } catch (e) { /* nothing left to try */ }
    try { if (teardown) teardown(); } catch (e) { /* the class is off: the page is complete */ }
    try { console.warn('[motion] stopped; the page is shown without motion.', err); } catch (e) { /* no console */ }
  };
  const guard = fn => function () {
    if (dead) return undefined;
    try { return fn.apply(this, arguments); } catch (e) { failOpen(e); return undefined; }
  };

  function init() {
    if (!W.IntersectionObserver || !W.matchMedia || !W.requestAnimationFrame || !W.WeakMap || !html.closest) return;   // an old browser keeps the still page

    /* timings in ms; the durations repeat what motion.css says */
    const T = {
      step: 100,                  // between the members of a group
      batch: 90, batchMax: 450,   // between separate things that enter in the same frame
      rise: 560, frame: 980, frameImg: 1100, draw: 900, stroke: 1100,
      line: 760, lineGap: 85, lineCap: 8,
      pen: 900, penGap: 120,
      fontWait: 700, writeWait: 2500,
      idle: 600                   // a small thing that sits fully on screen below the reveal line is shown after this
    };
    const KIND = { mask: 1, rise: 1, frame: 1, draw: 1, write: 1 };
    const SHAPES = 'path,line,polyline,polygon,circle,ellipse,rect';
    const PASSIVE = { passive: true };

    const RM = matchMedia('(prefers-reduced-motion: reduce)');
    const FINE = matchMedia('(hover: hover) and (pointer: fine)');
    let reduced = RM.matches, fine = FINE.matches;

    const S = new WeakMap();           // armed element -> its state
    const G = new WeakMap();           // group container -> { members, revealed, watched }
    const F = new WeakMap();           // floating photograph -> its record
    const waitingGroups = new Set();   // group containers not yet revealed
    const fullTimers = new Map();      // target -> timer of the "fully on screen" rule
    const posed = new Set();           // floating photographs that are tilted or easing

    const num = (v, d) => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? n : d; };
    const order = (a, b) => (a === b ? 0 : (a.compareDocumentPosition(b) & 4 ? -1 : 1));
    const tidy = el => { if (el.getAttribute('style') === '') el.removeAttribute('style'); };
    const fontsLoading = () => !!(D.fonts && D.fonts.ready && D.fonts.status === 'loading');
    const fontsThen = (ms, fn) => {
      let went = false;
      const go = guard(() => { if (!went) { went = true; fn(); } });
      D.fonts.ready.then(go, go);
      setTimeout(go, ms);
    };

    /* =============================== entrances =============================== */

    /* One observer decides. Its root reaches far above the screen and stops a tenth short of the bottom: a target
       "intersects" as soon as any part of it is above that line, so a very tall element never waits for a share of
       itself, and a jump past an element still reports it (it is then shown without an entrance). Sideways it reaches
       far out as well, through swipe rows too where the browser knows scrollMargin: the cards of a row come in with
       the row, not one by one under the thumb (elsewhere a card further along the row comes in when it is swiped to). */
    const FAR = '200000px';
    const ioLine = new IntersectionObserver(guard(onLine), { rootMargin: FAR + ' ' + FAR + ' -10% ' + FAR, scrollMargin: '0px ' + FAR + ' 0px ' + FAR, threshold: 0 });
    /* The second covers what the line cannot reach: a small element at the very end of the page. It asks whether the
       target is on screen whole, give or take the fraction of a pixel a page's last line can hang over the edge. */
    const ioFull = new IntersectionObserver(guard(onFull), { threshold: [0.3, 0.6, 0.9] });
    const watch = t => { ioLine.observe(t); ioFull.observe(t); };
    const unwatch = t => {
      ioLine.unobserve(t); ioFull.unobserve(t);
      const id = fullTimers.get(t);
      if (id) { clearTimeout(id); fullTimers.delete(t); }
    };

    /* a headline that is split must be put back the moment its box changes width (its lines no longer hold) */
    const ro = W.ResizeObserver ? new ResizeObserver(guard(entries => {
      for (const en of entries) {
        const s = S.get(en.target);
        if (!s || !s.split) continue;
        const w = en.contentRect.width;
        if (s.split.w < 0) s.split.w = w; else if (Math.abs(w - s.split.w) > 0.5) settle(en.target);
      }
    })) : null;

    const groupOf = g => { let r = G.get(g); if (!r) { r = { members: [], revealed: false, watched: false }; G.set(g, r); } return r; };
    const waiting = el => { const s = S.get(el); return !!s && !s.started; };

    let frames = 0;
    function arm(root) {
      const scope = root && root.nodeType === 1 ? root : D;
      const list = Array.prototype.slice.call(scope.querySelectorAll('[data-m]'));
      if (scope !== D && scope.hasAttribute('data-m')) list.unshift(scope);
      for (const el of list) {
        if (S.has(el) || el.classList.contains('m-in')) continue;
        const kind = el.getAttribute('data-m');
        if (!KIND[kind] || el.closest('.film')) continue;
        if (el.parentElement && el.parentElement.closest('[data-m="mask"],[data-m="write"]')) continue;
        const s = { kind, delay: Math.min(num(el.getAttribute('data-m-delay'), 0), 4000), started: false, done: false, timer: 0, split: null, group: null, parts: null };
        S.set(el, s);
        if (reduced) { settle(el); continue; }
        if (kind === 'write') prepWrite(el, s);
        else if (kind === 'draw' && W.SVGElement && el instanceof W.SVGElement) prepStroke(el, s);
        else if (kind === 'frame' && frames++ % 2) el.classList.add('m-alt');   // neighbours settle from opposite sides
        el.classList.add('m-arm');
        if (el.hasAttribute('data-m-manual')) continue;   // its owner calls reveal(el): no group takes it along, no observer watches it
        const g = el.closest('[data-m-group]');
        const rec = g && !g.closest('.film') ? groupOf(g) : null;
        if (rec && !rec.revealed) {
          s.group = g; rec.members.push(el);
          if (!rec.watched) { rec.watched = true; waitingGroups.add(g); if (!g.hasAttribute('data-m-manual')) watch(g); }
        } else watch(el);
      }
    }

    function prepWrite(el, s) {
      let pens = Array.prototype.slice.call(el.querySelectorAll('.hw-pen'));
      if (!pens.length) {
        pens = Array.prototype.slice.call(el.querySelectorAll('mask path,mask polyline,mask line'));
        pens.forEach(p => p.classList.add('hw-pen'));
      }
      const lines = Array.prototype.slice.call(el.querySelectorAll('.hw-line'));
      s.parts = lines.concat(pens.filter(p => lines.indexOf(p) < 0));
      for (const p of s.parts) {
        if (!p.hasAttribute('pathLength')) p.setAttribute('pathLength', '1');
        else if (num(p.getAttribute('pathLength'), 1) !== 1) p.style.setProperty('--hw-len', String(num(p.getAttribute('pathLength'), 1)));
      }
    }

    function prepStroke(el, s) {
      const shapes = el.matches(SHAPES) ? [el] : Array.prototype.slice.call(el.querySelectorAll(SHAPES));
      s.parts = [];
      for (const p of shapes) {
        let len = num(p.getAttribute('pathLength'), 0);
        if (!len) { try { len = p.getTotalLength(); } catch (e) { len = 0; } }
        if (!(len > 0) || !isFinite(len)) continue;
        p.style.setProperty('--m-len', String(Math.ceil(len * 100) / 100));
        p.classList.add('m-stroke');
        s.parts.push(p);
      }
      el.classList.add('m-svg');
    }

    function onLine(entries) {
      const now = [];
      let line = 0;
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const t = en.target;
        if (!t.isConnected) { unwatch(t); continue; }
        if (en.boundingClientRect.bottom <= 0) unitOf(t).forEach(settle);   // already above the screen: no entrance
        else { now.push(t); line = en.rootBounds ? en.rootBounds.bottom : W.innerHeight * 0.9; }
      }
      if (now.length) enter(now.concat(rowMates(now, line)));
    }
    /* A swipe row inside a clipping section: the observer never sees the cards further along it. The waiting siblings
       of what has just come in, standing at the same height but cut off sideways, come in with it (reads only) */
    function rowMates(now, line) {
      const more = [];
      for (const t of now) {
        const p = t.parentElement;
        if (!p) continue;
        for (let c = p.firstElementChild; c; c = c.nextElementSibling) {
          if (c === t || now.indexOf(c) >= 0 || more.indexOf(c) >= 0 || c.hasAttribute('data-m-manual')) continue;
          const r = G.get(c);
          if (!(r ? r.watched && !r.revealed : waiting(c) && !S.get(c).group)) continue;
          const b = c.getBoundingClientRect();
          if (b.width > 0 && b.height > 0 && b.top < line && b.bottom > 0) more.push(c);
        }
      }
      return more;
    }

    function onFull(entries) {
      for (const en of entries) {
        const t = en.target, id = fullTimers.get(t), box = en.boundingClientRect, seen = en.intersectionRect;
        if (en.isIntersecting && (en.intersectionRatio >= 0.9 || (box.height - seen.height <= 2 && box.width - seen.width <= 2))) {
          if (!id) fullTimers.set(t, setTimeout(guard(() => { fullTimers.delete(t); enter([t]); }), T.idle));
        } else if (id) { clearTimeout(id); fullTimers.delete(t); }
      }
    }

    /* text is not sent in while the page's fonts are still arriving: once, for at most T.fontWait */
    let held = null, gateOpen = false;
    function enter(targets) {
      if (reduced) return;
      if (held) { held.push.apply(held, targets); return; }
      if (!gateOpen && fontsLoading()) {
        held = targets.slice();
        fontsThen(T.fontWait, () => { const h = held; held = null; gateOpen = true; if (h && !reduced) play(h.sort(order).map(unitOf)); });
        return;
      }
      gateOpen = true;
      play(targets.sort(order).map(unitOf));
    }

    /* what a target stands for: the waiting members of a group, or the element itself */
    function unitOf(t) {
      const r = G.get(t);
      if (r && !r.revealed) {
        r.revealed = true; waitingGroups.delete(t); unwatch(t);
        const ms = r.members.filter(m => waiting(m) && m.isConnected);
        r.members = [];
        return ms;
      }
      if (!waiting(t)) return [];
      detach(t); unwatch(t);
      return [t];
    }
    function detach(el) {
      const s = S.get(el);
      if (!s || !s.group) return;
      const r = G.get(s.group);
      if (r) r.members = r.members.filter(m => m !== el);
      s.group = null;
    }

    /* units enter together: each unit staggers its own members, the units follow each other closely */
    function play(units) {
      const items = [];
      let base = 0;
      for (const u of units) {
        if (!u.length) continue;
        u.sort(order);
        for (let i = 0; i < u.length; i++) { const s = S.get(u[i]); items.push({ el: u[i], s, delay: base + i * T.step + s.delay, lines: null }); }
        base = Math.min(base + T.batch, T.batchMax);
      }
      // every headline is measured before anything is written: one layout for the whole batch
      for (const it of items) if (it.s.kind === 'mask') { try { it.lines = measure(it.el); } catch (e) { it.lines = null; } }
      for (const it of items) start(it);
    }

    function start(it) {
      const el = it.el, s = it.s, delay = it.delay;
      s.started = true;
      if (s.kind === 'write') { write(el, s, delay); return; }
      let total;
      if (s.kind === 'mask') {
        if (it.lines && split(el, s, it.lines)) total = Math.min(it.lines.length - 1, T.lineCap) * T.lineGap + T.line;
        else { el.classList.add('m-whole'); total = T.rise; }
      } else total = s.kind === 'frame' ? T.frameImg : s.kind === 'draw' ? (s.parts ? T.stroke : T.draw) : T.rise;
      if (delay) el.style.setProperty('--m-d', delay + 'ms');
      el.classList.add('m-in');
      s.timer = setTimeout(guard(() => settle(el)), delay + total + 80);
    }

    /* the end of every entrance, and the whole of it when there is to be none: final state, our traces removed */
    function settle(el) {
      const s = S.get(el);
      if (!s || s.done) return;
      s.done = s.started = true;
      if (s.timer) { clearTimeout(s.timer); s.timer = 0; }
      detach(el);
      if (s.split) unsplit(el, s);
      const c = el.classList;
      c.add('m-in');
      c.remove('m-arm', 'm-whole', 'm-svg', 'm-alt', 'hw-play');
      if (s.kind === 'write') c.add('hw-done');
      el.style.removeProperty('--m-d');
      if (s.parts) for (const p of s.parts) {
        p.classList.remove('m-stroke');
        p.style.removeProperty('--m-len'); p.style.removeProperty('--hw-at'); p.style.removeProperty('--hw-dur'); p.style.removeProperty('--hw-len');
        tidy(p);
      }
      tidy(el);
    }

    /* ---------- mask: the headline's rendered lines ---------- */
    const WORD = /[^\s\u2010-\u2014\-\/]+[\u2010-\u2014\-\/]*|[\u2010-\u2014\-\/]+/g;   // words, cut after a hyphen, a dash or a slash, where the browser may break the line
    const ATOM = /^(svg|img|picture|video|canvas|object|iframe)$/i;

    /* reads only: where each word sits. Returns the lines (arrays of tokens), or null when the headline cannot be split
       cleanly (nothing rendered, or a word the browser broke in two) and is to rise in one piece instead */
    function measure(el) {
      const tokens = [], range = D.createRange();
      let space = false, owner = el, clean = true;
      const push = (t, box) => { t.mid = (box.top + box.bottom) / 2; t.h = box.bottom - box.top; t.space = space; t.owner = owner; space = false; tokens.push(t); };
      const walk = node => {
        for (let n = node.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3) {
            const text = n.nodeValue;
            let m, last = 0;
            WORD.lastIndex = 0;
            while ((m = WORD.exec(text))) {
              if (m.index > last) { space = true; owner = node; }
              last = WORD.lastIndex;
              range.setStart(n, m.index); range.setEnd(n, last);
              const rs = range.getClientRects();
              if (!rs.length) continue;
              const a = rs[0], b = rs[rs.length - 1];
              if (a.height <= 0) continue;
              if (Math.abs((b.top + b.bottom) - (a.top + a.bottom)) > a.height) clean = false;
              push({ parent: node, text: m[0], atom: null }, a);
            }
            if (last < text.length) { space = true; owner = node; }
          } else if (n.nodeType === 1) {
            if (n.tagName === 'BR') { space = false; continue; }
            const cs = getComputedStyle(n);
            if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue;   // kept for readers, not part of the lines
            if (ATOM.test(n.tagName)) { const b = n.getBoundingClientRect(); if (b.height > 0) push({ parent: node, text: '', atom: n }, b); }
            else walk(n);
          }
        }
      };
      walk(el);
      if (!clean || !tokens.length) return null;
      const lines = [];
      let cur = null;
      for (const t of tokens) {
        if (!cur || Math.abs(t.mid - cur.mid) > Math.min(t.h, cur.h) * 0.45) { cur = { mid: t.mid, h: t.h, tokens: [] }; lines.push(cur); t.space = false; }
        cur.tokens.push(t);
      }
      return lines.map(l => l.tokens);
    }

    /* writes only. The original nodes stay in the headline, moved into a visually hidden span, so the text remains one
       string for assistive technology; the lines shown are copies marked aria-hidden */
    function split(el, s, lines) {
      const sr = D.createElement('span'), box = D.createElement('span');
      sr.className = 'm-sr';
      box.className = 'm-split';
      box.setAttribute('aria-hidden', 'true');
      lines.forEach((tokens, i) => {
        const line = D.createElement('span'), inner = D.createElement('span');
        line.className = 'm-line';
        inner.className = 'm-line-in';
        if (i) inner.style.setProperty('--m-i', String(Math.min(i, T.lineCap)));
        const copies = new Map([[el, inner]]);
        const copyOf = o => {
          let c = copies.get(o);
          if (c) return c;
          c = o.cloneNode(false);
          c.removeAttribute('id'); c.removeAttribute('data-m'); c.removeAttribute('data-m-group');
          copyOf(o.parentNode).appendChild(c);
          copies.set(o, c);
          return c;
        };
        for (const t of tokens) {
          if (t.space) copyOf(t.owner).appendChild(D.createTextNode(' '));
          if (t.atom) { const c = t.atom.cloneNode(true); c.removeAttribute('id'); copyOf(t.parent).appendChild(c); }
          else copyOf(t.parent).appendChild(D.createTextNode(t.text));
        }
        line.appendChild(inner);
        box.appendChild(line);
      });
      while (el.firstChild) sr.appendChild(el.firstChild);
      el.appendChild(sr);
      el.appendChild(box);
      s.split = { sr, box, w: -1 };
      if (ro) ro.observe(el);
      return true;
    }

    function unsplit(el, s) {
      const sp = s.split;
      s.split = null;
      if (ro) ro.unobserve(el);
      if (sp.box.parentNode) sp.box.parentNode.removeChild(sp.box);
      if (sp.sr.parentNode !== el) return;   // somebody rewrote the headline meanwhile: theirs stands
      const back = D.createDocumentFragment();
      while (sp.sr.firstChild) back.appendChild(sp.sr.firstChild);
      el.replaceChild(back, sp.sr);
    }

    /* ---------- write: the handwriting (protocol at the top of this file) ---------- */
    function write(el, s, delay) {
      el.classList.add('m-in');
      const run = () => {
        if (s.done) return;
        let at = delay;
        (s.parts || []).forEach((p, i) => {
          if (i) at += num(p.getAttribute('data-gap'), T.penGap);
          const dur = Math.max(1, num(p.getAttribute('data-dur'), T.pen));
          p.style.setProperty('--hw-at', at + 'ms');
          p.style.setProperty('--hw-dur', dur + 'ms');
          at += dur;
        });
        el.classList.add('hw-play');
        s.timer = setTimeout(guard(() => settle(el)), at + 80);
      };
      if (fontsLoading()) fontsThen(T.writeWait, run); else run();
    }

    /* =============================== floating photographs =============================== */
    const MAX_TURN = 2.5, MAX_SHIFT = 5;   // degrees, px: the most a pointer can ask for
    const TAU_IN = 150, TAU_OUT = 380;     // ms: following the pointer, and the softer way back
    const BREATH = [10, 11.4, 9.2, 10.6];  // seconds: neighbours never breathe in step
    let floats = 0, raf = 0, lastT = 0;

    /* breathing only runs while its photograph is on (or about to be on) screen */
    const ioLive = new IntersectionObserver(guard(entries => {
      for (const en of entries) {
        const el = en.target;
        if (!el.isConnected) { ioLive.unobserve(el); el.classList.remove('m-live'); continue; }
        el.classList.toggle('m-live', en.isIntersecting);
      }
    }), { rootMargin: '10% 0px 10% 0px', threshold: 0 });

    const childOf = (el, cls) => { for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.classList.contains(cls)) return c; return null; };
    const tiltOn = () => fine && !reduced && !holds.size && D.visibilityState !== 'hidden';

    const onPoint = guard(function (e) {
      if (e.pointerType === 'touch' || !tiltOn()) return;
      const r = F.get(this);
      if (!r) return;
      r.px = e.clientX; r.py = e.clientY; r.over = true; r.dirty = true;
      kick(r);
    });
    const onLeave = guard(function () {
      const r = F.get(this);
      if (!r || !r.over) return;
      r.over = false; r.tx = r.ty = 0;
      kick(r);
    });
    function listen(el, on) {
      const f = on ? 'addEventListener' : 'removeEventListener';
      el[f]('pointerenter', onPoint, PASSIVE); el[f]('pointermove', onPoint, PASSIVE);
      el[f]('pointerleave', onLeave, PASSIVE); el[f]('pointercancel', onLeave, PASSIVE);
    }

    function armFloats(root) {
      const scope = root && root.nodeType === 1 ? root : D;
      const list = Array.prototype.slice.call(scope.querySelectorAll('.m-float[data-float]'));
      if (scope !== D && scope.matches('.m-float[data-float]')) list.unshift(scope);
      for (const el of list) {
        if (F.has(el) || el.closest('.film')) continue;
        const tilt = childOf(el, 'm-tilt'), breathe = tilt ? childOf(tilt, 'm-breathe') : null;
        F.set(el, { el, tilt, x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, over: false, dirty: false, moving: false, rect: null });
        if (breathe) {
          const n = floats++;
          breathe.style.setProperty('--m-bd', BREATH[n % BREATH.length] + 's');
          breathe.style.setProperty('--m-ph', (-(n * 3.7 % 10)).toFixed(1) + 's');
          ioLive.observe(el);
        }
        if (tilt && fine) listen(el, true);
      }
    }

    function kick(r) {
      r.moving = true;
      if (!posed.has(r)) posed.add(r);
      r.tilt.classList.add('m-tilting');
      if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); }
    }
    function pose(r) {
      if (!r.moving) r.tilt.classList.remove('m-tilting');
      if (!r.moving && r.x === 0 && r.y === 0) { r.tilt.style.transform = ''; tidy(r.tilt); posed.delete(r); return; }
      r.tilt.style.transform = 'translate3d(' + (r.x * MAX_SHIFT).toFixed(2) + 'px,' + (r.y * MAX_SHIFT).toFixed(2) + 'px,0) rotateX(' + (-r.y * MAX_TURN).toFixed(3) + 'deg) rotateY(' + (r.x * MAX_TURN).toFixed(3) + 'deg)';
    }
    /* the one loop: it runs only while a photograph is easing */
    const tick = guard(now => {
      raf = 0;
      const dt = lastT ? Math.min(48, Math.max(1, now - lastT)) : 16.7;
      lastT = now;
      for (const r of posed) if (r.dirty) { r.dirty = false; r.rect = r.el.getBoundingClientRect(); }   // every read of the frame, before any write
      let busy = false;
      for (const r of Array.from(posed)) {
        if (!r.moving) continue;
        if (r.over && r.rect && r.rect.width > 0 && r.rect.height > 0) {
          let nx = (r.px - r.rect.left) / r.rect.width * 2 - 1, ny = (r.py - r.rect.top) / r.rect.height * 2 - 1;
          const m = Math.sqrt(nx * nx + ny * ny);
          if (m > 1) { nx /= m; ny /= m; }
          r.tx = nx; r.ty = ny;
        }
        const k = 1 - Math.exp(-dt / (r.over ? TAU_IN : TAU_OUT));
        r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k;
        if (Math.abs(r.tx - r.x) < 0.003 && Math.abs(r.ty - r.y) < 0.003) { r.x = r.tx; r.y = r.ty; r.moving = false; }
        pose(r);
        if (r.moving) busy = true;
      }
      if (busy) raf = requestAnimationFrame(tick); else lastT = 0;
    });
    function neutral(snap) {
      for (const r of Array.from(posed)) {
        r.over = false; r.tx = r.ty = 0;
        if (snap) { r.x = r.y = 0; r.moving = false; pose(r); } else kick(r);
      }
    }

    /* =============================== the page's states =============================== */
    hooks.hold = guard(on => { if (on) neutral(false); });

    function setReduced(on) {
      reduced = on;
      if (on) {
        html.classList.remove('m-on');
        held = null;
        ioLine.disconnect(); ioFull.disconnect();
        fullTimers.forEach(id => clearTimeout(id)); fullTimers.clear();
        waitingGroups.forEach(g => { const r = G.get(g); if (r) { r.revealed = true; r.members = []; } });
        waitingGroups.clear();
        D.querySelectorAll('.m-arm').forEach(settle);   // final states at once: split headlines restored, handwriting complete
        neutral(true);
      } else html.classList.add('m-on');                // idle motion returns; what was shown stays shown
    }
    const onMQ = (mq, fn) => { if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn); };
    onMQ(RM, guard(e => { if (e.matches !== reduced) setReduced(e.matches); }));
    onMQ(FINE, guard(e => {
      fine = e.matches;
      D.querySelectorAll('.m-float[data-float]').forEach(el => { const r = F.get(el); if (r && r.tilt) listen(el, fine); });
      if (!fine) neutral(true);
    }));

    const onVisibility = guard(() => {
      const off = D.visibilityState === 'hidden';
      html.classList.toggle('m-hidden', off);
      if (off) neutral(true);
    });
    D.addEventListener('visibilitychange', onVisibility, PASSIVE);
    onVisibility();

    /* the phone menu holds idle motion for as long as it is open */
    const menu = D.querySelector('.mobile-menu');
    let menuWatch = null;
    if (menu && W.MutationObserver) {
      const sync = guard(() => { if (menu.classList.contains('open')) W.__motion.hold('menu'); else W.__motion.release('menu'); });
      menuWatch = new MutationObserver(sync);
      menuWatch.observe(menu, { attributes: true, attributeFilter: ['class'] });
      sync();
    }

    hooks.refresh = guard(root => {
      // what has left the page meanwhile is let go of
      waitingGroups.forEach(g => { if (!g.isConnected) { unwatch(g); waitingGroups.delete(g); } });
      posed.forEach(r => { if (!r.el.isConnected) { ioLive.unobserve(r.el); posed.delete(r); } });
      arm(root); armFloats(root);
    });
    hooks.reveal = guard(el => {
      if (!el || el.nodeType !== 1 || el.closest('.film')) return;
      arm(el); armFloats(el);
      if (reduced) return;
      const r = G.get(el);
      if ((r && !r.revealed) || waiting(el)) { play([unitOf(el)]); return; }
      const inside = Array.prototype.filter.call(el.querySelectorAll('.m-arm'), waiting);
      inside.forEach(m => { detach(m); unwatch(m); });
      if (inside.length) play([inside]);
    });

    teardown = () => {
      ioLine.disconnect(); ioFull.disconnect(); ioLive.disconnect();
      if (ro) ro.disconnect();
      if (menuWatch) menuWatch.disconnect();
      fullTimers.forEach(id => clearTimeout(id)); fullTimers.clear();
      if (raf) cancelAnimationFrame(raf);
      D.querySelectorAll('.m-arm').forEach(el => { try { settle(el); } catch (e) { el.classList.remove('m-arm'); } });
      posed.forEach(r => { try { r.tilt.style.transform = ''; r.tilt.classList.remove('m-tilting'); } catch (e) { /* gone */ } });
      posed.clear();
      D.querySelectorAll('.m-float.m-live').forEach(el => el.classList.remove('m-live'));
    };

    /* ---------- go ---------- */
    if (!reduced) html.classList.add('m-on');
    arm(D);
    armFloats(D);
  }

  try { init(); } catch (e) { failOpen(e); }

  /* =============================== landing: a page opened on a fragment =============================== */
  /* (described at the top of this file under LANDING). It needs nothing of the motion system and runs where that does
     not: an old browser, reduced motion. Whatever goes wrong in it, the page stays where the browser put it. */
  const PASSIVE_CAPTURE = { passive: true, capture: true }, PASSIVE_ONCE = { passive: true, once: true };
  function landing() {
    const hash = location.hash;
    if (hash.length < 2 || !W.requestAnimationFrame || !W.performance || !W.getComputedStyle || !html.closest) return;
    let arrival = '';
    try {
      const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
      arrival = nav ? nav.type : (performance.navigation && performance.navigation.type === 0 ? 'navigate' : '');
    } catch (e) { /* an arrival of unknown kind is left alone */ }
    if (arrival !== 'navigate') return;   // a reload, a step through the history: the browser puts the page back where it was
    let id = '';
    try { id = decodeURIComponent(hash.slice(1)); } catch (e) { return; }   // a mangled address names nothing

    /* where the fragment puts the page: the target's top, less its scroll-margin, at the top of the screen, as far as
       the page can go. null: not this block's business */
    const aim = () => {
      const t = D.getElementById(id);
      if (!t || !t.getClientRects().length || t.closest('.film')) return null;
      const before = t.previousElementSibling;   // the section a running film hands over to: its anchor is that film's last resting point
      if (before && before.classList.contains('film') && !before.classList.contains('still') && !html.classList.contains('static-hero')) return null;
      if (html.classList.contains('stk') && t.closest('main > section')) return null;
      for (let el = t; el && el !== html; el = el.parentElement) { const p = getComputedStyle(el).position; if (p === 'fixed' || p === 'sticky') return null; }   // it does not simply move with the page
      const page = D.scrollingElement || html;
      const top = t.getBoundingClientRect().top + W.scrollY - (parseFloat(getComputedStyle(t).scrollMarginTop) || 0);
      return Math.max(0, Math.min(page.scrollHeight - page.clientHeight, top));
    };
    if (aim() === null) return;

    const REST = 140;                // ms without a move, over at least three frames: the page stands still
    const UNMOVED = 1000;            // ms on screen after the load: a browser that has not moved by then is not going to
    const AFTER_LOAD = 6000, AT_MOST = 30000;   // ms on screen: how long the watch goes on at the longest
    const MOVES = 8;                 // more than any page needs: each face of the web fonts may re-wrap the text once
    const GESTURES = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    let touched = false, loaded = D.readyState === 'complete', seen = 0, seenAtLoad = 0, prev = 0;
    let lastY = NaN, moved = 0, frames = 0, moves = 0, lastAim = NaN, again = 0;
    let begun = false;               // the browser has made its own move to the fragment (or had made it before the first frame here)
    const own = () => { touched = true; };
    const onLoad = () => { loaded = true; seenAtLoad = seen; };
    const stop = () => { for (const n of GESTURES) W.removeEventListener(n, own, PASSIVE_CAPTURE); };
    for (const n of GESTURES) W.addEventListener(n, own, PASSIVE_CAPTURE);
    if (!loaded) W.addEventListener('load', onLoad, PASSIVE_ONCE);
    // 'auto' is the page's own scroll-behavior: a glide, or a jump under reduced motion
    const go = (y, jump) => { try { W.scrollTo({ left: W.scrollX, top: y, behavior: jump ? 'instant' : 'auto' }); } catch (e) { W.scrollTo(W.scrollX, y); } };

    const frame = now => {
      try {
        if (prev) seen += Math.min(100, now - prev);   // time on screen: a hidden tab runs no frames, and none is counted for it
        prev = now;
        if (touched || location.hash !== hash || seen > AT_MOST || (loaded && seen - seenAtLoad > AFTER_LOAD)) { stop(); return; }
        const y = W.scrollY;
        if (y !== lastY) { if (y > 0 || lastY === lastY) begun = true; lastY = y; moved = now; frames = 0; }
        // the browser goes first: nothing is judged before its own move has been seen, or the page has loaded and still not moved
        else if (++frames >= 3 && now - moved >= REST && (begun || (loaded && seen - seenAtLoad >= UNMOVED))) {
          const want = aim();
          if (want === null) { stop(); return; }
          if (Math.abs(y - want) > 1) {
            const to = Math.round(want);
            again = to === lastAim ? again + 1 : 0;   // the same place as the last time: the page did not get there
            if (again > 2 || ++moves > MOVES) { stop(); return; }   // something else holds the page: it is left alone
            lastAim = to;
            go(to, again === 2);                      // by the page's own scroll-behavior; the third time for one place, at once
          } else if (loaded && !(D.fonts && D.fonts.status === 'loading')) { stop(); return; }   // in place, and nothing more is on its way
          moved = now; frames = 0;                 // look again after another rest
        }
        W.requestAnimationFrame(frame);
      } catch (e) { stop(); }
    };
    W.requestAnimationFrame(frame);
  }
  try { landing(); } catch (e) { /* the page stays where the browser put it */ }
})();
;
/* ===== atlas.js (review/src/js/atlas.js) ===== */
/* The Italian Atlas (#destinations): one activeDestinationId drives the pins, the selected name, the compass needle, the
   photograph, the words, the cards, the counter and the selector. Every control calls select(id).
   The transition: the incoming destination's card grows from its measured rectangle until it fills the photo stage. A
   stage-sized pane is translated and scaled to the rectangle of the moment, and the picture inside it is counter-scaled so
   that it is an exact "cover" fit at every frame (never stretched); the corner radius is compensated the same way.
   Two panes take turns: the one that flew in stays as the resting photograph, the other waits for the next flight.
   Pictures: a flight never starts without a decoded picture. What is in hand flies at once (the stage's own file, or the
   smaller one the card already shows; the stage's file then takes its place at rest with a short cross-fade). The rail
   (pins, name, needle, selector) answers every request at once; only the stage waits its turn.
   Markup: review/sections/atlas.js. Look: review/src/css/atlas.css. Data: review/data/destinations.json. */
(() => {
  'use strict';
  const root = document.getElementById('destinations');
  if (!root || !root.classList.contains('atlas')) return;
  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => Array.from(el.querySelectorAll(s));
  let DATA;
  try { DATA = JSON.parse($('#atlas-data').textContent); } catch (e) { return; }
  const ORDER = DATA.order, ITEMS = DATA.items, N = ORDER.length;

  const stage = $('.atlas-stage'), block = $('.atlas-block'), rail = $('.atlas-rail'), mapfit = $('.atlas-mapfit'), map = $('.atlas-map'), tip = $('.atlas-tip');
  const compass = $('.atlas-compass'), needle = $('.atlas-needle'), selName = $('.atlas-sel-name');
  const copy = $('.atlas-copy'), regionEl = $('.atlas-region'), titleEl = $('.atlas-title'), excerptEl = $('.atlas-excerpt'), cta = $('.atlas-cta');
  const deck = $('.atlas-deck'), row = $('.atlas-row'), track = $('.atlas-track'), fill = $('.atlas-progress-fill'), countNow = $('.atlas-count-now');
  const detail = $('.atlas-detail'), sheet = $('.atlas-detail-in'), live = $('.atlas-live');
  const pins = new Map($$('.atlas-pin').map(p => [p.dataset.id, p]));
  const names = new Map($$('.atlas-name').map(b => [b.dataset.id, b]));
  const cards = new Map($$('.atlas-card').map(c => [c.dataset.id, c]));
  const arts = new Map($$('.atlas-art').map(a => [a.dataset.id, a]));
  const panes = $$('.atlas-pane').map(el => ({ el, img: $('.atlas-pane-img', el), shade: $('.atlas-pane-shade', el), src: '', file: null, id: null }));
  if (!stage || !map || !needle || !copy || !track || !sheet || panes.length < 2 || cards.size !== N || pins.size !== N) return;

  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const WIDE = matchMedia('(min-width: 1024px)');
  const PHONE = matchMedia('(max-width: 699.98px)');
  const mod = (n, m) => ((n % m) + m) % m;
  const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const two = n => (n < 10 ? '0' : '') + n;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // the same curves as the stylesheet's tokens
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) { const d = (3 * ax * t + 2 * bx) * t + cx; if (Math.abs(d) < 1e-6) break; t -= (((ax * t + bx) * t + cx) * t - x) / d; }
      t = clamp01(t);
      return ((ay * t + by) * t + cy) * t;
    };
  }
  const IO = bezier(.65, 0, .35, 1), OUT = bezier(.16, 1, .3, 1), SOFT = bezier(.22, .61, .36, 1);
  // where a rising curve reaches y
  const when = (f, y) => { let a = 0, b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (f(m) < y) a = m; else b = m; } return (a + b) / 2; };

  // The flight, in milliseconds: the picture's expansion (the title's last line lands some 300ms later, about a second in
  // all); the short slide that brings a card into the row first; how long the stage waits for a picture before it says so
  // with its hairline; how long before it gives the words alone and lets the picture follow
  const T_FLY = 720, T_PRE = 200, T_CUE = 120, T_GIVEUP = 10000;

  // active: the destination the stage shows, or is flying to. asked: the latest request, which the rail shows at once
  let active = ORDER.includes(root.dataset.default) ? root.dataset.default : ORDER[0], asked = active, last = null;
  let busy = false, pending = null, rest = 0, angle = 0, open = false, armed = false, mode = '', dirty = false, closeTimer = 0;
  const at = id => ORDER.indexOf(id);
  const rowOf = id => { const i = at(id), out = []; for (let k = 1; k < N; k++) out.push(ORDER[(i + k) % N]); return out; };   // the cards, in order, after the active one

  /* ---------- pictures ---------- */
  const portrait = () => PHONE.matches;                       // phones show the upright pictures, in the stage and in the cards
  const dpr = () => Math.min(window.devicePixelRatio || 1, 3);
  const pick = (list, cssW) => list.find(f => f.w >= cssW * dpr() * (portrait() ? .76 : .9)) || list[list.length - 1];
  const pics = id => (portrait() ? ITEMS[id].port : ITEMS[id].land);
  const focal = (id, what) => (portrait() ? ITEMS[id].focal.phone : ITEMS[id].focal[what]);
  const pos = f => f[0] + '% ' + f[1] + '%';
  // the box of a whole picture that covers a w x h window, held the way object-position holds it
  const cover = (iw, ih, w, h, f) => { const s = Math.max(w / iw, h / ih), bw = iw * s, bh = ih * s; return { x: (w - bw) * f[0] / 100, y: (h - bh) * f[1] / 100, w: bw, h: bh }; };
  function stageFile(id) { const l = pics(id), a = l[0].w / l[0].h, r = stage.getBoundingClientRect(); return pick(l, Math.max(r.width, r.height * a)); }
  function cardFile(id, m) { const l = pics(id), a = l[0].w / l[0].h; return pick(l, Math.max(m.cw, m.ch * a)); }
  const nearest = w => (a, b) => Math.abs(a.w - w) - Math.abs(b.w - w);

  // Every file is fetched and decoded off the page first, once. pool: what is in hand and can be painted at once (the
  // Image is kept, so the browser keeps it too). jobs: what is on its way. lost: what failed. A fetch that is only a
  // warm-up is taken off the line when a picture somebody asked for needs the line.
  const pool = new Map(), jobs = new Map(), lost = new Set();
  function fetchPic(f, warm) {                                // resolves true (in hand), false (failed) or null (taken off the line)
    if (pool.has(f.src)) return Promise.resolve(true);
    if (lost.has(f.src)) return Promise.resolve(false);
    let j = jobs.get(f.src);
    if (j) { if (!warm) j.warm = false; return j.p; }
    const im = new Image();
    j = { warm: !!warm, end: null, p: null };
    j.p = new Promise(res => {
      j.end = ok => {
        if (jobs.get(f.src) !== j) return;
        jobs.delete(f.src);
        im.onload = im.onerror = null;
        if (ok) pool.set(f.src, im); else if (ok === false) lost.add(f.src); else im.removeAttribute('src');
        res(ok);
      };
    });
    im.onload = () => { if (im.decode) im.decode().then(() => j.end(true), () => j.end(im.naturalWidth > 0)); else j.end(true); };
    im.onerror = () => j.end(false);
    jobs.set(f.src, j);
    im.decoding = 'async';
    im.src = f.src;
    return j.p;
  }
  // the first of these files to arrive: the first n are asked for together, the others only stand in for one that failed
  // (one that was taken off the line was not wanted any more: the search ends there, with nothing)
  function firstPic(list, n) {
    return new Promise(res => {
      let i = 0, out = 0, done = false;
      const next = () => {
        if (done) return;
        if (i >= list.length) { if (!out) { done = true; res(null); } return; }
        const f = list[i++];
        out++;
        fetchPic(f).then(ok => { out--; if (done) return; if (ok) { done = true; res(f); } else if (ok === null) { done = true; res(null); } else next(); });
      };
      for (let k = 0; k < Math.max(1, n) && i < list.length; k++) next();
      if (!list.length) res(null);
    });
  }
  // the largest of a destination's files that is in hand: the stage's own if it is there, else what its card shows
  function inHand(id) {
    const want = stageFile(id);
    if (pool.has(want.src)) return want;
    let best = null;
    pics(id).forEach(f => { if (pool.has(f.src) && (!best || f.w > best.w)) best = f; });
    return best;
  }
  // Warm-ups step aside for a picture that was asked for; and when the stage has to wait for that picture, so does
  // everything else on its way (the row's cards ask again at the next layout). Never that destination's own files.
  function clearLine(id, all) { jobs.forEach((j, src) => { if ((all || j.warm) && !pics(id).some(f => f.src === src)) j.end(null); }); }
  // what stays in hand: what the cards and the panes show, and the stage's files of the active destination, the next
  // two and the one just left
  function tidy() {
    const keep = new Set(), i = at(active);
    cards.forEach(c => { const s = $('.atlas-card-img', c)._ok; if (s) keep.add(s); });
    panes.forEach(p => { if (p.src) keep.add(p.src); });
    [active, ORDER[(i + 1) % N], ORDER[(i + 2) % N], last].forEach(id => { if (id) keep.add(stageFile(id).src); });
    pool.forEach((im, src) => { if (!keep.has(src)) pool.delete(src); });
  }
  // the next two are kept warm; nothing else is fetched ahead, and nothing at all while the stage is busy
  function warmUp() {
    if (!armed || busy) return;
    const i = at(active);
    [ORDER[(i + 1) % N], ORDER[(i + 2) % N]].forEach(id => { fetchPic(stageFile(id), true); });
  }

  // a pane takes one of a destination's files; resolves true once it can be painted
  function paneSet(p, id, f) {
    p.id = id; p.file = f;
    p.el.classList.remove('is-blank');
    p.img.style.objectPosition = pos(focal(id, 'stage'));
    p.img.alt = ITEMS[id].alt;
    if (p.src !== f.src) { p.src = f.src; p.img.src = f.src; }
    const d = p.img.decode ? p.img.decode() : new Promise((res, rej) => { if (p.img.complete) (p.img.naturalWidth ? res : rej)(); else { p.img.onload = res; p.img.onerror = rej; } });
    return d.then(() => true, () => p.img.complete && p.img.naturalWidth > 0 && p.src === f.src);
  }
  // none of a destination's files could be had: a clean navy pane, with no broken-picture mark and no stray alt text
  function paneBlank(p, id) {
    p.id = id; p.file = null; p.src = '';
    p.img.removeAttribute('src'); p.img.alt = '';
    p.el.classList.add('is-blank');
  }
  const noTops = p => $$('.atlas-pane-top', p.el).forEach(t => t.remove());
  const paneClear = p => { noTops(p); p.el.classList.remove('is-blank'); p.img.removeAttribute('src'); p.img.alt = ''; p.src = ''; p.id = null; p.file = null; };

  // the stage's quiet sign that a picture is on its way (a light veil on the photograph that is about to be left, a brass
  // light along the stage's top edge), after a short grace
  let cueTimer = 0;
  function cue(on) {
    clearTimeout(cueTimer);
    if (on) cueTimer = setTimeout(() => { stage.classList.add('is-waiting'); stage.setAttribute('aria-busy', 'true'); }, T_CUE);
    else { stage.classList.remove('is-waiting'); stage.removeAttribute('aria-busy'); }
  }
  // a newer request wakes the wait for a picture
  const TURN = {};
  let turn = null;
  const turned = () => new Promise(res => { turn = () => { turn = null; res(TURN); }; });

  // The picture for a flight to id. What is in hand flies at once. If nothing is, the card's smaller file is asked for,
  // alone on the line so that it comes as soon as it can, and flies when it arrives; nothing moves in the stage
  // meanwhile, and the stage says so. The stage's own file follows from the moment something flies.
  // Resolves 'fly', 'plain' (no file can be had, or none came in time: the words change on a clean navy stage and the
  // picture follows if it arrives) or 'turn' (a newer request)
  async function picture(pane, id) {
    const l = pics(id);
    l.forEach(f => lost.delete(f.src));                       // asked for again: a file that failed before gets another try
    clearLine(id);
    for (let n = 0; n <= l.length; n++) {
      let f = inHand(id);
      if (!f) {
        const want = stageFile(id), small = cardFile(id, metrics());
        const tries = small === want ? [want] : [small, want];   // if the small one fails, the stage's; then the other sizes
        l.slice().sort(nearest(want.w)).forEach(x => { if (!tries.includes(x)) tries.push(x); });
        clearLine(id, true);
        cue(true);
        const got = await Promise.race([firstPic(tries, 1), turned(), wait(T_GIVEUP).then(() => null)]);
        turn = null;
        if (got === TURN) { tries.forEach(t => { const j = jobs.get(t.src); if (j) j.warm = true; }); return 'turn'; }   // what is still on its way for this one may step aside now
        f = got;
      }
      if (!f) break;
      fetchPic(stageFile(id), true);                          // the stage's own file is on its way from here on, whatever flies
      if (await paneSet(pane, id, f)) return 'fly';
      pool.delete(f.src); lost.add(f.src);                    // it could not be painted after all: the next best
      if (pending !== null && pending !== id) return 'turn';
    }
    paneBlank(pane, id);
    return 'plain';
  }

  // At rest. The photograph that flew in may be the card's smaller file; after a resize the stage may want another one;
  // on a line that gave nothing in time the pane is still bare. The stage's own file takes its place with a short
  // cross-fade once it is in hand. Then the next two are warmed.
  let job = 0;
  function settle() {
    if (busy || !armed) return;                               // nothing is fetched before the Atlas comes near the screen
    const p = panes[rest], id = active, my = ++job, l = pics(id), want = stageFile(id);
    const has = p.id === id && p.file && l.includes(p.file);
    const after = () => { tidy(); warmUp(); };
    if (has && p.file.w >= want.w) { after(); return; }
    const alive = () => my === job && !busy && active === id && panes[rest] === p;
    const now = has ? null : inHand(id);                      // a bare pane takes what is in hand first, then is looked at again
    const tries = now ? [now] : (has ? l.filter(f => f.w > p.file.w) : l.slice()).sort(nearest(want.w));
    clearLine(id);
    firstPic(tries, 1).then(f => {
      if (!alive()) return;
      if (!f) { after(); return; }
      const top = document.createElement('img');
      top.className = 'atlas-pane-img atlas-pane-top'; top.alt = ''; top.decoding = 'async';
      top.style.objectPosition = pos(focal(id, 'stage'));
      top.src = f.src;
      const show = () => {
        if (!alive()) return;
        noTops(p);
        p.el.insertBefore(top, p.shade);
        void top.offsetWidth;
        top.classList.add('is-in');
        setTimeout(() => {
          if (!alive()) return;                               // a flight has begun over it: land() clears the pane it leaves
          paneSet(p, id, f).then(() => { if (p.src === f.src) top.remove(); if (alive()) settle(); });
        }, RM.matches ? 0 : 360);
      };
      if (top.decode) top.decode().then(show, show); else show();
    });
  }

  function cardPic(id, m) {
    const img = $('.atlas-card-img', cards.get(id)), l = pics(id), f = cardFile(id, m);
    img.style.objectPosition = pos(focal(id, 'card'));
    if (img._at === f.src) return;
    img._at = f.src;
    // its own size first, then the other sizes of the same photograph; what it shows stays until the new one is in hand
    const tries = [f].concat(l.filter(x => x !== f).sort(nearest(f.w)));
    const attempt = k => {
      const t = tries[k];
      if (!t) return;                                         // none could be had: the card keeps its navy ground and its words
      fetchPic(t).then(ok => {
        if (img._at !== f.src) return;
        if (ok === null) { img._at = ''; return; }            // taken off the line: asked for again at the next layout
        if (!ok) { attempt(k + 1); return; }
        cardShow(img, t, false);
      });
    };
    attempt(0);
  }
  // a card's picture element takes a file that is in hand (now: without the fade a card's picture arrives with)
  function cardShow(img, f, now) {
    img._ok = f.src;
    if (now) img.style.transition = 'none';
    img.src = f.src;
    const on = () => { if (img._ok === f.src && img.naturalWidth > 0) img.classList.add('is-in'); if (now) { void img.offsetWidth; img.style.transition = ''; } };
    if (now && img.complete && img.naturalWidth > 0) on();
    else if (img.decode) img.decode().then(on, on); else on();
  }

  /* ---------- the row of cards ---------- */
  // The section may stand under a transform of the page's own (the overlapping section transition lets it recede while
  // the next section covers it): rectangles read from the screen are then smaller than the layout they are used for.
  // The stage's rectangle beside its laid-out size gives the two factors that bring them back (1 and 1 at rest).
  function scale() {
    const r = stage.getBoundingClientRect(), cs = getComputedStyle(stage);
    const w = parseFloat(cs.width) || r.width, h = parseFloat(cs.height) || r.height;
    let kx = w > 0 ? r.width / w : 1, ky = h > 0 ? r.height / h : 1;
    if (!(kx > 0) || Math.abs(kx - 1) < 1e-3) kx = 1;
    if (!(ky > 0) || Math.abs(ky - 1) < 1e-3) ky = 1;
    return { r, w: kx === 1 ? r.width : w, h: ky === 1 ? r.height : h, kx, ky };
  }
  // the row's measures, in layout pixels (the laid-out sizes themselves, fractions kept: three cards must add up to the
  // row; the rectangles on the screen only where a browser does not give those)
  function metrics() {
    const any = Array.from(cards.values()).find(c => !c.hidden), as = any ? getComputedStyle(any) : null;
    const rs = getComputedStyle(row), pad = parseFloat(rs.paddingLeft) || 0;
    let cw = as ? parseFloat(as.width) : 0, ch = as ? parseFloat(as.height) : 0, rw = parseFloat(rs.width);
    if (!(cw > 0 && ch > 0 && rw > 0)) {
      const k = scale(), ar = any ? any.getBoundingClientRect() : { width: 0, height: 0 };
      cw = ar.width / k.kx; ch = ar.height / k.ky; rw = row.getBoundingClientRect().width / k.kx;
    } else if (rs.boxSizing !== 'border-box') rw += 2 * pad;
    let gap = parseFloat(getComputedStyle(track).columnGap);
    if (!(gap >= 0)) gap = 12;
    return { cw, ch, gap, step: cw + gap, pad, view: rw - 2 * pad, scroller: rs.overflowX !== 'visible' };
  }
  // is a card at x (in the track's own coordinates) to be seen? a scrolling row shows whatever reaches its window; the wide
  // screen's row shows only whole cards in its slots
  const shows = (x, m) => (m.scroller ? x + m.cw > -m.pad && x < m.view + m.pad : x > -2 && x + m.cw < m.view + 2);
  const setX = (c, x) => { c.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)'; };
  const setO = (c, o) => { c.style.opacity = o >= 1 ? '' : o.toFixed(3); };
  function loadCards(m, order) {
    if (!armed) return;
    m = m || metrics(); order = order || rowOf(active);
    const upto = (m.scroller ? Math.ceil((row.scrollLeft + row.clientWidth) / Math.max(1, m.step)) : Math.round((m.view + m.gap) / Math.max(1, m.step))) + 2;
    order.slice(0, upto).forEach(id => cardPic(id, m));
  }
  function layoutCards(reorder) {
    const order = rowOf(active);
    // every card, the hidden active one too, is rid of what its own flight left on it: it rejoins the row whole
    cards.forEach(c => { c.classList.remove('is-lifting'); c.style.removeProperty('--o'); });
    cards.get(active).hidden = true;
    order.forEach(id => { cards.get(id).hidden = false; });
    const m = metrics();
    order.forEach((id, s) => {
      const c = cards.get(id);
      setX(c, s * m.step); setO(c, 1);
      c.classList.toggle('is-off', !m.scroller && !shows(s * m.step, m));   // a scrolling row keeps every card: the reader brings them in
    });
    loadCards(m, order);
    // the tab order follows the row, unless a card holds the focus just now
    if (reorder && !track.contains(document.activeElement)) order.forEach(id => track.appendChild(cards.get(id)));
  }
  // Every card's way from arrangement A (scrolled by S) to arrangement B: slide, enter, leave, or simply be put in place.
  // The cards that stay in view all travel the same distance; those that enter and those that leave travel with them,
  // so the row moves as one piece and no card ever passes over another. Where nothing stays in view the old cards drift
  // out as the new ones drift in.
  function plan(A, S, B, dir, m, skip, joiner) {
    const all = [], list = [];
    let shift = null;
    cards.forEach((c, id) => {
      if (id === skip) return;
      const sa = A.indexOf(id), sb = B.indexOf(id);
      if (sb < 0) return;
      const xa = sa < 0 ? null : sa * m.step - S, xb = sb * m.step;
      const va = xa !== null && shows(xa, m), vb = shows(xb, m);
      if (id !== joiner && va && vb && shift === null && Math.abs(xb - xa) > .5) shift = xb - xa;
      all.push({ c, id, xa, xb, va, vb });
    });
    if (shift === null) shift = -dir * m.step * .7;
    // a card that leaves is gone before it has travelled much more than half its width, however far the row goes
    const far = Math.abs(shift) / Math.max(1, m.step), fo = far > 1.05 ? Math.max(.3, Math.min(.6, when(IO, .72 / far))) : .6;
    for (const { c, id, xa, xb, va, vb } of all) {
      let it = null;
      if (id === joiner) it = vb ? { c, x0: xb, x1: xb, o0: 0, o1: 1, late: true } : null;
      else if (va && vb) it = { c, x0: xa, x1: xb, o0: 1, o1: 1 };
      else if (va) it = { c, x0: xa, x1: xa + shift, o0: 1, o1: 0, fo };
      else if (vb) it = { c, x0: xb - shift, x1: xb, o0: 0, o1: 1 };
      if (!it) { c.hidden = false; setX(c, xb); c.classList.add('is-off'); continue; }
      c.hidden = false; c.classList.remove('is-off');
      if (armed) cardPic(id, m);
      list.push(it);
    }
    // the card that rejoins the row fades into its place late, and not before every sliding card has cleared that place
    const jn = list.find(it => it.late);
    if (jn) {
      let js = .5;
      list.forEach(it => {
        if (it === jn || it.o1 === 0 || Math.abs(it.x1 - it.x0) < .5) return;
        const side = it.x1 > jn.x1 ? 1 : -1, e = (jn.x1 + side * m.cw - it.x0) / (it.x1 - it.x0);
        if (e > 0) js = Math.max(js, when(IO, Math.min(1, e)));
      });
      jn.js = Math.min(.8, js);
    }
    return list;
  }
  function drawCards(list, p) {
    const e = IO(p);
    for (const it of list) {
      setX(it.c, lerp(it.x0, it.x1, e));
      setO(it.c, it.late ? SOFT(clamp01((p - it.js) / Math.max(.2, .95 - it.js))) : it.o0 === it.o1 ? it.o0 : it.o1 > it.o0 ? SOFT(clamp01((p - .2) / .7)) : 1 - SOFT(clamp01(p / it.fo)));
    }
  }

  /* ---------- the rail: pins, selected name, compass ---------- */
  // the needle's bearing, from the rendered centre of the compass to the rendered centre of the asked-for pin
  function bearing() {
    const p = pins.get(asked).getBoundingClientRect(), c = compass.getBoundingClientRect();
    if (!c.width || !p.width) return null;
    return Math.atan2((p.top + p.height / 2) - (c.top + c.height / 2), (p.left + p.width / 2) - (c.left + c.width / 2)) * 180 / Math.PI + 90;
  }
  function point(turnIt) {
    const b = bearing();
    if (b === null) return;
    angle += mod(b - angle + 180, 360) - 180;                 // the shorter way round
    if (!turnIt) needle.style.transition = 'none';
    needle.style.transform = 'rotate(' + angle.toFixed(2) + 'deg)';
    if (!turnIt) { void needle.offsetWidth; needle.style.transition = ''; }
  }
  // the rail and the selector say what was asked for, at once, whatever the stage is doing
  function showRail(announce) {
    const it = ITEMS[asked];
    pins.forEach((p, id) => p.setAttribute('aria-pressed', String(id === asked)));
    names.forEach((b, id) => b.setAttribute('aria-pressed', String(id === asked)));
    if (selName.textContent !== it.label) {
      selName.textContent = it.label;
      selName.classList.remove('is-new'); void selName.offsetWidth; selName.classList.add('is-new');
    }
    point(true);
    if (announce) { const say = it.label + ', ' + (at(asked) + 1) + ' of ' + N; if (live.textContent !== say) live.textContent = say; }
  }
  function nearestPin(x, y, max) {
    let best = null, bd = max;
    pins.forEach((p, id) => { const r = p.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y); if (d <= bd) { bd = d; best = id; } });
    return best;
  }
  let hotId = null;
  function hot(id) {
    if (id === hotId) return;
    hotId = id;
    pins.forEach((p, k) => p.classList.toggle('is-hot', k === id));
    if (!id) { tip.classList.remove('is-on'); return; }
    tip.textContent = ITEMS[id].label;
    const mr = map.getBoundingClientRect(), rr = rail.getBoundingClientRect(), pr = pins.get(id).getBoundingClientRect(), half = tip.offsetWidth / 2 + 6;
    const x = Math.max(rr.left + half, Math.min(rr.right - half, pr.left + pr.width / 2)) - mr.left;
    let y = pr.top + pr.height / 2 - mr.top - 13;
    if (pr.top + pr.height / 2 - 13 - tip.offsetHeight < rr.top + 4) y += 26 + tip.offsetHeight;   // no room above: under the pin
    tip.style.left = x.toFixed(1) + 'px'; tip.style.top = y.toFixed(1) + 'px';
    tip.classList.add('is-on');
  }

  /* ---------- the words in the stage ---------- */
  function writeCopy(id) {
    const it = ITEMS[id];
    regionEl.textContent = it.region;
    titleEl.textContent = '';
    it.title.forEach((line, i) => {
      if (i) titleEl.appendChild(document.createTextNode(' '));
      const o = document.createElement('span'), s = document.createElement('span');
      o.className = 'atlas-tl'; s.className = 'atlas-tl-in'; s.textContent = line;
      o.appendChild(s); titleEl.appendChild(o);
    });
    excerptEl.textContent = it.excerpt;
  }
  const rise = (el, p) => { p = clamp01(p); el.style.opacity = SOFT(p).toFixed(3); el.style.transform = 'translate3d(0,' + ((1 - OUT(p)) * 14).toFixed(2) + 'px,0)'; };
  const still = el => { el.style.opacity = ''; el.style.transform = ''; };
  function showCount() {
    const n = at(active) + 1;
    countNow.textContent = two(n); countNow.style.opacity = '';
    fill.style.transform = 'scaleX(' + (n / N).toFixed(4) + ')';
  }

  /* ---------- the flight ---------- */
  function hold(on) { try { const M = window.__motion; if (M) { if (on) { if (M.hold) M.hold('atlas'); } else if (M.release) M.release('atlas'); } } catch (e) { /* the motion system is optional */ } }
  // ?debug only: window.__atlasSlow = 8 stretches every flight eight times, for the review's frame-by-frame screenshots
  const DEBUG = /[?&]debug\b/.test(location.search);
  function play(ms, frame) {
    const k = DEBUG && window.__atlasSlow > 0 ? window.__atlasSlow : 1;
    return new Promise(res => {
      let t0 = 0;
      const tick = now => { if (!t0) t0 = now; const t = Math.min((now - t0) / k, ms); frame(t); if (t < ms) requestAnimationFrame(tick); else res(); };
      requestAnimationFrame(tick);
    });
  }
  // a pane at window R (stage coordinates) showing the whole picture's box I, with corner radius rad: transforms only
  function place(p, R, I, I1, rad, W, H) {
    const sx = Math.max(R.w / W, 1e-4), sy = Math.max(R.h / H, 1e-4);
    p.el.style.transform = 'translate3d(' + R.x.toFixed(2) + 'px,' + R.y.toFixed(2) + 'px,0) scale(' + sx.toFixed(5) + ',' + sy.toFixed(5) + ')';
    p.el.style.borderRadius = rad > .05 ? (rad / sx).toFixed(2) + 'px / ' + (rad / sy).toFixed(2) + 'px' : '0';
    p.img.style.transform = 'translate3d(' + ((I.x - R.x) / sx).toFixed(2) + 'px,' + ((I.y - R.y) / sy).toFixed(2) + 'px,0) scale(' + (I.w / I1.w / sx).toFixed(5) + ',' + (I.h / I1.h / sy).toFixed(5) + ')';
  }
  async function flight(from, id, pane) {
    let m = metrics();
    const old = rowOf(from), fin = rowOf(id);
    const S = m.scroller ? row.scrollLeft : 0;
    const dir = mod(at(id) - at(from), N) <= N / 2 ? 1 : -1;
    const card = cards.get(id), cardImg = $('.atlas-card-img', card);
    if (m.scroller) {                                         // the scroll offset is handed to the transforms: the row holds still for the flight
      row.classList.add('is-locked'); row.scrollLeft = 0;
      old.forEach((cid, s) => setX(cards.get(cid), s * m.step - S));
    }
    let A = old, off = S;
    if (!shows(old.indexOf(id) * m.step - S, m)) {
      // its card is not in the row's window (a pin, a name, the previous arrow): a short slide brings it to the first place,
      // showing the picture that is about to fly if its own has not come yet
      A = [id].concat(fin.filter(c => c !== from)); off = 0;
      const pre = plan(old, S, A, dir, m, null, null);
      if (!cardImg._ok && pane.file) cardShow(cardImg, pane.file, true);
      drawCards(pre, 0);
      await play(T_PRE, t => drawCards(pre, t / T_PRE));
      A.forEach((cid, s) => { const c = cards.get(cid); setX(c, s * m.step); setO(c, 1); c.classList.toggle('is-off', !shows(s * m.step, m)); });
      m = metrics();
    }
    // measure, in the stage's own layout pixels: the card's rectangle and the stage, the picture's box behind each
    const k = scale(), sr = k.r, W = k.w, H = k.h;
    const local = r => ({ x: (r.left - sr.left) / k.kx, y: (r.top - sr.top) / k.ky, w: r.width / k.kx, h: r.height / k.ky });
    const R0 = local(card.getBoundingClientRect()), R1 = { x: 0, y: 0, w: W, h: H };
    R0.w = m.cw; R0.h = m.ch;
    const iw = pane.img.naturalWidth || pane.file.w, ih = pane.img.naturalHeight || pane.file.h;
    const c0 = cover(iw, ih, R0.w, R0.h, focal(id, 'card')), I1 = cover(iw, ih, W, H, focal(id, 'stage'));
    const I0 = { x: R0.x + c0.x, y: R0.y + c0.y, w: c0.w, h: c0.h };
    const rad0 = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
    const list = plan(A, off, fin, dir, m, id, from);
    // the words: what is there now stays behind as a still copy the new picture covers; the live ones wait below their masks
    const ghost = copy.cloneNode(true);
    ghost.classList.add('atlas-ghost'); ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
    $$('button, a', ghost).forEach(b => { b.tabIndex = -1; b.removeAttribute('aria-controls'); b.removeAttribute('aria-expanded'); });
    stage.insertBefore(ghost, copy);
    writeCopy(id);
    const lines = $$('.atlas-tl-in', titleEl), n0 = at(from) + 1, n1 = at(id) + 1;
    // the new words belong to the new picture: they are clipped to the growing picture's rectangle, and the title starts to
    // rise as the picture reaches it (T0), its lines 85ms apart
    const kr = local(copy.getBoundingClientRect()), tr = local(titleEl.getBoundingClientRect());
    const K = { x: kr.x, y: kr.y, r: kr.x + kr.w, b: kr.y + kr.h };
    const rectAt = e => ({ x: lerp(R0.x, R1.x, e), y: lerp(R0.y, R1.y, e), w: lerp(R0.w, R1.w, e), h: lerp(R0.h, R1.h, e) });
    let T0 = T_FLY * .7;
    for (let t = 0; t <= T_FLY; t += 10) {
      const R = rectAt(IO(t / T_FLY));
      if (R.x <= tr.x + 6 && R.y <= tr.y + 6 && R.x + R.w >= Math.min(tr.x + tr.w, W) - 6 && R.y + R.h >= tr.y + tr.h - 6) { T0 = t; break; }
    }
    T0 = Math.max(T_FLY * .46, Math.min(T_FLY * .68, T0 - 30));
    const T_LINE = 440, T_WORD = 400, total = Math.max(T_FLY, T0 + 85 * (lines.length - 1) + T_LINE, T0 + 110 + T_WORD);
    const clipEdge = v => Math.max(-60, v).toFixed(1) + 'px';
    let counted = false;
    pane.img.style.width = I1.w.toFixed(2) + 'px'; pane.img.style.height = I1.h.toFixed(2) + 'px';
    pane.el.classList.remove('is-rest'); pane.el.classList.add('is-fly');
    card.classList.add('is-lifting');
    const frame = t => {
      const e = IO(clamp01(t / T_FLY)), R = rectAt(e);
      place(pane, R, { x: lerp(I0.x, I1.x, e), y: lerp(I0.y, I1.y, e), w: lerp(I0.w, I1.w, e), h: lerp(I0.h, I1.h, e) }, I1, lerp(rad0, 0, e), W, H);
      pane.shade.style.opacity = e.toFixed(3);
      card.style.setProperty('--o', (1 - clamp01(t / 220)).toFixed(3));
      ghost.style.opacity = (1 - clamp01(t / 360)).toFixed(3);
      drawCards(list, clamp01((t - 30) / (T_FLY - 60)));
      copy.style.clipPath = t >= T_FLY ? '' : 'inset(' + clipEdge(R.y - K.y) + ' ' + clipEdge(K.r - R.x - R.w) + ' ' + clipEdge(K.b - R.y - R.h) + ' ' + clipEdge(R.x - K.x) + ')';
      rise(regionEl, (t - T0 + 20) / T_WORD);
      lines.forEach((l, i) => { l.style.transform = 'translate3d(0,' + ((1 - OUT(clamp01((t - T0 - i * 85) / T_LINE))) * 114).toFixed(2) + '%,0)'; });
      rise(excerptEl, (t - T0 - 60) / T_WORD);
      rise(cta, (t - T0 - 110) / T_WORD);
      if (t >= 300 && !counted) { counted = true; countNow.textContent = two(n1); }
      countNow.style.opacity = (t < 300 ? 1 - clamp01(t / 220) : clamp01((t - 300) / 300)).toFixed(3);
      fill.style.transform = 'scaleX(' + (lerp(n0, n1, e) / N).toFixed(4) + ')';
    };
    frame(0);
    pane.el.hidden = false;
    await play(total, frame);
  }
  // reduced motion, or a destination none of whose pictures could be had: final states only; the new pane simply fades in
  // over the old photograph
  async function swap(id, pane) {
    pane.el.style.opacity = '0';
    pane.el.classList.remove('is-rest'); pane.el.classList.add('is-fly');
    pane.el.hidden = false;
    writeCopy(id);
    await play(180, t => { pane.el.style.opacity = clamp01(t / 180).toFixed(3); });
  }
  // everything in its final state for the active destination; the pane that flew in is the resting photograph now
  function land(flew, from) {
    if (flew) {
      const pane = panes[1 - rest], old = panes[rest];
      pane.el.classList.remove('is-fly'); pane.el.classList.add('is-rest');
      pane.el.style.transform = pane.el.style.borderRadius = pane.el.style.opacity = '';
      pane.img.style.width = pane.img.style.height = pane.img.style.transform = '';
      pane.shade.style.opacity = '';
      pane.el.hidden = false;
      old.el.hidden = true; old.el.classList.remove('is-rest', 'is-fly');
      paneClear(old);
      rest = 1 - rest;
      last = from;
    }
    $$('.atlas-ghost', stage).forEach(g => g.remove());
    if (titleEl.textContent.replace(/\s+/g, ' ').trim() !== ITEMS[active].title.join(' ')) writeCopy(active);
    [regionEl, excerptEl, cta].forEach(still);
    copy.style.clipPath = '';
    $$('.atlas-tl-in', titleEl).forEach(l => { l.style.transform = ''; });
    showCount();
    row.classList.remove('is-locked');
    if (row.scrollLeft) row.scrollLeft = 0;
    passFocus();
    layoutCards(true);
  }
  // the card that holds the keyboard's focus is the one leaving the row: the focus moves on to the destination's button
  // (still inside the carousel, so the arrow keys keep working)
  function passFocus() { if (document.activeElement === cards.get(active)) cta.focus({ preventScroll: true }); }
  async function go(id) {
    const from = active;
    busy = true; pending = null; job++;
    arm();
    hold(true);
    let flew = false;
    try {
      const pane = panes[1 - rest];
      let how = '';
      // the picture first: nothing moves in the stage until it can be painted. A newer request made while it loads
      // simply replaces this one
      for (;;) {
        active = asked = id;
        showRail(true);
        followDetail();
        passFocus();
        how = await picture(pane, id);
        if (pending !== null && pending !== id) { id = pending; pending = null; if (id === from) break; continue; }
        pending = null;
        if (how === 'turn') continue;                         // asked away and back again while it loaded: its picture is looked for afresh
        break;
      }
      cue(false);
      if (id === from) { active = asked = from; showRail(true); followDetail(); paneClear(pane); }
      else {
        flew = true;
        if (RM.matches || how !== 'fly') await swap(id, pane); else await flight(from, id, pane);
      }
    } catch (e) {
      if (window.console) console.error('atlas:', e);
    }
    cue(false);
    land(flew, from);
    busy = false;
    hold(false);
    if (dirty) relayout();
    if (pending !== null && pending !== active) { const next = pending; pending = null; go(next); return; }
    pending = null;
    if (asked !== active) { asked = active; showRail(false); }
    setTimeout(settle, 60);
  }
  // pictures may load from now on: when the Atlas comes near the screen, or at the first selection, whichever is first
  function arm() { if (armed) return; armed = true; panes.forEach(p => { p.img.loading = 'eager'; }); loadCards(); if (!busy) settle(); }
  // The one way in: every control calls this. While the stage is busy only the latest request is remembered for it, but
  // the rail answers every one at once
  function select(id) {
    if (!ITEMS[id]) return false;
    if (busy) {
      if (id !== asked) { asked = id; pending = id; showRail(true); followDetail(); if (turn) turn(); }
      return true;
    }
    if (id === active) return false;
    go(id);
    return true;
  }
  const step = d => select(ORDER[mod(at(asked) + d, N)]);

  /* ---------- the detail ("Explore this destination") ---------- */
  let artId = null;
  // one sheet serves all twelve: it starts at its top for each
  const showArt = id => { arts.forEach((a, k) => { a.hidden = k !== id; }); if (artId !== id) { artId = id; sheet.scrollTop = 0; } };
  function openDetail() {
    if (open) return;
    open = true;
    clearTimeout(closeTimer);
    showArt(asked);
    detail.hidden = false;
    sheet.scrollTop = 0;                                      // and every time it opens (it keeps no place while it is put away)
    void detail.offsetWidth;
    detail.classList.add('is-open');
    root.classList.add('is-reading');
    cta.setAttribute('aria-expanded', 'true');
    deck.inert = WIDE.matches;
    const h = $('.atlas-art-h', arts.get(asked));
    if (h) h.focus({ preventScroll: true });
    if (!WIDE.matches) toDetail();                            // in the page's flow, under the atlas: its top (and its close button) come up under the header
  }
  function closeDetail(giveBack) {
    if (!open) return;
    open = false;
    detail.classList.remove('is-open');
    root.classList.remove('is-reading');
    cta.setAttribute('aria-expanded', 'false');
    deck.inert = false;
    const hide = () => { if (!open) detail.hidden = true; };
    clearTimeout(closeTimer);
    if (WIDE.matches && !RM.matches) closeTimer = setTimeout(hide, 640); else hide();   // the sheet slides away first
    if (giveBack) cta.focus();
  }
  // The detail in the page's flow is brought up under the header. Two frames later: the section has just changed its
  // height, and the page's section transition, which answers for where a scroll inside a section may land, reads the
  // new height in between
  function toDetail() { requestAnimationFrame(() => requestAnimationFrame(() => { if (open && !WIDE.matches) detail.scrollIntoView({ behavior: RM.matches ? 'instant' : 'smooth', block: 'start' }); })); }
  // another destination is chosen while the detail is open: the sheet in the stage steps aside for the photograph; the
  // detail in the page's flow changes to the new destination and stays where it is on the screen, unless the reader was
  // down inside the old one (its top above the screen): then the new one is shown from its top
  function followDetail() {
    if (!open) return;
    if (WIDE.matches) { closeDetail(false); return; }
    const was = artId, inside = detail.getBoundingClientRect().top < 40, a = document.activeElement;
    const reading = !!(a && a.closest && a.closest('.atlas-art'));   // the focus is in the article that is about to be put away
    showArt(asked);
    if (reading && was !== asked) { const h = $('.atlas-art-h', arts.get(asked)); if (h) h.focus({ preventScroll: true }); }
    if (inside && was !== asked) toDetail();
  }

  /* ---------- layout ---------- */
  function relayout() {
    if (busy) { dirty = true; return; }
    dirty = false;
    const now = (portrait() ? 'p' : 'l') + (WIDE.matches ? 'w' : 'n');
    if (now !== mode) {                                       // phone pictures or landscape ones; sheet or flow
      mode = now;
      deck.inert = open && WIDE.matches;
      hot(null);
    }
    settle();                                                 // the stage may want another file at this size
    layoutCards(false);
    point(false);
  }
  let rafLay = 0;
  const askLayout = () => { if (!rafLay) rafLay = requestAnimationFrame(() => { rafLay = 0; relayout(); }); };

  /* ---------- wiring ---------- */
  map.addEventListener('click', e => {
    const direct = e.target.closest && e.target.closest('.atlas-pin');
    let id = direct ? direct.dataset.id : null;
    // a pointer's tap goes to the nearest pin (neighbours overlap on a small map); the keyboard activates the focused one
    if (e.detail !== 0 && (e.clientX || e.clientY)) id = nearestPin(e.clientX, e.clientY, 24) || id;
    if (id) select(id);
  });
  map.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') hot(nearestPin(e.clientX, e.clientY, 22)); });
  map.addEventListener('pointerleave', () => hot(null));
  // the keyboard's focus names the pin beside it (a tapped or clicked pin does not: its name would cover its neighbours)
  pins.forEach((p, id) => { p.addEventListener('focus', () => { let keyed = true; try { keyed = p.matches(':focus-visible'); } catch (e) { /* an old browser: name it anyway */ } if (keyed) hot(id); }); p.addEventListener('blur', () => hot(null)); });
  names.forEach((b, id) => b.addEventListener('click', () => select(id)));
  // A touch screen whose row does not scroll by itself (tablets, where three cards stand in fixed places): a sideways
  // swipe across the cards steps on, as the arrows do. The stylesheet leaves sideways pans on that row to the page's
  // script (touch-action: pan-y) and upward ones to the browser. A phone's row is a native scroller and needs none of it.
  let sw = null, swipedAt = -1e9;
  row.addEventListener('pointerdown', e => { sw = null; if (e.pointerType === 'mouse' || e.isPrimary === false || metrics().scroller) return; sw = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  row.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > 1.4 * Math.abs(dy)) { sw = null; swipedAt = performance.now(); step(dx < 0 ? 1 : -1); }
    else if (Math.abs(dy) > 28) sw = null;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => row.addEventListener(t, e => { if (sw && e.pointerId === sw.id) sw = null; }));
  track.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('.atlas-card');
    if (!c || performance.now() - swipedAt < 450) return;     // the end of a swipe is not a choice of the card under the finger
    select(c.dataset.id);
  });
  $('.atlas-prev').addEventListener('click', () => step(-1));
  $('.atlas-next').addEventListener('click', () => step(1));
  stage.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  row.addEventListener('scroll', () => { if (!busy) loadCards(); }, { passive: true });
  cta.addEventListener('click', () => { if (open) closeDetail(false); else openDetail(); });
  $('.atlas-close').addEventListener('click', () => closeDetail(true));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !open) return;
    const a = document.activeElement;
    if (!a || a === document.body || root.contains(a)) { e.preventDefault(); closeDetail(true); }
  });
  // "Ask about ...": the form's "where in Italy" field takes the destination's name if it is still empty
  detail.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('.atlas-ask');
    const f = a && document.getElementById('f-where_in_italy');
    if (f && !f.value.trim()) { f.value = a.dataset.where || ''; f.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  // a resting photograph whose file fails after all (the first one, which the page itself asked for, too): the pane is
  // cleared of the broken picture and another size of the same photograph is looked for
  panes.forEach(p => p.img.addEventListener('error', () => {
    if (busy || panes[rest] !== p || p.id !== active || !p.src || p.img.getAttribute('src') !== p.src) return;
    lost.add(p.src); pool.delete(p.src);
    paneBlank(p, active);
    settle();
  }));

  /* ---------- start ---------- */
  // the first pane's picture is chosen here like every later one (the page's own <picture> is the no-script fallback)
  $$('source', panes[0].el).forEach(s => s.remove());
  panes[0].img.removeAttribute('srcset'); panes[0].img.removeAttribute('sizes');
  detail.hidden = true; showArt(active);
  mode = (portrait() ? 'p' : 'l') + (WIDE.matches ? 'w' : 'n');
  paneSet(panes[0], active, stageFile(active));
  pins.forEach((p, id) => p.setAttribute('aria-pressed', String(id === active)));
  names.forEach((b, id) => b.setAttribute('aria-pressed', String(id === active)));
  showCount();
  row.scrollLeft = 0;
  layoutCards(true);
  point(false);
  root.classList.add('is-live');
  if (window.ResizeObserver) { const ro = new ResizeObserver(askLayout); [block, stage, mapfit, map, compass].forEach(el => ro.observe(el)); }
  addEventListener('resize', askLayout, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(askLayout);
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); arm(); } }, { rootMargin: '120% 0px 120% 0px' });
    io.observe(block);
  } else arm();

  window.__atlas = {
    select: id => select(id),
    get active() { return active; },
    get asked() { return asked; },
    get busy() { return busy; },
    get pending() { return pending; },
    get open() { return open; },
    order: ORDER.slice(),
    openDetail, closeDetail
  };
})();
;
/* ===== wine-scene.js (review/src/js/wine-scene.js) ===== */
/* =====================================================================================================================
   wine-scene.js (2026-11-24): the Wine Tours motion, on the Wine Tours page (bundled into assets/wine.js by
   review/build-wine.js) and on the homepage's Wine Tours teaser (bundled into assets/home.js by review/build-index.js).
   Styles: review/src/css/wine-art.css (the roles) and the page's and the teaser's own sheets.

   WHAT IT DOES
     Every [data-wsc] is a scene with two numbers: A, how far it has arrived, and L, how far it has left, each 0 to 1.
     Everything inside it with data-wm="a0,a1" arrives over that stretch of A, and with data-wl="l0,l1" leaves over that
     stretch of L (without data-wl it never leaves). Each such element gets --a and --l (eased) and the CSS turns them
     into a movement; a stroke (an SVG path) is drawn and taken back by its dash offset instead (drawn = a x (1 - l)).
     Everything is a function of where the page stands, never of what happened before: scrolling back plays it backwards,
     every time, and no position can leave a word or a layer hidden that should be seen.
       data-wsc="hero"    the page's opening. A runs by the clock once, at the first visit of the page (about 3.2s from
                          when its three pictures are ready): the opening comes in by itself, without a scroll. L runs with
                          the scroll (0 at the top, 1 when the opening has gone off the top): as the page moves on, the
                          words go first, then the pictures and the line, each about as it nears the top of the screen (the
                          front layers faster than the cellar), and all come back as the page comes back.
       data-wsc="block"   a block of the page: A as it comes up the screen (0 with its top at 94% of the screen's height,
                          1 at 52%: anything whose top is in the upper half of the screen has fully arrived), L as it goes
                          off the top (from its foot at 16% of the screen to 14% above it). data-wsc-stay: never leaves
                          (the closing "Plan your wine journey", whose button is there to be used).
       data-wsc="cover"   the homepage teaser, one of the sheets of review/src/js/stack.js: A as it comes up over the Atlas,
                          L as the fleet comes up over it (or, with the stack off, as it goes off the top). The stack moves
                          the section itself (its transform and opacity); this only ever moves what is inside it.
     A scene with the keyboard's focus inside is whole (A 1, L 0). At the very foot of the page whatever is on the screen
     has arrived. Each block also gets --P, its passage across the screen (0 entering at the foot, 1 gone at the top).

   HOW
     Native scrolling only: one passive scroll listener and one requestAnimationFrame; each frame reads every scene's
     box first, then writes only the values that changed. Nothing is written at rest. html.wt-mo arms the CSS (the
     Wine Tours page sets it in its <head> so its opening is never first seen whole and then hidden; if this script has
     not started 3.5s later the page takes it off again); html.wt-run says this script has taken over.
     prefers-reduced-motion: none of this; every word, layer and line simply stands, whole (and if it is turned on while
     the page is open, everything is put back as it stands without the script).

   window.__wineScene = { scenes, state(), stop(), start() } for the tests.
   ===================================================================================================================== */
(() => {
  'use strict';
  const W = window, D = document, html = D.documentElement;
  if (W.__wineScene || !W.requestAnimationFrame || !W.matchMedia || !D.querySelector) return;
  const RM = W.matchMedia('(prefers-reduced-motion: reduce)');
  const HERO_MS = 3200;
  const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const win = s => { if (!s) return null; const p = String(s).split(',').map(Number); return p.length === 2 && p.every(isFinite) && p[1] > p[0] ? p : null; };
  const isLine = el => typeof el.getTotalLength === 'function';
  let scenes = [], on = false, raf = 0, clock = null, waitT = 0;

  function nextSection(el) { let n = el.nextElementSibling; while (n && n.tagName !== 'SECTION') n = n.nextElementSibling; return n; }
  function collect() {
    scenes = [...D.querySelectorAll('[data-wsc]')].map(el => {
      const own = [...el.querySelectorAll('[data-wm]')].filter(x => x.closest('[data-wsc]') === el);
      if (el.hasAttribute('data-wm')) own.unshift(el);
      return {
        el, kind: el.getAttribute('data-wsc'), stay: el.hasAttribute('data-wsc-stay'), next: null, A: -1, L: -1, P: -1,
        items: own.map(x => ({ el: x, a: win(x.getAttribute('data-wm')) || [0, 1], l: win(x.getAttribute('data-wl')), line: isLine(x), len: 0, va: -1, vl: -1, vd: -1 }))
      };
    });
    for (const s of scenes) if (s.kind === 'cover') s.next = nextSection(s.el);
  }

  function measure(s, vh, atEnd, now) {
    const r = s.el.getBoundingClientRect();
    let A, L, P = clamp((vh - r.top) / (vh + r.height));
    if (s.kind === 'hero') {
      A = clock === null ? 0 : clamp((now - clock) / HERO_MS);
      L = clamp(-r.top / Math.max(1, r.height));            // 1 when the opening has gone off the top
    } else {
      A = clamp((vh * 0.94 - r.top) / (vh * 0.42));
      if (atEnd && r.top < vh) A = 1;
      L = s.stay ? 0 : clamp((vh * 0.16 - r.bottom) / (vh * 0.3));
      if (s.kind === 'cover' && s.next) {
        const n = s.next.getBoundingClientRect();
        // the share of it the next sheet has covered: its own leaving is over by the time six tenths are covered
        L = Math.max(L, clamp((r.bottom - n.top) / Math.max(1, r.height) / 0.6));
      }
    }
    const f = D.activeElement;
    if (f && f !== D.body && s.el.contains(f)) { A = 1; L = 0; }
    return [A, L, P];
  }

  const r3 = v => Math.round(v * 1000) / 1000;
  function paint(s) {
    for (const it of s.items) {
      const a = ease(clamp((s.A - it.a[0]) / (it.a[1] - it.a[0])));
      const l = it.l ? ease(clamp((s.L - it.l[0]) / (it.l[1] - it.l[0]))) : 0;
      const st = it.el.style;
      if (it.line) {
        if (!it.len) { try { it.len = it.el.getTotalLength(); } catch (e) { it.len = 0; } if (it.len) st.strokeDasharray = r3(it.len) + ' ' + r3(it.len + 2); }
        if (!it.len) continue;
        const d = r3(a * (1 - l));
        if (d === it.vd) continue;
        it.vd = d;
        st.strokeDashoffset = r3(it.len * (1 - d));
        st.opacity = d > 0.002 ? '' : '0';                  // a zero-length dash with a round cap would leave a dot
      } else {
        const va = r3(a), vl = r3(l);
        if (va !== it.va) { it.va = va; st.setProperty('--a', va); }
        if (vl !== it.vl) { it.vl = vl; st.setProperty('--l', vl); }
      }
    }
  }

  function frame(now) {
    raf = 0;
    if (!on) return;
    const vh = W.innerHeight || html.clientHeight;
    const atEnd = W.scrollY >= html.scrollHeight - vh - 2;
    const t = typeof now === 'number' ? now : performance.now();
    const m = scenes.map(s => measure(s, vh, atEnd, t));          // every read first
    scenes.forEach((s, i) => {                                   // then the writes
      const [A, L, P] = m[i];
      if (s.kind !== 'hero' && Math.abs(P - s.P) > 0.0005) { s.P = P; s.el.style.setProperty('--P', r3(P)); }
      if (A === s.A && L === s.L) return;
      s.A = A; s.L = L;
      paint(s);
    });
    if (clock !== null && t - clock < HERO_MS + 40) tick();       // the opening is still coming in by itself
  }
  const tick = () => { if (on && !raf) raf = W.requestAnimationFrame(frame); };

  /* the opening's clock: it starts when its pictures can be shown (decoded), or after 350ms whatever happens (the heading
     comes first, the pictures from a little after half a second); a page
     opened (or put back) already scrolled past its opening needs no entrance at all */
  function startClock() {
    const hero = scenes.find(s => s.kind === 'hero');
    if (!hero) return;
    if (hero.el.getBoundingClientRect().bottom < (W.innerHeight || 0) * 0.3) { clock = -1e9; tick(); return; }
    const go = () => { if (clock !== null) return; W.clearTimeout(waitT); clock = performance.now(); tick(); };
    if (D.hidden) { D.addEventListener('visibilitychange', function v() { if (!D.hidden) { D.removeEventListener('visibilitychange', v); begin(); } }); return; }
    begin();
    function begin() {
      waitT = W.setTimeout(go, 350);
      const imgs = [...hero.el.querySelectorAll('img')];
      Promise.all(imgs.map(i => (i.decode ? i.decode().catch(() => 0) : Promise.resolve()))).then(go, go);
    }
  }

  function start() {
    if (on || RM.matches) return;
    collect();
    if (!scenes.length) return;
    on = true;
    html.classList.add('wt-mo', 'wt-run');
    startClock();
    tick();
  }
  function stop() {
    if (!on) return;
    on = false;
    if (raf) { W.cancelAnimationFrame(raf); raf = 0; }
    html.classList.remove('wt-mo', 'wt-run');
    for (const s of scenes) {
      s.el.style.removeProperty('--P');
      for (const it of s.items) { const st = it.el.style; st.removeProperty('--a'); st.removeProperty('--l'); st.strokeDasharray = ''; st.strokeDashoffset = ''; st.opacity = ''; }
    }
    scenes = [];
  }

  W.addEventListener('scroll', tick, { passive: true });
  W.addEventListener('resize', tick, { passive: true });
  W.addEventListener('load', tick);
  W.addEventListener('page:layout', tick);                       // the homepage's stack has measured again (stack.js)
  D.addEventListener('focusin', tick);
  D.addEventListener('focusout', tick);
  const onRM = () => { if (RM.matches) stop(); else { clock = -1e9; start(); } };
  if (RM.addEventListener) RM.addEventListener('change', onRM); else if (RM.addListener) RM.addListener(onRM);

  W.__wineScene = {
    get scenes() { return scenes; }, get on() { return on; }, get clock() { return clock; },
    state() { return scenes.map(s => ({ kind: s.kind, id: s.el.id || s.el.className, A: s.A, L: s.L, P: s.P })); },
    start, stop, tick
  };
  if (RM.matches) html.classList.remove('wt-mo');
  else start();
})();
;
/* ===== fleet.js (review/src/js/fleet.js) ===== */
/* The fleet (#fleet; review/sections/fleet.js, review/src/css/fleet.css): one gallery, three vehicles (2026-11-08).
   THE STATE is one pair, (vehicle, view), and the table the page carries ([data-fleet-table]: every vehicle with its
   name, its line and its six views, each with its own picture, srcset, alt text and cut) is the only thing that says
   what a pair shows. Each pair has its own <figure>, made the first time the pair is asked for or warmed, and holding
   that pair's picture and nothing else, ever: a figure is never given another pair's picture, so no wrong picture can
   come up in it, and no image is ever emptied or pointed elsewhere.
   Two pairs are kept: the one SHOWN (its picture is on show, and everything the visitor reads or hears describes it) and
   the one WANTED (the last press). A press only changes the wanted pair, and marks the pressed button as on its way
   (data-pending, a quiet ring; the stage says aria-busy). The wanted pair's picture is loaded and decoded (the one the
   browser chose from its srcset); only then, if it is still the wanted one, it becomes the shown one, and everything
   changes together: the picture cross-fades in over the one on show (0.45 s, the stylesheet; the one before stays whole
   under it until it is covered), the alt text is that picture's own, the vehicle's name and line change, both groups'
   pressed buttons move, and the live region says the new pair. Fast presses: every press is numbered, and a picture
   that arrives for an earlier one is kept for later but changes nothing. A cross-fade is cut short safely by the next
   one: the picture that was coming in stands whole, the next comes in over it. A picture that fails leaves everything
   as it was, the press un-marked, and its figure is dropped, so the next press of that button loads it afresh.
   Changing the vehicle keeps the view (every vehicle has all six). Choosing never moves the page or the section.
   WARMING: nothing loads before the section is near the screen (the films come first). Then, one at a time and quietly,
   the shown vehicle's other views, then the other vehicles' same view; a button the pointer rests on, or that gets the
   keyboard's focus, has its pair loaded at once.
   KEYBOARD: two groups of real buttons (aria-pressed); in each, the arrow keys, Home and End move to and choose the
   group's other buttons. Without script the two groups are hidden and the pictures are plain links (.fleet-links).

   THE ARRIVAL is not played once and has no clock: it is read, every frame the page moves, from where things stand on
   the screen, and written as numbers from 0 to 1 that the stylesheet turns into the picture (--a-stage, --a-text, --a-v
   on the section: the picture, its words, the foot). The same place on the page always gives the same picture, down
   the page and back up, as often as the visitor comes. It scrolls nothing and stops nothing.

   THE HANDWRITTEN LINE under the words (2026-10-12, evening) is written the same way, in the same reading: one number,
   --hw, how far the pen is (0 nothing, 1 the sentence and its underline). It is the least of three measures of
   where the line stands on the screen. That place is worked out, not looked up: from where the section lives in the
   document, where it stops, where the line is inside it, and how far the page has been scrolled (the page's sheets,
   review/src/js/stack.js, say the first two). So it does not see the sheet leaning back as it is covered, nor the
   words' own rise: the same place on the page gives the same pen, down the page or up, to the last digit. (With no
   sheets, reduced motion apart, the line's own box is read: nothing moves it then but the page.)
     coming up    from 0 when its top is nine tenths down the screen to 1 when it is a little under the middle;
     going up     back to 0 as it comes up to the header, where the section is so tall that the line goes under the
                  header (or right up against it) before the section stops; where the section stops with the line
                  in comfortable sight, this measure is simply 1: a line standing in view is never left half-written;
     covered      back to 0 as the top of the section that comes over this one comes up to its foot.
   Between them is a wide stretch in which it simply stands written. Every frame says where the pen is from where the
   page is: it does not start, run or finish by itself, so it is written again every time the visitor comes, from
   above or from below, it is taken back on the way out (the underline first, then the words from their end), and a
   turn half-way goes on from the stroke the pen is at. How the pen's way is shared among the words (their lengths,
   a slower end, a lift between words) is in the strokes themselves (review/sections/fleet-hand.json). */
(() => {
  'use strict';
  const D = document;
  const fleet = D.querySelector('.fleet');
  const stage = fleet && fleet.querySelector('[data-fleet-stage]');
  const data = fleet && fleet.querySelector('[data-fleet-table]');
  if (!stage || !data) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const raf = fn => requestAnimationFrame(fn);
  const nav = () => { const n = D.querySelector('.nav'); return n ? n.getBoundingClientRect().bottom : 76; };
  const FADE = 470;                    // a little longer than the stylesheet's cross-fade: then the picture before is taken away

  /* ---------- the table and the state ---------- */
  const TABLE = JSON.parse(data.textContent), SIZES = TABLE.sizes;
  const MODELS = TABLE.models.map(m => m.id), VIEWS = TABLE.models[0].views.map(v => v.id);
  const entry = (m, v) => { const M = TABLE.models.find(x => x.id === m); const V = M && M.views.find(x => x.id === v); return M && V ? { M, V } : null; };
  const key = (m, v) => m + '/' + v;
  const box = stage.querySelector('[data-fleet-views]');
  const figs = new Map();               // pair -> its own figure
  const gets = new Map();               // pair -> the promise of its picture's bytes (true: loaded)
  for (const f of box.querySelectorAll('.fleet-view')) figs.set(f.dataset.pair, f);
  let shown = { m: MODELS[0], v: VIEWS[0] }, want = { ...shown }, turn = 0, tidy = 0;
  const modelBtns = Array.from(fleet.querySelectorAll('[data-fleet-model]'));
  const viewBtns = Array.from(fleet.querySelectorAll('[data-fleet-view]'));
  const viewBar = stage.querySelector('[data-fleet-pick]');
  const live = stage.querySelector('[data-fleet-live]');

  function figure(m, v) {
    const k = key(m, v);
    if (figs.has(k)) return figs.get(k);
    const e = entry(m, v);
    if (!e) return null;
    const f = D.createElement('figure'), img = D.createElement('img');
    f.className = 'fleet-view'; f.dataset.pair = k; f.style.setProperty('--pos', e.V.pos);
    img.alt = e.V.alt; img.width = e.V.w; img.height = e.V.h; img.decoding = 'async'; img.loading = 'eager';
    img.sizes = SIZES; img.srcset = e.V.srcset; img.src = e.V.src;   // its own picture, once, at birth
    f.appendChild(img); box.appendChild(f); figs.set(k, f);
    return f;
  }
  // the pair's picture's bytes (the file the browser chose from its srcset): resolves true once loaded, or false if it
  // failed (then its figure is gone, so the next press loads it afresh). Loaded is not decoded: a warmed picture costs
  // its file, not a screen's worth of memory, until it is asked for
  function fetched(m, v) {
    const k = key(m, v);
    if (gets.has(k)) return gets.get(k);
    const f = figure(m, v), img = f && f.querySelector('img');
    if (!img) return Promise.resolve(false);
    img.loading = 'eager';
    const p = new Promise(res => {
      if (img.complete) { res(img.naturalWidth > 0); return; }
      img.addEventListener('load', () => res(true), { once: true });
      img.addEventListener('error', () => res(false), { once: true });
    }).then(ok => {
      if (!ok) { gets.delete(k); if (!f.classList.contains('is-on') && !f.classList.contains('is-leaving')) { figs.delete(k); f.remove(); } }
      return ok;
    });
    gets.set(k, p);
    return p;
  }
  // ... and decoded, ready to be shown
  const load = (m, v) => fetched(m, v).then(ok => {
    const f = ok && figs.get(key(m, v)), img = f && f.querySelector('img');
    if (!img) return false;
    return (img.decode ? img.decode() : Promise.resolve()).then(() => true, () => img.naturalWidth > 0);
  });

  /* ---------- what the visitor sees and hears: always the shown pair ---------- */
  function pressed() {
    for (const b of modelBtns) b.setAttribute('aria-pressed', String(b.dataset.fleetModel === shown.m));
    for (const b of viewBtns) b.setAttribute('aria-pressed', String(b.dataset.fleetView === shown.v));
    for (const n of fleet.querySelectorAll('[data-fleet-label]')) n.hidden = n.dataset.fleetLabel !== shown.m;
    for (const n of fleet.querySelectorAll('[data-fleet-lede]')) n.hidden = n.dataset.fleetLede !== shown.m;
  }
  function pending() {
    const on = want.m !== shown.m || want.v !== shown.v;
    for (const b of modelBtns) b.toggleAttribute('data-pending', on && b.dataset.fleetModel === want.m && want.m !== shown.m);
    for (const b of viewBtns) b.toggleAttribute('data-pending', on && b.dataset.fleetView === want.v && want.v !== shown.v);
    if (on) stage.setAttribute('aria-busy', 'true'); else stage.removeAttribute('aria-busy');
  }
  // the chosen view's button stays in sight where the bar slides sideways (its own scroll: the page does not move)
  let sliding = 0;
  function inSight() {
    const p = viewBtns.find(c => c.dataset.fleetView === shown.v);
    if (!viewBar || !p || viewBar.scrollWidth <= viewBar.clientWidth + 2) return;
    const b = viewBar.getBoundingClientRect(), r = p.getBoundingClientRect();   // (the bar is not the button's offsetParent: measured on the screen)
    const to = Math.max(0, viewBar.scrollLeft + (r.left - b.left) - (viewBar.clientWidth - r.width) / 2);
    // while the slide for the choice before is still running, this one goes at once (a second slide begun then can lose
    // to the first, and the bar ends where the first was going)
    const slide = !RM.matches && performance.now() > sliding;
    viewBar.scrollTo({ left: to, behavior: slide ? 'smooth' : 'auto' });
    if (slide) sliding = performance.now() + 700;
  }
  function commit(m, v) {
    const before = figs.get(key(shown.m, shown.v)), next = figs.get(key(m, v));
    if (!next) return;
    clearTimeout(tidy);
    // a cross-fade still running is cut short: what was coming in stands whole, under the new one
    for (const f of figs.values()) if (f !== before && f !== next) f.classList.remove('is-on', 'is-leaving');
    if (before && before !== next) { before.classList.remove('is-on'); before.classList.toggle('is-leaving', !RM.matches); }
    next.classList.remove('is-leaving'); next.classList.add('is-on');
    shown = { m, v };
    pressed(); pending(); inSight();
    const e = entry(m, v);
    if (live && e) live.textContent = `${e.M.label}, ${(viewBtns.find(b => b.dataset.fleetView === v) || {}).textContent || v}. ${e.V.alt}`;
    tidy = setTimeout(() => { for (const f of figs.values()) f.classList.remove('is-leaving'); }, RM.matches ? 0 : FADE);
  }
  function choose(m, v) {
    if (!entry(m, v)) return;
    const mine = ++turn;
    want = { m, v };
    pending();
    if (m === shown.m && v === shown.v) return;            // back to what is on show: nothing on its way any more
    load(m, v).then(ok => {
      if (mine !== turn) return;                            // a later press has taken over
      if (!ok) { want = { ...shown }; pending(); if (live) live.textContent = 'That picture could not be loaded. Please try again.'; return; }
      commit(m, v);
    });
  }

  /* ---------- the two groups ---------- */
  const groups = [[modelBtns, b => [b.dataset.fleetModel, want.v]], [viewBtns, b => [want.m, b.dataset.fleetView]]];
  for (const [btns, pair] of groups) btns.forEach((b, k) => {
    b.addEventListener('click', () => choose(...pair(b)));
    // the pointer or the keyboard on a button: its pair is fetched, so the press finds it there
    for (const n of ['pointerenter', 'focus']) b.addEventListener(n, () => { const [m, v] = pair(b); fetched(m, v); }, { passive: true });
    b.addEventListener('keydown', e => {
      const n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (k + 1) % btns.length : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (k - 1 + btns.length) % btns.length : e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : -1;
      if (n < 0) return;
      e.preventDefault();
      btns[n].focus({ preventScroll: true }); choose(...pair(btns[n]));
    });
  });
  pressed();

  /* ---------- warming: near the screen, one file at a time: the shown vehicle's other views, then the other vehicles'
     same view (seven files; the rest only when their button is pointed at, focused or pressed) ---------- */
  let warmed = false;
  function warm() {
    if (warmed) return; warmed = true;
    const list = [];
    const add = (m, v) => { const k = key(m, v); if (!list.includes(k)) list.push(k); };
    for (const v of VIEWS) add(shown.m, v);
    for (const m of MODELS) add(m, shown.v);
    const idle = window.requestIdleCallback || (fn => setTimeout(fn, 120));
    const step = () => { const k = list.shift(); if (!k) return; const [m, v] = k.split('/'); fetched(m, v).then(() => idle(step)); };
    idle(step);
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); warm(); } }, { rootMargin: '120% 0px 120% 0px' });
    io.observe(fleet);
  } else addEventListener('load', warm, { once: true });

  /* ---------- the arrival ---------- */
  const text = fleet.querySelector('.fleet-hero-text'), foot = fleet.querySelector('.fleet-foot'), hand = fleet.querySelector('[data-fleet-hand]');
  // the section that comes over this one (the page's sections are sheets, each coming over the one before): its top
  let over = fleet.nextElementSibling; while (over && over.tagName !== 'SECTION') over = over.nextElementSibling;
  const seg = (v, a, b) => v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  const ease = v => v * v * (3 - 2 * v);
  const memo = new Map();
  const put = (name, v) => { const s = v.toFixed(3); if (memo.get(name) !== s) { memo.set(name, s); fleet.style.setProperty(name, s); } };
  let asked = false, geo;
  const inSection = el => { let y = 0, n = el; while (n && n !== fleet) { y += n.offsetTop; n = n.offsetParent; } return y; };
  // where things live (not where they are painted): the section's place in the document, its height, where it stops
  // (T: its top then), the next section's place, and the line's place in the section. Measured when the layout changes
  // (a resize, page:layout, the section's own size), never on a scroll
  function place() {
    const st = window.__stack, all = st && st.on && st.state ? st.state() : null, me = all && all.find(q => q.id === fleet.id), nx = all && over && all.find(q => q.id === over.id);
    geo = me && hand ? { F: me.F, T: me.T, next: nx ? nx.F : me.F + me.H, y: inSection(hand), h: hand.offsetHeight } : null;
  }
  function arrive() {
    asked = false;
    if (RM.matches) return;
    const vh = innerHeight || 1;
    const tT = seg(vh * 0.96 - text.getBoundingClientRect().top, 0, vh * 0.46);
    const tS = seg(vh * 0.98 - stage.getBoundingClientRect().top, 0, vh * 0.6);
    // the foot is the section's end: it has arrived by the time all of it is on the screen (the section is held there
    // while the next one comes over it, so its top goes no higher)
    const vr = foot ? foot.getBoundingClientRect() : null, tV = vr ? seg(vh - vr.top, 0, Math.min(vh * 0.3, vr.height * 0.86)) : 1;
    put('--a-text', ease(tT));
    put('--a-stage', ease(tS));
    put('--a-v', ease(tV));
    if (hand) {   // the pen: see THE HANDWRITTEN LINE above. Plain shares of the way: the strokes carry the pen's own pace
      if (geo === undefined) place();
      const nb = nav(), y = window.scrollY;
      let top, bottom, ot, rest;
      if (geo) { rest = geo.T + geo.y; top = Math.max(geo.F - y, geo.T) + geo.y; bottom = top + geo.h; ot = geo.next - y; }   // the sheet stops at T; the next one comes on at the page's own pace
      else { const h = hand.getBoundingClientRect(); rest = -1e6; top = h.top; bottom = h.bottom; ot = over ? over.getBoundingClientRect().top : 1e6; }
      // (rest: where the line stands once the section has stopped. In comfortable sight there, it is never taken back by
      //  the header; else it is gone by the time it comes to the header, or to where it stops just under it)
      const inSight = rest - nb >= 40, up = seg(vh * 0.9 - top, 0, vh * 0.36), head = inSight ? 1 : seg(top - Math.max(rest + 1, nb + 2), 0, vh * 0.14), cov = seg(ot - bottom, 14, 14 + vh * 0.2);
      put('--hw', hand.offsetWidth ? Math.min(up, head, cov) : 1);
    }
  }
  const ask = () => { if (!asked) { asked = true; raf(arrive); } };
  const again = () => { geo = undefined; ask(); };   // the layout may have changed: the places are measured anew
  const still = () => {
    if (!RM.matches) return ask();
    for (const n of ['--a-text', '--a-stage', '--a-v', '--hw']) fleet.style.removeProperty(n);
    memo.clear();
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', again, { passive: true });
  addEventListener('pageshow', again);
  addEventListener('page:layout', again);   // something above changed height (stack.js says so once it has measured)
  if (window.ResizeObserver) new ResizeObserver(again).observe(fleet);
  if (RM.addEventListener) RM.addEventListener('change', still); else if (RM.addListener) RM.addListener(still);
  // the keyboard inside the section: everything stands arrived while it is there (fleet.css: is-focus)
  fleet.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) fleet.classList.add('is-focus'); });
  fleet.addEventListener('focusout', e => { if (!fleet.contains(e.relatedTarget)) fleet.classList.remove('is-focus'); });

  arrive();
  const num = n => { const v = fleet.style.getPropertyValue(n); return v === '' ? 1 : +v; };
  const on = () => { const f = box.querySelector('.fleet-view.is-on'); const img = f && f.querySelector('img'); return f ? { pair: f.dataset.pair, alt: img.alt, src: img.currentSrc, ok: img.complete && img.naturalWidth > 0 } : null; };
  window.__fleet = {
    choose: (m, v) => choose(m, v), show: v => choose(want.m, v), model: m => choose(m, want.v),
    state: () => ({ shown: key(shown.m, shown.v), want: key(want.m, want.v), on: on(), figures: Array.from(figs.keys()), fetched: Array.from(gets.keys()), t: ['--a-text', '--a-stage', '--a-v'].map(num), hw: num('--hw') })
  };
})();
;
/* ===== story.js (review/src/js/story.js) ===== */
/* Our Story's handwriting (review/sections/story.js): the coast road draws, then the three place names are written.
   The story map is review/src/js/story-map.js; the three places are review/src/js/notes.js.

   (2026-10-13) WRITTEN AND TAKEN BACK WITH THE PAGE, BOTH WAYS, EVERY TIME. Until now the drawing was written once,
   when it first came on screen, and then stood for good. Now the pen is one number on the drawing, --hw (0 nothing
   written, 1 all of it: review/src/css/story.css), and this file says it from where the drawing stands on the screen,
   as the Sprinter's handwritten line is said (review/src/js/fleet.js):
     coming up    from 0 when its top is nine tenths down the screen to 1 when it is a little under the middle (or,
                  where the section stops with the drawing lower than that, just before it stops: it rests written);
     going up     back to 0 as it comes up to the header, where the section is tall enough for it to go under the
                  header before the section stops (the chart open); where the section stops with the drawing in
                  comfortable sight this measure is simply 1: a drawing standing in view is never left half-written;
     covered      back to 0 as the top of the section that comes over this one comes up to its foot (over an eighth
                  of the screen, or over the room there is between the drawing's foot and the section's own, where
                  that is less: with the next section still at this one's foot, the drawing is whole).
   That is where the pen is ASKED to be. Where it is, follows at a hand's pace: the whole drawing takes no less than
   WRITE ms to be written and UNWRITE ms to be taken back, however fast the page was thrown, so a quick scroll still
   shows a hand writing, and a slow one moves the pen with the finger. Out of sight nothing is played: the pen is
   simply put where it is asked to be. It never finishes for good: every visit writes it again, from above or from
   below, and a turn half-way goes on from the stroke the pen is at.
   The places are read as fleet.js reads them: where the section lives in the document and where it stops (the page's
   sheets say so, review/src/js/stack.js), so the section leaning back as it is covered moves nothing. With no sheets
   the drawing's own box is read.
   The words are masked only while the pen is on its way (written, they stand whole, whatever the pens covered); the
   pens are fitted to the words as they really stand; nothing is written before the script face is in.
   With reduced motion nothing is driven and the drawing stands whole. motion.js has no part in it any more. */
(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const raf = fn => requestAnimationFrame(fn);
  const route = document.querySelector('.ourstory .os-route');
  if (!route || !window.requestAnimationFrame || !(window.CSS && CSS.supports && CSS.supports('opacity', 'clamp(0,1,1)'))) return;
  const WRITE = 3400, UNWRITE = 1100;
  const sec = route.closest('section');
  const texts = [...route.querySelectorAll('text[data-pen]')];
  let masked = false;
  const mask = on => { if (on === masked) return; masked = on; texts.forEach(t => { if (on) t.setAttribute('mask', 'url(#' + t.dataset.pen + ')'); else t.removeAttribute('mask'); }); };
  // the drawing was composed for the script face's own widths. A stand-in face is wider: its word is set smaller, to
  // the room the name was given, and each pen is stretched to its word as it really stands
  const fit = () => texts.forEach(t => {
    const want = parseFloat(t.dataset.w);
    let is = t.getComputedTextLength();
    if (!(want > 0 && is > 0)) return;
    if (is > want * 1.08) { t.style.fontSize = (parseFloat(getComputedStyle(t).fontSize) * want / is).toFixed(2) + 'px'; is = t.getComputedTextLength(); }
    const pen = route.querySelector('#' + t.dataset.pen + ' .os-pen');
    if (pen) pen.setAttribute('transform', 'scale(' + Math.max(.6, Math.min(2.4, is / want)).toFixed(3) + ' 1)');
  });
  // a face that arrives late (after the 3.5 s below): the words go back to their own size and are measured again
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { texts.forEach(t => t.style.removeProperty('font-size')); fit(); });
  // the script face is in, or has failed, or 3.5 s have passed: a word must not be written in one face and jump to another
  const ready = () => {
    if (!texts.length || !document.fonts || !document.fonts.load) return Promise.resolve();
    const face = getComputedStyle(texts[0]).fontFamily.split(',')[0].trim();
    const load = document.fonts.load('40px ' + face, 'Sorrento Positano Amalfi').catch(() => {}).then(() => document.fonts.ready);
    return Promise.race([load, new Promise(r => setTimeout(r, 3500))]).then(() => new Promise(r => raf(r)));
  };

  // the section that comes over this one (the page's sections are sheets, each coming over the one before): its top
  let over = sec && sec.nextElementSibling; while (over && over.tagName !== 'SECTION') over = over.nextElementSibling;
  const nav = () => { const n = document.querySelector('.nav'); return n ? n.getBoundingClientRect().bottom : 76; };
  const seg = (v, a, b) => v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  const inSection = el => { const a = el.getBoundingClientRect(), b = sec.getBoundingClientRect(); return a.top - b.top; };   // (an svg has no offsetTop: both boxes are read in the same frame, so the section's own lean cancels to under a pixel)
  let geo, faceIn = false, want = 0, is = 0, said = '', running = false, last = 0, seen = true;
  // where things live (not where they are painted): measured when the layout changes, never on a scroll
  function place() {
    const st = window.__stack, all = st && st.on && st.state ? st.state() : null, me = all && sec && all.find(q => q.id === sec.id), nx = all && over && all.find(q => q.id === over.id);
    geo = me ? { F: me.F, T: me.T, next: nx ? nx.F : me.F + me.H, y: st.flowTop ? st.flowTop(route) - me.F : inSection(route), h: route.getBoundingClientRect().height } : null;
    if (geo) geo.gap = me.H - geo.y - geo.h;                    // the room between the drawing's foot and the section's own
  }
  // where the pen is asked to be, from where the page is
  function ask() {
    if (geo === undefined) place();
    const vh = innerHeight || 1, nb = nav(), y = window.scrollY;
    let top, bottom, ot, rest;
    let gap;
    if (geo) { rest = geo.T + geo.y; top = Math.max(geo.F - y, geo.T) + geo.y; bottom = top + geo.h; ot = geo.next - y; gap = geo.gap; }
    else { const h = route.getBoundingClientRect(); rest = -1e6; top = h.top; bottom = h.bottom; ot = over ? over.getBoundingClientRect().top : 1e6; gap = sec ? sec.getBoundingClientRect().bottom - h.bottom : 1e6; }
    const from = vh * 0.9, to = Math.min(from - 40, Math.max(vh * 0.54, rest + 8));
    const inSight = rest - nb >= 40, up = seg(from - top, 0, from - to), head = inSight ? 1 : seg(top - Math.max(rest + 1, nb + 2), 0, vh * 0.14), cov = seg(ot - bottom, 6, 6 + Math.max(24, Math.min(vh * 0.12, gap - 16)));
    seen = bottom > 0 && top < vh && ot > top;
    want = faceIn && route.getBoundingClientRect().width ? Math.min(up, head, cov) : 0;
  }
  const put = v => { const s = v.toFixed(4); if (s !== said) { said = s; route.style.setProperty('--hw', s); } mask(v < 0.9995); };
  function frame(now) {
    running = false;
    if (RM.matches) return;
    ask();
    const dt = Math.min(64, Math.max(0, now - last)); last = now;
    // out of sight nothing is played; in sight the pen goes at a hand's pace towards where it is asked to be
    if (!seen) is = want;
    else if (want > is) is = Math.min(want, is + dt / WRITE);
    else if (want < is) is = Math.max(want, is - dt / UNWRITE);
    put(is);
    if (is !== want) go();
  }
  function go() { if (!running) { running = true; raf(frame); } }
  const start = () => { last = performance.now(); go(); };
  const again = () => { geo = undefined; start(); };   // the layout may have changed: the places are measured anew
  const still = () => {
    if (!RM.matches) return again();
    route.style.removeProperty('--hw'); said = ''; is = want = 0; mask(false);
  };
  if (!RM.matches) { put(0); }                                  // waits unwritten until the face is in and the page says where it stands
  ready().then(() => { faceIn = true; fit(); again(); }, () => { faceIn = true; again(); });
  addEventListener('scroll', start, { passive: true });
  addEventListener('resize', again, { passive: true });
  addEventListener('pageshow', again);
  addEventListener('page:layout', again);                        // something changed height (stack.js says so once it has measured)
  if (window.ResizeObserver && sec) new ResizeObserver(again).observe(sec);
  if (RM.addEventListener) RM.addEventListener('change', still); else if (RM.addListener) RM.addListener(still);
  window.__storyRoute = { state: () => ({ want, is, seen, masked, hw: route.style.getPropertyValue('--hw'), face: faceIn }), WRITE, UNWRITE };
})();
;
/* ===== reviews.js (review/src/js/reviews.js) ===== */
/* The reviews (#proof; review/sections/reviews.js, review/src/css/reviews.css): the arrival, the leaving, and the phones'
   row of windows.
   It has no part in the windows' floating. That is motion.js and the float's own rules, on .m-float > .m-tilt >
   .m-breathe; this file never reads or writes those three layers, their classes or their animations. What it moves is
   the list item each float sits in, the words above, and the band at the foot.
   The arrival and the leaving are not played once: they are read, every frame the page moves, from where the heading
   block, each window's place and the ivory band stand on the screen, and from how far the next section has come up
   over this one (the page's overlapping sections: stack.js), and written as numbers from 0 to 1 that the stylesheet
   turns into the rise and the clearing. The same place on the page always gives the same picture, down the page and back
   up, however fast the direction changes. Once the next section has begun to cover the reviews their arrival is whole
   by definition (the section is then tilted back by stack.js, and its boxes are no measure of anything).
   Each arrival is sized so that it is finished by the time the section holds: nothing is still on its way while the
   reviews are in place to be read. It scrolls nothing and stops nothing.
   On phones the windows are a row that is swiped, one to the screen: the two arrows and a mark for each of the four go
   to a window; the row itself is the browser's own sideways scroll, so a finger moving up or down still moves the page.
   Without this script everything stands arrived, and the row is still swiped. */
(() => {
  'use strict';
  const D = document;
  const sec = D.querySelector('.reviews');
  const row = sec && sec.querySelector('[data-rv-row]');
  if (!row) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const raf = fn => requestAnimationFrame(fn);
  const items = Array.from(row.querySelectorAll('.rv-item'));
  const top = sec.querySelector('.reviews-top'), foot = sec.querySelector('.reviews-foot');

  /* ---------- the windows as a swipe row (phones) ---------- */
  const arrows = Array.from(sec.querySelectorAll('[data-rv-go]')), dotBox = sec.querySelector('[data-rv-dots]');
  const dots = dotBox ? Array.from(dotBox.querySelectorAll('[data-rv-dot]')) : [];
  const swipes = () => /auto|scroll/.test(getComputedStyle(row).overflowX) && row.scrollWidth > row.clientWidth + 4;
  const rests = () => { const max = row.scrollWidth - row.clientWidth, x0 = items[0].offsetLeft; return items.map(f => Math.max(0, Math.min(max, f.offsetLeft - x0))); };
  let at = 0, tick = false, rowOn = false;
  const set = i => {
    at = i;
    dots.forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    arrows.forEach(b => b.setAttribute('aria-disabled', String(+b.dataset.rvGo < 0 ? i === 0 : i === items.length - 1)));
  };
  const follow = () => { tick = false; if (!rowOn) return; const r = rests(), x = row.scrollLeft; let best = 0; r.forEach((v, k) => { if (Math.abs(v - x) < Math.abs(r[best] - x) - .5) best = k; }); if (best !== at) set(best); };
  const go = i => { i = Math.max(0, Math.min(items.length - 1, i)); set(i); row.scrollTo({ left: rests()[i], behavior: RM.matches ? 'auto' : 'smooth' }); };
  row.addEventListener('scroll', () => { if (!tick) { tick = true; raf(follow); } }, { passive: true });
  arrows.forEach(b => b.addEventListener('click', () => go(at + +b.dataset.rvGo)));
  dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
  const mode = () => {
    rowOn = swipes();
    arrows.forEach(b => { b.hidden = !rowOn; });
    if (dotBox) dotBox.hidden = !rowOn;
    sec.classList.toggle('is-row', rowOn);
    if (rowOn) follow(); else at = 0;
  };
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { mode(); ask(); }, 120); });
  set(0);

  /* ---------- the arrival and the leaving ---------- */
  const seg = (v, a, b) => v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  const ease = v => v * v * (3 - 2 * v), r3 = v => Math.round(v * 1000) / 1000;
  const EPS = 0.004;   // the next section's first few pixels over this one: still at rest
  const NAMES = ['--a-k', '--a-h', '--a-m', '--a-q', '--a-c', '--a-f', '--a-g', '--x-t'];
  const memo = new Map();
  let wrote = false, again = false;
  const put = (el, key, name, v) => { const s = v.toFixed(3); if (memo.get(key) !== s) { memo.set(key, s); el.style.setProperty(name, s); wrote = true; } };
  let asked = false, landed = false, next;
  const nextOf = () => { const st = window.__stack, list = st && st.sections ? Array.from(st.sections) : []; const i = list.indexOf(sec); return i >= 0 ? list[i + 1] || null : null; };
  function read() {
    asked = false;
    if (RM.matches) return;
    const st = window.__stack, stacked = !!(st && st.on);
    const vh = innerHeight || 1, svh = stacked && st.svh ? st.svh : vh, H = sec.offsetHeight;
    // how far the next section has come up over this one: nothing while this one is on its way or at rest, 1 when it is covered
    if (next === undefined && st) next = nextOf();
    // (2026-10-12: the Journal continues this section's ground and no longer rises over it, data-stk-join: nothing comes over it, so nothing leaves)
    const p = stacked && next && !next.hasAttribute('data-stk-join') ? Math.max(0, Math.min(1, 1 - next.getBoundingClientRect().top / Math.max(1, Math.min(svh, H)))) : 0;
    const v = [1, 1, 1, 1, 1, 1, 1, 0], e = items.map(() => 1), o = items.map(() => 0);
    // stack.js clears its tilt in its own frame, after this one: while the section still carries it, its boxes are
    // no measure, so the arrival is left whole for this frame and read again in the next
    const tilted = !!(sec.style.transform || sec.style.opacity);
    if (p <= EPS && tilted) again = true;
    else if (p <= EPS) {
      const sr = sec.getBoundingClientRect(), tr = top.getBoundingClientRect(), rr = row.getBoundingClientRect(), fr = foot.getBoundingClientRect();
      const hold = stacked ? Math.min(0, svh - H) : null;                 // where the section's top stands when it holds
      // an arrival that starts when a block's top is "from" down the screen runs over "most" of scrolling, or over less
      // where the section holds before that: it is whole at the holding point at the latest
      const span = (y, from, most) => hold === null ? most : Math.max(60, Math.min(most, from - (hold + y - sr.top)));
      const tT = seg(vh * 0.94 - tr.top, 0, span(tr.top, vh * 0.94, vh * 0.62));
      v[0] = ease(seg(tT, 0, 0.45)); v[1] = ease(seg(tT, 0.08, 0.58)); v[2] = ease(seg(tT, 0.3, 0.66)); v[3] = ease(seg(tT, 0.38, 0.96)); v[4] = ease(seg(tT, 0.66, 1));
      // each window by its own place in the list's layout (where it will rest, not where its arrival has it now); the
      // windows that stand side by side follow each other, a good part of one arrival inside the next
      const y0 = items[0].offsetTop, tops = items.map(it => it.offsetTop - y0);
      let col = 0;
      items.forEach((it, i) => {
        col = i && tops[i] === tops[i - 1] ? col + 1 : 0;
        const y = rr.top + tops[i], t = seg(vh * 0.98 - y, 0, span(y, vh * 0.98, vh * 0.5)), a = rowOn ? 0.1 : 0.14 * col, len = rowOn ? 0.8 : 1 - 0.14 * 3;
        e[i] = ease(seg(t, a, a + len));
      });
      const tF = seg(vh - fr.top, 0, hold === null ? Math.min(vh * 0.3, fr.height) : Math.max(30, Math.min(vh * 0.3, (vh - (hold + fr.top - sr.top)) * 0.9)));
      v[5] = ease(seg(tF, 0, 0.7)); v[6] = ease(seg(tF, 0.25, 1));
    } else {
      v[7] = ease(seg(p, 0.3, 0.82));
      const n = items.length;
      items.forEach((it, i) => { const a = 0.04 + 0.04 * (n - 1 - i); o[i] = ease(seg(p, a, a + 0.42)); });
    }
    wrote = false;
    NAMES.forEach((name, i) => put(sec, name, name, v[i]));
    items.forEach((it, i) => { put(it, 'e' + i, '--e', e[i]); put(it, 'o' + i, '--o', o[i]); });
    const now = p <= EPS && v.every((x, i) => r3(x) === (i === 7 ? 0 : 1)) && e.every(x => r3(x) === 1);
    if (now !== landed) { landed = now; sec.classList.toggle('is-landed', now); }
    // read once more whenever something moved: the page has stopped only when a frame changes nothing, so no state
    // between two places can be left standing after a fast change of direction
    if (wrote || again) { again = false; ask(); }
  }
  const ask = () => { if (!asked) { asked = true; raf(read); } };
  const still = () => {
    if (!RM.matches) return ask();
    for (const n of NAMES) sec.style.removeProperty(n);
    items.forEach(it => { it.style.removeProperty('--e'); it.style.removeProperty('--o'); });
    memo.clear(); sec.classList.remove('is-landed'); landed = false;
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('page:layout', ask);   // something above changed height (stack.js says so once it has measured)
  addEventListener('resize', ask, { passive: true });
  addEventListener('load', () => { mode(); ask(); }, { once: true });
  if (window.ResizeObserver) { const ro = new ResizeObserver(ask); ro.observe(sec); if (sec.previousElementSibling) ro.observe(sec.previousElementSibling); }
  if (RM.addEventListener) RM.addEventListener('change', still); else if (RM.addListener) RM.addListener(still);
  // the keyboard inside the section: everything stands arrived while it is there (reviews.css: is-focus)
  sec.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) sec.classList.add('is-focus'); });
  sec.addEventListener('focusout', e => { if (!sec.contains(e.relatedTarget)) sec.classList.remove('is-focus'); });

  mode();
  read();
  window.__reviews = { go, state: () => ({ row: rowOn, at, landed, a: NAMES.map(n => +(sec.style.getPropertyValue(n) || (n === '--x-t' ? 0 : 1))), e: items.map(it => +(it.style.getPropertyValue('--e') || 1)), o: items.map(it => +(it.style.getPropertyValue('--o') || 0)) }) };
})();
;
/* ===== faq.js (review/src/js/faq.js) ===== */
/* FAQ (#faq) as a travel dossier (review/sections/faq.js, review/src/css/faq.css).
   Tabs      three, a proper tab list (arrows, Home, End). Choosing one changes the front sheet in two short steps: the
             group on show steps back and dims, then it is gone and the chosen group comes forward from under its tab.
             The two are never on the sheet together, a group that is leaving cannot be pressed, the sheet's height
             follows smoothly, and every delayed step carries the number of the press that asked for it, so fast presses
             always end on the last one.
   Answers   a question is a button; its answer opens the sheet where it stands (the stylesheet's own transitions). One
             is open at a time. The question that was pressed stays where it was pressed: while the answers move, its
             place on the screen is read each frame and the page is put right by the difference. A shut answer is
             hidden, so nothing in it can be reached.
   Terms     the cancellation card's short list gives way to the terms in full, in place, and back (Close, or Escape
             while the keyboard is in the card). A page opened on #policy, or sent there by the footer, finds them open.
   Arrival   not played once: read, every frame the page moves, from where the head, the dossier and the card stand on
             the screen, and written as numbers from 0 to 1 that the stylesheet turns into the sheets' rise. The same
             place on the page always gives the same picture, down the page and back up. What the visitor chose (the
             tab, the open answer, the terms) is another matter and is never touched by it.
   Nothing here scrolls the page except to keep a pressed question under the finger, and nothing stops it. */
(() => {
  'use strict';
  const D = document;
  const faq = D.querySelector('.faq');
  const fq = faq && faq.querySelector('[data-fq]');
  if (!fq) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const raf = fn => requestAnimationFrame(fn);
  const later = (ms, fn) => setTimeout(fn, RM.matches ? 0 : ms);

  /* ---------- the tabs ---------- */
  const tabs = Array.from(fq.querySelectorAll('[data-fq-tab]'));
  const panels = Array.from(fq.querySelectorAll('[data-fq-panel]'));
  const wrap = fq.querySelector('[data-fq-panels]');
  let at = 0, shown = 0, turn = 0, grow = null;
  panels.forEach((p, k) => { p.hidden = k !== 0; });
  function choose(i, focus) {
    i = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); if (k === i) t.removeAttribute('tabindex'); else t.setAttribute('tabindex', '-1'); });
    if (focus) tabs[i].focus({ preventScroll: true });
    if (i === at) return;
    at = i;
    const mine = ++turn, h0 = wrap.getBoundingClientRect().height;
    panels[shown].classList.remove('is-in', 'is-coming');
    panels[shown].classList.add('is-leaving');
    later(170, () => {
      if (mine !== turn) return;
      panels.forEach((p, k) => { p.hidden = k !== i; p.classList.remove('is-leaving', 'is-coming', 'is-in'); });
      shown = i;
      const to = panels[i];
      if (RM.matches) return;
      to.classList.add('is-coming');
      // the sheet's height: from what it was to what the chosen group needs
      if (grow) { grow.cancel(); grow = null; }
      const h1 = wrap.getBoundingClientRect().height;
      if (wrap.animate && Math.abs(h1 - h0) > 1) {
        wrap.style.overflow = 'hidden';
        grow = wrap.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 440, easing: 'cubic-bezier(.3,.08,.2,1)' });
        const g = grow;
        g.onfinish = g.oncancel = () => { if (grow === g) { grow = null; wrap.style.overflow = ''; } };
      }
      raf(() => raf(() => { if (mine !== turn) return; to.classList.add('is-in'); to.classList.remove('is-coming'); later(480, () => { if (mine === turn) to.classList.remove('is-in'); }); }));
    });
  }
  tabs.forEach((t, k) => {
    t.addEventListener('click', () => choose(k));
    t.addEventListener('keydown', e => {
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (step) { e.preventDefault(); choose(at + step, true); }
      else if (e.key === 'Home') { e.preventDefault(); choose(0, true); }
      else if (e.key === 'End') { e.preventDefault(); choose(tabs.length - 1, true); }
    });
  });

  /* ---------- the answers ---------- */
  const items = Array.from(fq.querySelectorAll('[data-fq-item]')).map(el => ({ el, q: el.querySelector('.fq-q'), a: el.querySelector('.fq-a'), open: false, n: 0 }));
  items.forEach(it => { it.a.hidden = true; });
  function set(it, on) {
    if (it.open === on) return;
    it.open = on;
    const mine = ++it.n;
    it.q.setAttribute('aria-expanded', String(on));
    if (on) { it.a.hidden = false; void it.a.offsetHeight; it.el.classList.add('is-open'); }
    else { it.el.classList.remove('is-open'); later(500, () => { if (mine === it.n && !it.open) it.a.hidden = true; }); }
  }
  // the pressed question stays where it was pressed while the answers above and below it move
  let keep = 0;
  function hold(q) {
    const id = ++keep, y0 = q.getBoundingClientRect().top, until = performance.now() + (RM.matches ? 80 : 640);
    let done = false;
    const off = () => { done = true; for (const n of ['wheel', 'touchstart', 'keydown']) removeEventListener(n, off, true); };
    for (const n of ['wheel', 'touchstart', 'keydown']) addEventListener(n, off, { passive: true, capture: true });
    const f = () => {
      if (done || id !== keep) return off();
      const shift = q.getBoundingClientRect().top - y0;
      if (Math.abs(shift) > 0.5) scrollBy({ top: shift, left: 0, behavior: 'instant' });
      if (performance.now() < until) raf(f); else off();
    };
    raf(f);
  }
  items.forEach(it => it.q.addEventListener('click', () => {
    const on = !it.open;
    // a section held under the next sheet does not move with the page: it is put back on its holding point first, so
    // the answer opens in a section that stands in the page's own flow
    const st = window.__stack && window.__stack.on && window.__stack.state ? window.__stack.state().find(s => s.id === faq.id) : null;
    if (st && st.C > 1 && scrollY > st.pinY + 1) scrollTo({ top: Math.floor(st.pinY), left: 0, behavior: 'instant' });
    if (on) for (const o of items) if (o !== it && o.open) set(o, false);
    hold(it.q);
    set(it, on);
  }));

  /* ---------- the cancellation terms ---------- */
  const card = faq.querySelector('[data-fq-card]');
  const short = card && card.querySelector('[data-fq-short]'), full = card && card.querySelector('[data-fq-full]');
  const openBtn = card && card.querySelector('[data-fq-terms]'), closeBtn = card && card.querySelector('[data-fq-terms-close]');
  let terms = false, tn = 0;
  function showTerms(on, opts) {
    if (!short || !full || terms === on) return;
    terms = on;
    const mine = ++tn, a = on ? full : short, b = on ? short : full, now = !!(opts && opts.now) || RM.matches;
    openBtn.setAttribute('aria-expanded', String(on));
    // at once (a page opened on #policy): the card has its full height before the page settles on it
    if (opts && opts.now) { card.classList.add('is-now'); raf(() => raf(() => card.classList.remove('is-now'))); }
    a.hidden = false; void a.offsetHeight;
    a.classList.add('is-open'); b.classList.remove('is-open');
    setTimeout(() => { if (mine === tn) b.hidden = true; }, now ? 0 : 540);
    if (opts && opts.focus) { const t = on ? closeBtn : openBtn; setTimeout(() => { if (mine === tn && t) t.focus({ preventScroll: true }); }, now ? 0 : 120); }
  }
  if (short && full) {
    short.classList.add('is-open'); full.hidden = true;
    openBtn.addEventListener('click', () => showTerms(true, { focus: true }));
    closeBtn.addEventListener('click', () => showTerms(false, { focus: true }));
    D.addEventListener('keydown', e => { if (e.key === 'Escape' && terms && !e.defaultPrevented && card.contains(D.activeElement)) { e.preventDefault(); showTerms(false, { focus: true }); } });
    const byHash = now => { if (location.hash === '#policy') showTerms(true, { now }); };
    addEventListener('hashchange', () => byHash(false));
    D.addEventListener('click', e => { const l = e.target.closest ? e.target.closest('a[href$="#policy"]') : null; if (l) showTerms(true); });
    byHash(true);
  }

  /* ---------- the note in the margin: the pen's path through the words ---------- */
  const handSvg = fq.querySelector('[data-fq-hand]');
  function pen() {
    if (!handSvg || RM.matches || handSvg.classList.contains('is-penned')) return;
    const text = handSvg.querySelector('.fq-hand-t'), path = handSvg.querySelector('.fq-pen');
    let w = 0;
    try { w = text.getComputedTextLength(); } catch (e) { return; }
    if (!(w > 20)) return;
    // up-strokes leaning with the hand, down-strokes back to the line, a little past the last letter for its tail
    const FS = parseFloat(getComputedStyle(text).fontSize) || 46, lean = FS * .3, low = FS * .26, step = FS * .23, n = Math.ceil((w + FS * .5) / step);
    let x = -FS * .34, d = 'M' + x.toFixed(1) + ' ' + low.toFixed(1);
    for (let i = 0; i < n; i++) { const high = -FS * (i < 3 ? .9 : (i % 3 === 1 ? .74 : .6)); d += 'L' + (x + lean).toFixed(1) + ' ' + high.toFixed(1) + 'L' + (x + step).toFixed(1) + ' ' + low.toFixed(1); x += step; }
    path.setAttribute('d', d);
    path.setAttribute('stroke-width', (step * 1.6).toFixed(1));
    text.setAttribute('mask', 'url(#fq-pen-mask)');
    handSvg.classList.add('is-penned');
  }
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(pen); else pen();

  /* ---------- the arrival ---------- */
  const head = faq.querySelector('.faq-head');
  const seg = (v, a, b) => v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  const ease = v => v * v * (3 - 2 * v);
  const memo = {};
  const put = (name, v) => { const s = v.toFixed(3); if (memo[name] !== s) { memo[name] = s; faq.style.setProperty(name, s); } };
  let asked = false, landed = false;
  function arrive() {
    asked = false;
    if (RM.matches) return;
    const vh = innerHeight || 1;
    // each block by its own place: the head as the section comes onto the screen, the dossier and the card as they do
    const tH = seg(vh * 0.96 - head.getBoundingClientRect().top, 0, vh * 0.42);
    const tD = seg(vh * 0.98 - fq.getBoundingClientRect().top, 0, vh * 0.66);
    const tC = card ? seg(vh * 0.98 - card.parentNode.getBoundingClientRect().top, 0, vh * 0.4) : 1;
    put('--t-head', ease(tH));
    put('--t-spine', ease(seg(tD, 0, .36)));
    put('--t-b', ease(seg(tD, .1, .56)));
    put('--t-a', ease(seg(tD, .17, .64)));
    put('--t-sheet', ease(seg(tD, .26, .78)));
    put('--t-tabs', ease(seg(tD, .58, .9)));
    put('--t-rows', seg(tD, .62, 1));
    put('--t-hand', seg(tD, .56, 1));
    put('--t-card', ease(tC));
    const now = tD >= 1;
    if (now !== landed) { landed = now; faq.classList.toggle('is-landed', now); }
  }
  const ask = () => { if (!asked) { asked = true; raf(arrive); } };
  const still = () => {
    if (!RM.matches) return ask();
    for (const n of Object.keys(memo)) { faq.style.removeProperty(n); delete memo[n]; }
    faq.classList.remove('is-landed'); landed = false;
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('page:layout', ask);   // something above changed height (stack.js says so once it has measured)
  addEventListener('resize', ask, { passive: true });
  if (window.ResizeObserver && faq.previousElementSibling) new ResizeObserver(ask).observe(faq.previousElementSibling);
  if (RM.addEventListener) RM.addEventListener('change', still); else if (RM.addListener) RM.addListener(still);
  // the keyboard inside the section: everything stands arrived while it is there
  faq.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) faq.classList.add('is-focus'); });
  faq.addEventListener('focusout', e => { if (!faq.contains(e.relatedTarget)) faq.classList.remove('is-focus'); });
  // the back sheets breathe only while the section is on the screen
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { faq.classList.toggle('is-live', es[es.length - 1].isIntersecting); }, { rootMargin: '10% 0px 10% 0px' }).observe(fq);

  fq.setAttribute('data-fq', 'ready');
  arrive();
  window.__faq = { choose: i => choose(i), toggle: n => { const it = items[n]; if (it) it.q.click(); }, terms: on => showTerms(on), state: () => ({ tab: at, shown, open: items.map((it, k) => it.open ? k : -1).filter(k => k >= 0), terms, t: Object.assign({}, memo), landed }) };
})();
;
/* ===== contact.js (review/src/js/contact.js) ===== */
/* Contact (#contact). Two small things; the form's sending and the ambient film are main.js's.
   1. The thank-you's way back. main.js hands the letter to the visitor's mail app and replaces the fields with the
      thank-you, but the page cannot know whether a mail app opened (webmail, no default client). So the address in the
      thank-you carries the same letter (same address, subject and lines as main.js composed), and "Back to your message"
      brings the fields back, still filled, to be read, copied or sent again.
   2. The arrival (2026-10-12). The two panes, the left pane's lines and the footer's blocks are not played once: they
      are read, every frame the page moves, from where each stands on the screen, and written as numbers from 0 to 1
      that the stylesheets turn into the rise and the clearing (--p1, --p2, --c1 to --c5 on .contact; --f1 to --f4 and
      --fl on the footer). The same place on the page gives the same picture, down the page and back up. Nothing of the
      form is rebuilt, moved in the document or touched: what is typed, and the focus, are never this script's business.
      While the keyboard or a finger is inside the section the stylesheet holds everything arrived and still
      (.contact:focus-within), whatever this script writes.
   3. The handwritten flourish. Its pen (a stroke in the mask, pathLength 1) is as far along as the page says: --w,
      forward as the words come up the screen and back as they go down again, with a long stretch in which they stand
      fully written. It is this script's alone (the flourish carries no data-m: motion.js does not write it). Only once
      the script face has arrived; before that, without this script, and under reduced motion the words stand whole.
   The rim's light on the two panes (contact.css) runs only while the section is on the screen (.is-on). */
(() => {
  'use strict';

  /* ---------- 1. the thank-you's way back ---------- */
  const form = document.getElementById('enquiry');
  if (form) {
    const mail = form.querySelector('.contact-else-mail a');
    const backRow = form.querySelector('.contact-else-back');
    const back = form.querySelector('.contact-back');
    const fields = form.querySelector('.contact-fields');
    // main.js's listener was added first (its script comes first): by now it has refused an invalid form or marked a sent one
    form.addEventListener('submit', () => {
      if (!mail || !form.classList.contains('sent') || !form.dataset.to) return;
      const lines = [];
      for (const [k, v] of new FormData(form).entries()) {
        if (k === '_hp' || !String(v).trim()) continue;
        const field = form.querySelector('[name="' + k + '"]');
        lines.push((field && field.dataset.label ? field.dataset.label : k) + ': ' + String(v).trim());
      }
      mail.href = 'mailto:' + form.dataset.to + '?subject=' + encodeURIComponent(form.dataset.subject || 'Enquiry') + '&body=' + encodeURIComponent(lines.join('\n') + '\n');
    });
    if (back && backRow && fields) {
      backRow.hidden = false;   // offered only when this script is here to do it
      back.addEventListener('click', () => {
        form.classList.remove('sent');
        // the fields are back and the box is tall again: its top comes under the header if it is not on screen, and the
        // keyboard's place is the start of the fields (not inside one: a phone would open its keyboard over the text)
        fields.setAttribute('tabindex', '-1');
        fields.focus({ preventScroll: true });
        const r = form.getBoundingClientRect();
        if (r.top < 96 || r.bottom > innerHeight) form.scrollIntoView({ block: r.height > innerHeight - 96 ? 'start' : 'nearest', behavior: 'instant' });
      });
    }
  }

  /* ---------- 2. the arrival, and 3. the handwriting ---------- */
  const sec = document.querySelector('.contact');
  if (!sec) return;
  const words = sec.querySelector('.contact-words'), hand = sec.querySelector('.contact-hand'), pen = hand && hand.querySelector('[data-pen]');
  const foot = document.querySelector('footer.site-foot');
  if (!words || !form) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const raf = fn => requestAnimationFrame(fn);
  const seg = (v, a, b) => v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  const ease = v => v * v * (3 - 2 * v), r3 = v => Math.round(v * 1000) / 1000;
  const SEC = ['--p1', '--p2', '--c1', '--c2', '--c3', '--c4', '--c5', '--w'], FOOT = ['--f1', '--f2', '--f3', '--f4', '--fl'];
  const memo = new Map();
  let wrote = false, asked = false, landed = false, penOn = false, done = true;
  const put = (el, name, v) => { const s = v.toFixed(3); if (memo.get(name) !== s) { memo.set(name, s); el.style.setProperty(name, s); wrote = true; } };
  // where a box will rest, not where its arrival has it now: its place in the layout under the section's top
  const within = (el, root) => { let y = 0; for (let e = el; e && e !== root; e = e.offsetParent) y += e.offsetTop; return y; };
  function read() {
    asked = false;
    if (RM.matches) return;
    const vh = innerHeight || 1, top = sec.getBoundingClientRect().top;
    const yW = top + within(words, sec), yF = top + within(form, sec), side = Math.abs(yW - yF) < 40;
    // the left pane from the moment its top is 96% down the screen, over half a screen of scrolling; the right one a
    // little after it where they stand side by side, and by its own place where it stands under it
    const tW = seg(vh * 0.96 - yW, 0, vh * 0.5), tF = side ? seg(vh * 0.96 - yF, vh * 0.07, vh * 0.57) : seg(vh * 0.98 - yF, 0, vh * 0.46);
    const v = [ease(tW), ease(tF)];
    for (let i = 0; i < 5; i++) v.push(ease(seg(tW, 0.2 + 0.1 * i, 0.62 + 0.095 * i)));   // the pane's lines soon after it, each a little behind the last
    // the pen: from the words' top 88% down the screen, over a third of a screen; written out for all the rest of their way up
    // (an svg has no place in the layout's own numbers: its place under the pane's top is read from the two boxes, which move together)
    const yH = hand ? yW + (hand.getBoundingClientRect().top - words.getBoundingClientRect().top) : 0;
    v.push(hand && penOn ? seg(vh * 0.88 - yH, 0, vh * 0.34) : 1);
    wrote = false;
    SEC.forEach((n, i) => put(sec, n, v[i]));
    if (hand) { const whole = r3(v[7]) >= 1; if (whole !== done) { done = whole; hand.classList.toggle('is-done', whole); } }
    if (foot) {
      const fr = foot.getBoundingClientRect(), tt = seg(vh * 0.98 - fr.top, 0, Math.max(40, Math.min(vh * 0.32, fr.height * 0.8)));
      [0, 1, 2, 3].forEach(i => put(foot, FOOT[i], ease(seg(tt, 0.1 * i, 0.6 + 0.1 * i))));
      put(foot, '--fl', ease(seg(tt, 0.15, 1)));
      const home = r3(tt) >= 1; if (home !== foot.classList.contains('is-landed')) foot.classList.toggle('is-landed', home);
    }
    const now = v.every(x => r3(x) === 1);
    if (now !== landed) { landed = now; sec.classList.toggle('is-landed', now); }
    if (wrote) ask();   // read once more whenever something moved: the page has stopped only when a frame changes nothing
  }
  const ask = () => { if (!asked) { asked = true; raf(read); } };
  const still = () => {
    if (!RM.matches) return ask();
    for (const n of SEC) sec.style.removeProperty(n);
    if (foot) { for (const n of FOOT) foot.style.removeProperty(n); foot.classList.remove('is-landed'); }
    memo.clear(); sec.classList.remove('is-landed'); landed = false;
    if (hand) { hand.classList.add('is-done'); done = true; }
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('page:layout', ask);   // something above changed height (stack.js says so once it has measured)
  addEventListener('resize', ask, { passive: true });
  addEventListener('load', ask, { once: true });
  if (window.ResizeObserver) { const ro = new ResizeObserver(ask); ro.observe(sec); ro.observe(form); if (sec.previousElementSibling) ro.observe(sec.previousElementSibling); }
  if (RM.addEventListener) RM.addEventListener('change', still); else if (RM.addListener) RM.addListener(still);
  // the rim's light only while the section is on the screen
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { for (const e of es) sec.classList.toggle('is-on', e.isIntersecting); }, { rootMargin: '10% 0px 10% 0px' }).observe(sec);
  // the script face first: the pen must not write in a stand-in font that is then swapped. Until it is here the words stand whole
  if (hand && pen && !RM.matches) {
    hand.classList.add('is-done');
    const fonts = document.fonts;
    let went = false;
    const go = ok => { if (went) return; went = true; if (ok) { penOn = true; ask(); } };
    if (fonts && fonts.load) { Promise.resolve(fonts.load('60px "Mrs Saint Delafield"')).then(f => fonts.ready.then(() => go(!!(f && f.length) || fonts.check('60px "Mrs Saint Delafield"'))), () => go(false)); setTimeout(() => go(false), 6000); }
    else go(false);
  }
  read();
  window.__contact = { state: () => ({ landed, pen: penOn, v: SEC.map(n => +(sec.style.getPropertyValue(n) || 1)), f: foot ? FOOT.map(n => +(foot.style.getPropertyValue(n) || 1)) : [], on: sec.classList.contains('is-on'), done: !hand || hand.classList.contains('is-done') }) };
})();
;
/* ===== water.js (review/src/js/water.js) ===== */
/* The sea answers the pointer, on both films. A separate picture layer: one WebGL canvas per film stage, placed between
   the prints and the scrim, so every caption, box, veil, link and the header sit above it and are never bent.

   What it does: two small fields on low-resolution grids (half-float where the browser has it) hold the water's flow
   and the height of its surface. The pointer pushes the flow along its own direction, in proportion to its speed, and
   dents the surface along its path. The flow carries itself, is kept swirling by a few pressure iterations and springs
   back; the dent travels outward as soft ripples (the wave equation, damped). A clock that starts at the push and runs
   out in finite time eases the whole thing to nothing, so the wake is over one to two seconds after the pointer stops.

   What it draws: not a copy of the film's frame but the CHANGE the bent water makes to it, with the least cover that
   makes that change (the display shader says how). The video's own pixels show through wherever the bend moves
   nothing visible, so there is no patch of re-drawn picture to differ from the video around it in colour, sharpness or
   by a frame: calm water is a transparent canvas, and a canvas that is not in the page at all (display none). No tint,
   no blur, no highlight is ever added: every shown pixel is the current frame's own, from at most a few px away.
   (2026-10-10: the first version laid a bent copy of the frame over the video. Chrome on a Mac shows a hardware-decoded
   video through Apple's 1.961 gamma and hands every canvas the plain values, so on the turquoise film that copy was a
   dark, reddish stain as wide as the wake. See review/redesign-2026-10-10/water-notes.md.)

   What it never does: it reads the two <video> elements (whichever the engine shows: the forward print, or the reversed
   one while .stage has rev-on) and never writes to them: no currentTime, rate, source, attribute, style, play or pause.
   Its one input listener is passive, on window, and cancels nothing. The film engines in main.js find their nodes by
   class and tag inside .stage (video:not(.rev), video.rev, .poster, .ring, .band), none by position or sibling, and
   styles.css has no sibling or :nth rule on the stage's children: a <canvas> after the reversed print changes nothing
   they read (review/scenarios/redesign-water-checks.js holds the proof, and the film suites pass with it stirred).

   Kept out: the yacht (a blurred key of the frame itself: compact, contrasty, not-blue things, which is the hull, the
   deck and its foam), every text box that is up (its whole rectangle plus a margin, with a soft edge), the centred
   captions' text block, the header strip and the loading ring. Off entirely: touch screens, reduced motion, the still
   page, no WebGL, a lost context until it is back, a browser that refuses the video as a texture, a hidden tab.

   How strong: --water-strength on :root (review/src/css/water.css), 1 as tuned, 0.6 to 1.5 is the useful range. */
(() => {
  'use strict';
  const W = window, D = document, root = D.documentElement;
  const api = W.__water = { enabled: false, active: false, energy: 0, stats: { gl: null, mode: null, tone: 0, dead: null, lost: 0, frames: 0, uploads: 0, splats: 0, quality: 1, ms: 0, films: {} } };
  const filmEls = Array.from(D.querySelectorAll('.film[data-film]')).filter(el => el.querySelector('.stage video'));
  if (!filmEls.length) return;

  const DEBUG = location.search.includes('debug');
  const FORCE_BYTE = DEBUG && /[?&]water=byte\b/.test(location.search);
  const FORCE_TONE = DEBUG ? (/[?&]water-tone=([01])\b/.exec(location.search) || [])[1] : undefined;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)');
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const RVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const idle = fn => W.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 400);

  /* the tuning. Lengths are CSS px on a stage 900 px on its shorter side and scale with the stage (unit, 0.6 to 1.5) */
  const T = {
    cell: 7.5,         // stage px per cell of the flow field: it is stage width / cell wide (64 to 256)
    radius: 54,        // px: how wide the pointer pushes the water
    follow: 0.06,      // s: the point that pushes trails the pointer by this much (the stroke's inertia)
    gain: 0.8,         // share of that point's speed handed to the water
    vmax: 900,         // px/s: the hardest push
    mix: 34,           // 1/s: how fast the water under the pointer takes the push
    refract: 0.028,    // s: px the picture is carried per px/s of flow (a brisk stroke, 600 px/s in the water, carries it 17 px)
    advect: 0.55,      // how far the flow carries itself (1 is its full speed)
    tau: 0.65,         // s: the flow's viscous damping
    friction: 55,      // px/s per second: its dry friction
    iters: 8,          // pressure iterations per frame
    // the surface: a real ripple, a height that obeys the wave equation, pushed down along the pointer's path
    wcell: 4.5,        // stage px per cell of the surface (96 to 400 across)
    wrad: 40,          // px: the width of the dent the pointer leaves (the ripples come out about four times as long)
    wpush: 10,         // px: how deep one pass of the pointer at speed pushes the surface
    wfast: 260,        // px/s: the pointer speed at which the dent is half as deep as it gets
    wspeed: 190,       // px/s: how fast a ripple travels
    wdamp: 0.95,       // s: the time in which a ripple loses 63 % of its height
    wrest: 4,          // 1/s: the pull back to level, which keeps the long swell from wandering off across the frame
    wbend: 26,         // px the picture is bent per unit of the surface's slope
    boost: { hero: 1.45 },  // the crossing's sea is dark and even, and a bend shows less on it: it gets this much more
    max: 26,           // px: no point of the picture is ever moved further than this
    settle: 0.85,      // s, and
    still: 130,        // px/s per second: the clock the wake ends by. From the hardest push it runs out after 1.9 s,
    least: 240,        // px/s: and from the gentlest after 1 s (any push counts as at least this much)
    fade: 110,         // px/s: over the last of that clock the whole bend is eased to nothing, so the end is never a jump
    boat: 0.5,         // how hard the yacht's mask brakes the flow under it, per frame
    wall: 26,          // px: the flow and the ripples die this close to the stage's edge
    edge: 34,          // px: the bend fades out this close to the stage's edge
    key: [0.03, 0.35], // the blurred yacht key: below is water, above is yacht, between is its soft edge (wide, so nothing folds against the hull)
    contrast: [0.07, 0.2], // local luminance range that makes a not-blue thing an object rather than haze or shallows
    boxPad: 12, boxSoft: 72,   // px kept clear around a text box, and the soft edge beyond (wider than the furthest bend, so nothing folds)
    capPad: 18, capSoft: 80,   // the same around a centred caption's text block
    navSoft: 56,       // px of soft edge under the header strip
    dpr: 2, maxW: 2560,        // the canvas never exceeds this pixel ratio, the print's own width, nor this many px across
    grace: 3,          // frames drawn after the clock reaches zero, before the field is cleared
    release: 30000     // ms of calm after which the canvas and the fields give their memory back
  };
  const QUALITY = [1, 0.75, 0.55, 0.4];
  const NB = 8;        // footprints the display pass can keep clear at once

  /* ---------- shaders (GLSL ES 1.00: they run in a WebGL 1 or a WebGL 2 context) ---------- */
  const VS = 'attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}';
  const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
precision highp sampler2D;
#else
precision mediump float;
precision mediump sampler2D;
#endif
varying vec2 vUv;
// a flow texel: the water's velocity there, px/s, x and y
#ifdef BYTE
uniform float uVmax;
vec2 dec(vec4 c){ return (c.xy*255.0 - 128.0)*(uVmax/127.0); }
vec4 enc(vec2 v){ return vec4((floor(clamp(v/uVmax, -1.0, 1.0)*127.0 + 0.5) + 128.0)/255.0, 0.0, 1.0); }
#else
vec2 dec(vec4 c){ return c.xy; }
vec4 enc(vec2 v){ return vec4(v, 0.0, 1.0); }
#endif
uniform sampler2D uMask;
uniform vec2 uKey;
float boat(vec2 uv){ return smoothstep(uKey.x, uKey.y, texture2D(uMask, uv).r); }
`;
  const FS = {
    // the pointer drags the water under it toward its own velocity, along the segment it travelled this frame
    splat: `uniform sampler2D uVel; uniform vec2 uSize; uniform vec4 uSeg; uniform vec2 uForce; uniform float uRad, uMix;
void main(){
  vec2 p = vUv*uSize, ab = uSeg.zw - uSeg.xy, ap = p - uSeg.xy;
  float t = clamp(dot(ap, ab)/max(dot(ab, ab), 1e-4), 0.0, 1.0);
  vec2 d = ap - ab*t;
  float g = exp(-dot(d, d)/(uRad*uRad))*uMix*(1.0 - boat(vUv));
  vec2 v = dec(texture2D(uVel, vUv));
  gl_FragColor = enc(v + (uForce - v)*g);
}`,
    // the flow carries itself, then loses energy: dry friction first (a finite stop), viscous decay, the yacht, the walls
    advect: `uniform sampler2D uVel; uniform vec2 uSize; uniform float uDt, uDecay, uFric, uBoat, uWall;
void main(){
  vec2 v0 = dec(texture2D(uVel, vUv));
  vec2 v = dec(texture2D(uVel, vUv - v0*uDt/uSize));
  float m = length(v);
  v *= uDecay*max(0.0, m - uFric)/max(m, 1e-4);
  vec2 e = min(vUv, 1.0 - vUv)*uSize;
  gl_FragColor = enc(v*(1.0 - uBoat*boat(vUv))*smoothstep(0.0, uWall, min(e.x, e.y)));
}`,
    // the surface (half-float fields only). A texel: its height and how fast that is changing. The pointer dents it along
    // the segment it travelled; the dent then travels as ripples (the wave equation, with a pull back to level and a
    // damping), which the yacht and the stage's edge swallow
    dent: `uniform sampler2D uWav; uniform vec2 uSize; uniform vec4 uSeg; uniform float uRad, uAmp;
void main(){
  vec2 p = vUv*uSize, ab = uSeg.zw - uSeg.xy, ap = p - uSeg.xy;
  float t = clamp(dot(ap, ab)/max(dot(ab, ab), 1e-4), 0.0, 1.0);
  vec2 d = ap - ab*t;
  vec4 s = texture2D(uWav, vUv);
  gl_FragColor = vec4(s.x - uAmp*exp(-dot(d, d)/(uRad*uRad))*(1.0 - boat(vUv)), s.y, 0.0, 1.0);
}`,
    wave: `uniform sampler2D uWav; uniform vec2 uSize, uTexel; uniform float uDt, uC2, uW2, uDecay, uWall;
void main(){
  vec2 s = texture2D(uWav, vUv).xy;
  float L = texture2D(uWav, vUv - vec2(uTexel.x, 0.0)).x, R = texture2D(uWav, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture2D(uWav, vUv - vec2(0.0, uTexel.y)).x, U = texture2D(uWav, vUv + vec2(0.0, uTexel.y)).x;
  float hd = (s.y + uDt*(uC2*(L + R + B + U - 4.0*s.x) - uW2*s.x))*uDecay;
  vec2 e = min(vUv, 1.0 - vUv)*uSize;
  gl_FragColor = vec4(vec2(s.x + uDt*hd, hd)*(1.0 - boat(vUv))*smoothstep(0.0, uWall, min(e.x, e.y)), 0.0, 1.0);
}`,
    // the pressure solve (half-float fields only): what makes a push turn into two eddies instead of a smear
    div: `uniform sampler2D uVel; uniform vec2 uTexel;
void main(){
  float L = texture2D(uVel, vUv - vec2(uTexel.x, 0.0)).x, R = texture2D(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture2D(uVel, vUv - vec2(0.0, uTexel.y)).y, U = texture2D(uVel, vUv + vec2(0.0, uTexel.y)).y;
  gl_FragColor = vec4(0.5*(R - L + U - B), 0.0, 0.0, 1.0);
}`,
    pres: `uniform sampler2D uTex, uDiv; uniform vec2 uTexel;
void main(){
  float L = texture2D(uTex, vUv - vec2(uTexel.x, 0.0)).x, R = texture2D(uTex, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture2D(uTex, vUv - vec2(0.0, uTexel.y)).x, U = texture2D(uTex, vUv + vec2(0.0, uTexel.y)).x;
  gl_FragColor = vec4((L + R + B + U - texture2D(uDiv, vUv).x)*0.25, 0.0, 0.0, 1.0);
}`,
    grad: `uniform sampler2D uVel, uTex; uniform vec2 uTexel;
void main(){
  float L = texture2D(uTex, vUv - vec2(uTexel.x, 0.0)).x, R = texture2D(uTex, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture2D(uTex, vUv - vec2(0.0, uTexel.y)).x, U = texture2D(uTex, vUv + vec2(0.0, uTexel.y)).x;
  gl_FragColor = vec4(texture2D(uVel, vUv).xy - 0.5*vec2(R - L, U - B), 0.0, 1.0);
}`,
    scale: `uniform sampler2D uTex; uniform float uGain;
void main(){ gl_FragColor = texture2D(uTex, vUv)*uGain; }`,
    // the yacht key, step one: the frame at the stage's crop, four taps a texel, as luminance and "not blue water"
    key1: `uniform sampler2D uVideo; uniform vec2 uVS, uVO, uTap;
void main(){
  vec2 c = vec2(vUv.x, 1.0 - vUv.y)*uVS + uVO;
  vec3 s = 0.25*(texture2D(uVideo, c - uTap).rgb + texture2D(uVideo, c + uTap).rgb + texture2D(uVideo, c + vec2(uTap.x, -uTap.y)).rgb + texture2D(uVideo, c + vec2(-uTap.x, uTap.y)).rgb);
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float water = smoothstep(0.02, 0.10, s.b - s.r)*smoothstep(0.12, 0.30, (mx - mn)/max(mx, 0.02));
  gl_FragColor = vec4(dot(s, vec3(0.2126, 0.7152, 0.0722)), 1.0 - water, 0.0, 1.0);
}`,
    // step two: an exact 4x4 box down to the mask's own size
    key2: `uniform sampler2D uTex; uniform vec2 uTexel;
void main(){
  gl_FragColor = 0.25*(texture2D(uTex, vUv - uTexel) + texture2D(uTex, vUv + uTexel) + texture2D(uTex, vUv + vec2(uTexel.x, -uTexel.y)) + texture2D(uTex, vUv + vec2(-uTexel.x, uTexel.y)));
}`,
    // step three: not blue AND contrasty within its 3x3 neighbourhood. Haze, sand under shallow water and sunlit sea are
    // not blue but smooth, so they stay water; the hull, the deck and the foam are both
    key3: `uniform sampler2D uTex; uniform vec2 uTexel, uCon;
void main(){
  float lo = 1.0, hi = 0.0, nw = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec4 s = texture2D(uTex, vUv + uTexel*vec2(float(i), float(j)));
    lo = min(lo, s.r); hi = max(hi, s.r); nw = max(nw, s.g);
  }
  gl_FragColor = vec4(nw*smoothstep(uCon.x, uCon.y, hi - lo), 0.0, 0.0, 1.0);
}`,
    // step four, twice: a gaussian (sigma 2.2 texels), which fills the flat roof and gives the yacht its margin
    blur: `uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  float s = 0.0, w = 0.0;
  for (int i = -6; i <= 6; i++) { float f = float(i), g = exp(-f*f/9.68); s += texture2D(uTex, vUv + uDir*f).r*g; w += g; }
  gl_FragColor = vec4(s/w, 0.0, 0.0, 1.0);
}`,
    // the picture. Not a copy of the frame: the CHANGE the bend makes to it. A browser does not show a video and a canvas
    // drawn from that video in the same colours (hardware-decoded video on a Mac is shown through Apple's 1.961 gamma,
    // every canvas path gets the plain values: measured, up to 11 levels apart on bright water), so a copy of the frame
    // laid over the video is a stain. What is drawn instead is the least cover that turns the video's own pixel under the
    // canvas into the bent one: with here = the frame at this pixel and there = the frame where the water says,
    //   alpha = the smallest a with 0 <= (there - here) + a*here <= a in every channel,   colour = (there - here) + a*here
    // and source-over then gives  video*(1 - a) + colour = video + (there - here) - a*(video - here).
    // Where the bend moves nothing visible (calm water, flat water) alpha is exactly 0 and the video shows untouched;
    // elsewhere whatever the two disagree by is scaled down by alpha, and both readings come from the same uploaded frame.
    show: `uniform sampler2D uVideo, uVel, uWav; uniform vec2 uSize, uVS, uVO, uWTexel; uniform float uK, uBend, uMax, uEdge, uView, uTone;
uniform vec4 uBox[NB]; uniform vec3 uBoxP[NB];
float boxes(vec2 p){   // 0 inside a footprint and its margin, rising to 1 across its soft edge
  float f = 1.0;
  for (int i = 0; i < NB; i++) {
    vec2 d = abs(p - uBox[i].xy) - uBox[i].zw;
    float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    f *= 1.0 - uBoxP[i].z*(1.0 - smoothstep(uBoxP[i].x, uBoxP[i].x + uBoxP[i].y, sd));
  }
  return f;
}
vec2 vid(vec2 uv){ return vec2(uv.x, 1.0 - uv.y)*uVS + uVO; }
// the frame as the page shows it: the texture's plain values, or (uTone) those values through the curve the browser
// puts on the video itself (Chrome on a Mac with the GPU on: 1.961 gamma, then the sRGB curve)
vec3 film(vec2 uv){
  vec3 c = texture2D(uVideo, vid(uv)).rgb;
  if (uTone > 0.5) { vec3 l = pow(c, vec3(1.961)); c = mix(12.92*l, 1.055*pow(l, vec3(1.0/2.4)) - 0.055, step(0.0031308, l)); }
  return c;
}
float high(vec2 uv){ return texture2D(uWav, uv).x; }
void main(){
  vec2 p = vUv*uSize, e = min(p, uSize - p);
  if (uView > 0.5 && uView < 2.5) {
    if (uView < 1.5) { gl_FragColor = vec4(film(vUv), 1.0); return; }
    float al = (1.0 - boat(vUv))*boxes(p)*smoothstep(0.0, uEdge, min(e.x, e.y));
    gl_FragColor = vec4(1.0, 0.12, 0.1, 1.0)*0.6*(1.0 - al); return;
  }
  // the bend, two parts: the picture is carried along the flow, and it is refracted by the slope of the rippled surface
  vec2 slope = vec2(high(vUv + vec2(uWTexel.x, 0.0)) - high(vUv - vec2(uWTexel.x, 0.0)), high(vUv + vec2(0.0, uWTexel.y)) - high(vUv - vec2(0.0, uWTexel.y)))*0.5/(uWTexel*uSize);
  vec2 off = dec(texture2D(uVel, vUv))*uK + slope*uBend;
  if (uView < 0.5 && dot(off, off) < 1e-4) { gl_FragColor = vec4(0.0); return; }   // calm here (a hundredth of a px): nothing else is read
  off *= min(1.0, uMax/max(length(off), 1e-4))*(1.0 - boat(vUv))*boxes(p)*smoothstep(0.0, uEdge, min(e.x, e.y));
  off *= 1.0 - boat(vUv - off/uSize);                         // never from the yacht: a sample that would land on it is pulled back
  off *= min(1.0, min(e.x, e.y)/max(length(off), 1e-4));     // nor from beyond the stage's edge
  if (uView > 2.5 && uView < 3.5) {
    vec2 c = abs(fract((p - off)/36.0) - 0.5);
    gl_FragColor = vec4(vec3(0.9)*smoothstep(0.44, 0.5, max(c.x, c.y)), 1.0)*0.75; return;
  }
  if (dot(off, off) < 1e-4) { gl_FragColor = vec4(0.0); return; }
  if (uView > 3.5) { gl_FragColor = vec4(film(vUv - off/uSize), 1.0); return; }   // the tests' view 4: the bent frame itself, opaque
  vec3 here = film(vUv), d = film(vUv - off/uSize) - here;
  vec3 need = max(-d/max(here, vec3(0.016)), d/max(1.0 - here, vec3(0.016)));
  float a = min(1.0, max(need.r, max(need.g, need.b)));
  a = ceil(a*255.0 - 0.25)/255.0;      // a whole level, rounded up, so the colour below is right for the alpha that is stored
  if (a <= 0.0) { gl_FragColor = vec4(0.0); return; }
  gl_FragColor = vec4(clamp(d + a*here, 0.0, a), a);
}`,
    // the tests' reading of the fields: the flow's speed and the surface's height, in two bytes each
    probe: `uniform sampler2D uVel, uWav;
void main(){
  float x = clamp(length(dec(texture2D(uVel, vUv)))/4096.0, 0.0, 1.0)*255.0, y = clamp(abs(texture2D(uWav, vUv).x)/64.0, 0.0, 1.0)*255.0;
  gl_FragColor = vec4(floor(x)/255.0, fract(x), floor(y)/255.0, fract(y));
}`
  };

  /* ---------- state shared by the two films ---------- */
  const seas = [];
  const tones = new WeakMap();       // per print: is it shown through the hardware decoder's curve (see Sea.curve)
  const samples = [];                // pointer positions since the last frame: x, y, ok (over a film, not over a control)
  let raf = 0, last = 0, onCount = 0, dead = null;
  let qi = 0, qLock = false, ema = 16, slow = 0, fast = 0, downAt = 0, upAt = 0, wait = 6000;
  let frozen = false;                // the tests' stopped clock (debug.freeze): the wake stays as it is while they read it
  const UI = 'a,button,input,select,textarea,label,summary,[role="button"],.nav,.mobile-menu,.card-body,.cta';
  const nav = D.querySelector('header.nav') || D.querySelector('.nav');

  function refresh() {
    const on = !dead && FINE.matches && !RM.matches;
    if (on === api.enabled) return;
    api.enabled = on;
    if (on) start();
    if (!on) calmAll(); else seas.forEach(plan);
  }
  function kill(why) {                // for good: no WebGL, a shader the driver refuses, a video the browser will not hand over
    if (dead) return;
    dead = why; api.stats.dead = why;
    calmAll(); refresh();
  }
  function calmAll() {
    for (const s of seas) { s.has = false; s.calm(); }
    samples.length = 0;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    last = 0; api.active = false; api.energy = 0;
  }

  class Sea {
    constructor(el) {
      this.el = el; this.key = el.dataset.film;
      this.stage = el.querySelector('.stage');
      this.video = this.stage.querySelector('video:not(.rev)');
      this.rev = this.stage.querySelector('video.rev');
      this.veil = this.stage.querySelector('.veil');
      this.ring = this.stage.querySelector('.ring');
      this.bands = Array.from(this.stage.querySelectorAll('.band')).map(b => ({
        el: b,
        cards: Array.from(b.querySelectorAll('.card')).map(c => ({ card: c, body: c.querySelector('.card-body') || c })),
        kids: Array.from(b.children).filter(k => !k.classList.contains('card')).map(k => ({ el: k, abs: false, cta: k.classList.contains('cta') }))
      }));
      this.canvas = null; this.gl = null; this.lost = false; this.planned = false;
      this.onScreen = false; this.live = false; this.shown = false; this.shownAt = 0; this.vis = false; this.visAt = 0;
      this.W = 0; this.H = 0; this.cw = 0; this.ch = 0; this.q = -1; this.dpr = 0; this.unit = 1; this.laidW = -1; this.strength = 1;
      this.E = 0; this.grace = 0; this.timer = 0;   // E: the clock the wake ends by (px/s, see T.settle)
      this.has = false; this.gliding = false; this.tx = 0; this.ty = 0; this.fx = 0; this.fy = 0;
      this.cx = NaN; this.cy = NaN; this.rx = 0; this.ry = 0;
      this.src = null; this.fresh = true; this.hasFrame = false; this.vw = 0; this.vh = 0; this.cb = new Map();
      this.vel = this.wav = this.pres = this.divT = this.m1 = this.ma = this.mb = this.probeT = null;
      this.boxes = []; this.view = 0; this.tone = 0;
      this.uBox = new Float32Array(NB * 4); this.uBoxP = new Float32Array(NB * 3);
      this.st = api.stats.films[this.key] = { live: false, w: 0, h: 0, cw: 0, ch: 0, field: '', surface: '', frames: 0, uploads: 0, boxes: 0, src: '' };
      new IntersectionObserver(es => {
        const on = es[es.length - 1].isIntersecting;
        if (on !== this.onScreen) { this.onScreen = on; onCount += on ? 1 : -1; }
        if (on) plan(this); else { this.has = false; this.calm(); }
      }).observe(this.stage);
      // the print being ready is what the engine says with a class: watched, never written
      this.mo = new MutationObserver(() => plan(this));
      this.mo.observe(this.stage, { attributes: true, attributeFilter: ['class'] });
    }

    /* the canvas and its context: made once, in idle time after the print is up, or at the first stroke if that comes first */
    prepare() {
      if (this.gl || dead) return !!this.gl;
      const c = D.createElement('canvas');
      c.className = 'water-canvas'; c.setAttribute('aria-hidden', 'true'); c.width = c.height = 2;
      const attrs = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'default' };
      let gl = null, v2 = false;
      try { gl = c.getContext('webgl2', attrs); v2 = !!gl; if (!gl) gl = c.getContext('webgl', attrs) || c.getContext('experimental-webgl', attrs); } catch (e) { gl = null; }
      if (!gl) { kill('no-webgl'); return false; }
      this.canvas = c; this.gl = gl; this.v2 = v2;
      c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; api.stats.lost++; this.release(); });
      c.addEventListener('webglcontextrestored', () => { this.lost = false; if (!this.setup()) kill('restore'); });
      if (!this.setup()) { this.gl = null; this.canvas = null; kill('shader'); return false; }
      // between the prints and the scrim: above the picture, below everything that is read
      const vids = this.stage.querySelectorAll('video');
      vids[vids.length - 1].insertAdjacentElement('afterend', c);
      for (const v of [this.video, this.rev]) if (v) v.addEventListener('seeked', () => { if (v === this.src) this.fresh = true; }, { passive: true });
      if (this.mo) { this.mo.disconnect(); this.mo = null; }
      const k = parseFloat(getComputedStyle(root).getPropertyValue('--water-strength'));
      this.strength = (isFinite(k) ? clamp(k, 0, 2) : 1) * (T.boost[this.key] || 1);
      api.stats.gl = v2 ? 'webgl2' : 'webgl';
      return true;
    }
    /* does this browser show the video itself through a curve the canvas does not get? Chrome on a Mac does, whenever
       the film is decoded by the system's hardware decoder: those frames are tagged with Apple's 1.961 gamma and
       converted to sRGB on their way to the screen, while texImage2D, drawImage and a VideoFrame all hand over the
       unconverted values (measured on the GPU; no colour-space setting of the context changes it; software-decoded
       frames are shown plain). Such a frame says what it is: it comes as NV12, a software one as I420. There the display
       pass puts the same curve on what it reads, which brings the two within a level. Everywhere else it reads the plain
       values, and the way the picture is composed (see the display shader) keeps a disagreement out of calm water anyway.
       Asked once per print; the frame is only looked at and let go */
    curve(v) {
      if (FORCE_TONE !== undefined) return +FORCE_TONE;
      if (tones.has(v)) return tones.get(v);
      let t = 0;
      const ua = navigator.userAgent || '';
      if (/Mac/i.test(navigator.platform || ua) && /Chrome\/\d/.test(ua) && typeof W.VideoFrame === 'function') {
        try { const f = new W.VideoFrame(v); t = /^(NV|P0)/.test(f.format || '') ? 1 : 0; f.close(); } catch (e) { t = 0; }
      }
      tones.set(v, t);
      return t;
    }
    setup() {                          // everything that dies with a context
      const gl = this.gl;
      try {
        let f = null;
        if (!FORCE_BYTE) {
          if (this.v2) { if (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) f = { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }; }
          else {
            const hf = gl.getExtension('OES_texture_half_float'), lin = gl.getExtension('OES_texture_half_float_linear');
            gl.getExtension('EXT_color_buffer_half_float');
            if (hf && lin) f = { internal: gl.RGBA, format: gl.RGBA, type: hf.HALF_FLOAT_OES };
          }
        }
        this.byteF = { internal: gl.RGBA, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
        if (f) { const t = this.target(4, 4, f, gl.LINEAR); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; this.drop(t); if (!ok) f = null; }
        this.floatF = f; this.byte = !f;
        api.stats.mode = f ? 'half-float' : 'byte';
        const defs = '#define NB ' + NB + '\n' + (this.byte ? '#define BYTE\n' : '');
        const vs = this.shader(gl.VERTEX_SHADER, VS);
        this.prog = {};
        for (const name in FS) {
          if (this.byte && /^(div|pres|grad|dent|wave)$/.test(name)) continue;
          const p = gl.createProgram();
          gl.attachShader(p, vs); gl.attachShader(p, this.shader(gl.FRAGMENT_SHADER, defs + HEAD + FS[name]));
          gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + name + ': ' + gl.getProgramInfoLog(p));
          const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
          for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = { loc: gl.getUniformLocation(p, info.name), type: info.type }; }
          this.prog[name] = { p, u };
        }
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
        this.vtex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.vtex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.vel = this.wav = this.pres = this.divT = this.m1 = this.ma = this.mb = this.probeT = null;
        this.W = this.H = 0; this.q = -1; this.hasFrame = false; this.fresh = true; this.src = null;
        return true;
      } catch (e) { if (DEBUG) console.error('water: ' + (e && e.message)); return false; }
    }
    shader(type, src) {
      const gl = this.gl, s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('compile: ' + gl.getShaderInfoLog(s));
      return s;
    }
    target(w, h, f, filter) {
      const gl = this.gl, tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, f.format, f.type, null);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo, w, h };
    }
    drop(t) { if (t && this.gl) { this.gl.deleteFramebuffer(t.fbo); this.gl.deleteTexture(t.tex); } }
    zero(t, byteZero) {                // still water: exact zeros (128 in the byte encoding)
      const gl = this.gl, z = byteZero ? 128 / 255 : 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h);
      gl.clearColor(z, z, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    pair(w, h, f, byteZero) {
      const a = this.target(w, h, f, this.gl.LINEAR), b = this.target(w, h, f, this.gl.LINEAR);
      this.zero(a, byteZero); this.zero(b, byteZero);
      return { read: a, write: b, w, h, swap() { const t = this.read; this.read = this.write; this.write = t; } };
    }
    pass(name, out, u) {
      const gl = this.gl, prog = this.prog[name];
      gl.useProgram(prog.p);
      let unit = 0;
      for (const k in u) {
        const q = prog.u[k], v = u[k];
        if (!q) continue;
        if (q.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(q.loc, unit++); }
        else if (q.type === gl.FLOAT) gl.uniform1f(q.loc, v);
        else if (q.type === gl.FLOAT_VEC2) gl.uniform2fv(q.loc, v);
        else if (q.type === gl.FLOAT_VEC3) gl.uniform3fv(q.loc, v);
        else if (q.type === gl.FLOAT_VEC4) gl.uniform4fv(q.loc, v);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fbo : null);
      gl.viewport(0, 0, out ? out.w : this.cw, out ? out.h : this.ch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* the canvas, the field and the mask follow the stage's size, the screen's pixel ratio and the quality level;
       a field that is resized keeps its flow */
    fit(r) {
      const gl = this.gl, w = r.width, h = r.height, dpr = W.devicePixelRatio || 1;
      if (Math.abs(w - this.W) < 0.5 && Math.abs(h - this.H) < 0.5 && this.q === qi && this.dpr === dpr) return;
      const q = QUALITY[qi];
      this.W = w; this.H = h; this.q = qi; this.dpr = dpr;
      this.unit = clamp(Math.min(w, h) / 900, 0.6, 1.5);
      const cap = clamp(this.video.videoWidth || 1920, 1280, T.maxW);   // more pixels than the print has would add nothing
      let s = Math.min(dpr, T.dpr) * q;
      if (w * s > cap * q) s = cap * q / w;
      this.cw = Math.max(2, Math.round(w * s)); this.ch = Math.max(2, Math.round(h * s));
      this.canvas.width = this.cw; this.canvas.height = this.ch;
      const sw = Math.round(clamp(w / T.cell * (0.5 + 0.5 * q), 64, 256)), sh = Math.max(16, Math.round(sw * h / w));
      const f = this.byte ? this.byteF : this.floatF, old = this.vel;
      this.vel = this.pair(sw, sh, f, this.byte);
      if (old) {                       // carried over: the field is in stage px per second, whatever its grid
        this.pass('scale', this.vel.read, { uTex: old.read.tex, uGain: 1 });
        this.drop(old.read); this.drop(old.write);
      }
      if (this.pres) { this.drop(this.pres.read); this.drop(this.pres.write); this.drop(this.divT); this.pres = this.divT = null; }
      if (!this.byte) { this.pres = this.pair(sw, sh, f, false); this.divT = this.target(sw, sh, f, gl.NEAREST); }
      // the surface, on its own finer grid (in bytes it stays level: a byte cannot hold a ripple)
      const ww = this.byte ? 4 : Math.round(clamp(w / T.wcell * (0.5 + 0.5 * q), 96, 400)), wh = this.byte ? 4 : Math.max(24, Math.round(ww * h / w)), oldW = this.wav;
      this.wav = this.pair(ww, wh, f, false);
      if (oldW) {
        if (!this.byte) this.pass('scale', this.wav.read, { uTex: oldW.read.tex, uGain: 1 });
        this.drop(oldW.read); this.drop(oldW.write);
      }
      this.wTexel = new Float32Array([1 / ww, 1 / wh]); this.wCell = w / ww;
      const mw = w >= h ? 96 : Math.max(8, Math.round(96 * w / h)), mh = w >= h ? Math.max(8, Math.round(96 * h / w)) : 96;
      for (const t of [this.m1, this.ma, this.mb, this.probeT]) this.drop(t);
      this.m1 = this.target(mw * 4, mh * 4, this.byteF, gl.LINEAR);
      this.ma = this.target(mw, mh, this.byteF, gl.LINEAR); this.mb = this.target(mw, mh, this.byteF, gl.LINEAR);
      this.zero(this.mb, false);
      this.probeT = this.target(Math.max(sw, ww), Math.max(sh, wh), this.byteF, gl.NEAREST);
      this.vSize = new Float32Array([w, h]); this.vTexel = new Float32Array([1 / sw, 1 / sh]);
      this.vw = 0; this.fresh = true;
      Object.assign(this.st, { w: Math.round(w), h: Math.round(h), cw: this.cw, ch: this.ch, field: sw + 'x' + sh, surface: ww + 'x' + wh });
    }
    /* how the print lies in the stage: object-fit and object-position as the stylesheet has them, read, never assumed */
    crop(v) {
      const vw = v.videoWidth, vh = v.videoHeight;
      if (vw === this.vw && vh === this.vh) return;
      this.vw = vw; this.vh = vh;
      const cs = getComputedStyle(v), fit = cs.objectFit, w = this.W, h = this.H;
      let sx = Math.max(w / vw, h / vh), sy = sx;
      if (fit === 'contain' || fit === 'scale-down') sx = sy = Math.min(w / vw, h / vh);
      else if (fit === 'fill') { sx = w / vw; sy = h / vh; }
      else if (fit === 'none') sx = sy = 1;
      let dw = vw * sx, dh = vh * sy;
      const pos = (cs.objectPosition || '50% 50%').split(' ');
      const at = (t, free) => { const n = parseFloat(t); return /%$/.test(t) ? free * n / 100 : isFinite(n) ? n : free / 2; };
      let ox = at(pos[0] || '50%', w - dw), oy = at(pos[1] || '50%', h - dh);
      // the browser does not paint the fitted picture where the arithmetic puts it: its origin and its size are each
      // rounded to whole CSS px, and the origin then to a whole device pixel (measured in Chrome at window sizes and
      // pixel ratios where the fit does not come out whole: unrounded, the copy sat half a pixel off the video at
      // 1024x768; rounded like this it is the same picture to the last level)
      const dp = this.dpr || 1;
      ox = Math.round(Math.round(ox) * dp) / dp; oy = Math.round(Math.round(oy) * dp) / dp; dw = Math.round(dw); dh = Math.round(dh);
      this.vVS = new Float32Array([w / dw, h / dh]); this.vVO = new Float32Array([-ox / dw, -oy / dh]);
      this.vTap = new Float32Array([0.25 * (w / dw) / this.m1.w, 0.25 * (h / dh) / this.m1.h]);
    }

    /* is the film's own picture what is on screen here, fully: the print in and faded up, the stage neither veiled nor covered */
    usable(now) {
      if (dead || !api.enabled || this.lost) return false;
      if (root.classList.contains('static-hero') || this.el.classList.contains('still')) return false;
      const cl = this.stage.classList;
      if (!cl.contains('video-ready') || cl.contains('video-failed')) { this.shown = false; return false; }
      if (!this.shown) {
        if (now - this.shownAt < 150) return false;
        this.shownAt = now; this.shown = +getComputedStyle(this.video).opacity > 0.985;
        if (!this.shown) return false;
      }
      if (now - this.visAt > 120) {      // the hand-over between the films: read from the page, a few times a second
        this.visAt = now;
        let v = +getComputedStyle(this.stage).opacity > 0.02 && (!this.veil || +getComputedStyle(this.veil).opacity < 0.985);
        if (v) for (const o of seas) {   // a later film's stage lying over this one, opaque
          if (o === this || !o.onScreen || !(o.stage.compareDocumentPosition(this.stage) & Node.DOCUMENT_POSITION_PRECEDING)) continue;
          const a = o.stage.getBoundingClientRect(), b = this.stage.getBoundingClientRect();
          if (a.top <= Math.max(0, b.top) + 1 && a.bottom >= Math.min(innerHeight, b.bottom) - 1 && +getComputedStyle(o.stage).opacity > 0.985) { v = false; break; }
        }
        this.vis = v;
      }
      return this.vis;
    }

    /* the footprints kept clear, in stage px: the header strip, every text box and caption block that is up, the ring.
       Read from the page every frame the water moves (the boxes breathe, open and close); nothing is ever written back */
    track(r) {
      const out = this.boxes;
      out.length = 0;
      if (r.width !== this.laidW) {      // which of a caption's children are placed on their own (the scroll cue): per layout, not per frame
        this.laidW = r.width;
        for (const b of this.bands) for (const k of b.kids) { const p = getComputedStyle(k.el).position; k.abs = p === 'absolute' || p === 'fixed'; }
      }
      const push = (b, pad, soft, k) => {
        if (!(k > 0.01) || b.right - b.left < 2 || b.bottom - b.top < 2) return;
        const x0 = b.left - r.left, y0 = b.top - r.top, x1 = b.right - r.left, y1 = b.bottom - r.top, m = pad + soft;
        if (x1 < -m || y1 < -m || x0 > r.width + m || y0 > r.height + m) return;
        out.push({ x0, y0, x1, y1, pad, soft, k });
      };
      if (nav) { const b = nav.getBoundingClientRect(); if (b.height > 0 && b.bottom > r.top) push({ left: r.left - 99, right: r.right + 99, top: Math.min(b.top, r.top) - 99, bottom: b.bottom }, 0, T.navSoft, 1); }
      for (const band of this.bands) {
        if (!band.el.classList.contains('on')) continue;
        const bo = +getComputedStyle(band.el).opacity;
        if (!(bo > 0.01)) continue;
        for (const c of band.cards) push(c.body.getBoundingClientRect(), T.boxPad, T.boxSoft, ramp(bo * +getComputedStyle(c.card).opacity, 0.02, 0.25));
        let u = null;
        const live = band.el.classList.contains('is-live');
        for (const k of band.kids) {
          if (k.cta && !live) continue;
          const b = k.el.getBoundingClientRect();
          if (b.width < 2 || b.height < 2) continue;
          if (k.abs) push(b, T.boxPad, T.boxSoft, ramp(bo, 0.02, 0.25));
          // a caption's lines are one block, kept clear together. Not where they stand apart (the hero's opening on a wide
          // screen: the heading left of the yacht, its line right of it): there each keeps its own footprint and the sea between them stays alive
          else if (u && (b.left > u.right + 40 || b.right < u.left - 40)) { push(u, T.capPad, T.capSoft, ramp(bo, 0.02, 0.25)); u = { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; }
          else u = u ? { left: Math.min(u.left, b.left), top: Math.min(u.top, b.top), right: Math.max(u.right, b.right), bottom: Math.max(u.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
        }
        if (u) push(u, T.capPad, T.capSoft, ramp(bo, 0.02, 0.25));
      }
      if (this.ring) push(this.ring.getBoundingClientRect(), 8, 30, 1);
      // the decorations (compass.js, anchor.js): the big compass while it is out on the sea (its box follows it, from the
      // script's own numbers), and this film's anchor rope
      const cb = window.__compass && window.__compass.box();
      if (cb) push(cb, 10, 26, 1);
      if (!this.rope && !(this.ropeN = ((this.ropeN || 0) + 1) % 30)) this.rope = this.stage.querySelector('.fa');   // looked for now and then until anchor.js has put it in
      if (this.rope) { const b = this.rope.getBoundingClientRect(); if (b.height > 2) push({ left: b.left - 2, right: b.right + 2, top: b.top, bottom: b.bottom }, 6, 18, 1); }
      if (out.length > NB) { out.sort((a, b) => b.k - a.k); out.length = NB; }
      const B = this.uBox, P = this.uBoxP, s = clamp(Math.min(r.width, r.height) / 900, 0.6, 1.5);
      for (let i = 0; i < NB; i++) {
        const b = out[i];
        if (b) { B[i * 4] = (b.x0 + b.x1) / 2; B[i * 4 + 1] = r.height - (b.y0 + b.y1) / 2; B[i * 4 + 2] = (b.x1 - b.x0) / 2; B[i * 4 + 3] = (b.y1 - b.y0) / 2; P[i * 3] = b.pad; P[i * 3 + 1] = b.soft * s; P[i * 3 + 2] = b.k; }
        else { B[i * 4] = B[i * 4 + 1] = -1e5; B[i * 4 + 2] = B[i * 4 + 3] = 1; P[i * 3] = 0; P[i * 3 + 1] = 1; P[i * 3 + 2] = 0; }
      }
      this.st.boxes = out.length;
    }
    blocked(x, y) {                    // a stroke does not start, or carry on, over a reading surface
      for (const b of this.boxes) if (b.k > 0.3 && x > b.x0 - b.pad - 4 && x < b.x1 + b.pad + 4 && y > b.y0 - b.pad - 4 && y < b.y1 + b.pad + 4) return true;
      return false;
    }

    /* one frame. Returns whether this film's water is still moving */
    tick(now, dt) {
      if (!this.onScreen) return false;
      if (!this.live && !samples.length) return false;
      if (!this.usable(now)) { this.has = false; this.calm(); return false; }
      const r = this.stage.getBoundingClientRect();
      if (r.width < 32 || r.height < 32 || r.bottom <= 0 || r.top >= innerHeight) { this.has = false; this.calm(); return false; }
      this.track(r);
      // the pointer: where it is over open water, the point that pushes follows it
      for (let i = 0; i < samples.length; i += 3) {
        const cx = samples[i], cy = samples[i + 1], x = cx - r.left, y = cy - r.top;
        if (!samples[i + 2] || x < 0 || y < 0 || x > r.width || y > r.height || this.blocked(x, y)) { this.has = false; this.cx = NaN; continue; }
        if (cx === this.cx && cy === this.cy) continue;   // a pointer that has not moved pushes nothing, whatever scrolls under it
        // back on the water (from a box, the header, another window), a jump, or a stage that has moved under the pointer
        // since: the stroke starts here, it does not cut across
        if (!this.has || Math.abs(r.left - this.rx) + Math.abs(r.top - this.ry) > 1 || Math.hypot(x - this.tx, y - this.ty) > 0.4 * Math.min(r.width, r.height)) { this.fx = x; this.fy = y; this.has = true; }
        this.tx = x; this.ty = y; this.cx = cx; this.cy = cy; this.rx = r.left; this.ry = r.top;
      }
      return this.step(dt, r);
    }
    /* the push, the field's own step and the picture, for one frame of dt seconds */
    step(dt, r) {
      let seg = null;
      const gx = this.tx - this.fx, gy = this.ty - this.fy, gap = Math.hypot(gx, gy);
      if (gap > 0.25) {
        const unit = clamp(Math.min(r.width, r.height) / 900, 0.6, 1.5);
        const k = 1 - Math.exp(-dt / T.follow), dx = gx * k, dy = gy * k, d = Math.hypot(dx, dy);
        const vmax = T.vmax * unit, sp = d / dt, f = vmax * Math.tanh(sp * T.gain / vmax) / Math.max(sp, 1e-3);
        seg = { ax: this.fx, ay: this.fy, bx: this.fx + dx, by: this.fy + dy, fx: dx / dt * f, fy: dy / dt * f, len: d, sp };
        this.fx += dx; this.fy += dy;
        this.E = Math.max(this.E, 1.02 * Math.hypot(seg.fx, seg.fy), T.least * unit);
        this.gliding = true; this.grace = T.grace;
      } else this.gliding = false;
      if (!(this.E > 0) && !this.gliding) {
        if (this.live && this.grace-- > 0) { /* a last frame or two, then still */ } else { this.calm(); return false; }
      }
      if (!this.gl && !this.prepare()) return false;
      if (this.lost) return false;
      this.fit(r);
      if (!this.frame()) { this.calm(); return false; }
      if (!this.live) { this.live = true; this.st.live = true; clearTimeout(this.timer); this.canvas.classList.add('water-live'); this.watch(); }
      this.sim(dt, seg);
      this.show();
      // the clock the wake ends by: a viscous and a dry part, so it runs out in finite time (see T.settle, T.still, T.least)
      this.E = Math.max(0, this.E - this.fric(dt)) * Math.exp(-dt / T.settle);
      if (this.E < 2) this.E = 0;
      this.st.frames++; api.stats.frames++;
      return true;
    }
    fric(dt) { const f = T.still * this.unit * dt; return this.byte ? Math.max(f, 0.6 * T.vmax * 1.5 * this.unit / 255) : f; }   // bytes: at least most of a step, or the last one never goes

    /* the frame on screen: the forward print, or the reversed one while the engine has it up. Uploaded when the browser
       presents a new one (requestVideoFrameCallback, a seek), or every frame where that callback does not exist */
    frame() {
      const gl = this.gl;
      let src = this.rev && this.stage.classList.contains('rev-on') ? this.rev : this.video;
      if (!(src.readyState >= 2 && src.videoWidth > 0)) src = this.video;
      if (!(src.readyState >= 2 && src.videoWidth > 0)) return false;
      if (src !== this.src) { this.src = src; this.fresh = true; this.st.src = src === this.rev ? 'reversed' : 'forward'; if (this.live) this.watch(); }
      if (this.fresh || !this.hasFrame || (!RVFC && (!src.paused || src.seeking))) {
        try {
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.vtex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        } catch (e) { kill('video-refused'); return false; }   // a cross-origin or file:// frame the browser will not hand over
        this.fresh = false; this.hasFrame = true;
        api.stats.tone = this.tone = this.curve(src);
        this.st.uploads++; api.stats.uploads++;
        this.crop(src);
        this.mask();
      }
      return true;
    }
    watch() {
      if (!RVFC) return;
      const arm = v => {
        if (!v || !this.live || this.cb.has(v)) return;
        this.cb.set(v, v.requestVideoFrameCallback(() => { this.cb.delete(v); if (v === this.src) this.fresh = true; arm(v); }));
      };
      arm(this.video); arm(this.rev);
    }
    mask() {                           // the yacht's key, from the frame just uploaded
      const m1 = this.m1, ma = this.ma, mb = this.mb;
      this.pass('key1', m1, { uVideo: this.vtex, uVS: this.vVS, uVO: this.vVO, uTap: this.vTap });
      this.pass('key2', ma, { uTex: m1.tex, uTexel: [1 / m1.w, 1 / m1.h] });
      this.pass('key3', mb, { uTex: ma.tex, uTexel: [1 / ma.w, 1 / ma.h], uCon: T.contrast });
      this.pass('blur', ma, { uTex: mb.tex, uDir: [1 / ma.w, 0] });
      this.pass('blur', mb, { uTex: ma.tex, uDir: [0, 1 / ma.h] });
    }
    sim(dt, seg) {
      const vel = this.vel, H = this.H, s = this.unit;
      const com = { uMask: this.mb.tex, uKey: T.key, uVmax: T.vmax * 1.5 * s, uSize: this.vSize, uTexel: this.vTexel };
      const line = seg && [seg.ax, H - seg.ay, seg.bx, H - seg.by];
      if (seg) {
        this.pass('splat', vel.write, Object.assign({ uVel: vel.read.tex, uSeg: line, uForce: [seg.fx, -seg.fy], uRad: T.radius * s, uMix: 1 - Math.exp(-dt * T.mix) }, com));
        vel.swap(); api.stats.splats++;
      }
      this.pass('advect', vel.write, Object.assign({ uVel: vel.read.tex, uDt: dt * T.advect, uDecay: Math.exp(-dt / T.tau), uFric: Math.max(T.friction * s * dt, this.byte ? 0.8 * T.vmax * 1.5 * s / 127 : 0), uBoat: T.boat, uWall: T.wall * s }, com));
      vel.swap();
      if (this.byte) return;
      const pres = this.pres;
      this.pass('div', this.divT, { uVel: vel.read.tex, uTexel: this.vTexel });
      this.pass('scale', pres.write, { uTex: pres.read.tex, uGain: 0.8 });
      pres.swap();
      for (let i = 0; i < T.iters; i++) { this.pass('pres', pres.write, { uTex: pres.read.tex, uDiv: this.divT.tex, uTexel: this.vTexel }); pres.swap(); }
      this.pass('grad', vel.write, { uVel: vel.read.tex, uTex: pres.read.tex, uTexel: this.vTexel });
      vel.swap();
      // the surface: the pointer's dent (as deep as the pointer is fast, a pass of it and not a frame of it), then the
      // ripples' own step, cut into as many as keeps it stable on this grid at this frame rate
      const wav = this.wav, wc = { uMask: this.mb.tex, uKey: T.key, uSize: this.vSize, uTexel: this.wTexel };
      if (seg) {
        const rad = T.wrad * s;
        this.pass('dent', wav.write, Object.assign({ uWav: wav.read.tex, uSeg: line, uRad: rad, uAmp: T.wpush * s * (seg.len / rad) * seg.sp / (seg.sp + T.wfast * s) }, wc));
        wav.swap();
      }
      const c = T.wspeed * s, n = clamp(Math.ceil(c * dt / this.wCell / 0.5), 1, 6), h = Math.min(dt / n, 0.5 * this.wCell / c);
      for (let i = 0; i < n; i++) {
        this.pass('wave', wav.write, Object.assign({ uWav: wav.read.tex, uDt: h, uC2: c * c / (this.wCell * this.wCell), uW2: T.wrest * T.wrest, uDecay: Math.exp(-2 * h / T.wdamp), uWall: T.wall * s }, wc));
        wav.swap();
      }
    }
    show() {
      const s = this.unit, k = this.strength, ease = ramp(this.E, 0, T.fade * s);   // the whole bend eases out with the clock's last stretch
      this.pass('show', null, { uVideo: this.vtex, uVel: this.vel.read.tex, uWav: this.wav.read.tex, uMask: this.mb.tex, uKey: T.key, uVmax: T.vmax * 1.5 * s, uSize: this.vSize, uVS: this.vVS, uVO: this.vVO,
        uTone: this.tone, uK: T.refract * k * ease, uBend: T.wbend * k * ease, uWTexel: this.wTexel, uMax: T.max * s * clamp(k, 0.5, 1.6),
        uEdge: T.edge * s, uView: this.view, uBox: this.uBox, uBoxP: this.uBoxP });
    }

    /* still water: the field is zeroed, the canvas emptied and taken out of the page, the frame callbacks cancelled */
    calm() {
      this.gliding = false; this.E = 0; this.grace = 0;
      this.fx = this.tx; this.fy = this.ty;
      if (!this.live) return;
      this.live = false; this.st.live = false;
      for (const [v, id] of this.cb) { try { v.cancelVideoFrameCallback(id); } catch (e) { /* gone */ } }
      this.cb.clear();
      const gl = this.gl;
      if (gl && !this.lost && this.vel) {
        this.zero(this.vel.read, this.byte); this.zero(this.vel.write, this.byte);
        this.zero(this.wav.read, false); this.zero(this.wav.write, false);
        if (this.pres) { this.zero(this.pres.read, false); this.zero(this.pres.write, false); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cw, this.ch);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      }
      if (this.canvas) this.canvas.classList.remove('water-live');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.shrink(), T.release);
    }
    shrink() {                         // long calm: the drawing buffer, the field, the mask and the frame give their memory back
      const gl = this.gl;
      if (this.live || !gl || this.lost || !this.vel) return;
      for (const t of [this.vel.read, this.vel.write, this.wav.read, this.wav.write, this.pres && this.pres.read, this.pres && this.pres.write, this.divT, this.m1, this.ma, this.mb, this.probeT]) this.drop(t);
      this.vel = this.wav = this.pres = this.divT = this.m1 = this.ma = this.mb = this.probeT = null;
      gl.bindTexture(gl.TEXTURE_2D, this.vtex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.canvas.width = this.canvas.height = 2;
      this.W = this.H = 0; this.q = -1; this.hasFrame = false; this.fresh = true;
      Object.assign(this.st, { cw: 2, ch: 2, field: '', surface: '' });
    }
    release() {                        // a lost context: nothing to clear, nothing to draw with
      this.live = false; this.st.live = false; this.has = false; this.gliding = false; this.E = 0;
      this.cb.forEach((id, v) => { try { v.cancelVideoFrameCallback(id); } catch (e) { /* gone */ } });
      this.cb.clear();
      clearTimeout(this.timer);
      if (this.canvas) this.canvas.classList.remove('water-live');
    }
  }

  function plan(s) {
    if (s.gl || s.planned || !api.enabled || !s.onScreen || !s.stage.classList.contains('video-ready')) return;
    s.planned = true;
    idle(() => { s.planned = false; if (!s.gl && api.enabled && !D.hidden && s.onScreen) s.prepare(); });
  }

  /* frames that run long drop the canvas and the field a level; a long quiet stretch at a lower level tries the next one up.
     One hitch (a context being made, a resize) counts as no more than a 100 ms frame, so it takes a run of slow frames */
  function adapt(gap, now) {
    if (qLock || !gap) return;
    ema += (Math.min(gap, 100) - ema) * 0.1;
    api.stats.ms = Math.round(ema * 10) / 10;
    if (ema > 25) { slow++; fast = 0; } else if (ema < 14) { fast++; slow = 0; } else { slow = 0; fast = 0; }
    if (slow > 20 && qi < QUALITY.length - 1) {
      qi++; slow = 0; ema = 16; downAt = now;
      if (now - upAt < 4000) wait = Math.min(wait * 2, 60000);   // it did not hold: wait longer before trying again
    } else if (fast > 120 && qi > 0 && now - downAt > wait) { qi--; fast = 0; ema = 16; upAt = now; }
    api.stats.quality = QUALITY[qi];
  }

  function loop(now) {
    raf = 0;
    if (D.hidden || !api.enabled) { calmAll(); return; }
    if (frozen) { samples.length = 0; last = 0; raf = requestAnimationFrame(loop); return; }
    // the field runs on the wall clock down to ten frames a second (every step is stable at any dt), so a slow machine
    // sees a coarser wake, not a longer one
    const gap = last ? now - last : 0, dt = gap ? clamp(gap / 1000, 1 / 240, 0.1) : 1 / 60;
    last = now;
    let live = false, peak = 0;
    for (const s of seas) if (s.tick(now, dt)) { live = true; peak = Math.max(peak, s.E * T.refract); }
    samples.length = 0;
    api.active = live; api.energy = live ? Math.round(peak * 100) / 100 : 0;
    if (live) { adapt(gap, now); raf = requestAnimationFrame(loop); } else last = 0;
  }

  /* Everything below the two media queries starts the first time the effect is wanted, and never on a touch-first device
     or under reduced motion: no observer, no listener, no canvas there. The one input is passive, on window, and cancels
     nothing; it only notes where the pointer is, and the frame decides the rest */
  let started = false;
  function start() {
    if (started) return;
    started = true;
    for (const el of filmEls) seas.push(new Sea(el));
    addEventListener('pointermove', e => {
      if (!api.enabled || !onCount || e.pointerType === 'touch' || e.isPrimary === false) return;
      const t = e.target, el = t && t.nodeType === 1 ? t : null;
      samples.push(e.clientX, e.clientY, el && el.closest('.film') && !el.closest(UI) ? 1 : 0);
      if (samples.length > 120) samples.splice(0, samples.length - 120);
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    D.addEventListener('visibilitychange', () => { if (D.hidden) calmAll(); else if (api.enabled) seas.forEach(plan); });
  }
  const mq = (m, fn) => { if (m.addEventListener) m.addEventListener('change', fn); else if (m.addListener) m.addListener(fn); };
  mq(FINE, refresh); mq(RM, refresh);
  refresh();

  /* ---------- the tests' window (with ?debug, as the film engine's own) ---------- */
  if (DEBUG) {
    const by = k => seas.find(s => s.key === k);
    api.debug = {
      T, seas,
      lock(i) { qLock = i !== null && i !== undefined; if (qLock) qi = i; api.stats.quality = QUALITY[qi]; },
      // stop the clock: a live wake stays exactly as it is (nothing is stepped or drawn) until it is started again
      freeze(on) { frozen = !!on; if (!frozen && api.active && !raf) raf = requestAnimationFrame(loop); },
      // the canvas as it would be composited now: drawn and read back in one task (RGBA, bottom row first, premultiplied).
      // view: 0 the picture, 1 the frame unbent and opaque (the crop check), 2 what is kept clear, in red, 3 a grid bent as the picture is.
      // keep: leave that drawing on a calm canvas (for a screenshot) instead of emptying it again
      read(key, view, keep) {
        const s = by(key);
        if (!s || !s.gl || s.lost) return null;
        const r = s.stage.getBoundingClientRect();
        s.fit(r); s.track(r);
        if (!s.frame()) return null;
        const was = s.view; s.view = view || 0; s.show(); s.view = was;
        const gl = s.gl, px = new Uint8Array(s.cw * s.ch * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, s.cw, s.ch, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (!s.live && !keep) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        return { w: s.cw, h: s.ch, W: s.W, H: s.H, px };
      },
      // the fields as they are: the fastest flow (px/s), the surface's greatest height and its mean (px), and `max`, the
      // furthest either could bend the picture now (px, before the clock's easing)
      field(key) {
        const s = by(key);
        if (!s || !s.gl || s.lost || !s.vel) return null;
        const gl = s.gl, t = s.probeT, px = new Uint8Array(t.w * t.h * 4);
        s.pass('probe', t, { uVel: s.vel.read.tex, uWav: s.wav.read.tex, uVmax: T.vmax * 1.5 * s.unit });
        gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let high = 0, sum = 0, flow = 0;
        for (let i = 0; i < px.length; i += 4) { const f = (px[i] + px[i + 1] / 255) / 255 * 4096, v = (px[i + 2] + px[i + 3] / 255) / 255 * 64; if (v > high) high = v; if (f > flow) flow = f; sum += v; }
        return { flow, high, mean: sum / (t.w * t.h), max: flow * T.refract * s.strength + high / (T.wrad * s.unit) * T.wbend * s.strength, w: t.w, h: t.h };
      },
      // the yacht key as the display pass reads it (0 water .. 255 yacht), at the mask's own size, bottom row first
      mask(key) {
        const s = by(key);
        if (!s || !s.gl || s.lost || !s.mb) return null;
        const gl = s.gl, t = s.mb, px = new Uint8Array(t.w * t.h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return { w: t.w, h: t.h, px };
      },
      boxes(key) { const s = by(key); return s ? s.boxes.map(b => Object.assign({}, b)) : null; },
      // a stroke with a fixed clock, for looking at the picture: n frames along pts (stage px), then `settle` frames with the pointer still.
      // The loop is not started, so the last frame stays on screen until the pointer next moves
      run(key, pts, n, settle, dt) {
        const s = by(key);
        if (!s) return false;
        const r = s.stage.getBoundingClientRect();
        s.track(r);
        for (let i = 0; i < n + (settle || 0); i++) {
          if (i < n) {
            const u = n > 1 ? i / (n - 1) * (pts.length - 1) : 0, a = Math.min(pts.length - 2, Math.floor(u)), t = u - a;
            const x = pts[a][0] + (pts[a + 1][0] - pts[a][0]) * t, y = pts[a][1] + (pts[a + 1][1] - pts[a][1]) * t;
            s.tx = x; s.ty = y; s.has = true;
            if (i === 0) { s.fx = x; s.fy = y; continue; }
          }
          if (!s.step(dt || 1 / 60, r)) return false;
        }
        return true;
      },
      shrink(key) { const s = by(key); if (s) { clearTimeout(s.timer); s.shrink(); } },
      view(key, v) { const s = by(key); if (s) s.view = v || 0; }
    };
  }
})();
;
/* ===== stack.js (review/src/js/stack.js) ===== */
/* =====================================================================================================================
   stack.js: the sections after the two films follow each other as overlapping sheets. Styles: review/src/css/stack.css.

   WHAT IT DOES
     Every section that is a direct child of <main> and not a film is sticky, with top = min(0, 100svh - its height):
     it scrolls normally, and when its bottom edge reaches the bottom of the screen it holds still while the next
     section slides up over it at scroll speed. While it is being covered (p from 0, the next section's top at the
     bottom of the screen, to 1, at the top) it recedes: back in depth, a few degrees on a hinge along its bottom
     edge, dimming into deep navy, gone just before it is covered. Scrolling back plays it in reverse.

   HOW
     - Native scrolling only. One passive scroll listener, one requestAnimationFrame; the frame writes transform and
       opacity to the one section that is being covered (and, for the first tenth of the overlap, the opacity of
       two empty elements of our own: the navy ground under it and the shadow of the rising sheet on it). At rest
       (p = 0) a section carries no transform, opacity or will-change: only its sticky top.
     - A section is sticky only while it can be seen being covered. Once the next one is well past the top it goes
       back to its place in the document (data-stk="past"); it is held again before it can be seen on the way back.
       So a section's box is where the section lives, except the one being covered (and the one just covered).
     - Where the sections live (their flow positions) is read with the held ones put back for the read, never
       painted; a ResizeObserver repeats it whenever a section, a film or the screen changes height.
     - In-page links, scrollIntoView and keyboard focus that aim at something inside a held section are worked out
       from where it lives, and never land past its section's holding point (there the target would be under the
       next sheet). #top, #ways and #destinations stay main.js's while film two runs.
     - The first section (the Atlas) is never held at or above film two's last resting point: at that rest it is
       where styles.css puts it, to the pixel, and carries nothing. Its margin, padding and z-index are not touched.
     - Where the depth is not affordable (a touch screen's very tall section; a section whose overlap has run at half
       the frame rate on this device twice) the section keeps the overlap and the fade and is not transformed.
     - prefers-reduced-motion, or a browser without sticky, svh, overflow:clip or :has(): none of this, the plain page.
     - (2026-10-12) A section whose NEXT section carries data-stk-join is not held and does not recede: the next one
       continues its surface (the Notes' foot and the Reviews; the reviews' foot, the Journal, the FAQ and the closing
       film lie on one ground), so the two scroll as one sheet, as on the plain page. Nothing else about either changes;
       every other pair is as it was.
     - (2026-10-12) "The page's layout has changed": the window event page:layout. A section changed height (a panel
       opened or shut, a picture or a font arrived), so everything under it has moved without the page being scrolled,
       and every script that reads where its section stands on the screen (the Notes' arrival, the fleet's, the reviews',
       the Journal's book) must read again. It is said here, in one place, AFTER the stack has measured again and painted
       for the scroll position as it is: a listener then reads boxes that are already right. With the stack off (reduced
       motion, ?stack=off, an old browser) the same word comes from a plain observer of the same boxes. __stack.settle()
       asks for it by hand, for a transition that has just ended or been turned round.
       (Why here: the scripts used to watch "the section before theirs" themselves, and one that starts after this file
       found this file's own empty seam shadow there instead of a section. The Notes did: Our Story's chart shut, the
       Notes came up the screen without a scroll, and nothing told them.)

   WHAT IT ADDS TO THE PAGE (only while it is on, all removed when it goes off)
     html.stk; on each stacked section an inline top, data-stk ("on" being covered, "held" just covered, "past"),
     data-stk-flat while it fades without depth and, where the section clipped nothing itself, data-stk-clip; at the
     end of <main> one .stk-ground; before each stacked section after the first one empty .stk-shade; one hidden
     100svh probe at the end of <body>. Element.prototype.scrollIntoView is wrapped (the original runs every time;
     see below).

   window.__stack = { sections, pinned, progress, flowTop(el), ... } for tests (see the end of the file).
   ===================================================================================================================== */
(() => {
  'use strict';
  const W = window, D = document, html = D.documentElement;
  const main = D.querySelector('main');
  if (!main || !W.requestAnimationFrame || !W.matchMedia) return;
  const els = [...main.children].filter(el => el.tagName === 'SECTION' && !el.classList.contains('film'));
  const CAN = !!(W.ResizeObserver && W.CSS && CSS.supports && CSS.supports('position', 'sticky') && CSS.supports('height', '100svh') &&
    CSS.supports('overflow', 'clip') && CSS.supports('selector(:has(*))'));
  const RM = W.matchMedia('(prefers-reduced-motion: reduce)');
  const COARSE = W.matchMedia('(pointer: coarse)');
  // ?stack=off | flat | 3d : for the tests only (no stack; no depth anywhere; depth everywhere)
  const ASK = (/[?&]stack=(off|flat|3d)\b/.exec(location.search) || [])[1] || '';

  /* the look. p is the share of the held section the next sheet has covered */
  const DEPTH = 104;        // px back at the end (perspective 1400: the sheet ends at about .93 of its size)
  const TILT = 3.2;         // degrees on the bottom hinge at the end
  const PERSP = 1400;
  const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const sink = p => sstep((p - 0.04) / 0.86);                 // most of the way back in the middle of the overlap
  const fade = p => 1 - sstep((p - 0.14) / 0.76);             // 1 until the sheet has taken hold, 0 from p = .9
  /* where the depth is not affordable the section keeps the overlap, the sheet edge, the shadow and the fade, and is
     not transformed at all:
     - on a touch screen, a section taller than FLAT_PX (an upright phone's fleet and FAQ: transformed, a layer of some
       1200 by 9000 device pixels; the fleet was the one section whose full recede lost frames in every measurement on
       an emulated phone, and a phone held sideways, where no section is that tall, lost none);
     - anywhere, a section whose overlap has run at half the frame rate on this very device twice in a row (half or
       more of at least 24 frames longer than 25ms, each time): from its next overlap on, while the page is open. */
  const FLAT_PX = 2600, SLOW_MS = 25, SLOW_SHARE = 0.5, SLOW_MIN = 24, SLOW_RUNS = 2;

  const REST = 0, ACTIVE = 1, HELD = 2, PAST = 3;
  const NAMES = ['', 'on', 'held', 'past'];
  const S = els.map((el, i) => ({ el, i, F: 0, H: 0, T: 0, pinY: 0, C: 0, zone: REST, p: 0, flat: false, slow: false, slowRuns: 0, top: '' }));
  const byEl = new Map(S.map(s => [s.el, s]));
  const last = S[S.length - 1] || null;
  const film = els[0] && els[0].previousElementSibling && els[0].previousElementSibling.classList.contains('film') ? els[0].previousElementSibling : null;
  let on = false, raf = 0, active = null, svh = 0, hold = 400, restY = null, probe = null, ro = null, mo = null;
  let ground = null, groundOn = false, groundOp = -1, shaded = null;   // the deep navy the held section fades into, and whose seam shadow is up
  let lastScroll = 0, prevTs = 0, meter = null;               // the cadence of the frames while a section recedes

  const owner = el => { const sec = el && el.closest ? el.closest('main > section') : null; return (sec && byEl.get(sec)) || null; };
  // film two is running (main.js: its section is not "still"): #destinations is then its last resting point, main.js's own
  const filmRuns = () => !!film && !film.classList.contains('still') && !html.classList.contains('static-hero');
  const modeNow = () => (html.classList.contains('static-hero') ? 's' : '') + (html.classList.contains('ways-still') ? 'w' : '') + (film && film.classList.contains('still') ? 'f' : '');
  const maxY = () => Math.max(0, html.scrollHeight - html.clientHeight);
  const clampY = y => Math.round(Math.max(0, Math.min(maxY(), y)));
  // "flow": every section stands where it lives for a read (never painted). flowLock keeps it so until the next frame
  let flowLock = false;
  const flow = (yes) => { if (yes) main.setAttribute('data-stk-flow', ''); else if (!flowLock) main.removeAttribute('data-stk-flow'); };

  /* ---------- the page's layout has changed (see the head of this file) ---------- */
  const announce = () => { try { W.dispatchEvent(new CustomEvent('page:layout')); } catch (e) { /* no CustomEvent: nothing can be listening */ } };
  let plain = null;                                             // while the stack is off: a plain observer says it
  const watchPlain = yes => {
    if (!W.ResizeObserver) return;
    if (yes && !plain) { plain = new ResizeObserver(announce); for (const el of main.children) plain.observe(el); }
    else if (!yes && plain) { plain.disconnect(); plain = null; }
  };

  /* ---------- where the sections live ---------- */
  function measure() {
    if (!on) return;
    flow(true);
    const y = W.scrollY;
    svh = (probe && probe.getBoundingClientRect().height) || html.clientHeight;
    for (const s of S) { const r = s.el.getBoundingClientRect(); s.F = r.top + y; s.H = r.height; }
    // film two's last resting point (main.js, beatsOf: 40px before its wrapper ends): the first section is never held above it
    const wrap = filmRuns() ? film.querySelector('.stage-wrap') : null;
    restY = wrap && wrap.getClientRects().length ? wrap.getBoundingClientRect().bottom + y - 40 : null;
    flow(false);
    const tall = COARSE.matches ? FLAT_PX : Infinity, end = maxY();
    for (const s of S) {
      const joined = !!S[s.i + 1] && S[s.i + 1].el.hasAttribute('data-stk-join');   // the next section continues this one's surface: never held (top far off the screen is position:relative)
      let T = joined ? -1000000 : Math.min(0, svh - s.H);
      if (s.i === 0 && restY !== null) T = Math.min(T, s.F - restY - 1);   // a pixel clear of it: at that rest the section is where styles.css puts it, exactly
      const top = Math.round(T) + 'px';   // whole pixels: a fractional sticky top puts every box of a held section on part of a pixel (a bright 1px row showed under #proof's veil)
      if (s.top !== top) { s.top = top; s.el.style.top = top; }
      s.T = parseFloat(top);
      s.pinY = s.F - s.T;                                       // the scroll position at which it starts to hold
      const next = S[s.i + 1];
      s.C = next && !joined ? next.F - s.pinY : 0;              // how far the next section then travels to the top of the screen (none: it is never covered)
      // a screen so tall that the page ends before the next section is most of the way up: that section is left as it is, or it would end the page half gone
      if (s.C > 1 && end - s.pinY < 0.85 * s.C) s.C = 0;
      s.tall = s.H > tall;
      s.flat = ASK === 'flat' || (ASK !== '3d' && (s.tall || s.slow));
      if (s.zone === ACTIVE) { if (s.flat) s.el.setAttribute('data-stk-flat', ''); else s.el.removeAttribute('data-stk-flat'); }
    }
    hold = Math.max(360, 0.6 * svh);
    update(true);
    announce();                                                 // measured and painted: now the others may read
  }

  /* ---------- the frame ---------- */
  function enter(s, z) {
    const st = s.el.style;
    if (meter && meter.s === s) {                               // its overlap is over: was it smooth here?
      if (meter.n >= SLOW_MIN) {
        s.slowRuns = meter.slow >= meter.n * SLOW_SHARE ? s.slowRuns + 1 : 0;
        if (s.slowRuns >= SLOW_RUNS && ASK !== '3d') { s.slow = true; s.flat = true; }
      }
      meter = null;
    }
    if (z === REST || z === PAST) { st.transform = ''; st.opacity = ''; }
    else if (z === HELD) { st.transform = ''; st.opacity = '0'; }
    if (z === REST) s.el.removeAttribute('data-stk'); else s.el.setAttribute('data-stk', NAMES[z]);
    // a section that fades without depth is not asked to stand ready for a transform
    if (z === ACTIVE && s.flat) s.el.setAttribute('data-stk-flat', ''); else s.el.removeAttribute('data-stk-flat');
    s.zone = z; s.p = z === REST ? 0 : z === ACTIVE ? -1 : 1;
  }
  function paint(s, p) {
    const st = s.el.style, e = sink(p);
    s.p = p;
    st.opacity = fade(p).toFixed(3);
    st.transform = s.flat ? '' : 'perspective(' + PERSP + 'px) translate3d(0,0,' + (-DEPTH * e).toFixed(2) + 'px) rotateX(' + (TILT * e).toFixed(3) + 'deg)';
  }
  function update(ts) {
    const force = ts === true;                                  // called by measure(), not by a frame
    if (!force) raf = 0;
    if (!on) return;
    const y = W.scrollY;
    active = null;
    for (let i = 0; i < S.length - 1; i++) {
      const s = S[i], d = y - s.pinY;
      let z = REST, p = 0;
      // a pixel of slack: a rest that lands a fraction past the holding point is still a rest
      if (s.C > 1 && d > 1) { if (d < s.C) { z = ACTIVE; p = d / s.C; } else z = d < s.C + hold ? HELD : PAST; }
      if (z !== s.zone) enter(s, z);
      if (z === ACTIVE) { active = s; if (force || Math.abs(p - s.p) > 0.0004) paint(s, p); }
    }
    // while the page is moving through an overlap the frames keep coming, so their cadence can be read
    if (active && !active.flat && !force) {
      if (meter && meter.s === active) { const dt = ts - prevTs; if (dt < 120) { meter.n++; if (dt > SLOW_MS) meter.slow++; } }
      else meter = { s: active, n: 0, slow: 0 };
      prevTs = ts;
      if (performance.now() - lastScroll < 140) tick();
    }
    // the ground comes up under the section as the overlap begins, before the section itself starts to fade
    if (ground) {
      if (!!active !== groundOn) { groundOn = !!active; ground.classList.toggle('on', groundOn); groundOp = -1; }
      if (active) { const g = sstep(active.p / 0.1).toFixed(2); if (g !== groundOp) { groundOp = g; ground.style.opacity = g; } }
    }
    // ...and so does the shadow the rising sheet casts on it (not there at rest: the foot of a section is as it was)
    if (active !== shaded) { if (shaded && shaded.shade) { shaded.shade.style.opacity = ''; shaded.shadeOp = ''; } shaded = active; }
    if (active && active.shade) { const o = sstep(active.p / 0.12).toFixed(2); if (o !== active.shadeOp) { active.shadeOp = o; active.shade.style.opacity = o; } }
  }
  const tick = () => { if (!raf) raf = W.requestAnimationFrame(update); };

  /* ---------- on and off ---------- */
  function enable() {
    if (on || !CAN || S.length < 2 || RM.matches || ASK === 'off') return;
    on = true;
    watchPlain(false);
    // a section that clips nothing gets overflow:clip with the sheet's corners (no new formatting context, no scroll container)
    for (const s of S) { const cs = getComputedStyle(s.el); if (s.i > 0 && cs.overflowX === 'visible' && cs.overflowY === 'visible') s.el.setAttribute('data-stk-clip', ''); }
    html.classList.add('stk');
    probe = D.createElement('div');                             // 100svh in px, the height the sticky tops are set against
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
    D.body.appendChild(probe);
    ro = new ResizeObserver(measure);
    for (const el of main.children) ro.observe(el);
    ground = D.createElement('div');
    ground.className = 'stk-ground'; ground.setAttribute('aria-hidden', 'true');
    main.appendChild(ground);
    // the shadow each sheet casts on the one below: an empty element of our own on the seam, moving with the page
    for (const s of S) { if (s === last) continue; s.shade = D.createElement('div'); s.shade.className = 'stk-shade'; s.shade.setAttribute('aria-hidden', 'true'); s.shadeOp = ''; main.insertBefore(s.shade, S[s.i + 1].el); }
    ro.observe(probe);
    // the still pages come and go by class (main.js, applyHeroMode); <html> carries other classes too, which change nothing here
    let mode = modeNow();
    mo = new MutationObserver(() => { const m = modeNow(); if (m !== mode) { mode = m; measure(); } });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    if (film) mo.observe(film, { attributes: true, attributeFilter: ['class'] });
    measure();
  }
  function disable() {
    if (!on) return;
    on = false;
    if (raf) { W.cancelAnimationFrame(raf); raf = 0; }
    if (ro) { ro.disconnect(); ro = null; }
    if (mo) { mo.disconnect(); mo = null; }
    if (probe) { probe.remove(); probe = null; }
    if (ground) { ground.remove(); ground = null; groundOn = false; groundOp = -1; }
    for (const s of S) if (s.shade) { s.shade.remove(); s.shade = null; }
    shaded = null;
    html.classList.remove('stk');
    flowLock = false; flow(false);
    active = null;
    for (const s of S) {
      const st = s.el.style;
      st.transform = ''; st.opacity = ''; st.top = '';
      s.el.removeAttribute('data-stk'); s.el.removeAttribute('data-stk-clip'); s.el.removeAttribute('data-stk-flat');
      s.zone = REST; s.p = 0; s.top = '';
    }
    watchPlain(true);
    announce();
  }

  /* ---------- where the page should stand for something inside a section ---------- */
  // el's box in the document, with every section where it lives
  function flowBox(el) {
    if (!on) { const r = el.getBoundingClientRect(); return { top: r.top + W.scrollY, bottom: r.bottom + W.scrollY }; }
    flow(true);
    const r = el.getBoundingClientRect(), y = W.scrollY;
    flow(false);
    return { top: r.top + y, bottom: r.bottom + y };
  }
  // the scroll position scrollIntoView({ block }) means, as the plain page would have it
  function natural(el, block) {
    const b = flowBox(el), cs = getComputedStyle(el), vh = html.clientHeight, y = W.scrollY;
    const top = b.top - (parseFloat(cs.scrollMarginTop) || 0), bottom = b.bottom + (parseFloat(cs.scrollMarginBottom) || 0);
    if (block === 'center') return (top + bottom) / 2 - vh / 2;
    if (block === 'end') return bottom - vh;
    if (block === 'nearest') {
      if ((top >= y && bottom <= y + vh) || (top < y && bottom > y + vh)) return y;   // in sight, or filling the screen
      return (top < y) === (bottom - top <= vh) ? top : bottom - vh;
    }
    return top;
  }
  // ...and where it may stand here: never past the section's holding point, where el would be going under the next sheet
  function dest(el, s, block) {
    let y = natural(el, block);
    if (s && s !== last && s.C > 1) y = Math.min(y, s.pinY);
    return clampY(y);
  }

  /* ---------- in-page links ----------
     The browser's own jump to a fragment reads the target's box where it stands, which for a held section is not where it
     lives. The jump is left to the browser (the address, :target, the history and the keyboard's place all follow it);
     when its aim is off, it is given the right one a moment later. The films' own anchors are main.js's. */
  function targetOf(a) {
    const href = a.getAttribute('href') || '';
    let hash = '';
    if (href.charAt(0) === '#') hash = href;
    else { try { const u = new URL(a.href, location.href); if (u.origin + u.pathname + u.search === location.origin + location.pathname + location.search) hash = u.hash; } catch (e) { /* not an address */ } }
    if (hash.length < 2) return null;
    try { return D.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { return null; }
  }
  // the browser has just aimed at t by its box as it stands: when that is not where t lives, or past its section's holding point, aim again
  function aim(t) {
    const s = t && owner(t);
    if (!s || (t === S[0].el && filmRuns())) return;
    const y = dest(t, s, 'start');
    const r = t.getBoundingClientRect();
    const theirs = clampY(r.top + W.scrollY - (parseFloat(getComputedStyle(t).scrollMarginTop) || 0));
    if (Math.abs(theirs - y) > 1) W.scrollTo({ left: W.scrollX, top: y, behavior: 'smooth' });
  }
  D.addEventListener('click', e => {
    if (!on || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    const t = a && targetOf(a), s = t && owner(t);
    if (!s || (t === S[0].el && filmRuns())) return;
    followed = performance.now();
    W.setTimeout(() => { if (on) aim(t); }, 0);
  }, true);

  /* scrollIntoView from any script (the phone menu's links, the Atlas detail on a phone, the Journal's book, the fleet's
     lightbox): asked with the sections where they live, so every scroller on the way goes where the caller meant, and
     then held to the section's holding point. Synchronous, like the original. */
  const sivNative = Element.prototype.scrollIntoView;
  if (typeof sivNative === 'function') {
    Element.prototype.scrollIntoView = function (arg) {
      const s = on ? owner(this) : null;
      if (!s) return sivNative.apply(this, arguments);
      const opt = arg && typeof arg === 'object' ? arg : { block: arg === false ? 'end' : 'start' };
      if (Math.abs(s.el.offsetHeight - s.H) > 1) measure();   // the section grew or shrank in this same task (the Atlas detail opening in the page flow): its holding point is stale
      const want = natural(this, opt.block || 'start');
      flow(true);
      try { sivNative.apply(this, arguments); } finally { flow(false); }
      if (s !== last && s.C > 1 && want > s.pinY + 0.5) W.scrollTo({ left: W.scrollX, top: Math.round(s.pinY), behavior: opt.behavior || 'auto' });
      tick();
    };
  }

  /* a page opened on a fragment inside the stack (#contact, #faq, #policy, #journal): the browser lands it by the plain
     page's rules. Where that is past a holding point (the target on its way under the next sheet) the page is put on
     the holding point instead: when this script starts, once the page has loaded, and when the browser's own jump to the
     fragment (Chrome makes it after the load, gliding) starts to carry the page past it. Never after the visitor has
     touched the page, and only for a moment after the load */
  let touched = false, hashAim = null, hashUntil = Infinity;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(n => W.addEventListener(n, () => { touched = true; hashAim = null; }, { once: true, passive: true, capture: true }));
  function landHash() {
    hashAim = null;
    if (!on || touched || location.hash.length < 2 || performance.now() > hashUntil) return;
    let t = null;
    try { t = D.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* a mangled address */ }
    const s = t && owner(t);
    if (!s || (t === S[0].el && filmRuns())) return;
    const y = dest(t, s, 'start');
    hashAim = { y, nat: clampY(natural(t, 'start')) };          // where it should stand, and where the plain page's rules take it
    if (Math.abs(W.scrollY - y) > 1) W.scrollTo({ left: W.scrollX, top: y, behavior: 'instant' });
  }
  function holdHash() {                                           // from the scroll listener
    if (touched || performance.now() > hashUntil) { hashAim = null; return; }
    if (W.scrollY > hashAim.y + 1 && W.scrollY <= hashAim.nat + 2) W.scrollTo({ left: W.scrollX, top: hashAim.y, behavior: 'instant' });
  }

  /* the address changed to another fragment without a link being followed (typed, or set by a script): the same aim as a
     link. Not when the history moved: the browser puts the page back where it was, and that is right */
  let popped = -1e9, followed = -1e9;
  W.addEventListener('popstate', () => { popped = performance.now(); });
  W.addEventListener('hashchange', () => {
    const now = performance.now();
    if (!on || now - popped < 80 || now - followed < 400 || location.hash.length < 2) return;
    let t = null;
    try { t = D.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* a mangled address */ }
    aim(t);
  });

  /* ---------- the keyboard ----------
     Focus that lands inside a section while it is under the next sheet would be on something unseen: its box is on the
     screen, so the browser does not scroll; or the browser's own glide to it ends past the section's holding point. The
     page then goes back to where that section is whole. Looked at when the focus arrives and again when the page has
     stopped moving. Not for a press of the pointer (the element is under the finger already, and moving the page would
     move it away from the click), and not once the visitor scrolls on. */
  let pressed = -1e9, quietUntil = -1e9, watch = null, watchTimer = 0;
  const unwatch = () => { watch = null; };
  W.addEventListener('pointerdown', () => { pressed = performance.now(); watch = null; }, { passive: true, capture: true });
  W.addEventListener('wheel', unwatch, { passive: true, capture: true });
  W.addEventListener('touchstart', unwatch, { passive: true, capture: true });
  W.addEventListener('keydown', e => { if (e.key !== 'Tab') watch = null; }, { passive: true, capture: true });
  function reveal(t, s) {
    if (!on || D.activeElement !== t) return;
    const y = W.scrollY, d = y - s.pinY;
    if (!(s.C > 1) || d <= 1) return;                              // the section is in the flow: the browser has it right
    const r = t.getBoundingClientRect(), nav = D.querySelector('.nav'), under = nav ? nav.getBoundingClientRect().bottom : 0;
    const sheet = s.T + s.H - d;                                   // the top edge of the sheet that is covering it
    if (d / s.C < 0.12 && r.bottom < sheet - 8 && r.top >= under) return;   // barely covered and in plain sight: leave the page alone
    W.scrollTo({ left: W.scrollX, top: Math.round(Math.max(0, Math.min(s.pinY, flowBox(t).top - under - 16))), behavior: 'instant' });
  }
  D.addEventListener('focusin', e => {
    const t = e.target, s = on ? owner(t) : null;
    watch = null;
    if (!s || s === last || performance.now() - pressed < 700 || performance.now() < quietUntil) return;
    watch = { t, s, until: performance.now() + 2500 };
    W.requestAnimationFrame(() => reveal(t, s));
  }, true);
  function rewatch() {                                            // from the scroll listener: look again when the page has stopped
    W.clearTimeout(watchTimer);
    watchTimer = W.setTimeout(() => { const k = watch; if (!k) return; if (performance.now() > k.until) { watch = null; return; } reveal(k.t, k.s); }, 110);
  }

  /* ---------- a section that changes height while it is held ----------
     Any change of height is followed by the ResizeObserver (the held section keeps its bottom edge where it is). One case
     needs more: a <details> opened inside a held section (the FAQ). faq.js keeps the pressed question where it was
     pressed by reading its place before and after and scrolling by the difference, which only works on boxes that move
     with the page. So from the toggle to the next frame the sections stand where they live: its reading and its scroll
     come out right, the answer opens downwards under the finger, and the section is back in the flow, whole. */
  D.addEventListener('toggle', e => {
    const s = on && !flowLock ? owner(e.target) : null;
    if (!s || (s.zone !== ACTIVE && s.zone !== HELD)) return;
    flow(true); flowLock = true;
    W.requestAnimationFrame(() => { flowLock = false; flow(false); measure(); });
  }, true);

  /* ---------- wiring ---------- */
  // the one scroll listener: passive; it asks for the frame, and looks after a page opened on a fragment and a focus that has just moved
  W.addEventListener('scroll', () => {
    lastScroll = performance.now();
    tick();
    if (hashAim) holdHash();
    if (watch) rewatch();
  }, { passive: true });
  // a window made wider or narrower moves everything; a phone's toolbar coming and going changes neither a width nor 100svh
  let width = W.innerWidth;
  W.addEventListener('resize', () => { if (on && W.innerWidth !== width) { width = W.innerWidth; measure(); } }, { passive: true });
  const onRM = () => { if (RM.matches) disable(); else { enable(); landHash(); } };
  if (RM.addEventListener) RM.addEventListener('change', onRM); else if (RM.addListener) RM.addListener(onRM);
  if (COARSE.addEventListener) COARSE.addEventListener('change', () => { if (on) measure(); });

  W.__stack = {
    sections: els,
    get on() { return on; },
    get pinned() { return active ? active.el : null; },         // the section being covered now (0 < p < 1), or null
    get progress() { return active ? active.p : 0; },
    get held() { return S.filter(s => s.zone === HELD).map(s => s.el); },
    flowTop(el) { return flowBox(el).top; },                     // el's top in the document, wherever its section stands now
    destOf(el, block) { return dest(el, owner(el), block || 'start'); },
    state() { return S.map(s => ({ id: s.el.id, F: s.F, H: s.H, T: s.T, pinY: s.pinY, C: s.C, zone: NAMES[s.zone] || 'rest', p: s.p, flat: s.flat, tall: !!s.tall, slow: s.slow })); },
    get meter() { return meter ? { id: meter.s.el.id, n: meter.n, slow: meter.slow } : null; },
    get svh() { return svh; }, get restY() { return restY; },
    // a script is handing the focus back to where the visitor already was (a lightbox or a reader closing): that focus
    // does not move the page. The page stays where the visitor left it, however the overlay was closed
    quiet(ms) { quietUntil = performance.now() + (ms || 600); watch = null; },
    // a height has just finished changing (a transition ended or was turned round): measure, paint, and say so
    settle() { if (on) measure(); else announce(); },
    measure, enable, disable
  };

  enable();
  if (!on) watchPlain(true);
  landHash();
  if (D.readyState === 'complete') hashUntil = performance.now() + 1500;
  else W.addEventListener('load', () => { hashUntil = performance.now() + 1500; W.requestAnimationFrame(() => { if (on) { measure(); landHash(); } }); }, { once: true });
})();
;
/* ===== anchor.js (review/src/js/anchor.js) ===== */
/* The anchors (2026-10-11): each yacht film's own progress, shown at the stage's right edge. A fine rope runs from under
   the header to a bead above the stage's foot, and a small brass anchor rides down it: at the top on the film's first
   frame, half way down at half the film, at the bead on its last frame.

   The position is the film's displayed progress and nothing else: assets/main.js hands out "shown" (window.__filmState),
   the logical place of the frame on screen, 0..1 over the whole film. A step forward, a step back on the reversed print,
   the seek fallback and a scrubbed scrollbar all move that one number, so the anchor never runs ahead of the picture and
   comes back up the same rope. Film two has its own rope and its own 0..1; neither reads the page's scroll.

   Each rope lives inside its film's stage, under the veil: it leaves with the stage, fades with the hand-over between the
   films, and is not there at all where the film is kept as its still page (reduced motion, a phone on its side). It is put
   in by this script, takes no pointer and no focus, and is hidden from screen readers. A little sway answers the speed of
   travel; the anchor's ring stays exactly on the rope at its true height. */
(() => {
  const read = window.__filmState;
  if (!read) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const o = {};
  const ART = id => `<svg viewBox="0 0 20 26" focusable="false"><defs><linearGradient id="${id}" x1="3" y1="1" x2="17" y2="25" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6e4b3"/><stop offset=".45" stop-color="#d2ad67"/><stop offset="1" stop-color="#a47a3a"/></linearGradient></defs>`
    + `<g fill="none" stroke="rgba(3,15,24,.55)" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 .7)"><circle cx="10" cy="3.5" r="2.3"/><path d="M10 5.800V23.400M5.900 9.300h8.200M2.300 15.300c.5 5 3.600 7.900 7.700 8.100 4.100-.2 7.200-3.100 7.700-8.100"/></g>`
    + `<g fill="none" stroke="url(#${id})" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="3.5" r="2.3"/><path d="M10 5.800V23.400M5.900 9.300h8.200M2.300 15.300c.5 5 3.600 7.900 7.700 8.100 4.100-.2 7.200-3.100 7.700-8.100"/><path d="M.9 17.900l1.400-2.900 2.500 1.800M19.100 17.900l-1.400-2.900-2.500 1.800"/></g></svg>`;

  const items = Array.from(document.querySelectorAll('.film[data-film]')).map(el => {
    const stage = el.querySelector('.stage'), veil = stage && stage.querySelector('.veil');
    if (!stage) return null;
    const key = el.dataset.film;
    const fa = document.createElement('div');
    fa.className = 'fa'; fa.setAttribute('aria-hidden', 'true');
    fa.innerHTML = `<span class="fa-rope"></span><span class="fa-done"></span><span class="fa-bead"></span><span class="fa-anchor">${ART('fa-g-' + key)}</span>`;
    stage.insertBefore(fa, veil || stage.querySelector('.bands'));
    const it = { key, fa, done: fa.querySelector('.fa-done'), anchor: fa.querySelector('.fa-anchor'), h: 0, ah: 0, p: -1, y: '', d: '', sync: false, ang: 0, vel: 0, lastP: 0, lastT: 0 };
    return it;
  }).filter(Boolean);
  if (!items.length) return;

  function size(it) {                  // the rope's length and the anchor's own height: per layout, never per frame
    it.h = it.fa.clientHeight; it.ah = it.anchor.offsetHeight; it.y = it.d = '';
  }
  function render(now) {
    let moving = false;
    for (const it of items) {
      const s = read(it.key, o);
      if (!s || s.still || !it.h) continue;
      // a page loaded further down: until the engine has caught up, the scroll's own answer stands in for "shown"
      let p = s.shown;
      if (!it.sync) { if (Math.abs(s.shown - s.target) < 0.002) it.sync = true; else p = s.target; }
      p = clamp(p, 0, 1);
      const run = Math.max(0, it.h - it.ah), y = p * run;
      // the sway: a small spring pushed by the speed of travel, at rest when the film rests
      let ang = 0;
      if (!RM.matches) {
        const dt = it.lastT ? Math.min(64, now - it.lastT) : 16.7;
        const v = it.lastT ? (p - it.lastP) / dt * 1000 : 0;          // film lengths per second
        const want = clamp(-v * 55, -9, 9);
        it.vel += ((want - it.ang) * 0.09 - it.vel * 0.22) * (dt / 16.7);
        it.ang += it.vel * (dt / 16.7);
        if (Math.abs(it.ang) < 0.02 && Math.abs(it.vel) < 0.02 && want === 0) { it.ang = 0; it.vel = 0; }
        ang = it.ang;
      }
      it.lastP = p; it.lastT = now;
      const ys = `translate3d(0,${y.toFixed(2)}px,0) rotate(${ang.toFixed(2)}deg)`;
      if (ys !== it.y) { it.y = ys; it.anchor.style.transform = ys; moving = true; }
      const ds = `scaleY(${(it.h ? (y + it.ah * 0.14) / it.h : 0).toFixed(4)})`;
      if (ds !== it.d) { it.d = ds; it.done.style.transform = ds; }
      it.p = p;
    }
    return moving;
  }

  let raf = 0, quiet = 0;
  const tick = now => { raf = 0; quiet = render(now) ? 0 : quiet + 1; if (quiet < 30) raf = requestAnimationFrame(tick); else for (const it of items) it.lastT = 0; };
  const kick = () => { quiet = 0; if (!raf) raf = requestAnimationFrame(tick); };
  const relay = () => { for (const it of items) size(it); kick(); };
  if (window.ResizeObserver) { const ro = new ResizeObserver(relay); for (const it of items) ro.observe(it.fa); }
  relay();
  addEventListener('scroll', kick, { passive: true });
  for (const e of ['wheel', 'touchmove', 'keydown', 'pointerup']) addEventListener(e, kick, { passive: true });
  addEventListener('resize', relay);
  addEventListener('orientationchange', relay);
  addEventListener('load', relay);
  addEventListener('pageshow', relay);
  // the still page comes and goes (static-hero, ways-still): only then is there anything new to measure
  const root = document.documentElement, modeOf = () => (root.classList.contains('static-hero') ? 's' : '') + (root.classList.contains('ways-still') ? 'w' : '');
  let mode = modeOf();
  new MutationObserver(() => { const m = modeOf(); if (m !== mode) { mode = m; relay(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });

  window.__anchors = { state: () => items.map(it => ({ key: it.key, p: it.p, h: it.h, ah: it.ah, y: it.y })) };
})();
;
/* ===== compass.js (review/src/js/compass.js) ===== */
/* The compass (2026-10-11). The header's emblem is five drawn layers in a slot of the brand link (review/sections/
   emblem.js, styles.css). On the homepage it opens large on the sea of the hero film and, through the film's first
   transition, turns to the right, opens into its five layers, flies into the header's slot and closes there. From then
   on the layers turn in their own planes with the scroll.

   Nothing here plays on a clock: every state is a function of what the film engine shows.
     intro   0..1   the hero film's displayed progress over [0, the first box pair's data-a): assets/main.js hands it out
                    read-only (window.__filmState: shown, the frame on screen; target, where the scroll says it goes)
     spin    px     the journey after the intro: each film's displayed progress times its scroll length, then the page's
                    own scroll below the films. Scrolling on turns the layers further, scrolling back turns them back
   So a step back from the first stop flies the same flight in reverse, and a reload further down finds the emblem in the
   header at once.

   Home in the header the five layers never stand still (asked for on 2026-10-11): each turns slowly in its own plane, at
   its own pace and in its own direction, also while the film rests at a stop. Those are five endless animations the
   browser runs by itself (no script per frame); the scroll's turning is added on top. When the compass leaves the header
   again they are held, and the held angles unwind to the compass's true face on the way out.
   Large on the sea at the top of the page it turns the same way (asked for on 2026-10-12: "it should keep turning in
   the middle too, before it goes up into the corner"): the same five animations run while the film stands at its very
   beginning. As the flight begins they are held and the held angles unwind over its first third, so the compass opens
   and flies with its true face as it always did; nearing the header they are taken up again and it turns on from
   there. Back down the same way: nothing jumps at either end, because both ends pick the turning up where it was held.

   Smoothness: in flight nothing is laid out or painted again. Each layer is drawn once at the opening size and from then
   on only its transform changes (place, turn, depth, scale), which the browser composites without touching the page; home
   in the slot the layers go back to the slot's own layout (resize, the open menu and a turned phone cannot misplace them)
   and are drawn once more, sharp, at the slot's size.

   Where it opens: a wide screen (900 px and up) has the heading left of the yacht and its line right of it (film-look.css),
   and the compass on the sea before the bow, between the header and the bow's tip. A narrow screen keeps its centred
   heading; there is no clear water before the bow there, so the compass opens on the sea left of the bow, waits under the
   heading while that fades, and rises into the header once it has gone.

   window.__compass: box() the big compass's footprint in viewport px (null once it is home: the header covers it), for the
   water effect; state() for the test suite. */
(() => {
  const D = document, html = D.documentElement;
  const cmp = D.querySelector('.nav .brand-emblem .cmp');
  if (!cmp) return;
  const slot = cmp.parentElement;
  const layers = Array.from(cmp.querySelectorAll('.cmp-l'));
  const arts = layers.map(l => l.firstElementChild);
  const N = layers.length;
  const read = window.__filmState;
  const hero = D.querySelector('.film[data-film="hero"]'), ways = D.querySelector('.film[data-film="ways"]');
  const open = hero && hero.querySelector('.band-open');
  const pair = hero && hero.querySelector('.band-pair');
  const toggle = D.querySelector('.menu-toggle');
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const PHONE = matchMedia('(pointer: coarse) and (max-width: 600px) and (max-aspect-ratio: 4/5)');   // the engine's own test for the phone print
  const live = () => { cmp.classList.add('is-live'); };
  if (!read || !hero || !open || N !== 5) { live(); cmp.classList.add('is-on'); return; }

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const io = k => k * k * (3 - 2 * k);                               // ease in and out
  const out = k => 1 - Math.pow(1 - k, 3);                           // ease out
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

  // the choreography, in shares of the intro (review/redesign-2026-10-10/SPEC: 0-15 turn, 15-40 open, 30-85 fly, 85-100 close)
  const TURN = 22, OPEN = 34;          // degrees: the first turn to the right, and the angle the open stack flies at
  const GAP = 0.34;                    // em between two layers of the open stack, along its own axis
  const LAG = 0.015;                   // each layer leaves that much later than the one under it: the outer ring leads, the rhombus closes
  const SPIN = [0.03, -0.046, 0.022, -0.014, 0.008];   // degrees per px of journey: rings and stars each their own way, the rhombus slowest
  const LOOP = [48, -36, 76, -104, 150];               // seconds for one full turn at home in the header; the sign is the direction
  const P1 = (pair ? +pair.dataset.a : 0.14) - 0.002;  // the intro is over as the first boxes begin to appear

  const G = { ok: false };             // the geometry, measured per layout: never per frame
  const st = { t: -1, spin: 0, forced: false, menu: false, box: null, big: false };
  const sync = { hero: false, ways: false };
  const o = {};
  const last = layers.map(() => ({ f: '', t: '', r: '' }));
  // the endless turning at home: one animation per layer on its "rotate" (the scroll's turning uses "transform", so the two add up)
  let loops = null, playing = false;
  const held = [0, 0, 0, 0, 0];        // each layer's angle when its animation was last held, -180..180
  function loopsOn() {
    if (loops || RM.matches || !arts[0].animate) return;
    try { loops = arts.map((a, i) => { const an = a.animate([{ rotate: '0deg' }, { rotate: (LOOP[i] > 0 ? 360 : -360) + 'deg' }], { duration: Math.abs(LOOP[i]) * 1000, iterations: Infinity }); an.pause(); return an; }); } catch (e) { loops = null; }
  }
  function play(on) {
    if (!loops || on === playing) return;
    playing = on;
    loops.forEach((an, i) => {
      if (on) { an.play(); return; }
      an.pause();
      const d = Math.abs(LOOP[i]) * 1000, a = ((+an.currentTime || 0) % d) / d * 360 * Math.sign(LOOP[i]);
      held[i] = ((a + 540) % 360) - 180;
    });
  }

  function measure() {
    const W = innerWidth, H = innerHeight;
    const s = slot.getBoundingClientRect();
    G.sx = s.left + s.width / 2; G.sy = s.top + s.height / 2; G.ss = s.width;
    G.wide = W >= 900;
    // the print on screen: cut to cover the stage, centred. The bow's tip stands 36.1% down the frame, on the centre line
    const ar = PHONE.matches ? 864 / 1080 : 1920 / 1080;
    const hv = Math.max(H, W / ar), bow = H / 2 - 0.139 * hv, nav = 76;
    // the opening text's own box in the stage, from layout (a transform or a fade under way does not move it)
    const sub = open.querySelector('.sub'), cue = open.querySelector('.cue-label');
    const tb = sub ? sub.offsetTop + sub.offsetHeight : nav;
    if (G.wide) {                      // before the bow: all the room between the header and the bow's tip
      const m = clamp(0.028 * H, 16, 30);
      G.hs = clamp(Math.min(bow - nav - 2 * m, 0.34 * H, 300), 90, 300);
      G.hx = W / 2; G.hy = nav + m + (bow - nav - 2 * m) / 2;
    } else {                           // beside the bow, on the open water to its left
      let d = clamp(0.29 * W, 92, 210);
      let cy = Math.max(bow + 0.03 * H, tb + 26 + d / 2);
      const beam = y => Math.min(0.075 * hv, 0.62 * Math.max(0, y - bow));
      const room = W / 2 - beam(cy) - 12 - 14;
      if (d > room) { d = Math.max(72, room); cy = Math.max(bow + 0.03 * H, tb + 26 + d / 2); }
      if (cue && cue.offsetTop > 0) cy = Math.min(cy, cue.offsetTop - 22 - d / 2);
      G.hs = d; G.hx = 14 + d / 2; G.hy = cy;
      G.wy = Math.max(G.sy + G.ss, Math.min(cy, tb + 14 + G.ss / 2));   // where it waits, under the heading's last line
    }
    // the journey's lengths, for the turning in the header
    const y = scrollY, len = el => { if (!el) return [0, 0]; const w = el.querySelector('.stage-wrap'), r = w ? w.getBoundingClientRect() : null; return r && r.height > H ? [r.top + y, r.height - H] : [0, 0]; };
    [G.heroTop, G.heroLen] = len(hero); [G.waysTop, G.waysLen] = len(ways);
    G.end = G.waysLen ? G.waysTop + G.waysLen : G.heroTop + G.heroLen;
    G.ok = s.width > 0;
    for (const l of last) l.f = l.t = l.r = '';
  }

  // a film's displayed progress. Until the engine has caught up with a page loaded further down, its "shown" is still on
  // its way there from zero: then the scroll's own answer stands in, so a reload never replays the flight
  function film(key, top, len) {
    const s = read(key, o);
    if (!s || s.still || !len) return { still: true, p: len ? clamp((scrollY - top) / len, 0, 1) : 0 };
    // (2026-10-14) The page stands below the film's whole length: the film is over, whatever frame its print last
    // showed. A link to one of the homepage's sections from another page (the footer's "Cancellation policy", the
    // header's links on the Journal's and the Privacy Policy's pages) lands its fragment after the load: the films were
    // read at the top first, and Safari does not bring a film that far away to its last frame, so the compass stayed
    // large on the sea in the middle of the screen. Back inside the film, its frame is waited for again, as on a reload.
    if (scrollY >= top + len) { sync[key] = false; return { still: false, p: 1 }; }
    if (!sync[key]) { if (Math.abs(s.shown - s.target) < 0.002) sync[key] = true; else return { still: false, p: s.target }; }
    return { still: false, p: s.shown };
  }

  function set(i, f, t, r) {
    const L = last[i]; let w = false;
    if (L.f !== f) { L.f = f; layers[i].style.fontSize = f; w = true; }
    if (L.t !== t) { L.t = t; layers[i].style.transform = t; w = true; }
    if (L.r !== r) { L.r = r; arts[i].style.transform = r; w = true; }
    return w;
  }

  function render() {
    if (!G.ok) return false;
    const h = film('hero', G.heroTop, G.heroLen), w = film('ways', G.waysTop, G.waysLen);
    const still = h.still || RM.matches;
    let t = still || st.forced ? 1 : clamp(h.p / P1, 0, 1);
    // the journey after the intro
    let spin = 0;
    if (!RM.matches) spin = h.still ? scrollY : Math.max(0, h.p * G.heroLen + w.p * G.waysLen + Math.max(0, scrollY - G.end) - P1 * G.heroLen);
    let wrote = false;
    const big = t < 1;
    if (big !== st.big) { st.big = big; cmp.classList.toggle('is-flying', big); }
    play(!big || t <= 0.0005);         // home in the header, and large on the sea before the flight has begun
    if (!big) {                        // home: the slot's own layout carries it; only the scroll's turning is written
      for (let i = 0; i < N; i++) wrote = set(i, '', '', spin ? `rotate(${(spin * SPIN[i] % 360).toFixed(2)}deg)` : '') || wrote;
      st.box = null;
    } else {
      // 0-15: the whole compass turns to the right. 15-40: it opens. To the end of the flight it keeps that angle, then closes
      const turn = TURN * io(seg(t, 0, 0.15)) + (OPEN - TURN) * io(seg(t, 0.15, 0.4));
      // the stack draws together as it nears the slot (so no layer reaches over the wordmark beside it), then turns to face front
      const shut = io(seg(t, G.wide ? 0.84 : 0.88, 1)), near = io(seg(t, G.wide ? 0.74 : 0.8, 0.95));
      const a = turn * (1 - shut), gap = GAP * io(seg(t, 0.15, 0.4)) * (1 - near);
      const fs = G.hs.toFixed(2) + 'px';   // drawn once at the opening size: from here on only transforms
      // the angles the layers were turning at when they were last held: all of them while the compass still stands on the
      // sea, unwound over the first third of the flight, and taken up again as it nears the header (and the same back)
      const wind = 1 - io(seg(t, 0, 0.3)) + io(seg(t, 0.62, 0.98));
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < N; i++) {
        const lag = i * LAG;
        let x, y, size;
        if (G.wide) {                  // one arc: left along the water under the header, then up into the slot from below
          const f = io(seg(t, 0.3 + lag, 0.84 + lag));
          const cx = G.sx - 6 + (i - 2) * 5, cy = G.hy + 8 - (i - 2) * 4, k = 1 - f;
          x = k * k * G.hx + 2 * k * f * cx + f * f * G.sx;
          y = k * k * G.hy + 2 * k * f * cy + f * f * G.sy;
          size = lerp(G.hs, G.ss, io(seg(f, 0, 0.92)));
        } else {                       // two legs: to its place under the heading while that still shows, then up once it has gone
          const f1 = io(seg(t, 0.3 + lag, 0.74 + lag)), f2 = out(seg(t, 0.8 + lag * 0.5, 0.95 + lag * 0.5));
          x = lerp(G.hx, G.sx, f1) + (i - 2) * 3 * Math.sin(f1 * Math.PI);
          y = lerp(lerp(G.hy, G.wy, f1), G.sy, f2);
          size = lerp(G.hs, G.ss, f1);
        }
        // the open stack lies along the compass's own axis: turned to the right, the upper layers stand further right and nearer
        const z = (i - 2) * gap + i * 0.012 * shut;
        wrote = set(i, fs,
          `translate3d(${(x - G.sx).toFixed(2)}px,${(y - G.sy).toFixed(2)}px,0) perspective(${(4.2 * size).toFixed(1)}px) rotateY(${a.toFixed(2)}deg) translateZ(${(z * size).toFixed(2)}px) scale(${(size / G.hs).toFixed(4)})`,
          held[i] ? `rotate(${(held[i] * (wind - 1)).toFixed(2)}deg)` : '') || wrote;
        const half = size * 0.56 + Math.abs(z) * size * 0.6;
        if (x - half < x0) x0 = x - half; if (x + half > x1) x1 = x + half;
        if (y - size * 0.56 < y0) y0 = y - size * 0.56; if (y + size * 0.56 > y1) y1 = y + size * 0.56;
      }
      st.box = { left: x0, top: y0, right: x1, bottom: y1 };
    }
    st.t = t; st.spin = spin;
    return wrote;
  }

  // one frame loop, awake only while something moves: the page scrolls, a film steps, the window changes
  let raf = 0, quiet = 0;
  const tick = () => { raf = 0; quiet = render() ? 0 : quiet + 1; if (quiet < 30) raf = requestAnimationFrame(tick); };
  const kick = () => { quiet = 0; if (!raf) raf = requestAnimationFrame(tick); };
  const relay = () => { measure(); kick(); };

  // the open phone menu lies under the header: a compass still out on the sea would float over its links, so while the
  // menu is open the emblem stands in the header, changed over in a short fade
  let swap = 0;
  const menu = () => {
    const openNow = !!toggle && toggle.getAttribute('aria-expanded') === 'true';
    if (openNow === st.menu) return;
    st.menu = openNow;
    if (!st.big && !st.forced) return;                               // already home: nothing to change over
    clearTimeout(swap);
    cmp.classList.add('is-quick'); cmp.classList.remove('is-on');
    swap = setTimeout(() => { st.forced = st.menu; render(); cmp.classList.add('is-on'); setTimeout(() => cmp.classList.remove('is-quick'), 260); kick(); }, 190);
  };

  loopsOn();
  measure(); render();
  live();
  if (!st.big) cmp.classList.add('is-quick');
  requestAnimationFrame(() => { cmp.classList.add('is-on'); setTimeout(() => cmp.classList.remove('is-quick'), 1600); });
  kick();
  addEventListener('scroll', kick, { passive: true });
  for (const e of ['wheel', 'touchmove', 'keydown', 'pointerup']) addEventListener(e, kick, { passive: true });
  addEventListener('resize', relay);
  addEventListener('orientationchange', relay);
  addEventListener('load', relay);
  addEventListener('pageshow', relay);
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(relay);
  if (window.ResizeObserver) new ResizeObserver(relay).observe(slot);
  // the still page comes and goes (static-hero, ways-still): only that; the page's motion writes other classes on <html> all the time
  let mode = '';
  const modeOf = () => (html.classList.contains('static-hero') ? 's' : '') + (html.classList.contains('ways-still') ? 'w' : '');
  mode = modeOf();
  new MutationObserver(() => { const m = modeOf(); if (m !== mode) { mode = m; relay(); } }).observe(html, { attributes: true, attributeFilter: ['class'] });
  if (toggle) new MutationObserver(menu).observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
  if (RM.addEventListener) RM.addEventListener('change', () => { if (RM.matches && loops) { loops.forEach(an => an.cancel()); loops = null; playing = false; held.fill(0); } else loopsOn(); relay(); });

  window.__compass = {
    box: () => (st.big && cmp.classList.contains('is-on') ? st.box : null),
    state: () => ({ t: st.t, spin: st.spin, big: st.big, forced: st.forced, turning: playing, wide: G.wide, home: [G.hx, G.hy, G.hs], slot: [G.sx, G.sy, G.ss], wait: G.wy, p1: P1 })
  };
})();
;
/* ===== film-look.js (review/src/js/film-look.js) ===== */
/* The films' look: the things paint alone cannot do (2026-10-10, the fixing round; 3 added 2026-10-12).
   The film engine (assets/main.js) is not touched, and nothing here reads or writes anything the engine reads: this
   file puts one class on <html> for film-look.css, stands in when the engine never ran at all, and (3) says where the
   first film's closing caption has room for its handwritten line. */
(() => {
  'use strict';
  const html = document.documentElement;
  const films = Array.from(document.querySelectorAll('.film[data-film]'));
  if (!films.length) return;

  /* 1. The engine never ran (main.js did not arrive, or the browser could not read it): nothing will ever play a film
     or show a caption, and the two stages would be seventeen empty screens. The visitor gets the still page instead,
     the same one reduced motion gets, by the engine's own switches: static-hero on <html>, still on each film, the
     still boxes opened (their observers live in main.js too), the header in the solid state it takes on scroll.
     The engine's first act is to split every caption into words and mark it data-split="done"; a page without one
     such mark is a page the engine never started on. home.js is deferred, so main.js has always had its turn first. */
  if (!document.querySelector('.film [data-split="done"]')) {
    html.classList.add('static-hero');
    films.forEach(f => {
      f.classList.add('still');
      f.querySelectorAll('.static .reveal').forEach(r => r.classList.add('in', 'done'));
    });
    const nav = document.getElementById('nav');
    if (nav) nav.classList.add('scrolled');
    return;
  }

  /* 2. Off screen, the films' idle loops rest. The compass needle of each stage nods for ever, and the boxes of the
     caption a visitor last passed go on breathing and their edge lights go on circling: a style recalculation and a
     layout every frame for the rest of the visit, twelve thousand pixels away from anything they move. While neither
     film is within half a screen of the window, <html> carries films-away and film-look.css pauses those three
     animations where they stand; they pick up from the same point when a film comes near again. */
  if ('IntersectionObserver' in window) {
    const near = new Set();
    const io = new IntersectionObserver(entries => {
      for (const e of entries) { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); }
      html.classList.toggle('films-away', near.size === 0);
    }, { rootMargin: '50% 0px 50% 0px' });
    films.forEach(f => io.observe(f));
  }

  /* 3. The first film's closing caption and its handwritten line (film-look.css, section 16): how much room there is.
     The caption stands between the header and the yacht, and the yacht does not move for it: at the caption's rest its
     bow is 0.62 of the way down the stage on every screen measured (320 x 568 to 1920 x 1080; a stage wider than the
     film shows it lower still). The heading, the line under it and the two links are as tall as the screen's WIDTH
     makes them, so on a wide, low screen they fill that room by themselves and on a tall one much is left. Here the room
     is measured (layout sizes only: nothing the entrance moves is read) and shared out:
       - a band of clear water above the bow first (a twentieth of the stage, 26px at least, and a little more on a tall
         stage, where the approved picture leaves a wide band);
       - then the handwritten line, as large as three fifths of what is left lets it be, between a size still easy to
         read (270px wide: the face at 34px, the Sprinter line's smallest) and the approved one (560px), never wider
         than the caption's column and hardly wider than the heading (a tenth: it closes the caption, it does not lead it);
       - a space above it; and the rest goes above the heading: the whole caption comes down the screen, as the approved
         picture has it, as far as the room allows.
     A LOW SCREEN (a laptop's window, a phone with its toolbar up) has no such room, and the caption is fitted the
     other way round: the line at its smallest, 10px above it, and the least that still looks meant above the heading
     (18px under the header) and before the bow (20px of water, a little more on a taller stage); what is left over
     goes three parts to the water, one above the heading. If that is still up to 20px too much, the caption's own two
     spaces give it (--yh-sq: two fifths from the space under the heading, three fifths from the space above the
     links, which stay 14px and 26px at the least). The heading, the line under it and the two links keep their sizes
     always.
     Where the line does not fit even so (a 720px laptop window, a phone at 664px), the caption stands exactly where it
     always stood and the line is not there: the heading and the two links come first, and the line is never cut,
     shrunk past reading or drawn across the boat. The numbers go on the band as --yh-top, --yh-gap, --yh-w and
     --yh-sq, with the class has-hand; they are worked out when the stage changes size or the type arrives, never per
     frame, and say nothing to the film. */
  const band = document.querySelector('.film[data-film="hero"] .band-settle'), hand = band && band.querySelector('.band-hand');
  if (band && hand && window.requestAnimationFrame) {
    const stage = band.closest('.stage'), nav = document.querySelector('.nav'), hd = band.querySelector('.hd'), cta = band.querySelector('.cta');
    const BOW = 0.62, MIN_W = 270, MAX_W = 560, ABOVE = 18, GAP = 10, SQUEEZE = 20;
    let asked = false, said = '', sq = 0;                      // sq: what the caption's own spaces give now (it is added back before the words are measured)
    const lay = () => {
      asked = false;
      const H = stage.clientHeight, W = band.clientWidth;
      if (!H || !W || !hd || !cta) return;                    // the stage is not laid out (the still page): nothing to say
      const cs = getComputedStyle(band), col = W - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ar = parseFloat(getComputedStyle(hand).getPropertyValue('--fh-ar')) || 5;
      const top = nav ? nav.offsetHeight : 76, words = cta.offsetTop + cta.offsetHeight - hd.offsetTop + sq;
      const free = H * BOW - top - words;                     // header to bow, less the caption's words: for the space above the heading, the space above the line, the line, and the water
      const wide = Math.min(MAX_W, col, hd.offsetWidth * 1.1), room = free - Math.max(26, H * 0.05 + 0.04 * Math.max(0, H - 800));
      let h = Math.min(wide / ar, Math.max(MIN_W / ar, room * 0.58)), gap = Math.min(34, Math.max(12, room * 0.1)), over = room - h - gap, give = 0, fits = wide >= MIN_W;
      if (fits && over < 26) {                                // a low screen: the least of everything, then what is left over
        h = MIN_W / ar; gap = GAP;
        const spare = free - h - gap - ABOVE - Math.max(20, H * 0.028);
        if (spare >= 0) over = ABOVE + spare * 0.25; else if (-spare <= SQUEEZE) { over = ABOVE; give = Math.ceil(-spare); } else fits = false;
      }
      const now = fits ? [Math.round(over), Math.round(gap), Math.round(h * ar), give].join() : 'none';
      if (now === said) return;
      said = now;
      band.classList.toggle('has-hand', fits);
      sq = fits ? give : 0;
      if (fits) { band.style.setProperty('--yh-top', Math.round(over) + 'px'); band.style.setProperty('--yh-gap', Math.round(gap) + 'px'); band.style.setProperty('--yh-w', Math.round(h * ar) + 'px'); band.style.setProperty('--yh-sq', give + 'px'); }
      else for (const n of ['--yh-top', '--yh-gap', '--yh-w', '--yh-sq']) band.style.removeProperty(n);
    };
    const ask = () => { if (!asked) { asked = true; requestAnimationFrame(lay); } };
    addEventListener('resize', ask, { passive: true });
    addEventListener('orientationchange', ask, { passive: true });
    addEventListener('pageshow', ask);
    addEventListener('page:layout', ask);
    if (window.ResizeObserver) { const ro = new ResizeObserver(ask); ro.observe(stage); ro.observe(cta); ro.observe(hd); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ask, () => {});
    lay();
  }
})();
;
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
;
/* ===== nav-sea.js (review/src/js/nav-sea.js) ===== */
/* The header over the films (2026-10-12, its second form). Over the two opening films the right side of the bar is clear
   glass: the film shows through it under a faint dark tone and a slight blur, and the ivory behind the logo stays as it
   is. Everywhere else the bar is the covered surface, ivory running into the page's blue.
   This file only says HOW CLEAR: one number, --nav-sea, on the header (0 covered, 1 clear). styles.css draws the bar's
   background layer (.nav::before) from it; nothing else of the bar reads it: not its height, not the logo, the compass,
   the links, the button or the menu button. The number is read from the page as it stands, so it runs the same way down
   and back up:
   - the first thing after the film coming up to the bar covers it again, over a good stretch of the scroll, and is done
     when that thing reaches the bar's foot. With both films running that is what the next section shows first; where a
     film is kept as its still block (a short sideways phone, reduced motion, the fit gate), it is that block's caption,
     so text never passes under a clear bar;
   - between the two films the screen passes through ivory (the films' own hand-over, main.js): the bar is covered for as
     long as that veil is up, or its ivory links would stand on ivory. The veil is read from the three opacities the
     films draw it with, never worked out again here;
   - the open phone menu lies under the bar on ivory: open, the bar is covered; it clears again as the menu closes.
   Read-only towards the films and the menu: it listens, measures and writes its one number (and, as before, the class
   "sea" while the bar is clear at all). The header's markup carries data-sea so the bar is clear from the first paint of
   a page that opens on its film (styles.css); this file answers "on", and the header's inline script takes the mark
   away after the load if nobody answered (review/sections/chrome.js). */
(() => {
  'use strict';
  const W = window, html = document.documentElement;
  const nav = document.querySelector('.nav');
  const films = Array.from(document.querySelectorAll('main > .film[data-film]'));
  if (!nav || !films.length) return;
  const hero = films[0], ways = films[1] || null, after = films[films.length - 1].nextElementSibling;
  const stage = f => f.querySelector('.stage'), runs = f => { const s = stage(f); return !!s && s.offsetHeight > 0; };
  const veilH = hero.querySelector('.stage .veil'), stageW = ways && stage(ways), veilW = ways && ways.querySelector('.stage .veil');
  const toggle = nav.querySelector('.menu-toggle');
  const RM = W.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v), ease = t => t * t * (3 - 2 * t);
  const MENU_MS = 360;          // the menu's own fade is .45s; the bar is covered a little before the list is in
  const WHITE = 0.4;            // the veil's share at which the bar is fully covered again (it covers fast at first: squared, below)

  // where a thing lies on the screen by the page's layout alone: a section the stack holds (stack.js) is shifted by a
  // transform, and its drawn box would say it is coming up to the bar again when it is long past it
  const top = el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y - W.scrollY; };
  // the first thing that is not film, as a distance from the top of the screen, and the stretch over which it covers the bar
  let padKey = '', pad = 0;
  function ahead(vh) {
    const first = films.find(f => !runs(f));
    if (first) {   // a still block: its caption (the hero's opens the page, 10vh under the bar), or the block itself
      const cap = first === hero && first.querySelector('.static-poster > *');
      const el = cap || first.querySelector('.static') || first;
      return { top: top(el), run: cap ? Math.max(36, vh * 0.07) : Math.max(160, Math.min(300, vh * 0.3)) };
    }
    if (!after) return { top: Infinity, run: 1 };
    const key = W.innerWidth + 'x' + vh;   // the next section's top padding is the films' landing (styles.css): its surfaces begin under it
    if (key !== padKey) { padKey = key; pad = parseFloat(getComputedStyle(after).paddingTop) || 0; }
    return { top: top(after) + pad, run: Math.max(180, Math.min(320, vh * 0.34)) };
  }

  // the ivory of the hand-over, 0..1, as the films draw it: film two's stage fading in over the hero's, each under its veil
  const st = {};
  let live = false;
  function white() {
    live = false;
    if (!veilH || !stageW || !veilW || !W.__filmState) return 0;
    const s = W.__filmState('ways', st);
    if (!s || s.still) return 0;
    if ((s.shown <= 0 || s.shown >= 0.16) && (s.target <= 0 || s.target >= 0.16)) return 0;   // the hand-over is the film's first seventh
    live = Math.abs(s.target - s.shown) > 0.0005;   // the film is still on its way to where the scroll stands
    const h = +getComputedStyle(veilH).opacity, o = +getComputedStyle(stageW).opacity, w = +getComputedStyle(veilW).opacity;
    return clamp(o * w + (1 - o) * h);
  }

  let raf = 0, last = -1, on = null, menu = 1, menuTo = 1, menuAt = 0;
  const ask = () => { if (!raf) raf = requestAnimationFrame(read); };
  function read(now) {
    raf = 0;
    let again = false;
    if (menu !== menuTo) {
      const dt = menuAt ? Math.min(64, now - menuAt) : 16;
      menu = RM.matches ? menuTo : menuTo > menu ? Math.min(menuTo, menu + dt / MENU_MS) : Math.max(menuTo, menu - dt / MENU_MS);
      again = menu !== menuTo;
    }
    menuAt = again ? now : 0;
    const vh = W.innerHeight, a = ahead(vh);
    let v = ease(clamp((a.top - nav.offsetHeight - 10) / a.run));
    if (v > 0) { const c = 1 - clamp(white() / WHITE); v *= c * c; if (live) again = true; }
    v = Math.round(v * ease(menu) * 1000) / 1000;
    if (v !== last) { last = v; nav.style.setProperty('--nav-sea', String(v)); }
    if ((v > 0) !== on) { on = v > 0; nav.classList.toggle('sea', on); }
    if (again) ask();
  }

  if (toggle && 'MutationObserver' in W) new MutationObserver(() => { menuTo = toggle.getAttribute('aria-expanded') === 'true' ? 0 : 1; ask(); }).observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
  // a film turned into its still block, or back (main.js decides that after a resize, in its own time)
  if ('MutationObserver' in W) { const mo = new MutationObserver(ask); [html].concat(films).forEach(el => mo.observe(el, { attributes: true, attributeFilter: ['class'] })); }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('page:layout', ask);   // something above changed height (stack.js says so once it has measured)
  addEventListener('resize', ask, { passive: true });
  addEventListener('load', ask);
  addEventListener('pageshow', ask);
  nav.setAttribute('data-sea', 'on');
  read(performance.now());
  W.__navSea = { state: () => ({ sea: last, menu, white: white(), ahead: ahead(W.innerHeight) }) };
})();
;
/* ===== notes.js (review/src/js/notes.js) ===== */
/* Notes from the coast (review/sections/editorial.js, review/src/css/editorial.css): the three photo gates and their
   one reading panel.
   A gate is a button. Pressing one opens the panel under the row with that place's whole story; pressing another
   changes what the same panel shows (never a second panel); pressing the open one again, Close, or Escape while the
   keyboard is in the section, shuts it and gives the focus back to the gate that opened it.
   THE PANEL'S PHOTOGRAPH is the panel's own: three pictures made for it, one a place (editorial.js, readerPic), never
   a gate's. From the press on, the only picture the print can show is the chosen place's: the one on show is taken
   off, and the chosen one comes on once it is in and decoded (until then the print's mat stands empty, never with
   another place in it). The three are fetched and decoded when the section comes near, and a pointer or the keyboard
   on a gate makes sure of that gate's, so a press normally finds its picture ready: then it is in the print before the
   print is first seen. A picture that comes on while the print is in view fades in where it lies, rising a few pixels
   (the stylesheet). Every delayed step carries the number of the change that asked for it, so fast presses always end
   on the last one, with its own heading and picture, and nothing arrives after the panel has been shut.
   (Until 2026-10-12 the gate's own picture flew from its arch to the print and handed over to the print's picture
   there: the print showed the gate's photograph first. That effect, its layer and its styles are gone.)
   Phones have no print: nothing of this runs there and no picture is fetched.
   On phones the gates are a swipe row with one in view; the chooser under it (the three names, the two arrows) and the
   swipe keep each other in step, and while the panel is open it follows the gate in view.

   The arrival (the last part of this file) is not played once: it is read, every frame the page moves, from where the
   section stands on the screen, so the head and the gates come up as the section comes up and go back down the same
   way when the page is scrolled back, however fast the direction changes. It scrolls nothing and stops nothing.
   The open panel LEAVING is read the same way and in the same reading: once the letter has gone some way up under the
   header (and never before its last lines are on the screen) the letter and the print draw back a little and thin out
   into the Reviews' blue (--x and --xf on the panel, 0 to 1; the stylesheet turns them into the picture). It is only a
   picture: nothing is shut, the chosen story stays chosen, the panel keeps its room, and scrolling back brings the
   same letter and photograph back from wherever the page turned round.
   What asks for a reading: the page scrolling, the window changing, and the page's layout changing without a scroll
   (stack.js says "page:layout" once it has measured and painted: Our Story's chart opening or shutting above, this
   panel opening or shutting). Until 2026-10-12 this file watched "the section before" for that itself, and what it
   found there was the stack's own empty seam shadow, so a chart shut without a scroll left the head and the gates
   unseen until the page was nudged. */
(() => {
  'use strict';
  const places = document.querySelector('.places');
  const row = places && places.querySelector('[data-pl-row]');
  const ctl = places && places.querySelector('[data-pl-ctl]');
  const reader = places && places.querySelector('[data-pl-reader]');
  if (!row || !ctl || !reader) return;
  const wrap = places.querySelector('.pl-in'), inner = reader.querySelector('.pr-in'), placeEl = reader.querySelector('[data-pr-place]');
  const items = Array.from(row.querySelectorAll('.gate-item')), gates = items.map(i => i.querySelector('.gate'));
  const names = Array.from(ctl.querySelectorAll('[data-pl-dot]')), arrows = Array.from(ctl.querySelectorAll('[data-pl-go]'));
  const stories = Array.from(reader.querySelectorAll('.pr-story')), pics = Array.from(reader.querySelectorAll('.pr-pic'));
  const picsBox = reader.querySelector('.pr-pics'), card = reader.querySelector('.pr-card'), imgs = pics.map(p => p.querySelector('img'));
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const raf = fn => requestAnimationFrame(fn);
  const nameOf = i => gates[i].querySelector('.gate-name').textContent;
  let at = 0, reading = -1, turn = 0;

  // only where the stylesheet makes the row a scroller (phones)
  const swipes = () => /auto|scroll/.test(getComputedStyle(row).overflowX) && row.scrollWidth > row.clientWidth + 4;

  /* ---------- the reading panel ---------- */
  const story = i => {
    stories.forEach((s, k) => s.classList.toggle('is-on', k === i));
    if (placeEl) placeEl.textContent = nameOf(i);
    picture(i);
  };
  /* ---------- the panel's photograph ---------- */
  const printed = () => !!picsBox && picsBox.offsetWidth > 40;      // the print is there on this screen (never on a phone)
  const got = imgs.map(() => false);                                  // in, and decoded once
  // fetched (the picture is lazy until asked for) and decoded: resolves true, or false if the file could not be had
  const ready = i => {
    const img = imgs[i];
    if (!img) return Promise.resolve(false);
    img.loading = 'eager';
    const dec = () => (img.decode ? img.decode().then(() => true, () => img.complete && img.naturalWidth > 0) : Promise.resolve(true)).then(ok => { if (ok) got[i] = true; return ok; });
    if (img.complete) return img.naturalWidth ? dec() : Promise.resolve(false);
    return new Promise(res => { const done = () => { img.removeEventListener('load', done); img.removeEventListener('error', done); if (img.naturalWidth) dec().then(res); else res(false); }; img.addEventListener('load', done); img.addEventListener('error', done); });
  };
  const warm = i => { if (printed()) ready(i); };
  // the chosen place's picture, and no other: called with every change of story (turn is that change's number)
  function picture(i) {
    if (!printed()) return;
    const mine = turn;
    pics.forEach((p, k) => { if (k !== i) p.classList.remove('is-on'); });
    if (pics[i].classList.contains('is-on')) return;
    // ready already, and the print not in sight (the panel is opening): the picture is simply in it, with no fade of its own
    if (got[i] && card && +getComputedStyle(card).opacity < 0.02) {
      picsBox.classList.add('is-set'); pics[i].classList.add('is-on');
      void picsBox.offsetWidth; raf(() => raf(() => picsBox.classList.remove('is-set')));
    }
    ready(i).then(ok => { if (ok && mine === turn && reading === i) pics[i].classList.add('is-on'); });
  }
  const mark = () => {
    gates.forEach((g, k) => g.setAttribute('aria-expanded', String(k === reading)));
    items.forEach((it, k) => it.classList.toggle('is-open', k === reading));   // the open gate comes to rest (editorial.css: --calm)
    places.classList.toggle('is-reading', reading >= 0);
  };
  function open(i, opts) {
    if (i === reading) return shut({ focus: true });
    const was = reading, mine = ++turn;
    reading = i;
    inner.removeAttribute('inert');
    story(i); mark(); ask();
    if (was < 0) {
      // a small move of the page, only if the panel opens mostly below the screen
      setTimeout(() => {
        if (mine !== turn) return;
        const r = reader.getBoundingClientRect();
        if (r.top > innerHeight * 0.6) scrollTo({ top: Math.round(scrollY + r.top - innerHeight * 0.36), left: 0, behavior: RM.matches ? 'instant' : 'smooth' });
      }, 120);
    }
    if (opts && opts.keys) { const h = stories[i].querySelector('.pr-h'); if (h) setTimeout(() => { if (mine === turn) h.focus({ preventScroll: true }); }, RM.matches ? 0 : 420); }
  }
  function shut(opts) {
    if (reading < 0) return;
    const i = reading, mine = ++turn;
    reading = -1;
    mark(); ask();
    setTimeout(() => { if (mine === turn) inner.setAttribute('inert', ''); }, RM.matches ? 0 : 760);
    if (opts && opts.focus) gates[i].focus({ preventScroll: true });
  }
  gates.forEach((g, k) => g.addEventListener('click', e => { if (swipes()) show(k, true); open(k, { keys: e.detail === 0 }); }));
  // the pointer or the keyboard on a gate: its picture is made sure of, so the press finds it there
  gates.forEach((g, k) => { for (const n of ['pointerenter', 'focus', 'touchstart']) g.addEventListener(n, () => warm(k), { passive: true }); });
  // the section comes near (within a screen of the window): the three pictures are fetched and decoded, once
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; if (printed()) { io.disconnect(); imgs.forEach((m, k) => ready(k)); } }, { rootMargin: '100% 0px 100% 0px' });
    io.observe(places);
  }
  reader.addEventListener('click', e => { if (e.target.closest('[data-pr-close]')) shut({ focus: true }); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || reading < 0 || e.defaultPrevented) return;
    const a = document.activeElement;
    if (a && places.contains(a)) { e.preventDefault(); shut({ focus: true }); }
  });

  /* ---------- the swipe row on phones ---------- */
  // where the row rests with each gate in view
  const rests = () => { const max = row.scrollWidth - row.clientWidth, x0 = items[0].offsetLeft; return items.map(f => Math.max(0, Math.min(max, f.offsetLeft - x0))); };
  function show(i, still) {
    at = i;
    items.forEach((it, k) => it.classList.toggle('is-at', k === i));
    names.forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    arrows.forEach(b => { const off = +b.dataset.plGo < 0 ? i === 0 : i === items.length - 1; b.setAttribute('aria-disabled', String(off)); });
    if (!still && reading >= 0 && reading !== i) { ++turn; reading = i; story(i); mark(); }   // the open panel follows the gate in view
  }
  const go = i => { i = Math.max(0, Math.min(items.length - 1, i)); show(i); if (swipes()) row.scrollTo({ left: rests()[i], behavior: RM.matches ? 'auto' : 'smooth' }); };
  let tick = false, aimed = -1, aimT = 0;
  const follow = () => {
    tick = false;
    if (!swipes()) return;
    const r = rests(), x = row.scrollLeft;
    if (aimed >= 0) { if (Math.abs(r[aimed] - x) < 3) aimed = -1; return; }   // a button's own scroll: do not pass through the gate between
    let best = 0;
    r.forEach((v, k) => { if (Math.abs(v - x) < Math.abs(r[best] - x) - .5) best = k; });
    if (best !== at) show(best);
  };
  row.addEventListener('scroll', () => { if (!tick) { tick = true; raf(follow); } }, { passive: true });
  const aim = i => { aimed = Math.max(0, Math.min(items.length - 1, i)); clearTimeout(aimT); aimT = setTimeout(() => { aimed = -1; }, 900); go(i); };
  arrows.forEach(b => b.addEventListener('click', () => aim(at + +b.dataset.plGo)));
  names.forEach((d, k) => d.addEventListener('click', () => aim(k)));
  const mode = () => {
    const on = swipes();
    places.classList.toggle('is-live', on);
    ctl.hidden = !on;
    if (on) { row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'The three places'); follow(); }
    else { row.removeAttribute('role'); row.removeAttribute('aria-label'); }
    if (reading >= 0) picture(reading);   // a window made wide while a story is open: the print is there now, and wants its picture
  };
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(mode, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(mode);

  /* ---------- the arrival ----------
     t: how far the section has come up the screen, 0 with its top edge near the bottom of the screen, 1 when it is where
     it is read. Each part has its own stretch of t (the head first, then Amalfi, Capri, Herculaneum, each a little after
     the one before), eased; the stylesheet turns the numbers into the rise (--h1 --h2 --h3 on the head, --e on a gate).
     Nothing is timed and nothing is remembered: the same place on the page always gives the same picture. */
  const head = places.querySelector('.pl-head');
  const seg = (v, a, b) => v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  const out = v => v * v * (3 - 2 * v);   // an even pace through the middle: the rise is seen all the way, not spent at its start
  const put = (el, name, v) => { const s = v.toFixed(3); if (el['_' + name] !== s) { el['_' + name] = s; el.style.setProperty(name, s); } };
  /* the open panel leaving over the top: x, 0 while the letter is read, 1 when it has all but gone.
     q is how much of the letter has gone up under the header; it begins a little way in and, on a screen shorter than
     the letter, never before the letter's foot (its last lines) is on the screen. Read from the layout (the letter's
     place inside the section, which no transform touches) and from where the section is shown. */
  const letter = reader.querySelector('.pr-letter'), navEl = document.querySelector('.nav');
  const offTop = el => { let y = 0; for (let e = el; e && e !== places; e = e.offsetParent) y += e.offsetTop; return y; };
  let leaving = false;
  function leave(top, vh) {
    let x = 0;
    if (reading >= 0 && letter && letter.offsetHeight > 40) {
      const nb = navEl ? navEl.getBoundingClientRect().bottom : 76, h = letter.offsetHeight, lt = top + offTop(letter);
      x = Math.min(seg((nb - lt) / h, 0.18, 0.8), seg(vh - 36 - (lt + h), 0, vh * 0.3));
    }
    put(reader, '--x', out(x)); put(reader, '--xf', seg(x, 0.42, 1));
    if ((x > 0) !== leaving) { leaving = x > 0; reader.classList.toggle('is-leaving', leaving); }
  }
  let asked = false, state = '';
  function arrive() {
    asked = false;
    if (RM.matches) return;
    const vh = innerHeight || 1, narrow = swipes(), top = places.getBoundingClientRect().top;
    leave(top, vh);
    // from the section's top edge at the bottom of the screen to a little under the header. The gates stand some way down
    // the section, so their stretch begins when they themselves come onto the screen, and ends before the section is home
    const from = vh * 0.96, to = vh * 0.11;
    const t = seg(from - top, 0, from - to);
    if (head) { put(head, '--h1', out(seg(t, .06, .46))); put(head, '--h2', out(seg(t, .1, .56))); put(head, '--h3', out(seg(t, .3, .8))); }
    items.forEach((it, i) => { const a = narrow ? .3 : .26 + .1 * i; put(it, '--e', out(seg(t, a, a + (narrow ? .6 : .5)))); });
    const now = t >= 1 ? 'is-landed' : t > 0 ? 'is-arriving' : '';
    if (now !== state) { if (state) places.classList.remove(state); if (now) places.classList.add(now); state = now; }
  }
  const ask = () => { if (!asked) { asked = true; raf(arrive); } };
  const still = () => {   // reduced motion: whatever the arrival wrote is taken off, and the page stands whole
    if (!RM.matches) return ask();
    if (head) for (const n of ['--h1', '--h2', '--h3']) { head.style.removeProperty(n); head['_' + n] = null; }
    items.forEach(it => { it.style.removeProperty('--e'); it['_--e'] = null; });
    for (const n of ['--x', '--xf']) { reader.style.removeProperty(n); reader['_' + n] = null; }
    reader.classList.remove('is-leaving'); leaving = false;
    if (state) places.classList.remove(state); state = '';
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask, { passive: true });
  // the section also moves, without a scroll, when something above it changes height (Our Story's chart opening or
  // shutting) or when its own panel opens or shuts: stack.js says so once it has measured and painted for the scroll
  // position as it is, and the reading is made at once, from boxes that are already right
  addEventListener('page:layout', arrive);
  // the panel's room has finished opening or shutting, or was turned round: the last word, whatever the timing was
  const settle = () => { const k = window.__stack; if (k && k.settle) k.settle(); else arrive(); };
  for (const n of ['transitionend', 'transitioncancel']) reader.addEventListener(n, e => { if (e.propertyName === 'grid-template-rows') settle(); });
  if (RM.addEventListener) RM.addEventListener('change', still); else if (RM.addListener) RM.addListener(still);
  // the keyboard inside the section: everything stands arrived while it is there (editorial.css: is-focus)
  places.addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) places.classList.add('is-focus'); });
  places.addEventListener('focusout', e => { if (!places.contains(e.relatedTarget)) places.classList.remove('is-focus'); });

  gates.forEach(g => g.setAttribute('aria-expanded', 'false'));
  inner.setAttribute('inert', '');
  reader.setAttribute('data-pl-reader', 'ready');
  show(0, true); mode(); arrive();
  pics.forEach(p => p.classList.remove('is-on'));   // nothing is in the print until a place is chosen and its picture is ready
  window.__notes = { open: i => open(i), close: () => shut(), warm, state: () => ({ reading, at, swipes: swipes(), turn, got: got.slice(), pic: pics.findIndex(p => p.classList.contains('is-on')), printed: printed(), arrival: state, e: items.map(it => +(it.style.getPropertyValue('--e') || 1)), h: head ? ['--h1', '--h2', '--h3'].map(n => +(head.style.getPropertyValue(n) || 1)) : [], x: +(reader.style.getPropertyValue('--x') || 0), xf: +(reader.style.getPropertyValue('--xf') || 0), leaving }) };
})();
;
/* ===== page-ground.js (review/src/js/page-ground.js) ===== */
/* The one ground under the reviews' foot, the Journal and the FAQ (2026-10-12; styles: review/src/css/page-ground.css).
   The paper and its two blue edges are a single decoration that hangs from the top of the reviews' foot (.og-run) and
   lies under the sections that follow, which draw no ground of their own. This file gives it its length: down to the
   closing film and a little under it, measured again whenever one of those sections changes height (an answer opening,
   a face arriving, the Journal's list, a turned screen), in the same frame, so the ground is never short and never
   re-laid: it is anchored at its top and only grows or shrinks at its far end, out of sight under the film.
   It sets "pg-on" on <html> once the ground is laid: until then, and in a browser without overflow:clip, each section
   keeps a plain ivory of its own (page-ground.css). It reads boxes and writes one height; nothing else.

   (2026-10-13) THE FAQ'S MAP BLUE, the second half of this file (page-ground.css, its second part). The blue is laid
   by the stylesheet; what it can not know is said here, on the FAQ and on the closing film, as custom properties:
     --fqg-w   the section's width in px (every size of the masks hangs on it)
     --fqg-ox  two columns: how far right the diagonal is moved; --fqg-oy  one column: how far down
     --fqg-s   where the blue may begin under the section's head (the band of bare paper under the Journal)
     --fqg-tx  how far right the soft start is moved (its shoulder then begins just left of the handwriting)
     --fqg-h   the FAQ's height, on the film: its painter hangs its blue from the FAQ's head by it
     data-fqg-hand="ink" | "paper"   whether the margin's handwriting stands on the blue
   WHERE THE DIAGONAL GOES is worked out from the heading's own boxes, line by line as the words are set on this
   screen (the kicker, each line of the heading, its rule, each line of the sentence under it): the first trace of ink
   stays a margin clear of every one of them. The baked edges say where their ink begins, row by row (data-fqg on
   .fqg, from review/sections/faq-ground.json). The handwriting is either on whole blue or on bare paper, never across
   the edge. Everything read is where things live in the section (offsets, and boxes relative to their own parent),
   never where the stack is showing them. Nothing here follows the section's HEIGHT but --fqg-h: an answer opening
   moves nothing of the diagonal.
   "fqg-on" goes on <html> when every picture the blue needs has arrived (their addresses are read from the
   stylesheet as the browser resolved them); until then, or if one never comes, the page is what it was.
   (2026-10-13, later) The closing section's lower blue and its torn foot on the footer (.ctl, page-ground.css, its
   last part) wait for the same word and need nothing else from here: they are laid by the stylesheet from the
   screen's width alone (--fqg-w, already said on the film), so nothing is measured for them, at rest or ever. */
(() => {
  'use strict';
  const foot = document.querySelector('.reviews-foot'), run = foot && foot.querySelector('.og-run'), end = document.getElementById('contact');
  if (!run || !end || !window.ResizeObserver || !(window.CSS && CSS.supports && CSS.supports('overflow', 'clip'))) return;
  let last = '';
  const lay = () => {
    // (220: in the page as it was, past the film's fringed head, 80px at the most. With the FAQ's blue on, the film is
    // whole from its first row and nothing of the paper is seen under it: the same length holds for both)
    const h = Math.max(0, Math.ceil(end.getBoundingClientRect().top - foot.getBoundingClientRect().top)) + 220;
    const s = h + 'px';
    if (s !== last) { last = s; run.style.height = s; }
  };
  const ro = new ResizeObserver(lay);
  for (const el of [foot.closest('section'), document.getElementById('journal'), document.getElementById('faq'), end]) if (el) ro.observe(el);
  addEventListener('resize', lay, { passive: true });
  addEventListener('load', lay);
  lay();
  document.documentElement.classList.add('pg-on');
  window.__pageGround = { lay, get height() { return last; } };

  /* ---------- the FAQ's map blue ---------- */
  const F = document.getElementById('faq'), G = F && F.querySelector('.fqg'), CG = end.querySelector('.ctg');
  if (!F || !G || !CG || !window.matchMedia || !(CSS.supports('mask-image', 'none') || CSS.supports('-webkit-mask-image', 'none'))) return;
  let data; try { data = JSON.parse(G.getAttribute('data-fqg')); } catch (e) { return; }
  if (!data || !data.d || !data.m) return;
  const html = document.documentElement, wide = matchMedia('(min-width:1000px)'), head = F.querySelector('.faq-head'), hand = F.querySelector('.fq-hand');
  // where an element lives in the section, and the boxes of something inside it (lines of words, a turned drawing)
  const box = el => { let x = 0, y = 0, n = el; while (n && n !== F) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return n === F ? [x, y, el.offsetWidth, el.offsetHeight] : null; };
  const inside = (base, rects) => { const o = box(base), b = base.getBoundingClientRect(); return o ? [...rects].filter(q => q.width > 1 && q.height > 1).map(q => [o[0] + q.left - b.left, o[1] + q.top - b.top, q.width, q.height]) : []; };
  const lines = el => { if (!el) return []; const r = document.createRange(); r.selectNodeContents(el); return inside(el, r.getClientRects()); };
  let said = '', tall = '', asked = false;
  const solve = () => {
    asked = false;
    const W = F.clientWidth, H = F.offsetHeight;
    if (!W || !H) return;
    const two = wide.matches, m = Math.max(34, Math.min(64, W * 0.042)), S = Math.round(Math.max(14, Math.min(26, W * 0.016)));
    const dry = [];
    if (head) { for (const el of [head.querySelector('.kicker'), head.querySelector('.faq-rule')]) { const b = el && box(el); if (b) dry.push(b); } for (const el of [head.querySelector('.h-sec'), head.querySelector('.faq-intro')]) dry.push(...lines(el)); }
    const hb = hand && hand.parentNode ? inside(hand.parentNode, [hand.getBoundingClientRect()])[0] : null;
    let ox = 0, oy = 0, tx = 0, on = 'paper';
    if (two) {
      const d = data.d, s = W / d.unit, row = y => Math.max(0, Math.min(d.xl.length - 1, Math.floor(y / s / d.rows)));
      const least = (a, y0, y1) => { let v = Infinity; for (let i = row(y0); i <= row(y1); i++) v = Math.min(v, a[i]); return v * W / 1000; }, most = (a, y0, y1) => { let v = -Infinity; for (let i = row(y0); i <= row(y1); i++) v = Math.max(v, a[i]); return v * W / 1000; };
      const need = r => r[0] + r[2] + m - least(d.xl, r[1] - m, r[1] + r[3] + m);   // how far right the diagonal must stand to leave this box dry
      for (const r of dry) ox = Math.max(ox, need(r));
      ox = Math.max(0, Math.min(ox, W * d.lead - 2));
      // The handwriting: on whole blue or on bare paper, never across an edge. On the blue where it stands right of
      // the diagonal's whole ink and under the soft start: the start's shoulder then begins a little left of it.
      // Otherwise the start itself is moved right until its shoulder clears the handwriting (the start is the blue's
      // only edge up there: under it the folder covers the diagonal), which leaves the handwriting on paper.
      if (hb) {
        const t = data.top, reach = dy => t.reach[Math.max(0, Math.min(t.reach.length - 1, Math.floor(dy / t.rows)))] - t.shoulder;   // how far left of its beginning the shoulder's ink has come, dy under the start
        if (hb[0] - 8 >= ox + most(d.xf, hb[1], hb[1] + hb[3]) && hb[1] + hb[3] * 0.2 >= S + t.whole) { on = 'ink'; tx = Math.max(0, t.shoulder - W + hb[0] - 70); }   // (the drawing's box is taller than its letters: they begin a fifth of the way down it)
        else tx = Math.max(0, t.shoulder - W + hb[0] + hb[2] + 10 + Math.max(0, reach(hb[1] + hb[3] + 8 - S)));
      }
    } else {
      const d = data.m, col = x => Math.max(0, Math.min(d.yt.length - 1, Math.floor(x / W * d.unit / d.cols)));
      const least = (x0, x1) => { let v = Infinity; for (let i = col(x0); i <= col(x1); i++) v = Math.min(v, d.yt[i]); return v * W / 1000; };
      oy = S - least(0, W);                                                        // no trace of ink above the start
      for (const r of (hb ? dry.concat([hb]) : dry)) oy = Math.max(oy, r[1] + r[3] + m - least(r[0] - m, r[0] + r[2] + m));
    }
    const now = [W, Math.round(ox), Math.round(oy), Math.round(tx), S, on].join();
    if (now !== said) {
      said = now;
      F.style.setProperty('--fqg-w', W + 'px'); F.style.setProperty('--fqg-ox', Math.round(ox) + 'px'); F.style.setProperty('--fqg-oy', Math.round(oy) + 'px'); F.style.setProperty('--fqg-s', S + 'px'); F.style.setProperty('--fqg-tx', Math.round(tx) + 'px');
      F.setAttribute('data-fqg-hand', on); end.style.setProperty('--fqg-w', W + 'px');
    }
    const t = H + 'px';
    if (t !== tall) { tall = t; end.style.setProperty('--fqg-h', t); }
  };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(solve); } };
  // the pictures the blue needs, as the stylesheet names them on this screen
  const urls = el => { if (!el) return []; const c = getComputedStyle(el), out = [], re = /url\(\s*(["']?)(.*?)\1\s*\)/g; let q; const s = (c.maskImage || c.webkitMaskImage || '') + ' ' + c.backgroundImage; while ((q = re.exec(s))) out.push(q[2]); return out; };
  const list = [...new Set([G, G.querySelector('.fqg-ink'), G.querySelector('.fqg-ink>i'), G.querySelector('.fqg-gold'), CG, end.querySelector('.ctl')].flatMap(urls))];   // (.ctl: the closing section's lower blue waits for the same word)
  if (list.length < 5) return;
  let left = list.length;
  const done = () => {
    if (--left > 0) return;
    solve();
    html.classList.add('fqg-on');
    const ro2 = new ResizeObserver(solve);
    for (const el of [F, head, head && head.querySelector('.faq-intro'), hand && hand.parentNode]) if (el) ro2.observe(el);
    addEventListener('resize', ask, { passive: true });
    addEventListener('orientationchange', ask, { passive: true });
    addEventListener('pageshow', solve);
    addEventListener('page:layout', solve);
    if (wide.addEventListener) wide.addEventListener('change', solve);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(solve, () => {});
  };
  for (const u of list) { const im = new Image(); im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).then(done, done); }; im.src = u; }   // (a picture that does not come: the page stays as it was)
  window.__pageGround.blue = { solve, get state() { return said; }, get tall() { return tall; }, pictures: list };
})();
;
/* ===== story-map.js (review/src/js/story-map.js) ===== */
/* Our Story's map (review/sections/story.js, review/src/css/story.css): a folded chart that opens in place.
   The opener ("Read how the company began") is a link to the chart for a page without script; here it becomes a button
   that opens and shuts it. Open: the room for the chart unfolds, the three panels lie down one after the other (the
   stylesheet's transitions, about 0.9 s in all), then the chart is "flat": its lettering shows and the golden line is
   drawn from Sorrento to the United States, and from then on it is "live": light keeps running along it, whether or not
   anything on the page moves. Shut: the line and the lettering go first, then the panels fold and the room closes.

   One boolean decides everything (open), and every delayed step carries the number of the change that asked for it, so
   fast repeated presses only ever leave the last one's steps standing: the transitions turn round from wherever they
   are, and nothing runs twice.

   The three chapters are tabs (arrow keys, Home, End); the reading place shows the chosen one and the dates light the
   years that chapter tells of. Choosing a chapter touches neither the chart nor the line.
   Escape shuts the chart only when the keyboard is in it (or on its opener): the phone menu, the lightbox and the
   Journal's reader keep their own Escape. */
(() => {
  'use strict';
  const D = document;
  const root = D.querySelector('.ourstory [data-sm]');
  const opener = D.querySelector('.ourstory [data-sm-open]');
  if (!root || !opener) return;
  const sheet = root.querySelector('.sm-sheet'), room = root.querySelector('.sm-in');
  const tabs = Array.from(root.querySelectorAll('[data-sm-tab]'));
  const panes = Array.from(root.querySelectorAll('.sm-pane'));
  const dates = Array.from(root.querySelectorAll('.sm-time li'));
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const nav = () => parseInt(getComputedStyle(D.documentElement).getPropertyValue('--nav-h'), 10) || 76;
  let open = false, turn = 0, at = 0;

  // sheet units to one px of screen: strokes and marks keep their size at every width. (The sheet's own width, as it
  // is laid out: its lean at rest and its folding are transforms and change no measure)
  const unit = () => {
    const w = sheet.clientWidth, bw = parseFloat(getComputedStyle(root).getPropertyValue('--bw')) || 2584;
    if (w > 0) root.style.setProperty('--u', (bw / w).toFixed(3));
  };
  if (window.ResizeObserver) new ResizeObserver(unit).observe(sheet);
  addEventListener('resize', unit);

  const hush = on => { if (on) room.setAttribute('inert', ''); else room.removeAttribute('inert'); };
  function set(on, opts) {
    if (on === open) return;
    open = on;
    const mine = ++turn, still = RM.matches || !!(opts && opts.now);
    opener.setAttribute('aria-expanded', String(on));
    if (on) {
      hush(false);
      unit();
      root.classList.add('is-open');
      // the panels have lain down: the lettering, the line; then the light
      setTimeout(() => { if (mine === turn) root.classList.add('is-flat'); }, still ? 0 : 900);
      setTimeout(() => { if (mine === turn) root.classList.add('is-live'); }, still ? 0 : 2150);
      // a small move of the page, only if the chart would open mostly below the screen
      if (!(opts && opts.quiet)) setTimeout(() => {
        if (mine !== turn) return;
        const r = root.getBoundingClientRect();
        if (r.top > innerHeight * 0.46) scrollTo({ top: Math.round(scrollY + r.top - Math.max(nav() + 96, innerHeight * 0.3)), left: 0, behavior: still ? 'instant' : 'smooth' });
      }, 80);
    } else {
      root.classList.remove('is-live', 'is-flat');
      setTimeout(() => { if (mine === turn) root.classList.remove('is-open'); }, still ? 0 : 170);
      setTimeout(() => { if (mine === turn) hush(true); }, still ? 0 : 1100);
      if (opts && opts.focus) opener.focus({ preventScroll: true });
    }
  }

  // the opener: a button now
  opener.setAttribute('role', 'button');
  opener.setAttribute('aria-expanded', 'false');
  opener.setAttribute('aria-controls', root.id);
  opener.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); set(!open); });
  opener.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); set(!open); } });
  root.addEventListener('click', e => { if (e.target.closest('[data-sm-close]')) set(false, { focus: true }); });
  D.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !open || e.defaultPrevented) return;
    const a = D.activeElement;
    if (a && (root.contains(a) || a === opener)) { e.preventDefault(); set(false, { focus: true }); }
  });

  // the chapters
  function choose(i, focus) {
    at = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === at)); if (k === at) t.removeAttribute('tabindex'); else t.setAttribute('tabindex', '-1'); });
    panes.forEach((p, k) => p.classList.toggle('is-on', k === at));
    dates.forEach(d => d.classList.toggle('is-lit', +d.dataset.ch === at));
    if (focus) tabs[at].focus({ preventScroll: true });
  }
  tabs.forEach((t, k) => {
    t.addEventListener('click', () => choose(k));
    t.addEventListener('keydown', e => {
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (step) { e.preventDefault(); choose(at + step, true); }
      else if (e.key === 'Home') { e.preventDefault(); choose(0, true); }
      else if (e.key === 'End') { e.preventDefault(); choose(tabs.length - 1, true); }
    });
  });
  choose(0);

  // off screen it rests (the stylesheet pauses the line's animations on is-away)
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { root.classList.toggle('is-away', !es[es.length - 1].isIntersecting); }, { rootMargin: '10% 0px 10% 0px' }).observe(sheet);
  // the sheet's picture waits shut away, where a lazy picture is never asked for: it is fetched as the section comes
  // near, or when the opener is reached, so the paper is there when it unfolds
  const faces = Array.from(root.querySelectorAll('.sm-face'));
  const fetchNow = () => { for (const i of faces) i.loading = 'eager'; };
  const story = root.closest('section');
  if ('IntersectionObserver' in window && story) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { fetchNow(); io.disconnect(); } }, { rootMargin: '900px 0px 900px 0px' }); io.observe(story); } else fetchNow();
  for (const n of ['pointerenter', 'focus', 'touchstart']) opener.addEventListener(n, fetchNow, { passive: true, once: true });

  // The room's height has finished changing, or the change was turned round by another press: everything under the
  // story has moved without the page being scrolled. While the height is changing the stack follows it (it watches the
  // sections' boxes) and says "page:layout" each time; this is the last word, whenever the transition really ends, so
  // nothing rests on a guessed duration. (No stack on the page: the word is said here.)
  const settle = () => { const s = window.__stack; if (s && s.settle) s.settle(); else { try { dispatchEvent(new CustomEvent('page:layout')); } catch (e) { /* nothing listens */ } } };
  for (const n of ['transitionend', 'transitioncancel']) root.addEventListener(n, e => { if (/grid-template-rows|height/.test(e.propertyName || '')) settle(); });

  hush(true);
  root.setAttribute('data-sm', 'ready');
  // a page opened on the chart's own address: it is open already, at its full height, before the page settles on it
  // (stack.js lands the fragment once the page has loaded; a plain page's own jump finds the chart where it will be)
  if (location.hash === '#' + root.id) {
    root.classList.add('is-now'); fetchNow();
    set(true, { quiet: true, now: true });
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-now')));
  }

  window.__storyMap = { open: () => set(true), close: () => set(false), state: () => ({ open, flat: root.classList.contains('is-flat'), live: root.classList.contains('is-live'), chapter: at }) };
})();
