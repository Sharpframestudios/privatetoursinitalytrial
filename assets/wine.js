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
