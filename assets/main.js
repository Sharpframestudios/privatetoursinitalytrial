/* Private Luxury Tours in Italy: the compass site. Plain JavaScript, no build step. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const smoothstep = (p, e0, e1) => { const t = clamp((p - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  // the phone prints (*-m.mp4) are the upright 4:5 strip of the full print at its full height: everything an upright phone
  // shows of it, at under half the bytes. They fit no wider stage, so only a touch screen up to 600 px wide and no wider
  // than 4:5 gets them (a phone held sideways shows the still page); tablets and windows get the full print, right at any shape
  const PHONE = matchMedia('(pointer: coarse) and (max-width: 600px) and (max-aspect-ratio: 4/5)');
  const COARSE = matchMedia('(pointer: coarse)');
  const urlOf = u => { try { return new URL(u, location.href).href; } catch (e) { return u; } };
  // a print that is not there (404, or a network refusal) falls back to the desktop print
  function fetchPrint(url, fallback, opts) {
    if (!fallback || fallback === url) return fetch(url, opts);
    const again = () => fetch(fallback, opts);
    return fetch(url, opts).then(res => res.ok ? res : again(), e => { if (e && e.name === 'AbortError') throw e; return again(); });
  }

  /* ---------- environment: seeded motes ---------- */
  (function motes() {
    const host = $('.env .motes');
    if (!host) return;
    const r = rng(7);
    for (let i = 0; i < 11; i++) {
      const m = document.createElement('span');
      m.className = 'mote';
      m.style.left = (4 + r() * 92).toFixed(1) + '%';
      m.style.top = (30 + r() * 80).toFixed(1) + '%';
      m.style.setProperty('--dur', (46 + r() * 30).toFixed(0) + 's');
      m.style.setProperty('--delay', (-r() * 60).toFixed(0) + 's');
      m.style.setProperty('--op', (0.14 + r() * 0.2).toFixed(2));
      host.appendChild(m);
    }
  })();

  /* ---------- text splitting (once at load, seeded) ---------- */
  function splitWords(el, seed) {
    if (!el || el.dataset.split === 'done') return;
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    const words = text.split(' ');
    const r = rng(seed);
    const spread = parseFloat(el.dataset.spread || '0.55');
    const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = text;
    const vis = document.createElement('span'); vis.className = 'vis'; vis.setAttribute('aria-hidden', 'true');
    words.forEach((w, i) => {
      const s = document.createElement('span'); s.className = 'w'; s.textContent = w;
      s.style.setProperty('--th', ((i / words.length) * spread + r() * 0.05).toFixed(3));
      vis.appendChild(s);
      if (i < words.length - 1) vis.appendChild(document.createTextNode(' '));
    });
    el.textContent = '';
    el.append(sr, vis);
    if (el.dataset.soft !== undefined) {
      const soft = document.createElement('span'); soft.className = 'soft'; soft.setAttribute('aria-hidden', 'true'); soft.textContent = text;
      el.appendChild(soft);
    }
    el.dataset.split = 'done';
  }
  $$('[data-split]').forEach((el, i) => splitWords(el, 101 + i * 17));

  /* ---------- the scroll-scrubbed films ---------- */
  let revsOpen = false;   // the reversed prints load only once every forward print is in (loadOrder below)
  class Film {
    constructor(section) {
      this.el = section;
      this.key = section.dataset.film;
      this.wrap = $('.stage-wrap', section);
      this.stage = $('.stage', section);
      this.video = $('video:not(.rev)', this.stage);
      this.rev = $('video.rev', this.stage);          // the reversed print: stepping back plays it forward
      this.revUrl = section.dataset.rev || '';
      this.revReady = false; this.revStarted = false; this.revCtrl = null; this.revProgress = 0;
      // the phone prints: the forward print is chosen when its fetch starts, the reversed print follows whatever came
      this.urlM = section.dataset.srcM || ''; this.revUrlM = section.dataset.revM || '';
      this.bytesM = Number(section.dataset.bytesM) || 0; this.bytesRev = Number(section.dataset.bytesRev) || 0; this.bytesRevM = Number(section.dataset.bytesRevM) || 0;
      this.printM = false;
      this.beatMode = false;                          // true while a scroll beat is playing the film natively
      this.poster = $('.poster', this.stage);
      this.ring = $('.ring', this.stage);
      this.url = section.dataset.src;
      this.bytes = Number(section.dataset.bytes) || 0;
      this.posterUrl = section.dataset.poster;
      this.lazy = section.dataset.lazy !== undefined;
      this.fps = Number(section.dataset.fps) || 24;   // the print's frame rate: a step stops its print by the landing frame (go)
      this.bands = $$('.band', this.stage).map(b => {
        const cta = $('.cta', b);
        // a pair caption's two cards: a narrow screen shows them one at a time, each with its own rest and its own opening
        const cards = b.classList.contains('band-pair') ? $$('.card', b).map(c => ({ el: c, k: -1, onAt: 0, tk: 0 })) : [];
        return { el: b, a: +b.dataset.a, b: +b.dataset.b, ramp: b.dataset.ramp ? +b.dataset.ramp : 0, op: -1, k: -1, on: null, onAt: 0, tk: 0, cta, live: null,
          cards: cards.length === 2 ? cards : null, ctaCard: cta ? cards.findIndex(c => c.el.contains(cta)) : -1, solo: false, c1: -1, c2: -1 };
      });
      this.armed = false; this.inited = false; this.fetchStarted = false; this.ready = false; this.failed = false;
      this.posterLoaded = false;
      this.target = 0; this.shown = 0; this.raf = null; this.last = 0; this.onScreen = false; this.near = false;
      this.seekBusy = false; this.pending = null;
      this.loadK = this.key === 'hero' ? 0 : 1;   // band one of the hero opens settled on load
      this.loadT0 = 0;

      this.video.addEventListener('seeked', () => {
        this.seekBusy = false;
        if (this.pending !== null) { const t = this.pending; this.pending = null; this.seek(t); }
      });
      this.video.addEventListener('error', () => {   // the deadlock escape
        this.seekBusy = false; this.pending = null;
        if (!this.ready) this.fail();
      });
      if (this.rev) this.rev.addEventListener('error', () => { this.revReady = false; });   // without it a step back scrubs
      new IntersectionObserver(es => {
        this.onScreen = es[0].isIntersecting;
        if (this.onScreen && this.armed) this.onScroll();
      }, { rootMargin: '40% 0px 40% 0px' }).observe(this.wrap);
      new IntersectionObserver(es => {
        if (es[0].isIntersecting) { this.near = true; this.maybeFetch(); }
      }, { rootMargin: '150% 0px 150% 0px' }).observe(this.wrap);
    }
    progress() {
      const r = this.wrap.getBoundingClientRect();
      const range = r.height - innerHeight;
      return range > 0 ? clamp(-r.top / range, 0, 1) : 0;
    }
    get duration() { return this.video.duration || 0; }                      // the debug hook's readings
    get rests() { return beats.beatsOf(this, beats.range(this).range); }
    arm() {
      if (this.armed) return;
      this.armed = true;
      if (!this.inited) { this.inited = true; this.initOnce(); }
      this.bands.forEach(b => {   // reset caches so stale styles get rewritten
        b.op = -1; b.k = -1; b.on = null; b.onAt = 0; b.tk = 0;
        if (b.cards) { b.c1 = b.c2 = -1; b.cards.forEach(c => { c.k = -1; c.onAt = 0; c.tk = 0; }); }
      });
      this.updateBands(this.progress(), performance.now());
      this.maybeFetch();
      this.onScroll();
      if (this.ready && revsOpen) setTimeout(() => this.loadRev(), 400);   // re-armed: the reversed print follows the forward one again
    }
    disarm() {
      if (!this.armed) return;
      this.armed = false;
      if (this.key === 'ways') {                      // no film two, no handoff: the hero's own ending reads these, and must not stay whitened
        this.hand = 0; this.exit = 0;
        for (const f of films) { f.el.style.setProperty('--hand', '0'); f.el.style.setProperty('--exit', '0'); }
      }
      if (this.raf !== null) { cancelAnimationFrame(this.raf); this.raf = null; this.last = 0; }
      if (this.ctrl && !this.ready) {                 // a download nobody will watch: stop it, re-arm restarts it
        this.aborted = true; this.ctrl.abort(); this.ctrl = null; this.fetchStarted = false;
        this.ring.style.setProperty('--ld', 126);
      }
      if (this.revCtrl) { try { this.revCtrl.abort(); } catch (e) { /* gone already */ } }   // a reversed download nobody will watch
    }
    initOnce() {
      // The poster wins the bandwidth race by design: paint it first, fetch the film once it is in.
      this.poster.style.backgroundImage = "url('" + this.posterUrl + "')";
      const img = new Image();
      const done = () => { if (this.posterLoaded) return; this.posterLoaded = true; this.maybeFetch(); };
      img.onload = done; img.onerror = done;
      img.src = this.posterUrl;
      setTimeout(done, 4000);
      this.loadT0 = performance.now();
      if (this.key === 'hero') this.kick();
    }
    maybeFetch() {
      if (this.fetchStarted || !this.armed || !this.posterLoaded) return;
      if (this.lazy && (!this.near || fitHeld())) return;   // on a narrow screen film two also waits for the fit gate's verdict: a film kept still fetches nothing
      this.fetchStarted = true;
      this.loadBlob().catch(() => { if (this.aborted) { this.aborted = false; return; } this.fail(); });
    }
    async loadBlob() {
      const ctrl = new AbortController();
      this.ctrl = ctrl;
      let watchdog = setTimeout(() => ctrl.abort(), 20000);
      const want = PHONE.matches && this.urlM ? this.urlM : this.url;   // phones get the smaller print, the desktop print when it is missing
      const res = await fetchPrint(want, this.url, { priority: 'low', signal: ctrl.signal });
      if (!res.ok || !res.body) throw new Error('film fetch failed');
      this.printM = want !== this.url && res.url !== urlOf(this.url);   // the fallback answers with the desktop print's URL
      const total = Number(res.headers.get('Content-Length')) || (this.printM ? this.bytesM : this.bytes);
      const reader = res.body.getReader();
      const chunks = [];
      let got = 0, lastRing = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        clearTimeout(watchdog);
        watchdog = setTimeout(() => ctrl.abort(), 20000);   // 20 s with no progress aborts into the still site
        chunks.push(value);
        got += value.length;
        const frac = total ? Math.min(1, got / total) : 0;
        const now = performance.now();
        if (now - lastRing > 100 || frac === 1) {
          lastRing = now;
          this.ring.style.setProperty('--ld', Math.round(126 * (1 - frac)));
        }
      }
      clearTimeout(watchdog);
      this.ctrl = null;
      this.ring.style.setProperty('--ld', 0);
      const v = this.video;
      // preload flips to auto before the blob goes in: Safari takes "none" literally and would never ready the file, even from memory
      v.preload = 'auto';
      v.src = URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' }));
      chunks.length = 0;
      v.load();
      // touch devices warm at once, since iOS can hold a print at low readiness until playback is asked for;
      // it is the same, single warm-up the arming below waits on
      let armedOnce = false, warmed = COARSE.matches ? this.warm(v) : null;
      const arm = () => {
        if (armedOnce || !v.duration) return;
        armedOnce = true;
        v.removeEventListener('canplay', arm); v.removeEventListener('loadeddata', arm);
        // Safari's first play() on an element is cold: one silent play/pause first, while the print is still hidden. The print
        // shows and the beats open only once that pause has landed and the print is back on the scroll's frame, so the
        // warm-up can never pause a step's print
        (warmed || (warmed = this.warm(v))).then(() => this.failed ? false : beats.seekTo(v, this.progress() * v.duration)).then(() => {
          if (this.failed || !v.duration) return;
          this.stage.classList.add('video-ready');
          this.ready = true;
          this.onScroll();
          beats.sync();                       // the beats take over from the nearest resting point
          if (this.onReady) this.onReady();
        });
      };
      v.addEventListener('canplay', arm);
      v.addEventListener('loadeddata', arm);
    }
    /* the reversed print: streamed as a Blob once every forward print is in, no ring, aborted when the film is disarmed.
       It is the same print as the forward one that came (phone or desktop), whatever the window did meanwhile.
       Without it a step back scrubs */
    loadRev() {
      if (!this.rev || !this.revUrl || this.revStarted || this.revReady || !this.armed || this.failed || !this.ready) return;
      this.revStarted = true;
      const ctrl = new AbortController(); this.revCtrl = ctrl;
      let watchdog = setTimeout(() => ctrl.abort(), 20000);
      const want = this.printM && this.revUrlM ? this.revUrlM : this.revUrl;
      fetchPrint(want, this.revUrl, { priority: 'low', signal: ctrl.signal }).then(res => {
        if (!res.ok || !res.body) throw new Error('no reversed print');
        const total = Number(res.headers.get('Content-Length')) || (want !== this.revUrl && res.url !== urlOf(this.revUrl) ? this.bytesRevM : this.bytesRev) || 1;
        const reader = res.body.getReader(), chunks = [];
        let got = 0;
        const pump = () => reader.read().then(r => {
          if (r.done) return chunks;
          clearTimeout(watchdog); watchdog = setTimeout(() => ctrl.abort(), 20000);
          chunks.push(r.value); got += r.value.length; this.revProgress = Math.min(1, got / total);
          return pump();
        });
        return pump();
      }).then(chunks => {
        clearTimeout(watchdog); this.revCtrl = null;
        if (!this.armed) { this.revStarted = false; return; }
        const r = this.rev;
        r.preload = 'auto';
        r.src = URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' }));
        chunks.length = 0;
        r.load();
        let armedOnce = false;
        // the reversed print opens to the beats only once its warm-up pause has landed and it sits on the forward print's
        // mirror frame, so that pause can never land on a step back
        const arm = () => {
          if (armedOnce || !r.duration) return;
          armedOnce = true;
          r.removeEventListener('canplay', arm); r.removeEventListener('loadeddata', arm);
          this.warm(r).then(() => r.error ? false : beats.seekTo(r, Math.max(0, r.duration - this.video.currentTime)))
            .then(() => { if (r.duration && !r.error) this.revReady = true; });
        };
        r.addEventListener('canplay', arm);
        r.addEventListener('loadeddata', arm);
      }).catch(() => { clearTimeout(watchdog); this.revCtrl = null; this.revStarted = false; this.revProgress = 0; });
    }
    /* one silent play/pause so the element's pipeline exists before a beat asks it to roll. It resolves once that has
       settled, refused or not, and never pauses a print a step has taken over meanwhile (start() marks it _beat):
       Safari resolves every pending play() together */
    warm(v) {
      return new Promise(res => {
        let pr = null, to = null;
        const stop = () => { if (!v._beat) v.pause(); };
        const done = () => { clearTimeout(to); res(); };
        try { pr = v.play(); } catch (e) { res(); return; }   // refused: the beats scrub instead
        if (!pr || !pr.then) { stop(); res(); return; }
        to = setTimeout(() => { stop(); done(); }, 3000);     // a play() that never settles still hands over
        pr.then(() => { stop(); done(); }, done);
      });
    }
    fail() {
      if (this.failed) return;
      this.failed = true;
      this.stage.classList.add('video-failed');   // the poster carries the journey; the ring becomes a cue
      if (this.onFail) this.onFail();
    }
    seek(t) {   // the fallback's gated seek: one in flight, the newest target kept, never while a step plays the print
      const v = this.video;
      // nor while the browser scrolls a gesture of its own through the film: the frame holds, and beats.settle() ends the visit
      if (!v.duration || this.beatMode || beats.nat) return;
      if (this.seekBusy) { this.pending = t; return; }   // coalesce: keep only the newest
      if (Math.abs(v.currentTime - t) < 0.002) return;   // already on that frame
      this.seekBusy = true;
      try { v.currentTime = t; } catch (e) { this.seekBusy = false; }
    }
    kick() { if (this.raf === null) this.raf = requestAnimationFrame(now => this.tick(now)); }
    onScroll() {
      this.target = this.progress();
      this.synced = false;   // the page moved: past a film's end its progress stays 1, and the scroll may still come to rest on its last resting point
      if (this.raf === null && this.onScreen) this.raf = requestAnimationFrame(now => this.tick(now));
    }
    tick(now) {
      if (this.beatMode) {                           // a beat is playing the film itself: follow the scroll, never seek
        this.last = now;
        this.shown = this.target;
        this.updateBands(this.shown, now);
        this.raf = requestAnimationFrame(n => this.tick(n));
        return;
      }
      const dt = Math.min(100, now - (this.last || now));
      this.last = now;
      const k = 0.16;
      this.shown += (this.target - this.shown) * (1 - Math.pow(1 - k, dt / 16.667));
      let ramping = false;
      if (this.loadK < 1) {
        this.loadK = easeOut(clamp((now - this.loadT0 - 300) / 1600, 0, 1));
        ramping = this.loadK < 1;
      }
      const converged = Math.abs(this.target - this.shown) < 0.0005;
      if (converged) this.shown = this.target;
      this.seek(this.shown * (this.video.duration || 0));   // also while the warm-up runs; nothing before the print is in
      const opening = this.updateBands(this.shown, now);   // a band whose opening choreography is still playing
      if (converged && !this.synced) { this.synced = true; beats.sync(); }   // the scrollbar or an anchor may have landed on a resting point
      else if (!converged) this.synced = false;
      if (converged && !ramping && !opening) { this.raf = null; this.last = 0; }   // converged: rest
      else this.raf = requestAnimationFrame(n => this.tick(n));
    }
    updateBands(p, now) {
      const n = this.bands.length;
      let opening = false;
      if (this.key === 'ways') {   // the handoffs: this film fades in over the hero through white, and out into the page
        // written on the two film sections, never on <html>: WebKit re-resolves style for every descendant of the element written
        const setVar = (n, v) => { for (const f of films) f.el.style.setProperty(n, v); };
        const hand = clamp(p / 0.14, 0, 1);
        if (Math.abs(hand - (this.hand || 0)) > 0.004 || (hand === 0 && this.hand !== 0)) { this.hand = hand; setVar('--hand', hand.toFixed(3)); }
        const exit = clamp((p - 0.93) / 0.07, 0, 1);
        if (Math.abs(exit - (this.exit || 0)) > 0.004 || (exit === 0 && this.exit !== 0)) { this.exit = exit; setVar('--exit', exit.toFixed(3)); }
      }
      for (let i = 0; i < n; i++) {
        const b = this.bands[i];
        const f = Math.min(0.02, (b.b - b.a) / 3);
        let op = smoothstep(p, b.a, b.a + f) * (1 - smoothstep(p, b.b - f, b.b));
        if (i === 0 && this.key === 'hero') op = 1 - smoothstep(p, b.b - f, b.b);   // the hero's first band opens settled
        if (i === n - 1) op = smoothstep(p, b.a, b.a + f);          // the last band stays settled
        /* THE PAPER CARDS COME IN WITH THE FILM, NOT AFTER IT (2026-10-12). A pair of cards has no clock of its own any
           more: its entrance is read from where the film stands, over the last stretch of the way to its resting point
           (beatsOf: a + fade + 0.006), and is whole a hair before that point. The hair is what a step leaves between
           stopping its print and landing (go: vStop, a 24th of a second and one frame of the print before the landing
           frame) and a fiftieth of a second more (the print's own clock and the step's can be a frame apart), so the
           sheet is all there before the yacht makes its last move, and well inside the 0.003 from which the page
           counts as resting (sync). So while a step plays the film to the rest, the sheet rises beside the
           moving yacht on the step's own clock; walked back, the same places give the same picture; a film reached any
           other way (the scrollbar, an anchor, a reload) shows the sheet as that place has it, with nothing left to
           play. The stretch begins half-way through the leaving of the caption before (never sooner: two captions are
           not up together) and is never longer than 0.09 of the film. The band's own fade-in is not used for a pair:
           the band is simply there from the entrance's first moment, and the cards carry their own opacity
           (film-look.css, section 15, reads --k). ITS LEAVING IS AS IT WAS: the same fade over the last "fade" of the
           band (or, for film two's last band, the film's exit). */
        let pin = -1;                                      // a pair's entrance, 0 to 1; -1: not a pair
        if (b.cards) {
          const D = this.video.duration || 0, hair = D > 0 ? (1 / 24 + 1 / this.fps + 0.02) / D + 0.0005 : 0.011;
          const prev = this.bands[i - 1], e1 = b.a + f + 0.006 - hair;
          const e0 = prev ? Math.max(prev.b - Math.min(0.02, (prev.b - prev.a) / 3) / 2, e1 - 0.09) : e1 - 0.066;
          pin = clamp((p - e0) / (e1 - e0), 0, 1);
          op = pin > 0 ? (i === n - 1 ? 1 : 1 - smoothstep(p, b.b - f, b.b)) : 0;
        }
        const on = op > 0.01;
        if (pin < 0) {
          // a centred caption's opening choreography (the words, the line, the buttons) plays on time once the band
          // appears, so a fast flick still sees the whole sequence; scroll can only run it further ahead
          if (on && !b.onAt) b.onAt = now;
          if (!on) { b.onAt = 0; b.tk = 0; }
          if (on) { b.tk = clamp((now - b.onAt - 40) / 2600, 0, 1); if (b.tk < 1) opening = true; }   // linear: every phase keeps its share of the time
        } else { b.onAt = 0; b.tk = on ? pin : 0; }       // a pair that has left holds nothing: its cards are away with it, as they always were
        // band one assembles on load (scroll can only run it ahead); every later centred band opens on time,
        // so its choreography plays in full however fast the visitor arrived; a pair goes by its place (above)
        let kk = pin >= 0 ? b.tk : i === 0 ? Math.max(clamp((p - b.a) / (b.ramp || Math.min(0.025, (b.b - b.a) * 0.35)), 0, 1), this.loadK) : b.tk;
        // a pair's opacity and entrance are written to their very ends: a sheet is never left waiting at 0.99, nor a trace of
        // one at 0.003; and its entrance to the third decimal wherever the film stands, so the same place always shows the
        // same sheet whichever way the film came (it only changes while the film moves: nothing is written at rest)
        if (Math.abs(op - b.op) > 0.004 || (pin >= 0 && (op === 0 || op === 1) && op !== b.op)) { b.op = op; b.el.style.setProperty('--bop', op.toFixed(3)); }
        if (Math.abs(kk - b.k) > (pin >= 0 ? 0.0005 : 0.008) || (pin >= 0 && (kk === 0 || kk === 1) && kk !== b.k)) { b.k = kk; b.el.style.setProperty('--k', kk.toFixed(3)); }
        if (on !== b.on) { b.on = on; b.el.classList.toggle('on', on); }
        /* A narrow screen shows a pair caption one card at a time: the upper card, then from the band's middle the lower one.
           Two stacked cards need more height than a phone's browser leaves, and where they did fit they covered the film. Each
           card has its own resting point (beatsOf) and its own entrance, read from the film's place like the pair's:
           --c1 / --c2 on the band are the two cards' share, --k on a card is its entrance. The upper card's is the band's.
           The lower card's runs from where the upper one begins to leave to 0.004 before its own rest (middle + 0.006):
           the step to it is under half a second of film, and the upper card is only gone at the middle, so this one
           cannot be whole before the print stops, only before the page lands */
        let lop = op, lk = kk;                             // what the band's link is judged by: its own card's, when the cards take turns
        if (b.cards) {
          const solo = STACK.matches;
          if (solo) {
            const mid = (b.a + b.b) / 2, c2 = smoothstep(p, mid - 0.02, mid), c1 = 1 - c2;
            if (Math.abs(c1 - b.c1) > 0.004 || ((c1 === 0 || c1 === 1) && c1 !== b.c1)) { b.c1 = c1; b.el.style.setProperty('--c1', c1.toFixed(3)); }
            if (Math.abs(c2 - b.c2) > 0.004 || ((c2 === 0 || c2 === 1) && c2 !== b.c2)) { b.c2 = c2; b.el.style.setProperty('--c2', c2.toFixed(3)); }
            const k2 = clamp((p - (mid - 0.02)) / 0.022, 0, 1);
            b.cards.forEach((c, j) => {
              const up = on && (j ? c2 : c1) > 0.01;     // a card with no share of the screen is away, as it always was
              const ck = up ? (j ? k2 : kk) : 0;
              c.onAt = 0; c.tk = ck;
              if (Math.abs(ck - c.k) > 0.0005 || ((ck === 0 || ck === 1) && ck !== c.k)) { c.k = ck; c.el.style.setProperty('--k', ck.toFixed(3)); }
            });
            if (b.ctaCard >= 0) { lop = op * (b.ctaCard ? c2 : c1); lk = b.cards[b.ctaCard].tk; }
          } else if (b.solo) {                             // wide again: both cards come in together off the band's own --k
            b.el.style.removeProperty('--c1'); b.el.style.removeProperty('--c2'); b.c1 = b.c2 = -1;
            b.cards.forEach(c => { c.el.style.removeProperty('--k'); c.k = -1; c.onAt = 0; c.tk = 0; });
          }
          b.solo = solo;
        }
        // its buttons and links can be hit, tabbed to and read out only while they can be seen: opacity alone leaves
        // invisible links over the film. Written only when it changes
        if (b.cta) {
          const clear = this.key === 'ways' ? (this.exit || 0) < 0.33 : ((films[1] && films[1].hand) || 0) < 0.2;
          const live = lop > 0.5 && lk > (this.key === 'ways' ? 0.55 : 0.78) && clear;
          /* a card's link is part of its sheet: it is painted with the sheet from the entrance's first moment (is-seen)
             and comes within reach once the sheet is more than half there (is-live, as before; until then it is inert).
             Leaving, it goes as it always did: with is-live, at half the band's opacity */
          if (live !== b.live) { b.live = live; b.el.classList.toggle('is-live', live); if (b.cards) b.cta.toggleAttribute('inert', !live); }
          if (b.cards) {
            const seen = lk > 0 && op > 0.5 && clear && (lop > 0.5 || (b.solo && b.ctaCard === 1));
            if (seen !== b.seen) { b.seen = seen; b.el.classList.toggle('is-seen', seen); }
          }
        }
      }
      return opening;
    }
  }

  const films = $$('.film[data-src]').map(s => new Film(s));
  // Load order on every device: the hero's forward print, then film two's forward print at once (not when it is near),
  // then the reversed prints. Nothing competes with the film being watched.
  let checkRevs = () => {};   // asked again by applyHeroMode: a film that went still has no print coming for the others to wait on
  (function loadOrder() {
    // only the films that run count: one kept still (its captions do not fit this screen) never fetches a print
    const fwdDone = () => films.some(f => f.armed) && films.every(f => !f.armed || f.ready || f.failed);
    const revs = () => {
      revsOpen = true;                                         // from here a re-armed film fetches its reversed print again
      films.filter(f => f.ready).forEach(f => f.loadRev());   // together: the smaller one lands early
    };
    checkRevs = () => { if (!revsOpen && fwdDone()) setTimeout(revs, 400); };
    films.forEach((f, i) => {
      f.onReady = f.onFail = () => {
        const next = films[i + 1];
        if (next && !next.fetchStarted) { next.near = true; next.maybeFetch(); }
        if (fwdDone()) setTimeout(revs, 400);
      };
    });
  })();

  /* ---------- the static-hero gate (identical to styles.css), decided live. Phones and tablets get the films and the
     beats like the desktop (2026-10-01); a phone held in landscape keeps the still page, since no pair band fits in its
     height, and so does a visitor's own reduced-motion setting ---------- */
  const GATES = [
    '(orientation: landscape) and (pointer: coarse) and (max-height: 560px)',
    '(prefers-reduced-motion: reduce)'
  ];
  const MQLS = GATES.map(q => matchMedia(q));
  /* The fit gate, measured live. Up to 700 px styles.css stacks a pair caption's two cards, top and bottom, on a stage that
     is pinned, and the film shows them one at a time, a rest each (updateBands, beatsOf): a card that runs past the stage
     cannot be scrolled to. So a film runs on a narrow screen only while the tallest single card of its pair captions fits its
     stage below the nav; a film that cannot fit even that (the last resort: a very short or very narrow screen) keeps its
     still block instead (.film.still: every card in full, in the page's own scroll). Film two fades in over the hero's last
     screen, so it never runs without the hero: both still is html.static-hero as before, film two alone is html.ways-still
     (the hero then ends on its own last frame, see beatsOf). The cards are measured in the page's own type, never in the
     fallback faces (until it is in, or 4 s have passed, the films run as they do everywhere else), and again when the
     width changes; the gate measures 100svh, the stage with the browser's bars shown (the stage itself is 100dvh), so a card that fits here fits always */
  const STACK = matchMedia('(max-width: 700px)');
  const FIT_GAP = 8;
  const FACES = ['300 16px Jost', '500 16px Jost', '400 16px "Bodoni Moda"', 'italic 400 16px "Bodoni Moda"'];   // what the cards are set in
  const typeIn = () => {
    if (performance.now() > 4000 || !document.fonts || !document.fonts.check) return true;
    try { return FACES.every(f => document.fonts.check(f)); } catch (e) { return true; }
  };
  let fitKnown = false;                                     // a narrow screen's cards have been measured
  const fitHeld = () => STACK.matches && !fitKnown;
  const svh = document.createElement('div');                // the stage's height, readable while no stage is laid out
  svh.setAttribute('aria-hidden', 'true');
  svh.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(svh);
  let fontGen = 0, needKey = '', need = films.map(() => 0), stillNow = films.map(() => false);
  function needs() {                                        // the stage height each film's tallest caption card asks for
    const key = document.documentElement.clientWidth + '/' + fontGen;
    if (key === needKey) return need;
    needKey = key;
    // a still film's stage is not laid out: every stage is shown for the measurement, inside this one task, never painted
    const was = films.map(f => f.el.classList.contains('still'));
    films.forEach(f => f.el.classList.remove('still'));
    need = films.map(f => f.bands.reduce((most, b) => {
      if (!b.el.classList.contains('band-pair')) return most;
      const cs = getComputedStyle(b.el);
      let h = 0;                                            // one card is up at a time there: the taller of the two has to fit
      for (const c of $$('.card-body', b.el)) h = Math.max(h, c.offsetHeight);
      return Math.max(most, h + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + FIT_GAP);
    }, 0));
    films.forEach((f, i) => f.el.classList.toggle('still', was[i]));
    return need;
  }
  function stills() {
    if (!STACK.matches || !typeIn()) return films.map(() => false);   // side by side (the desktop and tablet layout, as it was), or no verdict yet
    fitKnown = true;
    const sh = svh.offsetHeight, n = needs();
    let still = false;
    return films.map((f, i) => (still = still || (sh > 0 && n[i] > sh)));
  }
  function applyHeroMode() {
    const still = MQLS.some(m => m.matches) ? films.map(() => true) : stills();
    const stat = still[0], html = document.documentElement;
    const wasStat = html.classList.contains('static-hero');
    stillNow = still;
    films.forEach((f, i) => f.el.classList.toggle('still', still[i]));
    html.classList.toggle('static-hero', stat);
    html.classList.toggle('ways-still', !stat && still.some(Boolean));
    films.forEach((f, i) => still[i] ? f.disarm() : f.arm());
    checkRevs();
    for (const f of films) if (f.armed) f.onScroll();       // the hero's ending redraws without the handoff, or with it again
    if (stat) beats.setRest(-1);
    // back from the still page (a phone turned upright again): the scroll is wherever the still page left it, so the films
    // finish on the next rest themselves, as they do after any scroll that stops inside them
    else { beats.sync(); if (wasStat && !beats.current) beats.gesture(1, true, true); }
  }
  function refit() {
    if (MQLS.some(m => m.matches)) return;                  // the gate's own listeners decide there
    if (stills().some((s, i) => s !== stillNow[i])) applyHeroMode();
    for (const f of films) f.maybeFetch();                  // film two held its fetch for the verdict
  }
  MQLS.forEach(m => m.addEventListener('change', applyHeroMode));
  addEventListener('resize', refit, { passive: true });
  // the cards take turns up to 700 px and share the screen above it: the rests change with it, so the films redraw and re-claim theirs
  STACK.addEventListener('change', () => { for (const f of films) if (f.armed) { f.onScroll(); f.kick(); } beats.sync(); });
  if (document.fonts) {                                     // a face landed: the cards may have changed height
    const faces = () => { fontGen++; refit(); };
    document.fonts.ready.then(faces, () => {});
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', faces);
    setTimeout(faces, Math.max(0, 4100 - performance.now()));   // type that never came: measured as it stands
  }

  /* ---------- beats: one scroll gesture plays the film to the next text box, where it rests ----------
     Inside a film, a wheel turn, a key or a swipe does not scroll by pixels. It plays the footage itself
     (forward, or the reversed print backward) up to the next caption's resting point while the page scrolls
     underneath at the same pace, then pauses on the exact frame. Every film the scroll passes through plays its own stretch.
     Every print plays at rate 1, always: the pace is baked into the file, since Safari does not honour playbackRate on
     blob-backed video. The scrub engine stays as the fallback for scrollbar drags, anchor jumps, programmatic scrolls and
     prints that are not in yet. Ported from the verified Sharp Frame engine (_scroll-film-engine/reference-sharp-frame,
     2026-10-01) with every Safari lesson kept, for two films. */
  const menuEl = $('.mobile-menu');
  const menuOpen = () => !!menuEl && menuEl.classList.contains('open');
  const beats = {
    busy: false, quietUntil: 0, pendingDir: 0, abortWanted: false, current: null,
    run: null,                                             // the step in flight: its segments, and how to land it at once
    lastWheel: 0, lastAbs: 0, acc: 0, fired: false, touchY: null, touchDir: 0, touchZone: false,
    nat: false, natDir: 0, natTouch: false, natTo: null, caught: 0, lastY: 0,   // a gesture the browser scrolls itself: see native()
    beatsOf(f, range) {
      const out = [];
      f.bands.forEach((b, i) => {
        if (i === 0 && f.key === 'hero') { out.push(0); return; }
        const fade = Math.min(0.02, (b.b - b.a) / 3);
        out.push(Math.min(1, b.a + fade + 0.006));   // just past the fade-in: the caption is fully there at rest
        // a narrow screen shows a pair's cards one at a time: the second card has its own rest, just past the middle of the band
        if (b.cards && STACK.matches) out.push(Math.min(1, (b.a + b.b) / 2 + 0.006));
      });
      if (f.key === 'ways') out.push(1 + (innerHeight - 40) / range);   // film two's last rest: its exit played, the explorer's heading at the top
      // the hero with no film two behind it (kept still on this screen): no crossing plays its last stretch, so its last
      // rest is the final frame itself, played to natively, with the closing caption open on it
      else if (films[1] && !films[1].armed) out[out.length - 1] = 1;
      return out;
    },
    range(f) { const r = f.wrap.getBoundingClientRect(); return { top: r.top + scrollY, range: r.height - innerHeight }; },
    pOf(f) { const { top, range } = this.range(f); return range > 0 ? (scrollY - top) / range : 0; },
    yOf(f, p) { const { top, range } = this.range(f); return top + p * range; },
    pick(dir, loose) {                                     // loose: settling a native scroll, where any rest behind counts
      const order = dir > 0 ? films : films.slice().reverse();
      for (const f of order) {
        if (!f.armed || !f.ready || !f.video.duration) continue;
        const { range } = this.range(f);
        if (range <= 0) continue;
        const p = this.pOf(f);
        const slack = innerHeight / range;             // one viewport outside the film still counts
        const near = dir > 0 ? (p >= -slack - 0.001 && p < 0.999) : (p > 0.001 && p <= 1 + slack + 0.031);
        if (!near) continue;
        const bs = this.beatsOf(f, range);
        let t, rest = -1;
        if (dir > 0) { rest = bs.findIndex(b => b > p + 0.004); if (rest >= 0) t = bs[rest]; }
        else bs.forEach((b, i) => { if (b < p - (loose ? 0.004 : 0.03)) { t = b; rest = i; } });   // a rest we have barely left does not count as the previous one
        if (t === undefined) continue;
        return { f, p, t, rest };
      }
      return null;
    },
    zone() { return !!(this.pick(1) || this.pick(-1)); },
    running() { return films.some(f => f.armed && f.ready && f.video.duration > 0); },   // a film is there to step
    // the 200 ms quiet after a step is for the wheel's momentum tail only: keys, swipes and chained steps pass key and are never held by it
    gesture(dir, key, loose) {
      if (document.documentElement.classList.contains('static-hero') || RM.matches) return false;
      if (menuOpen()) return false;                                     // the phone menu sits over the films: its touches are its own
      if (this.busy) return true;                                       // taken, and spent: every step ends on its rest, and only a gesture made there starts the next (2026-10-11; it used to be remembered and chained)
      if (!key && performance.now() < this.quietUntil) return this.zone();
      const c = this.pick(dir, loose);
      if (!c) return false;
      this.go(c.f, c.p, c.t, c.rest);
      return true;
    },
    /* A gesture the browser is already scrolling by itself cannot be stopped: its events arrive with cancelable false (a
       trackpad gesture that began where no film could take it, or before the print was in; a finger the browser has started to
       scroll, or its momentum). A step started under it would fight the native scroll every frame, and the fallback would scrub
       the film frame by frame behind it. So nothing steps and nothing seeks: the films hold their frame while it lasts
       (Film.seek), and 180 ms after its last event settle() ends the visit on a resting point */
    native(dir, touch) {
      if (dir) this.natDir = dir;
      if (!this.nat) { this.nat = true; this.caught = 0; }
      if (touch !== undefined) this.natTouch = touch;
      clearTimeout(this.natTo);
      this.natTo = setTimeout(() => this.settle(), 180);
    },
    natOff() { this.nat = false; this.natDir = 0; this.caught = 0; clearTimeout(this.natTo); this.natTo = null; },
    /* every scroll event. While the browser scrolls a gesture itself, the scroll keeps it alive (a finger's momentum sends no
       touch events) and gives its direction. A finger's momentum coming back up from below the last film is caught on that
       film's last rest: a scripted scrollTo ends iOS momentum, the film has not moved, and the next swipe steps back on the
       reversed print. Never while the finger is down (the browser would pull the page back under it every frame), and at
       most three times a gesture: a browser whose momentum will not be stopped is left to it, and settle() finishes */
    scrolled() {
      const y = scrollY, y0 = this.lastY;
      this.lastY = y;
      if (!this.nat || this.busy || y === y0) return;
      this.natDir = Math.sign(y - y0);
      this.native(0);
      if (!this.natTouch || this.touchY !== null || y > y0 || this.caught >= 3) return;
      const f = films.slice().reverse().find(g => g.armed && g.ready && g.video.duration > 0);
      if (!f) return;
      const { range } = this.range(f);
      if (range <= 0) return;
      const bs = this.beatsOf(f, range), yL = Math.round(this.yOf(f, bs[bs.length - 1]));
      if (y0 < yL || y >= yL) return;                      // not across the last rest
      this.caught++;
      this.lastY = yL;
      scrollTo({ top: yL, left: 0, behavior: 'instant' });
      this.setRest(films.indexOf(f), bs.length - 1);
    },
    /* the native gesture has ended. On a rest: the page is put on its exact pixel. Part-way through a film: the films finish
       the visit themselves, one step to the next rest in the direction of travel, played natively from the frame the scroll
       stopped on (go() cuts to that frame once, then plays). Anywhere else, or with nothing to play to: one seek to where the
       page stopped. Never while the finger is still down */
    settle() {
      this.natTo = null;
      if (!this.nat) return;
      if (this.touchY !== null) { this.natTo = setTimeout(() => this.settle(), 180); return; }
      const dir = this.natDir;
      this.natOff();
      if (this.busy) return;
      this.sync();
      const cur = this.current;
      if (cur) {
        const f = films[cur.film], y = Math.round(this.yOf(f, this.beatsOf(f, this.range(f).range)[cur.rest]));
        if (Math.abs(scrollY - y) >= 1) { this.lastY = y; scrollTo({ top: y, left: 0, behavior: 'instant' }); }
      } else {
        // film two's last rest lies past its end (its exit played, the explorer's heading at the top): the stretch up to it
        // belongs to the film too, or a flick back from the explorer could come to rest on the bare sea between the two
        const inside = films.some(f => {
          if (!f.armed || !f.ready || !f.video.duration) return false;
          const p = this.pOf(f), bs = this.beatsOf(f, this.range(f).range);
          return p > 0.001 && p < (f.key === 'ways' ? bs[bs.length - 1] - 0.4 * innerHeight / this.range(f).range : 0.999);
        });
        if (inside && dir && this.gesture(dir, true, true)) return;
      }
      for (const f of films) if (f.armed) { f.target = f.shown = f.progress(); f.synced = false; f.kick(); }   // one seek, no lerp
    },
    step(dir) { return this.gesture(dir, true); },
    // data-rest (on the film's section) follows the resting point the films sit on when idle
    setRest(fi, ri) {
      const cur = this.current;
      if (fi < 0) { if (cur) { films[cur.film].el.removeAttribute('data-rest'); this.current = null; } return; }
      if (cur && cur.film === fi && cur.rest === ri) return;
      if (cur && cur.film !== fi) films[cur.film].el.removeAttribute('data-rest');
      this.current = { film: fi, rest: ri };
      films[fi].el.setAttribute('data-rest', String(ri));
    },
    sync() {
      if (this.busy) return;
      for (let i = 0; i < films.length; i++) {
        const f = films[i];
        if (!f.armed || !f.ready || !f.video.duration) continue;
        const { range } = this.range(f);
        if (range <= 0) continue;
        const p = this.pOf(f), bs = this.beatsOf(f, range);
        for (let j = 0; j < bs.length; j++) if (Math.abs(bs[j] - p) < 0.003) { this.setRest(i, j); return; }
      }
      this.setRest(-1);
    },
    /* true when the seek landed, false on a timeout. exact is for a landing: a print paused within 0.02 s of its target can
       still show the frame after it, past the text box, so the time is always assigned unless the print already sits on it */
    seekTo(v, t, exact) {
      return new Promise(res => {
        if (!v.duration) return res(false);
        const near = Math.abs(v.currentTime - t) < (exact ? 0.001 : 0.02);
        if (near && !v.seeking) return res(true);
        let to = null;
        const done = ok => { v.removeEventListener('seeked', onSeeked); clearTimeout(to); res(ok); };
        const onSeeked = () => done(true);
        to = setTimeout(() => done(false), 600);
        v.addEventListener('seeked', onSeeked);
        if (!near) { try { v.currentTime = t; } catch (e) { done(false); } }   // already on its way there: wait for it, never restart it
      });
    },
    rolling(v) {                                         // resolves on the first presented frame after play(), or soon after
      return new Promise(res => {
        let to;
        const done = () => { clearTimeout(to); res(); };
        to = setTimeout(done, 450);
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => done());
        else v.addEventListener('playing', done, { once: true });
      });
    },
    /* waits out a fallback seek still in flight on a film's forward print (its queued target was dropped when the step took
       the print), so the step's own seek is never overtaken by a stale one */
    seekIdle(g) {
      return new Promise(res => {
        if (!g.seekBusy) return res();
        const v = g.video;
        let to = null;
        const done = () => { clearTimeout(to); v.removeEventListener('seeked', done); g.seekBusy = false; res(); };
        to = setTimeout(done, 600);
        v.addEventListener('seeked', done);
      });
    },
    /* a seek that has also reached the screen: Safari fires 'seeked' before its video layer shows the new frame. The frame
       callback is asked for before the seek goes out, so the frame cannot slip past; without requestVideoFrameCallback, two
       animation frames after 'seeked' */
    seekShown(v, t) {
      if (!v.seeking && Math.abs(v.currentTime - t) < 0.02) return this.seekTo(v, t);   // already there, long on screen
      const rvfc = !!v.requestVideoFrameCallback;
      let framed = false;
      if (rvfc) v.requestVideoFrameCallback(() => { framed = true; });
      return this.seekTo(v, t).then(ok => {
        if (!ok) return false;
        return new Promise(res => {
          let n = 0, fin = false, to = null;
          const done = () => { if (fin) return; fin = true; clearTimeout(to); res(true); };
          to = setTimeout(done, 250);                      // a hidden tab presents nothing: never wait long
          const frame = () => { if (fin) return; if (rvfc ? framed : n++ >= 2) done(); else requestAnimationFrame(frame); };
          frame();
        });
      });
    },
    /* a landing whose seek never reached its frame keeps the reversed print up (it shows the same picture); the forward
       print's next landed seek, from the fallback or a later step, hides it */
    revLater(g) {
      const off = () => {
        const r = this.run;
        if (r && r.segs.some(s => s.g === g && s.rev && !s.ended && !s.denied)) return;   // a step back owns the reversed print now
        g.video.removeEventListener('seeked', off);
        g.stage.classList.remove('rev-on');
      };
      g.video.addEventListener('seeked', off);
    },
    go(primary, p0, p1, restIdx) {
      const self = this, html = document.documentElement;
      this.busy = true; this.pendingDir = 0; this.abortWanted = false;
      const prevSB = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';                  // the stylesheet's smooth scrolling would ease every frame
      const yA = this.yOf(primary, p0), yB = Math.round(this.yOf(primary, p1));
      // Every film plays at rate 1, always: the pace is baked into the prints (the hero at 2x), because Safari does not
      // honour playbackRate reliably on blob-backed video. The scroll follows a timeline of pieces: each film's stretch
      // lasts exactly its footage, and stretches with no film (past a film's end) move at the same pixel pace.
      const segs = [];
      for (const g of films) {
        if (!g.armed || !g.ready || !g.video.duration) continue;
        const { top, range } = this.range(g);
        if (range <= 0) continue;
        const pA = (yA - top) / range, pB = (yB - top) / range;
        if (pA === pB || Math.max(pA, pB) <= 0 || Math.min(pA, pB) >= 1) continue;
        const cA = clamp(pA, 0, 1), cB = clamp(pB, 0, 1);
        const u0 = (cA - pA) / (pB - pA), u1 = (cB - pA) / (pB - pA);   // the share of the step this film is inside
        const D = g.video.duration, tA = cA * D, tB = cB * D;
        const span = Math.abs(tB - tA);
        const back = pB < pA;
        const rev = back && g.revReady && g.rev.duration > 0;   // a step back plays the reversed print forward
        const vEnd = rev ? Math.max(0, D - tB) : tB;
        /* the print is stopped by its landing frame, not by its landing time: a 24th of a second before the frame that time
           falls in. The hero's rests sit at the very end of a 48 fps frame, 3 ms before the next one, so a stop asked for at the
           landing time itself (checked once an animation frame, at 30 Hz in Low Power Mode) showed the frame after the text
           box and then snapped back. Stopped early, the exact landing seek cuts forward onto the frame instead */
        const vStop = Math.floor(vEnd * g.fps + 1e-3) / g.fps - 1 / 24;
        // scrub: a film stepping back before its reversed print is in. It cannot play, so it holds its frame and cuts (cut())
        segs.push({ g, u0, u1, tA, tB, D, rev, scrub: back && !rev, v: rev ? g.rev : g.video, span, pB: cB,
          vStart: rev ? Math.max(0, D - tA) : tA, vEnd, vStop,
          live: false, quick: false, started: false, ended: false, denied: false, retried: false, pre: null, endP: null });
      }
      const dist = Math.max(1, Math.abs(yB - yA));
      const covered = segs.reduce((a, s) => a + (s.u1 - s.u0), 0), footage = segs.reduce((a, s) => a + s.span, 0);
      const pace = covered > 0.05 && footage > 0.05 ? covered * dist / footage : 900;   // px per second where no film plays
      const pieces = [];
      let cursor = 0;
      for (const s of segs.slice().sort((x, y) => x.u0 - y.u0)) {
        if (s.u0 > cursor + 1e-6) pieces.push({ u0: cursor, u1: s.u0, dur: (s.u0 - cursor) * dist / pace });
        // a stretch that plays lasts exactly its footage; one that can only hold its frame and cut is not left frozen that long
        if (s.u1 > cursor) { pieces.push({ u0: Math.max(cursor, s.u0), u1: s.u1, dur: (s.scrub ? Math.min(s.span, 0.7) : s.span) * (s.u1 - Math.max(cursor, s.u0)) / Math.max(1e-6, s.u1 - s.u0) }); cursor = s.u1; }
      }
      if (cursor < 1 - 1e-6) pieces.push({ u0: cursor, u1: 1, dur: (1 - cursor) * dist / pace });
      const total = pieces.reduce((a, p) => a + p.dur, 0);
      const T = clamp(total, 0.4, 6);
      const uAt = t => {                                   // elapsed seconds -> position along the step
        let acc = 0;
        for (const p of pieces) { if (t <= acc + p.dur) return p.u0 + (p.u1 - p.u0) * ((t - acc) / Math.max(1e-6, p.dur)); acc += p.dur; }
        return 1;
      };
      const playable = segs.filter(s => !s.scrub);           // a film stepping back without its reversed print cannot play
      /* the step owns every film it passes from here to its landing, whether its print plays or not: the fallback loop stops
         seeking and drops its queued target, so no stale seek can land under the step's own. A stretch that cannot play (no
         reversed print yet, a play() the browser refused, a reversed print that missed its first frame) holds its frame while
         the page scrolls and lands with one exact seek: the picture moves by native playback or one clean cut, never by a
         seek every frame */
      for (const s of segs) { s.g.beatMode = true; s.g.pending = null; }
      for (const s of segs) s.g.el.setAttribute('data-busy', '1');
      let aborted = false, rushed = false, over = false;
      const abortNow = () => self.abortWanted || !primary.armed || segs.some(s => s.live && !s.g.armed) || RM.matches;
      const run = { segs, hurry };
      this.run = run;
      function start(s) {
        if (s.started || over || rushed || aborted) return; s.started = true;
        s.v._beat = true;                                  // a warm-up or unlock pause never lands on it now
        if (s.rev) s.g.stage.classList.add('rev-on');
        else s.g.stage.classList.remove('rev-on');         // a landing that never reached its frame left the reversed print up
        let pr = null;
        try { pr = s.v.play(); } catch (e) { refused(s); return; }
        if (pr && pr.then) pr.then(() => prime(s), () => refused(s)); else prime(s);
      }
      function refused(s) {                                // playback refused, or stalled twice: that film holds its frame, then cuts
        if (s.denied || s.ended) return;
        s.denied = true; s.v._beat = false;
        // the forward print is still on the step's first frame unless the pre-seek below sent it on
        if (s.rev) { if (s.pre) self.revLater(s.g); else s.g.stage.classList.remove('rev-on'); }
      }
      // a step back sends the forward print, covered for the whole stretch, to the landing frame now, so the landing is a no-op
      function prime(s) { if (s.rev && !s.pre && !s.ended && !s.denied) s.pre = self.seekShown(s.g.video, s.tB); }
      function replay(s) {                                 // paused under the step by something else: roll it once more
        s.retried = true;
        let rp = null;
        try { rp = s.v.play(); } catch (e) { refused(s); return; }
        if (rp && rp.then) rp.then(null, () => refused(s));
      }
      function end(s) {
        if (s.ended) return; s.ended = true;
        s.v.pause(); s.v._beat = false;
        s.g.seekBusy = false; s.g.pending = null;
        s.endP = s.rev ? landRev(s) : self.seekTo(s.g.video, s.tB, true);   // land the forward print on the exact frame, always assigned
      }
      /* the reversed print is hidden only once the forward print is on the landing frame and that frame is on screen: never
         reveal a seek that did not land. A seek still out gets one more wait; after that the reversed print (which shows the
         same picture) stays up until the forward print's next landed seek, and the step lets go */
      function landRev(s) {
        const v = s.g.video;
        return (s.pre || Promise.resolve(false)).then(ok => {
          if (ok && !v.seeking && Math.abs(v.currentTime - s.tB) < 0.02) return true;
          return self.seekShown(v, s.tB).then(again => again || self.seekShown(v, s.tB));
        }).then(ok => { if (ok) s.g.stage.classList.remove('rev-on'); else self.revLater(s.g); });
      }
      /* a stretch that never played (see above): the held frame gives way to the landing frame in one exact seek */
      function cut(s) {
        if (s.ended) return; s.ended = true;
        s.g.seekBusy = false; s.g.pending = null;
        s.endP = self.seekTo(s.g.video, s.tB, true);
      }
      const reached = s => s.denied || s.v.currentTime >= Math.min(s.vStop, s.vEnd - 0.05);
      function finish() {
        if (over) return; over = true;
        if (self.run === run) self.run = null;
        if (!aborted) { self.lastY = yB; scrollTo(0, yB); }
        html.style.scrollBehavior = prevSB;
        for (const s of segs) {
          s.g.beatMode = false;
          if (!aborted) s.g.target = s.g.shown = s.pB;       // on its landing frame: the fallback has nothing left to seek
          s.g.el.removeAttribute('data-busy');
        }
        for (const s of segs) if (s.g.armed) s.g.onScroll();
        self.busy = false; self.quietUntil = performance.now() + 200;
        if (!aborted) self.setRest(films.indexOf(primary), restIdx);
        else if (primary.armed) self.sync(); else self.setRest(-1);
        if (self.pendingDir && !aborted) { const d = self.pendingDir; self.pendingDir = 0; self.gesture(d, true); }
        else self.pendingDir = 0;
      }
      /* the tab went hidden: requestAnimationFrame is suspended there, so the step's own loop would never see it. The step
         lands from here instead, its prints paused at once */
      function hurry() {
        if (over || rushed) return; rushed = true;
        self.pendingDir = 0;
        for (const s of segs) { if (s.live && s.started) end(s); else cut(s); }
        Promise.all(segs.map(s => s.endP)).then(finish, finish);
      }
      /* a print already on its first frame plays now, inside the visitor's own key or touch handler where WebKit still
         counts the gesture, not after a promise hop */
      const s0 = playable.find(s => s.u0 <= 0.001) || null;
      if (s0 && !s0.v.seeking && Math.abs(s0.v.currentTime - s0.vStart) < 0.02) { s0.live = s0.quick = true; start(s0); }
      Promise.all(playable.map(s => s.quick ? true
        : self.seekIdle(s.g).then(() => over || rushed ? false : self.seekTo(s.v, s.vStart))))
      .then(landed => {
        if (over || rushed) return;
        playable.forEach((s, i) => {
          if (!s.quick) s.live = landed[i] || !s.rev;     // a reversed print that did not reach its frame stays hidden: that stretch holds, then cuts
          if (s.live) { s.g.seekBusy = false; s.g.pending = null; }
        });
        if (abortNow()) { aborted = true; return; }      // an anchor click or a gate flip during the first seek: nothing starts
        const firsts = playable.filter(s => s.live && s.u0 <= 0.001);
        firsts.forEach(start);
        return Promise.all(firsts.filter(s => !s.denied).map(s => self.rolling(s.v)));   // the clock starts when the frames actually roll
      }).then(() => {
        if (over || rushed || aborted) return;
        return new Promise(res => {
          let tStart = performance.now(), held = null, synced = false, uLast = 0;
          const tHard = tStart;
          // the hard stop, from an origin nothing moves: the timeline, its 0.6 s landing wait and one hold per film joining mid-step
          const limit = (Math.max(T, total) + 0.6 + 0.45 * playable.filter(s => s.live && s.u0 > 0.001).length) * 1000;
          /* the clock is the wall clock from the first presented frame. It takes the picture's own position once, on the first
             frame after the print rolls, and then runs on its own: a clock that kept following the print would stop with a
             stalled print and strand the step */
          const syncOnce = now => {
            if (synced || !s0 || !s0.live || !s0.started || s0.ended || s0.denied) return;
            synced = true;
            tStart = now - clamp(s0.v.currentTime - s0.vStart, 0, s0.span) * 1000;
          };
          const step = now => {
            if (over || rushed) { res(); return; }
            if (abortNow()) aborted = true;                // an anchor click, or a gate flipped mid-step, even during a hold
            if (held) {
              if (!held.done && !aborted) { requestAnimationFrame(step); return; }
              tStart += now - held.at; held = null;
            }
            syncOnce(now);
            const late = now - tHard > limit;
            let u = Math.max(uLast, Math.min(1, uAt((now - tStart) / 1000)));   // the scroll never runs backwards
            if (aborted || late || document.hidden) u = 1;
            uLast = u;
            if (!aborted && !late) for (const s of playable) if (s.live && !s.started && u >= s.u0) {
              start(s);
              if (s.u0 > 0.001 && u < 1 && !s.denied) {  // a film joining mid-step: hold the clock until its frames roll
                const h = { at: now, done: false }; held = h;
                self.rolling(s.v).then(() => { h.done = true; });
                scrollTo(0, yA + (yB - yA) * u);
                requestAnimationFrame(step); return;
              }
            }
            for (const s of playable) {
              if (!s.live || !s.started || s.ended) continue;
              if (!s.denied && s.v.paused && !reached(s)) { if (!s.retried) replay(s); else refused(s); }
              // the print stops short of its landing frame whatever the clock says (vStop, by the print's own frame rate), so it
              // never runs a frame past the text box; the scroll runs out its own timeline
              if (!s.denied && s.v.currentTime >= s.vStop) end(s);
              // a stretch ending with the step waits, briefly, for its last frame, so the landing seek is at most a frame
              if (!s.ended && u >= s.u1 && (aborted || late || s.u1 < 0.999 || reached(s) || now - tStart > (T + 0.6) * 1000)) end(s);
            }
            // a stretch that could not play cuts to its landing frame as the scroll leaves it
            if (!aborted) for (const s of segs) if (!s.ended && !(s.live && s.started) && u >= s.u1) cut(s);
            if (!aborted) scrollTo(0, yA + (yB - yA) * u);
            if (!aborted && !late && (u < 1 || playable.some(s => s.live && s.started && !s.ended))) requestAnimationFrame(step); else res();
          };
          requestAnimationFrame(step);
        });
      }).then(() => {
        for (const s of segs) { if (s.live && s.started) end(s); else if (!aborted) cut(s); }
        return Promise.all(segs.map(s => s.endP));
      }).then(finish, finish);
    }
  };
  const cue = $('.band-open button.cue-label');
  // the button gives the keyboard back at once: with a button focused the arrow keys and Space would stop stepping the film
  if (cue) cue.addEventListener('click', () => {
    cue.blur();
    if (beats.busy || menuOpen() || beats.step(1)) return;
    const f = films[0], g = beats.range(f);              // no print to play (still loading, or it failed): the page scrolls there and the captions follow
    scrollTo({ top: Math.round(g.top + beats.beatsOf(f, g.range)[1] * g.range), left: 0, behavior: RM.matches ? 'instant' : 'smooth' });
  });
  if (location.search.includes('debug')) window.__beats = { beats, films, PHONE };
  // the wheel: on window, capturing. Inside a film every event of a gesture is ours, from its zero-delta start
  // (Safari decides cancelability for the whole gesture from that first event)
  /* While a film runs, a gesture's zero-delta start is cancelled wherever on the page it begins, not only inside a film: a
     trackpad gesture that starts below the films is then still the page's to take when it reaches one (the reference site's
     page-wide take-over does the same). Its later events outside the films are never cancelled, so the page scrolls natively
     there as before. false keeps the start cancelled inside the films only; a gesture arriving from outside is then the
     browser's, and beats.native() handles it */
  const TAKE_STARTS = true;
  addEventListener('wheel', e => {
    if (e.ctrlKey) return;                                  // pinch zoom
    if (menuOpen()) return;                                 // the open menu's own
    const now = e.timeStamp || performance.now();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const dy = e.deltaY * unit, ady = Math.abs(dy);
    // sideways: never counted. Inside a film it is cancelled all the same, as a zero-delta start is: two fingers often land a
    // pixel sideways, and Safari fixes the whole gesture's cancelability from that first event (the two-finger history swipe
    // is given up over the films, as on the reference site)
    if (Math.abs(e.deltaX * unit) > ady) { if (beats.busy || beats.zone()) e.preventDefault(); return; }
    const dir = Math.sign(dy);
    // zero-delta start/end markers: cancelled, never counted
    if (!dir) { if (beats.busy || (TAKE_STARTS ? beats.running() : beats.zone())) e.preventDefault(); return; }
    const ours = beats.busy || !!beats.pick(dir);
    // an event the beats want but cannot cancel belongs to a gesture the browser is already scrolling: no step under it
    if (ours && e.cancelable === false) { beats.acc = 0; beats.fired = false; beats.native(dir, false); return; }
    if (ours) e.preventDefault();                           // inside a film every event of the gesture is ours
    const gap = now - beats.lastWheel; beats.lastWheel = now;
    const fresh = gap >= 160 || (ady >= 20 && ady > 2.5 * beats.lastAbs);   // a new gesture, or a new flick inside a momentum tail
    beats.lastAbs = ady;
    // a gesture spends its one step only while the beats own it: one that began outside the zone arrives with its step
    // unspent, and steps once instead of being swallowed
    if (!ours) { beats.acc = 0; beats.fired = false; return; }
    if (fresh) { beats.acc = 0; beats.fired = false; }
    if (beats.fired) return;                                // this gesture has stepped already
    beats.acc += dy;
    if (Math.abs(beats.acc) < 12) return;                   // a gesture is a dozen pixels, however slowly they come
    beats.fired = true;
    beats.gesture(Math.sign(beats.acc));
  }, { passive: false, capture: true });
  /* The film sections' anchors. The films overlap: #ways begins on the hero's last frame, before film two has faded in, and
     #destinations begins behind film two's exit, a screen above its own heading. While film two runs, the two anchors
     resolve to film two's first and last resting points instead (its opening caption; the explorer's heading at the top of
     the screen). On the still pages the browser's own anchor is already right */
  function anchorY(id) {
    const f = films[1];
    if (!f || !f.armed || (id !== '#ways' && id !== '#destinations')) return null;
    const { range } = beats.range(f);
    if (range <= 0) return null;
    const bs = beats.beatsOf(f, range);
    return Math.round(beats.yOf(f, id === '#ways' ? bs[0] : bs[bs.length - 1]));
  }
  function toAnchor(id, smooth) {
    const y = anchorY(id);
    if (y === null) return false;
    scrollTo({ top: y, left: 0, behavior: smooth && !RM.matches ? 'smooth' : 'instant' });
    return true;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    beats.natOff();                                         // an anchor's own scroll: the fallback follows it
    if (beats.busy) { beats.abortWanted = true; document.documentElement.style.scrollBehavior = ''; }   // an anchor: hand over
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.closest('.mobile-menu')) return;   // the menu's links have their own handler
    const id = a.getAttribute('href');
    if (!toAnchor(id, true)) return;
    e.preventDefault();
    if (location.hash !== id) history.pushState(null, '', id);
  }, true);
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = document.activeElement;
    if (el && /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY)$/.test(el.tagName) && !(el === cue && e.key !== ' ' && e.key !== 'Enter')) return;
    let dir = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) dir = 1;
    else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) dir = -1;
    if (dir && beats.gesture(dir, true)) e.preventDefault();
  });
  // touch, tablets and phones alike: one swipe is one step. Inside a film the finger's moves are cancelled from the first one,
  // which kills native scrolling and momentum for it. The open menu's touches are never touched
  addEventListener('touchstart', e => { if (e.touches.length === 1) { beats.touchY = e.touches[0].clientY; beats.touchDir = 0; beats.touchZone = false; } }, { passive: true });
  addEventListener('touchmove', e => {
    if (beats.touchY === null || e.touches.length !== 1 || menuOpen()) return;
    if (!e.cancelable) { beats.native(0, true); return; }   // the browser is scrolling this finger itself: the films hold, then settle
    const dy = beats.touchY - e.touches[0].clientY;
    if (beats.touchDir) { if (beats.touchZone) e.preventDefault(); return; }   // the swipe has stepped: swallow the rest of the finger
    if (Math.abs(dy) < 10) { if (beats.busy || beats.zone()) { beats.touchZone = true; e.preventDefault(); } return; }
    beats.touchDir = Math.sign(dy);
    if (beats.gesture(beats.touchDir, true)) { beats.touchZone = true; e.preventDefault(); }   // a swipe has no momentum tail: no quiet
    else if (beats.touchZone) scrollBy({ top: beats.touchDir * innerHeight * 0.5, behavior: 'smooth' });   // swallowed a swipe at the film's edge: scroll on
  }, { passive: false });
  const lift = () => { beats.touchY = null; beats.touchZone = false; if (beats.nat) beats.native(0); };   // a native scroll settles from the lift, or from the end of its momentum
  addEventListener('touchend', lift, { passive: true });
  addEventListener('touchcancel', lift, { passive: true });
  /* iOS in Low Power Mode refuses play() on any video, muted or not, until that element has been played inside a real
     gesture, and the beats call play() from a promise, a frame or a touchmove, none of which counts. The first touchend,
     pointerup, click or key unlocks each print that has its source: play() and pause() in the same handler, so no frame
     moves (WebKit lifts the restriction inside play() itself). A print a step is playing is never touched */
  (function unlockPrints() {
    const evs = ['touchend', 'pointerup', 'click', 'keydown'];   // never touchstart: on iOS the play/pause it does there lands inside the swipe's own step, which then cuts instead of playing (measured on an iPhone, 2026-10-05)
    const seen = f => { const r = f.stage.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    function unlock(f, v) {
      if (!v || v._unlocked) return true;
      if (v._beat || !v.paused || !v.currentSrc) return false;
      // play() on an ended print rewinds it to its first frame (every forward crossing leaves the hero's print ended):
      // a print on screen waits for the next gesture instead
      if (v.ended && (v === f.video || f.stage.classList.contains('rev-on')) && seen(f)) return false;
      /* WebKit never throws from play(): a refusal comes back later, as the promise rejecting with NotAllowedError (the
         touchend that ends a swipe is not a tap, and may not count as a gesture). So the print is marked only once the promise
         has spoken: the pause() below rejects an allowed play() with AbortError, which is an unlock; NotAllowedError leaves it
         locked and the next gesture tries again. The listeners come off one gesture after the last print is confirmed */
      let pr = null;
      try { pr = v.play(); v.pause(); } catch (e) { return false; }
      if (pr && pr.then) {
        pr.then(() => { v._unlocked = true; }, e => { v._unlocked = !(e && e.name === 'NotAllowedError'); });
        return false;
      }
      v._unlocked = true;
      return true;
    }
    function onGesture(e) {
      if (e && e.target && e.target.closest && e.target.closest('.band-open .cue-label')) return;   // the cue's own tap plays the print: no play/pause beside it
      let all = true;
      for (const f of films) { if (!unlock(f, f.video)) all = false; if (f.rev && !unlock(f, f.rev)) all = false; }
      if (all) evs.forEach(n => removeEventListener(n, onGesture, true));
    }
    evs.forEach(n => addEventListener(n, onGesture, { capture: true, passive: true }));
  })();

  /* ---------- self-drawing lines (scroll-driven, pinned under reduced motion) ---------- */
  const lines = $$('[data-draw]').map(p => {
    let len = 1000;
    try { len = p.getTotalLength(); } catch (e) { /* not a geometry element */ }
    p.style.setProperty('--len', len.toFixed(1));
    return { el: p, len, last: -1, host: p.closest('[data-draw-host]') || p.closest('section') || p };
  });
  function drawLines() {
    if (RM.matches) return;
    const vh = innerHeight;
    for (const l of lines) {
      const r = l.host.getBoundingClientRect();
      const span = Math.max(vh * 0.35, Math.min(vh * 0.6, r.height * 0.8));
      const p = clamp((vh * 0.88 - r.top) / span, 0, 1);
      if (Math.abs(p - l.last) < 0.004) continue;
      l.last = p;
      l.el.style.setProperty('--off', (l.len * (1 - p)).toFixed(1));
    }
  }
  function pinLines() { lines.forEach(l => { l.last = 1; l.el.style.setProperty('--off', '0'); }); }
  function unpinLines() { lines.forEach(l => { l.last = -1; }); drawLines(); }

  /* ---------- entrances: IntersectionObserver choreography ---------- */
  const reveal = el => {
    el.classList.add('in');
    revealIO.unobserve(el); tallIO.unobserve(el);
    setTimeout(() => el.classList.add('done'), 1500);       // retire the stagger delays
  };
  const revealIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) reveal(e.target); }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  /* a box so tall that 12% of it is more than half the screen (a journal post is one box, far taller than a phone) could
     hardly, or never, show that share of itself and stayed hidden: it opens once it fills the lowest quarter of the screen
     instead. Every other box opens by the rule above, as before */
  const tallIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && e.boundingClientRect.height * 0.12 > innerHeight * 0.5) reveal(e.target);
  }), { rootMargin: '0px 0px -25% 0px' });
  $$('.reveal').forEach(el => { revealIO.observe(el); tallIO.observe(el); });
  // liquid-glass boxes breathe and their wave orbits only while on screen
  const liveIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('live', e.isIntersecting)), { rootMargin: '12% 0px 12% 0px' });
  $$('.lg').forEach(el => liveIO.observe(el));

  /* ---------- lazy images ---------- */
  const lazyIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const img = e.target;
    lazyIO.unobserve(img);
    const load = () => { img.addEventListener('load', () => img.classList.add('ready'), { once: true }); img.src = img.dataset.src; img.dataset.loaded = '1'; };
    if (img.complete && img.src) img.classList.add('ready'); else load();
  }), { rootMargin: '60% 0px 60% 0px' });
  $$('img[data-src]').forEach(img => lazyIO.observe(img));

  /* ---------- the ambient loop behind the contact section ---------- */
  const contact = $('.contact');
  const amb = contact && $('.amb video', contact);
  let ambVisible = false, ambSrcSet = false;
  if (amb) {
    const io = new IntersectionObserver(es => {
      ambVisible = es[0].isIntersecting;
      if (ambVisible && !RM.matches && !document.hidden) {
        if (!ambSrcSet) {
          ambSrcSet = true;
          amb.src = amb.dataset.src;
          amb.addEventListener('playing', () => amb.classList.add('ready'), { once: true });
        }
        amb.play().catch(() => {});
      } else amb.pause();
    }, { rootMargin: '0px 0px 30% 0px' });
    // the film's own box, not the whole section: on a one-column layout the film covers only the top of the section, and it
    // went on decoding out of sight while the visitor was down at the form or at the top of the footer. The head start is
    // kept below the screen only (the film is already moving when the page scrolls down to it); once its box has gone off
    // the top of the screen it stops, and coming back up it is a paused film that resumes at once, not a first load
    io.observe($('.amb', contact) || contact);
  }

  /* ---------- the form: composes an email in the visitor's own mail app ---------- */
  const form = $('#enquiry');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }   // the form is novalidate so this handler always runs; the browser still names the empty field
      const data = new FormData(form);
      const lines = [];
      for (const [k, v] of data.entries()) {
        if (k === '_hp' || !String(v).trim()) continue;
        const field = form.querySelector('[name="' + k + '"]');
        lines.push((field && field.dataset.label ? field.dataset.label : k) + ': ' + String(v).trim());
      }
      const subject = encodeURIComponent(form.dataset.subject || 'Enquiry');
      const body = encodeURIComponent(lines.join('\n') + '\n');
      form.classList.add('sent');
      const ok = $('.success', form);
      if (ok) { ok.setAttribute('tabindex', '-1'); ok.focus({ preventScroll: true }); }
      // the box has just lost its fields and most of its height: on a phone the thank-you would be left above the screen
      const fr = form.getBoundingClientRect();
      if (fr.top < 96 || fr.bottom > innerHeight) form.scrollIntoView({ block: 'center', behavior: 'instant' });
      location.href = 'mailto:' + form.dataset.to + '?subject=' + subject + '&body=' + body;
    });
  }

  /* ---------- nav ---------- */
  const nav = $('.nav');
  let navScrolled = null;
  /* the header reports in. Without this script nothing ever marks the bar "scrolled" (it stayed clear over the paper sections,
     ivory logo on ivory) and the menu button opens nothing, so styles.css keeps the bar solid and swaps the button for a plain
     link to the footer's list unless <html> carries "nav-js". The header's own inline script (chrome.js) sets that before the
     bar is painted and takes it away again after the load if the mark below is missing. The mark is made once this file has
     run to its last line (the scroll wiring at the end gives navScrolled its first value): a script stopped anywhere, above
     or below, leaves the page with the solid bar and the working link */
  if (nav) Promise.resolve().then(() => { if (navScrolled !== null) { nav.setAttribute('data-on', ''); document.documentElement.classList.add('nav-js'); } });
  const toggle = $('.menu-toggle');
  const mm = $('.mobile-menu');
  function setMenu(open) {
    if (!toggle || !mm) return;
    toggle.setAttribute('aria-expanded', String(open));
    if (!open && mm.contains(document.activeElement)) toggle.focus({ preventScroll: true });   // the closed menu is hidden: the keyboard must not stay inside it
    // the page under the open menu is out of reach of the keyboard. Only on a real change: this runs on every Escape, and other scripts
    // (the Journal's reader) hold the same elements inert for their own reasons
    if (mm.classList.contains('open') !== open) document.querySelectorAll('body > main, body > footer').forEach(el => { el.inert = open; });
    mm.classList.toggle('open', open);
    document.documentElement.style.overflow = open ? 'hidden' : '';   // on <html>: on <body> it would unstick the film stages behind the menu
  }
  if (toggle) toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  // a window widened, or a tablet turned, until the header shows its links: the menu button is gone, so an open menu closes with it
  if (toggle && mm) addEventListener('resize', () => { if (mm.classList.contains('open') && getComputedStyle(toggle).display === 'none') setMenu(false); }, { passive: true });
  if (mm) $$('a', mm).forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    const target = id && id.startsWith('#') ? document.querySelector(id) : null;
    setMenu(false);
    if (!target) return;
    e.preventDefault();
    if (!toAnchor(id, true)) target.scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth', block: 'start' });   // a film section: its resting point
    history.replaceState(null, '', id);
    // the keyboard goes where the page went. Left on the menu button, the next Tab ran to the first control of the page (a pin
    // of the Atlas) and threw the page back there. The focus moves to the section that was chosen: a place, not a control, so it
    // shows no ring (styles.css). Film two is never given an attribute: <main> stands in for it, and its first stops are the film's own
    const spot = target.classList.contains('film') ? target.closest('main') : target;
    if (spot) { if (!spot.hasAttribute('tabindex')) spot.setAttribute('tabindex', '-1'); spot.focus({ preventScroll: true }); }
  }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- FAQ: one open at a time ---------- */
  $$('.faq-list details').forEach(d => d.addEventListener('toggle', () => {
    if (d.open) $$('.faq-list details').forEach(o => { if (o !== d && o.open) o.open = false; });
  }));

  /* ---------- the films' displayed state, read-only, for the page's decorations (assets/home.js: the compass, the
     anchors). key is 'hero' or 'ways'; o is filled and handed back. shown and target run 0..1 over the whole film: shown is
     the frame on screen, target where the scroll says it is going. still: the film is kept as its still block. Nothing is
     ever written back ---------- */
  window.__filmState = (key, o) => {
    for (const f of films) if (f.key === key) { o.shown = f.shown; o.target = f.target; o.still = !f.armed; o.on = f.onScreen; o.beat = f.beatMode; return o; }
    return null;
  };

  /* ---------- scroll, resize, visibility, reduced motion ---------- */
  function onScroll() {
    beats.scrolled();
    for (const f of films) if (f.armed) f.onScroll();
    const s = scrollY > 40;
    if (s !== navScrolled) { navScrolled = s; nav && nav.classList.toggle('scrolled', s); }
    drawLines();
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { lines.forEach(l => { l.last = -1; }); onScroll(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && beats.run) beats.run.hurry();   // a hidden tab suspends requestAnimationFrame: a step's own loop cannot notice it
    document.body.classList.toggle('paused', document.hidden);
    if (!amb) return;
    if (document.hidden) amb.pause();
    else if (ambVisible && !RM.matches) amb.play().catch(() => {});
  });
  RM.addEventListener('change', e => {
    if (e.matches) {
      pinLines();
      $$('.reveal').forEach(r => r.classList.add('in', 'done'));
      if (amb) { amb.pause(); amb.classList.remove('ready'); }
    } else {
      unpinLines();
      if (amb && ambVisible) amb.play().catch(() => {});
    }
    // the hero re-arms or disarms through applyHeroMode, wired on the same query above
  });

  /* ---------- go ---------- */
  beats.lastY = scrollY;
  applyHeroMode();
  if (RM.matches) { pinLines(); $$('.reveal').forEach(r => r.classList.add('in', 'done')); }
  /* a page opened on #ways or #destinations (the journal's nav links arrive this way) lands on film two's resting point, not
     on the section's overlapped top: now, and again once the page has loaded and the browser has done its own anchor scroll.
     Never after the visitor has touched the page */
  if (location.hash === '#ways' || location.hash === '#destinations') {
    const id = location.hash;
    let own = false;
    const mine = () => { own = true; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(n => addEventListener(n, mine, { once: true, passive: true, capture: true }));
    const land = () => { if (!own && location.hash === id) toAnchor(id, false); };
    land();
    if (document.readyState !== 'complete') addEventListener('load', () => requestAnimationFrame(land), { once: true });
  }
  onScroll();
})();
