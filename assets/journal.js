/* The Journal: a book you page through, and the sheet a story opens into. Plain JavaScript, no build step.
   The list of entries on the page (the contents) is the data; only the open spread and its neighbors are ever built,
   and a story's text is fetched from its own page when it is opened.
   The book stands in two places and assumes neither: as a section of the homepage (data-mode="home") and as the Journal's
   own page (data-mode="archive"). Every address it needs is in the markup (review/journal-lib.js writes it): each entry's
   link, data-root (the way to the site's root, where every data-cover starts) and, on the homepage, data-archive-url. They
   are all made absolute once, at the start, against the address the page was loaded at: when a story opens, the address bar
   takes the story's own address, and nothing may be resolved against that. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- a story at its own address: Escape leads back to the book ---------- */
  const staticSheet = $('.reader-static .sheet');
  if (staticSheet) {
    const here = location.pathname;
    // this page was reached by reloading a story that a book had opened: the entry before it in the history is that book
    // (the homepage's or the archive's), so the way back is the history's, and it returns to the page the visitor came from
    const leave = () => {
      const back = $('.sheet-back', staticSheet);
      if (history.state && history.state.reader && history.length > 1) {
        history.back();
        setTimeout(() => { if (location.pathname === here && back) location.href = back.href; }, 700);   // nothing behind it after all
        return true;
      }
      if (back) location.href = back.href;
      return !!back;
    };
    // capture phase: the site's own script closes an open menu on Escape, and that Escape must not also leave the story
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if ($('.mobile-menu.open') || $('.menu-toggle[aria-expanded="true"]')) return;
      leave();
    }, true);
    staticSheet.addEventListener('click', e => {
      if (!e.target.closest('.sheet-back, .sheet-close') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (history.state && history.state.reader && history.length > 1) { e.preventDefault(); leave(); }
    });
    // this page can share a history entry with the book (a story opened in the book, then reloaded): going back must load the book
    addEventListener('popstate', () => { if (location.pathname !== here) location.reload(); });
    /* That shared entry was made in the book's page and still holds that page's scroll offset (the homepage's book is some
       21,000 px down). A browser that applied it here would show the story's foot. The book marks the entry so the browser
       leaves the scroll alone (address(), below); this is the same promise kept from this side, for a browser that has moved
       the page anyway (a reload, a discarded tab coming back, a duplicated tab, a restored session): the story starts at
       its top. Once the visitor has scrolled the story itself, the place is this page's own: the entry says so ("own") and
       the browser keeps it across the next reload again. */
    if (history.state && history.state.reader && !history.state.own) {
      let own = false, kept = false;
      const mode = v => { try { if ('scrollRestoration' in history) history.scrollRestoration = v; } catch (err) { /* the browser's default stands */ } };
      const top = () => { if (!own && !kept && scrollY > 0) scrollTo({ top: 0, left: 0, behavior: 'instant' }); };
      mode('manual');
      for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(n, () => { own = true; }, { once: true, passive: true, capture: true });
      top();
      if (document.readyState === 'complete') requestAnimationFrame(top); else addEventListener('load', () => requestAnimationFrame(top), { once: true });
      const keep = () => {
        if (!own) return;
        removeEventListener('scroll', keep);
        kept = true;
        try { history.replaceState(Object.assign({}, history.state, { own: 1 }), ''); } catch (err) { /* the entry stays as the book made it */ }
        mode('auto');
      };
      addEventListener('scroll', keep, { passive: true });
    }
  }

  const root = $('[data-journal]');
  if (!root) return;

  /* ---------- where the book stands ---------- */
  const HOME = root.dataset.mode === 'home';              // a section of the homepage: the address and its #anchors are the page's, never the book's
  const PAGE = location.href.split('#')[0];               // the page's own address, taken before any story changes the address bar
  const abs = (u, base) => { try { return new URL(u, base || PAGE).href; } catch (e) { return u; } };
  const SITE_ROOT = abs(root.dataset.root || './');       // every data-cover is a path from here
  const ARCHIVE = HOME && root.dataset.archiveUrl ? abs(root.dataset.archiveUrl) : '';   // the complete list of entries (homepage only)
  const STORE = HOME ? 'plti-journal-home' : 'plti-journal';
  const FILE = location.protocol === 'file:';             // opened from a folder: no fetch, stories are read on their own pages
  const samePage = u => { try { const a = new URL(u), b = new URL(PAGE); return a.origin === b.origin && a.pathname === b.pathname; } catch (e) { return false; } };
  /* While a story is open the address bar shows the story's address, and the page behind is still the page: its films may be
     fetching their prints, a picture may be about to load, and every relative address in it would now resolve against the
     story. A <base> holds them to the page's own address for exactly that time. (Fragment-only references are same-document
     whatever the base says, so the icon sprite is untouched; the page's own links are inert under the open story.) */
  let pin = null;
  function pinBase(on) {
    if (on && !pin) { pin = document.createElement('base'); pin.href = PAGE; document.head.insertBefore(pin, document.head.firstChild); }
    else if (!on && pin) { pin.remove(); pin = null; }
  }
  const motion = how => { try { if (window.__motion && window.__motion[how]) window.__motion[how]('reader'); } catch (e) { /* the page's motion is not the book's to break */ } };

  const book = $('.book', root), pages = $('.book-pages', root), edges = $('.book-edges', root);
  const turnPrev = $('.book-turn.prev', root), turnNext = $('.book-turn.next', root);
  const btnPrev = $('.jb-arrow.prev', root), btnNext = $('.jb-arrow.next', root);
  const curEl = $('.jb-count .cur', root), totEl = $('.jb-count .tot', root), statusEl = $('.jb-count [role=status]', root);
  const jf = $('.jfilter', root), search = $('.jb-search input', root), goalEl = $('.jb-goal', root);
  const browse = $('.jb-browse', root), contents = $('.jb-contents', root);
  const tocList = $('.toc-list', contents);
  const chipsOf = () => jf ? $$('.chip', jf) : [];
  const press = r => chipsOf().forEach(c => c.setAttribute('aria-pressed', String(c.dataset.filter === r)));
  const SINGLE = matchMedia('(max-width: 820px)');
  const N = 12;                        // strips in a turning leaf: enough that the bow reads as one curve
  const TURN_MS = 760, BEND = 30;      // one page turn; the most a leaf bows, in degrees
  const INDEX_TITLE = document.title;
  const HX = HOME ? 'h3' : 'h2';       // an entry's title sits under the page's own heading: the homepage's section is an h2
  const ARROW = '<svg viewBox="0 0 22 12" aria-hidden="true"><path d="M0 6h21M16 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- the entries, newest first, read from the contents ---------- */
  const readEntries = () => $$('a[data-slug]', contents).map(a => ({
    slug: a.dataset.slug, url: abs(a.getAttribute('href')), a,
    title: ($('.toc-t', a) || a).textContent.trim(),
    date: a.dataset.date, dateText: a.dataset.datetext || a.dataset.date,
    region: a.dataset.region, regionText: a.dataset.regiontext || a.dataset.region,
    cover: a.dataset.cover ? abs(a.dataset.cover, SITE_ROOT) : '',
    alt: a.dataset.alt || '', excerpt: a.dataset.excerpt || '', kw: a.dataset.kw || ''
  }));
  let entries = readEntries();
  // search is forgiving: curly or straight apostrophes, accents or none (cefalu finds Cefalù), and a plain space finds the no-break one in "4 PM"
  const norm = t => String(t).toLowerCase().replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/\u00a0/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const fitFilters = () => root.style.setProperty('--fh', (jf && !jf.hidden ? jf.offsetHeight + 8 : 0) + 'px');
  fitFilters(); addEventListener('resize', fitFilters);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitFilters);
  let fitTimer = 0;
  addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => refit(), 160); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => refit(true));
  const hay = e => e.hay || (e.hay = norm(e.title + ' ' + e.excerpt + ' ' + e.regionText + ' ' + e.kw + ' ' + e.dateText));

  let region = 'all', query = '', results = entries.slice(), idx = 0;
  let busy = false, reading = null, single = SINGLE.matches;
  let dirty = false;          // a filter or a search arrived while a leaf was turning: it is applied when the turn has settled
  let swipeNext = 0;          // one swipe made while a leaf was still turning (quick thumbs): it turns the next page when this one lands
  let pendingOpen = null;     // a story the address bar asked for (Forward) while a leaf was turning or the reader was closing
  let rmAt = 0;               // reduced motion: when the entry last changed, so a held key cannot flicker through them
  let touched = false;        // the visitor has chosen an entry: a fresher list keeps the book on it
  let near = !HOME || !('IntersectionObserver' in window);   // the homepage's book is far down the page: its pictures wait until it is close
  let fresh = null, asked = false;   // the archive's list, fetched once (homepage)

  /* ---------- pages ---------- */
  const lenClass = t => t.length > 62 ? ' len-xl' : t.length > 46 ? ' len-l' : t.length > 30 ? ' len-m' : '';
  function pageHTML(e, side, i, live) {
    const tab = live ? '' : ' tabindex="-1"';
    const plate = `<div class="pg-plate" data-open><span class="pl-orn"></span><span class="pl-region">${esc(e.regionText)}</span><span class="pl-date">${esc(e.dateText)}</span><span class="pl-orn"></span></div>`;
    const photo = e.cover && !e.broken   // on a spread the caption carries the picture's description; on the single phone page the picture's alt does
      ? `<div class="pg-photo" data-open><img alt="${side === 's' ? esc(e.alt) : ''}" decoding="async" data-src="${esc(e.cover)}"></div><p class="pg-cap">${esc(e.alt)}</p>`
      : plate;
    const meta = `<p class="pg-meta"><span>${esc(e.dateText)}</span><i aria-hidden="true">&middot;</i><span>${esc(e.regionText)}</span></p>`;
    const f = e.fit && e.fit.key === fitK ? e.fit : null, lines = n => n ? ` style="-webkit-line-clamp:${n}"` : '';   // an entry larger than its page (ensureFit)
    const story = `<${HX} class="pg-title${lenClass(e.title)}" data-open${lines(f && f.ti)}>${esc(e.title)}</${HX}><span class="pg-rule" aria-hidden="true"></span><p class="pg-excerpt"${lines(f && f.ex)}>${esc(e.excerpt)}</p><a class="pg-read" href="${esc(e.url)}" data-open${tab} aria-label="Read the story: ${esc(e.title)}"><span>Read the story</span>${ARROW}</a>`;
    if (side === 's') return `<div class="pg-in">${meta}${photo}${story}<p class="pg-folio" aria-hidden="true">${i + 1}</p></div>`;
    if (side === 'l') return `<div class="pg-in">${photo}<p class="pg-folio" aria-hidden="true">${2 * i + 1}</p></div>`;
    return `<div class="pg-in">${meta}${story}<p class="pg-folio" aria-hidden="true">${2 * i + 2}</p></div>`;
  }
  function emptyHTML(side) {
    if (side === 'l') return '<div class="pg-in"><div class="pg-plate"><span class="pl-orn"></span><span class="pl-region">No entry here yet</span><span class="pl-orn"></span></div></div>';
    const what = query ? `Nothing in the journal matches &ldquo;${esc(query)}&rdquo; yet.` : 'There is no entry for this region yet.';
    return `<div class="pg-in"><div class="pg-empty"><p>${what}</p><button type="button" data-reset>${query ? 'Clear the search' : 'Show every entry'}</button></div></div>`;
  }
  function loadImg(img) {
    if (!img || img.dataset.asked) return;
    img.dataset.asked = '1';
    img.src = img.dataset.src;
    if (img.complete && img.naturalWidth) img.classList.add('ready');
  }
  function makePage(e, side, i, live) {
    const el = document.createElement(live ? 'section' : 'div');
    el.className = 'pg pg-' + side;
    if (!live) el.setAttribute('aria-hidden', 'true');
    el.innerHTML = e ? pageHTML(e, side, i, live) : (e === null ? emptyHTML(side) : '');
    const img = $('img[data-src]', el);
    if (img) {
      img.addEventListener('load', () => img.classList.add('ready'), { once: true });
      // a picture that cannot be loaded: the entry shows its plate instead of an empty frame, now and on later turns
      img.addEventListener('error', () => {
        e.broken = true;
        const ph = img.closest('.pg-photo'); if (!ph) return;
        const cap = ph.nextElementSibling; if (cap && cap.classList.contains('pg-cap')) cap.remove();
        const d = document.createElement('div'); d.className = 'pg-plate'; d.setAttribute('data-open', '');
        d.innerHTML = `<span class="pl-orn"></span><span class="pl-region">${esc(e.regionText)}</span><span class="pl-date">${esc(e.dateText)}</span><span class="pl-orn"></span>`;
        ph.replaceWith(d);
      }, { once: true });
      if (near) loadImg(img);
    }
    return el;
  }
  /* ---------- an entry larger than its page ----------
     The type never goes under the sizes the system sets (labels 11px, a title 20px, the introduction 15.5px), and every
     page is made large enough for what the Journal publishes at those sizes. An entry far beyond that (a title of a
     hundred characters over an introduction of two hundred, on the smallest book) can no longer shrink to fit: it would
     run into the page number. It gives up whole lines instead, the introduction's first and then the title's, each
     keeping two at least and ending in an ellipsis. Measured once per entry and page size, on a page of the book's own
     size that is never seen; the pages and the leaves that turn are then written with the same numbers. */
  let fitGen = 0, fitK = '', fitLater = false;
  const lineH = el => parseFloat(getComputedStyle(el).lineHeight) || 1;
  function ensureFit(e, i) {
    fitK = fitGen + (single ? ':s' : ':d') + pages.clientWidth + 'x' + pages.clientHeight;
    if (!e || (e.fit && e.fit.key === fitK)) return;
    const f = e.fit = { key: fitK, ex: 0, ti: 0 };
    const el = makePage(e, single ? 's' : 'r', i, false);
    el.style.visibility = 'hidden';
    pages.appendChild(el);
    const box = $('.pg-in', el), ex = $('.pg-excerpt', el), ti = $('.pg-title', el), read = $('.pg-read', el);
    // whole pixels, each rounded on its own: a column that fills its page exactly (a phone's page, where the photograph
    // gives way until it does) can read as one or two over. Only more than that is an entry too large for the page
    let over = box && read ? read.offsetTop + read.offsetHeight - box.clientHeight : 0;
    if (over > 2 && ex && ti) {
      const hx = lineH(ex), ht = lineH(ti);
      const nx = Math.round(ex.clientHeight / hx), nt = Math.round((ti.clientHeight - (parseFloat(getComputedStyle(ti).paddingTop) || 0)) / ht);
      const cx = Math.min(Math.max(0, nx - 2), Math.ceil(over / hx));
      if (cx) { f.ex = nx - cx; over -= cx * hx; }
      const ct = over > 2 ? Math.min(Math.max(0, nt - 2), Math.ceil(over / ht)) : 0;
      if (ct) f.ti = nt - ct;
    }
    el.remove();
  }
  // the page changed its size, or the site's typefaces arrived after the first measure: the open entry is measured again
  function refit(again) {
    if (again === true) fitGen++;
    if (busy || reading) { fitLater = true; return; }
    fitLater = false;
    const e = results[idx], pg = slot('r') || slot('s');
    if (!e || !pg) return;
    ensureFit(e, idx);
    const ex = $('.pg-excerpt', pg), ti = $('.pg-title', pg);
    if (ex) ex.style.webkitLineClamp = e.fit.ex || '';
    if (ti) ti.style.webkitLineClamp = e.fit.ti || '';
  }
  const slot = side => [...pages.children].find(c => c.classList.contains('pg-' + side));
  function setSlot(side, el) { const old = slot(side); if (old) old.replaceWith(el); else pages.appendChild(el); }
  // a turn or a filter replaces the page that holds "Read the story": if the keyboard was on it, it goes to the new one
  const holdsFocus = () => pages.contains(document.activeElement);
  const refocus = () => { const l = $('.book-pages > .pg .pg-read', root) || $('[data-reset]', pages); if (l) l.focus({ preventScroll: true }); };
  function mount() {
    const had = holdsFocus();
    single = SINGLE.matches;
    book.classList.toggle('single', single);
    pages.innerHTML = ''; loose = 0; book.classList.remove('turning');
    const e = results.length ? results[idx] : null;
    ensureFit(e, idx);
    if (single) pages.appendChild(makePage(e, 's', idx, true));
    else { pages.appendChild(makePage(e, 'l', idx, true)); pages.appendChild(makePage(e, 'r', idx, true)); }
    for (const c of ['fold', 'cast cast-l', 'cast cast-r']) { const d = document.createElement('div'); d.className = c; d.setAttribute('aria-hidden', 'true'); pages.appendChild(d); }
    warm();
    paint();
    if (had) refocus();
  }
  // only the neighbors' pictures are fetched ahead; no story text until it is opened
  function warm() { if (!near) return; for (const k of [idx + 1, idx - 1]) { const e = results[k]; if (e && e.cover && !e.warm) { e.warm = true; const im = new Image(); im.decoding = 'async'; im.src = e.cover; } } }
  const two = n => String(n).padStart(2, '0');
  function remember(extra) {
    try { sessionStorage.setItem(STORE, JSON.stringify(Object.assign({ region, query, slug: results[idx] ? results[idx].slug : '' }, extra))); } catch (err) { /* private mode: the book still works */ }
  }
  function paint(quiet) {
    const n = results.length, e = results[idx];
    curEl.textContent = two(n ? idx + 1 : 0); totEl.textContent = two(n);
    if (!quiet) statusEl.textContent = n ? `Entry ${idx + 1} of ${n}: ${e.title}` : 'No entries match';
    const noPrev = !n || idx <= 0, noNext = !n || idx >= n - 1, act = document.activeElement;
    // the control under the keyboard is about to go away (first or last entry): hand the focus to its counterpart
    if (act === btnNext && noNext && !noPrev) btnPrev.disabled = false, btnPrev.focus({ preventScroll: true });
    else if (act === btnPrev && noPrev && !noNext) btnNext.disabled = false, btnNext.focus({ preventScroll: true });
    else if ((act === turnNext && noNext) || (act === turnPrev && noPrev)) { const o = act === turnNext ? turnPrev : turnNext; if (act === turnNext ? !noPrev : !noNext) { o.hidden = false; o.focus({ preventScroll: true }); } else refocus(); }
    btnPrev.disabled = noPrev; btnNext.disabled = noNext;
    turnPrev.hidden = noPrev; turnNext.hidden = noNext;
    const sl = n > 1 ? idx / (n - 1) : 0;
    edges.style.setProperty('--sl', sl.toFixed(3)); edges.style.setProperty('--sr', (1 - sl).toFixed(3));
    $$('a[aria-current]', contents).forEach(a => a.removeAttribute('aria-current'));
    if (e && e.a) e.a.setAttribute('aria-current', 'true');
    if (!reading && !(history.state && history.state.reader)) {
      // the archive's address carries the entry (journal/#slug); on the homepage the fragment is the page's own (#contact, #ways): never written
      if (!HOME && e && !FILE) { try { history.replaceState(history.state, '', PAGE + '#' + e.slug); } catch (err) { /* the address stays as it is */ } }
      remember();
    }
  }

  /* ---------- a turning leaf ---------- */
  function buildLeaf(side, front, back) {            // front and back are functions returning a page element
    const leaf = document.createElement('div');
    leaf.className = 'leaf leaf-' + side;
    leaf.setAttribute('aria-hidden', 'true');
    leaf.style.setProperty('--n', N);
    let parent = leaf;
    for (let i = 0; i < N; i++) {
      const s = document.createElement('div'); s.className = 'strip';
      const faces = [['front', front, side === 'r' ? i : N - 1 - i], ['back', back, side === 'r' ? N - 1 - i : i]];
      for (const [cls, make, off] of faces) {
        const f = document.createElement('div'); f.className = 'face ' + cls;
        const sl = document.createElement('div'); sl.className = 'slice';
        sl.style.left = 'calc((100% - var(--ov)) * ' + (-off) + ')';
        sl.appendChild(make());
        f.appendChild(sl); s.appendChild(f);
      }
      parent.appendChild(s); parent = s;
    }
    return leaf;
  }
  const ease = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  function pose(leaf, p, fade) {
    const a = 180 * ease(p);
    // the free edge leads on the way up and lags as the leaf lies down; a little bow stays through the middle, so the sheet is never edge-on and gone
    const bend = BEND * Math.sin(2 * Math.PI * p) * (p < 0.5 ? 1 : 0.72) + 9 * Math.sin(Math.PI * p);
    leaf.style.setProperty('--a', a.toFixed(2));
    leaf.style.setProperty('--b', (bend / (N - 1)).toFixed(2));
    // the shade moves in steps of .05: every change repaints the visible strips, a step this small is not seen
    leaf.style.setProperty('--sf', (Math.round(Math.min(1, a / 90) * 10) / 20).toFixed(2));
    leaf.style.setProperty('--sb', (Math.round(Math.min(1, (180 - a) / 90) * 11) / 20).toFixed(2));
    // the fade lies on the faces, never on the leaf: opacity on a preserve-3d element flattens it, and the standing leaf would snap to a flat rectangle
    if (fade) { leaf.style.setProperty('--fade', a > 96 ? Math.max(0, 1 - (a - 96) / 62).toFixed(3) : '1'); leaf.style.setProperty('--ov', a > 102 ? '.5px' : ''); }
    return a;
  }
  const blank = side => () => { const el = document.createElement('div'); el.className = 'pg pg-' + side + ' pg-blank'; return el; };

  // one turn, prepared: the leaf, what lies under it, and how to settle or undo it. dir +1 is the next (earlier) entry.
  function prepare(j) {
    const dir = j > idx ? 1 : -1, from = results[idx], to = results[j], fromI = idx;
    const t = { dir, j, p: 0, had: holdsFocus() };
    ensureFit(from, fromI); ensureFit(to, j);
    if (single) {
      if (dir > 0) {                                             // the page lifts off to the left and is gone
        t.leaf = buildLeaf('r', () => makePage(from, 's', fromI, false), blank('s'));
        const old = slot('s'); setSlot('s', makePage(to, 's', j, true));
        t.undo = () => setSlot('s', old); t.done = () => {}; t.fade = true; t.start = 0; t.end = 1;
      } else {                                                   // the page comes back over from the left
        t.leaf = buildLeaf('r', () => makePage(to, 's', j, false), blank('s'));
        t.undo = () => {}; t.done = () => setSlot('s', makePage(to, 's', j, true)); t.fade = true; t.start = 1; t.end = 0;
      }
    } else if (dir > 0) {                                        // the right page goes over the spine and becomes the left page
      t.leaf = buildLeaf('r', () => makePage(from, 'r', fromI, false), () => makePage(to, 'l', j, false));
      const old = slot('r'); setSlot('r', makePage(to, 'r', j, true));
      t.undo = () => setSlot('r', old); t.done = () => setSlot('l', makePage(to, 'l', j, true)); t.start = 0; t.end = 1;
    } else {
      t.leaf = buildLeaf('l', () => makePage(from, 'l', fromI, false), () => makePage(to, 'r', j, false));
      const old = slot('l'); setSlot('l', makePage(to, 'l', j, true));
      t.undo = () => setSlot('l', old); t.done = () => setSlot('r', makePage(to, 'r', j, true)); t.start = 0; t.end = 1;
    }
    t.set = p => { t.p = p; const a = pose(t.leaf, p, t.fade); pages.style.setProperty('--cast', (Math.sin(Math.PI * a / 180) * 0.9).toFixed(3)); };
    pages.appendChild(t.leaf);
    book.classList.add('turning');                              // the curled corner fades: the leaf and the page under it have square corners
    t.set(t.start);
    return t;
  }
  function run(t, to, ms, then) {
    const from = t.p, t0 = performance.now();
    const step = now => {
      const u = ms > 0 ? Math.min(1, (now - t0) / ms) : 1;
      t.set(from + (to - from) * u);
      if (u < 1) requestAnimationFrame(step); else then();
    };
    requestAnimationFrame(step);
  }
  function settle(t, commit) {
    try {
      t.leaf.remove();
      pages.style.setProperty('--cast', '0');
      if (commit) { t.done(); idx = t.j; warm(); paint(); } else { t.undo(); paint(true); }
      // the link went with the old page: take the keyboard to the new one, unless the visitor has moved on meanwhile
      const act = document.activeElement;
      if (holdsFocus() || (t.had && (!act || act === document.body))) refocus();
    } finally { busy = false; requestAnimationFrame(() => { if (!busy && !loose) book.classList.remove('turning'); }); }
    after();
  }
  // what waited for the turn to end: a filter or search, a window that crossed the phone breakpoint, a story asked for by the address bar
  function after() {
    const next = dirty ? 0 : swipeNext; swipeNext = 0;         // a filter that arrived meanwhile outranks the queued swipe
    if (dirty) { dirty = false; apply(results[idx] && results[idx].slug); }
    else if (single !== SINGLE.matches) mount();
    else if (fitLater) refit();
    if (pendingOpen && !busy && !reading) { const e = pendingOpen; pendingOpen = null; openReader(e, { pop: true }); }
    else if (next && !busy && !reading) go(idx + next);
    else adopt();
  }
  // loose leaves that riffle past behind the turning one when the jump is more than one entry
  let loose = 0;              // loose leaves of a far jump still in the air: the curled corner waits for the last one
  function riffle(dir, count, ms) {
    for (let k = 0; k < count; k++) {
      const side = single ? 'r' : dir > 0 ? 'r' : 'l';
      // a loose leaf is blank, trails the turning one and thins out before it lands, so it never lies over the page that is already there
      const lf = buildLeaf(side, blank(single ? 's' : side), blank(single ? 's' : side === 'r' ? 'l' : 'r'));
      pages.appendChild(lf); loose++;
      const t0 = performance.now() + 70 * (k + 1);
      const step = now => {
        const u = clamp((now - t0) / ms, 0, 1);
        pose(lf, single && dir < 0 ? 1 - u : u, single);
        const thin = u > .6 ? Math.max(0, 1 - (u - .6) / .32) : 1;
        if (thin < 1) { lf.style.setProperty('--fade', Math.min(thin, +(lf.style.getPropertyValue('--fade') || 1)).toFixed(3)); lf.style.setProperty('--ov', '.5px'); }
        if (u < 1 && lf.isConnected) requestAnimationFrame(step);
        else { lf.remove(); loose = Math.max(0, loose - 1); if (!loose && !busy) book.classList.remove('turning'); }
      };
      requestAnimationFrame(step);
    }
  }
  function go(j, opts) {
    if (busy || reading) return;
    if (j < 0 || j >= results.length) return nudge(j < 0 ? -1 : 1);
    if (j === idx) return;
    touched = true;
    if (RM.matches) {                                            // no turning: the entry changes in place and its words fade in; the paper never blinks
      const now = performance.now(); if (opts && opts.held && now - rmAt < 300) return; rmAt = now;   // a held key steps, it does not flicker
      idx = j; mount();
      for (const el of $$('.pg-in', pages)) if (el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
      return;
    }
    busy = true;
    const far = Math.abs(j - idx) > 1;
    const t = prepare(j), ms = (opts && opts.ms) || (far ? TURN_MS * 1.12 : TURN_MS);
    if (far) riffle(t.dir, Math.min(3, Math.abs(j - idx) - 1), ms);
    run(t, t.end, ms, () => settle(t, true));
  }
  function nudge(dir) {
    if (RM.matches) return;
    const c = dir > 0 ? 'nudge-n' : 'nudge-p';
    book.classList.remove('nudge-n', 'nudge-p'); void book.offsetWidth; book.classList.add(c);
    setTimeout(() => book.classList.remove(c), 480);
  }

  /* ---------- turning: the arrows, the page's outer edge (press or drag), the keyboard, a swipe ---------- */
  // a key held down on a button repeats; two separate presses are two turns
  let keyHeld = false;
  for (const b of [btnPrev, btnNext, turnPrev, turnNext]) { b.addEventListener('keydown', e => { keyHeld = e.repeat; }); b.addEventListener('keyup', () => { keyHeld = false; }); }
  btnPrev.addEventListener('click', e => go(idx - 1, { held: e.detail === 0 && keyHeld }));
  btnNext.addEventListener('click', e => go(idx + 1, { held: e.detail === 0 && keyHeld }));
  function edge(btn, dir) {
    let drag = null, moved = false;
    btn.addEventListener('pointerdown', e => {
      if (busy || reading || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = { x: e.clientX, id: e.pointerId, t: null }; moved = false;
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* older engines */ }
    });
    btn.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id || RM.matches) return;
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) { up(e); return; }   // the release never reached the page (a context menu, an app switch)
      const dx = (drag.x - e.clientX) * dir, w = pages.getBoundingClientRect().width * (single ? 1 : 0.5);
      drag.far = Math.max(drag.far || 0, dx);
      if (!drag.t) {
        if (dx < 6) return;
        const j = idx + dir;
        if (busy || reading) { drag = null; return; }             // a turn began by other means after the press
        if (j < 0 || j >= results.length) { drag = null; return nudge(dir); }
        busy = true; moved = true; touched = true; drag.t = prepare(j);
      }
      const p = clamp(dx / (w * 1.55), 0, 1);
      drag.t.set(drag.t.start === 0 ? p : 1 - p);
    });
    const up = e => {
      if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
      const t = drag.t, x0 = drag.x, far = drag.far || 0; drag = null;
      if (!t) { if (RM.matches && e.type === 'pointerup' && e.pointerType !== 'mouse' && (x0 - e.clientX) * dir > 44) go(idx + dir); return; }
      // a mouse commits by distance (27% of the way); a finger also by a flick, as on the rest of the page: the edge is where a thumb rests
      const out = (x0 - e.clientX) * dir, flick = e.type === 'pointerup' && e.pointerType !== 'mouse' && out > 44 && out > far - 16;
      const prog = t.start === 0 ? t.p : 1 - t.p, commit = (prog > 0.27 || flick) && e.type !== 'pointercancel';
      const target = commit ? t.end : t.start;
      run(t, target, Math.max(160, TURN_MS * Math.abs(target - t.p)), () => settle(t, commit));
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); return; } go(idx + dir, { held: e.detail === 0 && keyHeld }); });
  }
  edge(turnNext, 1); edge(turnPrev, -1);

  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (reading) { if (e.key === 'Escape') { e.preventDefault(); closeReader(); } else if (e.key === 'Tab') trap(e); return; }
    if (contents.classList.contains('open')) { if (e.key === 'Escape') { e.preventDefault(); toc(false); } else if (e.key === 'Tab') trap(e, contents); return; }
    const el = document.activeElement;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { if (e.key === 'Escape' && el === search && search.value) { search.value = ''; setQuery(''); } return; }
    if ($('.mobile-menu.open')) return;
    // on the homepage the keys belong to whichever section has the keyboard: the book takes them only when it is the book's
    if (HOME && !(el && root.contains(el))) return;
    // the arrows turn the page from anywhere; the keys that also scroll a page only do so with the keyboard on the book or its pager
    const onBook = el && (book.contains(el) || (el.closest && el.closest('.jb-bar')));
    if (e.key === 'ArrowRight' || (onBook && e.key === 'PageDown')) { e.preventDefault(); go(idx + 1, { held: e.repeat }); }
    else if (e.key === 'ArrowLeft' || (onBook && e.key === 'PageUp')) { e.preventDefault(); go(idx - 1, { held: e.repeat }); }
    else if (onBook && e.key === 'Home') { e.preventDefault(); go(0); }
    else if (onBook && e.key === 'End') { e.preventDefault(); go(results.length - 1); }
  });
  // a sideways swipe on the book turns the page, and so does one that starts beside it (the stage: on a phone it runs to the
  // screen's edges, where a thumb sets off); an up-and-down one still scrolls the site. The page's edges have their own drag
  // (edge), so a press that starts there is theirs
  let sw = null, swiped = 0;
  const stageEl = book.parentElement;
  stageEl.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || (!busy && !reading && e.target.closest('.book-turn'))) return; sw = e.isPrimary ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; });   // a second finger is a pinch, not a swipe
  stageEl.addEventListener('pointerup', e => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      swiped = performance.now();
      const d = dx < 0 ? 1 : -1;
      if (busy && !reading) swipeNext = d; else go(idx + d);
    }
  });
  stageEl.addEventListener('pointercancel', () => { sw = null; });

  /* ---------- finding an entry: the region, the search, the contents ---------- */
  function apply(keepSlug) {
    if (busy) { dirty = true; return; }                          // not under a turning leaf: settle() applies it
    const q = norm(query.trim()).split(/\s+/).filter(Boolean);
    results = entries.filter(e => (region === 'all' || e.region === region) && q.every(w => hay(e).includes(w)));
    const k = keepSlug ? results.findIndex(e => e.slug === keepSlug) : -1;
    idx = k >= 0 ? k : 0;
    mount();
  }
  function setRegion(r) { region = r; touched = true; press(r); apply(results[idx] && results[idx].slug); }
  let qTimer = 0;
  function setQuery(v) { query = v; touched = true; clearTimeout(qTimer); qTimer = setTimeout(() => apply(results[idx] && results[idx].slug), 140); }
  if (jf) jf.addEventListener('click', e => { const c = e.target.closest('.chip'); if (c && jf.contains(c)) setRegion(c.dataset.filter); });   // on the row: a fresher list brings its own chips
  if (search) search.addEventListener('input', () => setQuery(search.value));
  // Enter (Search on a phone's keyboard): the field under the book lets go, so the keyboard leaves and the page it found is seen
  if (search) search.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    clearTimeout(qTimer); query = search.value; apply(results[idx] && results[idx].slug);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    search.blur();
    book.scrollIntoView({ block: 'center', behavior: RM.matches ? 'auto' : 'smooth' });
  });
  pages.addEventListener('click', e => {
    if (e.target.closest('[data-reset]')) { query = ''; if (search) search.value = ''; region = 'all'; press('all'); apply(); return; }
    const open = e.target.closest('[data-open]');
    if (!open || !results.length) return;
    if (open.matches('a[href]') && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;   // a new tab or window: the link's own business
    if (performance.now() - swiped < 400) { e.preventDefault(); return; }   // that was a swipe, not a tap
    e.preventDefault();
    openReader(results[idx], { from: $('.pg-read', pages) });
  });
  function jump(slug) {
    if (busy || reading) return;
    clearTimeout(qTimer);
    touched = true;
    let k = results.findIndex(e => e.slug === slug);
    if (k < 0) {                                                 // the entry is outside the filter: clear it, keeping the book on the entry it shows
      const shown = results[idx] && results[idx].slug;
      region = 'all'; query = ''; if (search) search.value = ''; press('all');
      results = entries.slice(); idx = Math.max(0, results.findIndex(e => e.slug === shown));
      k = results.findIndex(e => e.slug === slug);
      if (k === idx || !shown) { idx = Math.max(0, k); mount(); return; }
      paint(true);
    }
    if (k >= 0) go(k);
  }
  // the panel and its shade sit side by side at the end of the body, above the page and the navigation alike.
  // They are moved there by stage(), only once the book has started: if it cannot, the list stays in the page as plain links
  const shade = document.createElement('div'); shade.className = 'toc-shade';
  function stage() {
    document.body.appendChild(shade); document.body.appendChild(contents);
    contents.setAttribute('role', 'dialog'); contents.setAttribute('aria-modal', 'true'); contents.setAttribute('aria-labelledby', 'toc-title');
  }
  function toc(open) {
    if (open === contents.classList.contains('open')) return;
    if (open) ask();
    contents.classList.toggle('open', open); shade.classList.toggle('open', open);
    browse.setAttribute('aria-expanded', String(open));
    inert(open);                                                 // the page behind is out of reach while the contents are up
    if (open) { const cur = $('a[aria-current]', contents); (cur || $('.toc-close', contents)).focus({ preventScroll: true }); if (cur && tocList) tocList.scrollTop = Math.max(0, cur.offsetTop - tocList.clientHeight / 2 + cur.offsetHeight / 2); }
    else { browse.focus({ preventScroll: true }); adopt(); }
  }
  browse.addEventListener('click', () => toc(!contents.classList.contains('open')));
  shade.addEventListener('click', () => toc(false));
  $('.toc-close', contents).addEventListener('click', () => toc(false));
  contents.addEventListener('click', e => {
    const m = e.target.closest('a[data-month]');                 // a month: the list moves to it, the address stays as it is
    if (m) { e.preventDefault(); const sec = document.getElementById('toc-' + m.dataset.month); if (sec && tocList) { tocList.scrollTo({ top: sec.offsetTop - 6, behavior: RM.matches ? 'auto' : 'smooth' }); const f = $('a[data-slug]', sec); if (f) f.focus({ preventScroll: true }); } return; }
    const a = e.target.closest('a[data-slug]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); toc(false); jump(a.dataset.slug);
    book.scrollIntoView({ block: 'center', behavior: RM.matches ? 'auto' : 'smooth' });
  });

  /* ---------- the whole list (homepage): the archive's contents are the complete, current list of entries ----------
     The homepage carries its newest entries in its own HTML, as it was last built. The Journal publishes on its own (a new
     post rebuilds journal/, not the homepage), so the book asks the archive for its contents once, when the section comes
     near, and takes them over: same markup, same reader, nothing kept by hand. No network, or opened from a folder: the
     entries in the page stand. */
  function ask() {
    if (!ARCHIVE || asked || FILE) return;
    asked = true;
    fetch(ARCHIVE, { credentials: 'same-origin', cache: 'no-cache' }).then(res => res.ok ? res.text() : Promise.reject(new Error(String(res.status)))).then(html => {
      const from = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-journal]');
      if (!from || !from.querySelector('.jb-contents .toc-list a[data-slug]')) return;
      fresh = from; adopt();
    }).catch(() => { /* the entries in the page stand */ });
  }
  function adopt() {
    if (!fresh || busy || reading || contents.classList.contains('open')) return;   // not under a turning leaf or an open story: after() and toc() come back to it
    const from = fresh; fresh = null;
    const list = $('.jb-contents .toc-list', from);
    for (const a of $$('a[data-slug]', list)) a.setAttribute('href', abs(a.getAttribute('href'), ARCHIVE));   // its links start at the archive's address
    if ($$('a[data-slug]', list).map(a => a.dataset.slug).join('|') === entries.map(e => e.slug).join('|')) return;   // the page is up to date
    const shown = results[idx] && results[idx].slug;
    tocList.innerHTML = list.innerHTML;
    const m0 = $('.toc-months', contents), m1 = $('.toc-months', from);
    if (m0 && m1) { m0.innerHTML = m1.innerHTML; m0.hidden = m1.hidden; }
    const f1 = $('.jfilter', from);
    if (jf && f1) { jf.innerHTML = f1.innerHTML; jf.hidden = f1.hidden; if (!chipsOf().some(c => c.dataset.filter === region)) region = 'all'; press(region); }
    const g1 = $('.jb-goal', from);
    if (goalEl && g1) goalEl.textContent = g1.textContent;
    if (from.dataset.count) root.dataset.count = from.dataset.count;
    entries = readEntries();
    fitFilters();
    apply(touched ? shown : '');                                 // an untouched book opens on the newest entry; a chosen entry stays
  }

  /* ---------- the reader: the page with the story comes toward you and becomes one tall sheet ---------- */
  let reader = null, sheet = null, bar = null, body = null, lastFocus = null, token = 0;
  let closing = 0;            // 0 open or shut, 1 asked the history to go back, 2 the closing morph is running
  let openTimer = 0, ownBack = false;
  let leaveTo = '';           // a link in the story to a place on this page (the enquiry form): the story closes and the page goes there
  function buildReader() {
    reader = document.createElement('div'); reader.className = 'reader'; reader.hidden = true;
    reader.setAttribute('role', 'dialog'); reader.setAttribute('aria-modal', 'true'); reader.setAttribute('aria-labelledby', 'sheet-title');
    reader.innerHTML = '<div class="reader-dim"></div><article class="sheet veil"><header class="sheet-bar"><button class="sheet-back" type="button"><span aria-hidden="true">&larr;</span> Back to journal</button><button class="sheet-close" type="button" aria-label="Close the story"><span aria-hidden="true">&times;</span></button></header><div class="sheet-body"></div></article>';
    document.body.appendChild(reader);
    sheet = $('.sheet', reader); bar = $('.sheet-bar', reader); body = $('.sheet-body', reader);
    $('.reader-dim', reader).addEventListener('click', () => closeReader());
    reader.addEventListener('click', e => {
      if (closing) { e.preventDefault(); return; }               // on its way down: nothing in it is live any more
      if (e.target.closest('.sheet-back, .sheet-close')) { e.preventDefault(); closeReader(); return; }
      const a = e.target.closest('a[href]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const to = a.href.split('#')[0];
      const other = entries.find(x => x.url === to);
      if (other) { e.preventDefault(); showStory(other, { swap: true }); return; }   // another entry: stay in the reader
      // a place on the page under the story (the homepage's enquiry form): no reload, the story closes and the page goes there
      if (HOME && a.hash && a.hash.length > 1 && samePage(a.href)) { e.preventDefault(); leaveTo = a.hash; closeReader(); }
    });
  }
  const rect = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  // the page the story is on: the right page of the spread, the one page of a phone
  const storyPage = () => slot('r') || slot('s') || pages;
  function fromRect(r0) {
    sheet.style.transform = 'none';
    const r1 = rect(sheet);
    sheet.style.transform = `translate(${(r0.x - r1.x).toFixed(1)}px,${(r0.y - r1.y).toFixed(1)}px) scale(${(r0.w / r1.w).toFixed(4)},${(r0.h / r1.h).toFixed(4)})`;
  }
  /* The page behind an open story or the open contents is out of reach: everything in the body except the two is made
     inert, and only what this made inert is given back. The phone menu holds main and the footer inert while it is open
     (main.js): an open menu is closed first, through its own button, so the two never hold the same elements at once. */
  let held = [];
  function inert(on) {
    if (on) {
      const tg = $('.menu-toggle');
      if ($('.mobile-menu.open') && tg) tg.click();
      const mine = [...document.body.children].filter(el => el !== reader && el !== contents && el !== shade && !el.inert && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName));
      mine.forEach(el => { el.inert = true; });
      held = held.concat(mine);
    } else { held.forEach(el => { el.inert = false; }); held = []; }
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }
  function provisional(e) {
    return `<p class="sheet-meta">${esc(e.regionText)} <span aria-hidden="true">&middot;</span> ${esc(e.dateText)}</p><h1 class="sheet-title" id="sheet-title" tabindex="-1">${esc(e.title)}</h1><span class="sheet-rule" aria-hidden="true"></span><p class="sheet-dek">${esc(e.excerpt)}</p>${e.cover ? `<figure class="sheet-hero"><img src="${esc(e.cover)}" alt="" width="1600" height="900"></figure>` : ''}<div class="sheet-skel" aria-hidden="true">${'<i></i>'.repeat(9)}</div>`;
  }
  async function load(e, mine) {
    try {
      const res = await fetch(e.url, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(String(res.status));
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const src = doc.querySelector('[data-reader-content]');
      if (!src) throw new Error('no story in the page');
      for (const el of src.querySelectorAll('[href], [src]')) for (const at of ['href', 'src']) { const v = el.getAttribute(at); if (v) el.setAttribute(at, abs(v, e.url)); }
      if (mine !== token) return;
      if (doc.title) document.title = doc.title;               // the same name the address has when it is loaded directly
      // the large picture takes a moment: the small one from the book holds its place meanwhile
      const hero = src.querySelector('.sheet-hero img');
      if (hero && e.cover && !e.broken) { hero.style.backgroundImage = 'url("' + e.cover + '")'; hero.style.backgroundSize = 'cover'; hero.style.backgroundPosition = 'center'; }
      const top = sheet.scrollTop;
      body.innerHTML = src.innerHTML;
      sheet.scrollTop = top;
      if (document.activeElement === document.body || !reader.contains(document.activeElement)) { const h = $('.sheet-title', body); if (h) h.focus({ preventScroll: true }); }
    } catch (err) {
      if (mine === token) location.assign(e.url);          // the page itself always works
    }
  }
  /* The address bar takes the story's own address; the page keeps resolving its own (pinBase).
     The entry this makes in the history is the story's, but it is made in this page and inherits this page's scroll offset
     (the homepage's book is some 21,000 px down). After a reload that address is the story's own page, and a browser
     restoring the offset there would show its foot. So the entry is marked "manual": the browser leaves the scroll alone
     on it. The mode belongs to that one entry; the page's own entry keeps "auto", so the way back to the book's place is
     the browser's, as before. The entry remembers where the book stood (y): coming Forward into the story from elsewhere
     on the page, the book is put back under it (popstate). */
  /* Leaving the story's entry again (Close, Escape, Back), the page belongs where it stood when that entry was entered.
     The browser's own restoring does that, except where the page's address carries a fragment: Chrome then goes to the
     fragment instead (with /#top in the address, closing a story sent the page gliding to its very top: reported
     2026-10-11 on the fleet's lightbox, the same step back). So the place is remembered (cameFrom) and held for a moment
     after the entry is left, from the scroll event itself (before anything is painted), until the visitor moves the page */
  let cameFrom = null, staying = 0;
  function stay(y) {
    const id = ++staying;
    let done = false;
    const back = () => { if (!done && Math.abs(scrollY - y) > 0.5) scrollTo({ top: y, left: 0, behavior: 'instant' }); };
    const off = () => { if (done) return; done = true; removeEventListener('scroll', back); clearTimeout(timer); for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) removeEventListener(n, off, true); };
    const timer = setTimeout(off, 1800);
    addEventListener('scroll', back, { passive: true });
    for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(n, off, { passive: true, capture: true });
    const f = () => { if (done) return; if (id !== staying || (history.state && history.state.reader)) return off(); back(); requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  function address(e, replace) {
    pinBase(true);
    try {
      if (!replace) cameFrom = Math.round(scrollY);
      history[replace ? 'replaceState' : 'pushState']({ reader: e.slug, y: Math.round(scrollY) }, '', e.url);
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    } catch (err) { /* stay on the page's address */ }
  }
  function showStory(e, opts) {
    const mine = ++token;
    reading = e;
    body.innerHTML = provisional(e);
    sheet.scrollTop = 0;
    document.title = e.title + ' | Journal';
    address(e, opts && opts.swap);
    const k = results.findIndex(x => x.slug === e.slug);
    if (opts && opts.swap && k >= 0 && k !== idx) { idx = k; mount(); }
    load(e, mine);
    const h = $('.sheet-title', body); if (h && opts && opts.swap) h.focus({ preventScroll: true });
  }
  function openReader(e, opts) {
    if (reading || busy) return;
    if (FILE) { location.href = e.url; return; }               // opened from a folder: stories are read on their own pages
    if (!reader) buildReader();
    if (contents.classList.contains('open')) toc(false);
    touched = true;
    lastFocus = (opts && opts.from) || document.activeElement;
    const push = !(opts && opts.pop);
    const mine = ++token;
    reading = e; closing = 0;
    body.innerHTML = provisional(e);
    document.title = e.title + ' | Journal';
    remember({ open: e.slug, y: Math.round(scrollY) });       // a reload inside the story and then Back loads this page again: it returns here
    if (push) address(e); else pinBase(true);
    reader.hidden = false;
    sheet.scrollTop = 0;
    sheet.classList.add('veil', 'ghost'); sheet.classList.remove('morph');
    root.classList.add('reading');
    inert(true);
    motion('hold');
    // the sheet is in place: show its words. It runs for whichever story is open by then (a swap during the morph), never during a close
    const finish = () => { if (!reading || closing) return; sheet.classList.remove('veil', 'morph', 'ghost'); sheet.style.transform = ''; const h = $('.sheet-title', body) || $('.sheet-close', bar); h.focus({ preventScroll: true }); };
    clearTimeout(openTimer);
    if (RM.matches || (opts && opts.quick)) { reader.classList.add('open'); book.classList.add('lift'); finish(); }
    else {
      fromRect(rect(storyPage()));                        // the sheet starts exactly over the story's page, unseen: the page itself is what comes forward
      void sheet.offsetWidth;
      requestAnimationFrame(() => {
        if (reading !== e || closing) return;
        reader.classList.add('open'); book.classList.add('lift');
        sheet.classList.add('morph'); sheet.classList.remove('ghost'); sheet.style.transform = 'none';
        openTimer = setTimeout(finish, 880);
      });
    }
    load(e, mine);
  }
  function closeReader(opts) {
    if (!reading || closing === 2) return;
    const pop = opts && opts.pop;
    if (!pop) {
      if (closing) return;                                       // already asked the history to go back: popstate will finish the job
      if (history.state && history.state.reader) { closing = 1; ownBack = true; history.back(); return; }   // the back button does the closing
    }
    closing = 2;
    clearTimeout(openTimer);
    token++;
    const done = () => {
      reader.hidden = true; reader.classList.remove('open'); sheet.classList.remove('morph', 'ghost'); sheet.style.transform = '';
      body.innerHTML = '';
      inert(false);
      if (!(history.state && history.state.reader)) pinBase(false);
      motion('release');
      reading = null; closing = 0;
      root.classList.remove('reading');
      document.title = INDEX_TITLE;
      paint(true);
      // the keyboard goes back to the control that opened the story; if that is gone (the page was rebuilt, a menu closed), to the story's link
      if (window.__stack && window.__stack.quiet) window.__stack.quiet();   // the focus goes back where the reader was opened: the page stays there (review/src/js/stack.js)
      for (const f of [lastFocus, $('.pg-read', pages), btnNext]) { if (!f || f === document.body || !document.contains(f)) continue; f.focus({ preventScroll: true }); if (document.activeElement === f) break; }
      after();
      // after the history has finished going back (it puts the page's scroll back where the book was): then the page moves on
      if (leaveTo) { const h = leaveTo; leaveTo = ''; setTimeout(() => toAnchor(h), 60); }
    };
    if (RM.matches || (opts && opts.quick) || leaveTo) {         // no morph: Safari's own swipe has already shown the book, motion is reduced, or the page is about to move on
      book.style.transition = 'none'; book.classList.remove('lift'); void book.offsetWidth; book.style.transition = '';
      done(); return;
    }
    sheet.classList.add('veil');
    setTimeout(() => {
      book.style.transition = 'none'; book.classList.remove('lift'); const r0 = rect(storyPage()); book.classList.add('lift'); void book.offsetWidth; book.style.transition = '';
      sheet.classList.add('morph'); fromRect(r0);
      // fromRect reads the sheet untransformed, then sets the target: the transition runs from where it is now
      reader.classList.remove('open'); book.classList.remove('lift');
      setTimeout(() => sheet.classList.add('ghost'), 460);   // the sheet thins out as it lands, and the real page is there under it
      setTimeout(done, 800);
    }, 180);
  }
  // to a place on this page, the way a link in the page goes there: the site's own script lands the films' anchors on their resting points
  function toAnchor(hash) {
    const a = document.createElement('a'); a.href = hash; a.hidden = true;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function trap(e, box) {
    box = box || sheet;
    const f = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', box).filter(el => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  // the history speaks of the book only through an entry that carries { reader: slug }. Every other entry is the page's own
  // (a #contact or #ways the visitor followed): with no story open there is nothing to do, and nothing is done
  addEventListener('popstate', ev => {
    const s = ev.state && ev.state.reader;
    // Safari's swipe back or forward animates the page change itself and only then tells the page: a second, scripted morph would replay
    // what the visitor has just seen. hasUAVisualTransition says so where it exists; elsewhere a touch device that did not press our own
    // Back is taken to have swiped
    const quick = ev.hasUAVisualTransition === true || (ev.hasUAVisualTransition === undefined && !ownBack && matchMedia('(pointer: coarse)').matches);
    ownBack = false;
    if (closing === 1) closing = 0;
    if (s) {
      const e = entries.find(x => x.slug === s);
      if (!e) { location.reload(); return; }                     // a story this list does not hold: its own page does
      pinBase(true);                                             // the address is a story's again
      // Forward into a story from another place on the page: its entry does not move the page (address()), so the book is put back under it
      if (!reading) cameFrom = Math.round(scrollY);              // Forward into the story from here: Back belongs here again
      if (!reading && typeof ev.state.y === 'number' && Math.abs(scrollY - ev.state.y) > 4) scrollTo({ top: ev.state.y, left: 0, behavior: 'instant' });
      if (busy || closing === 2) pendingOpen = e;                // a leaf is turning or the sheet is on its way down: open it when that is over
      else if (reading) showStory(e, { swap: true });
      else openReader(e, { pop: true, quick });
    } else {
      pendingOpen = null;
      const y = cameFrom, going = !!leaveTo; cameFrom = null;   // going: a link in the story leads on to another place on this page
      if (reading) closeReader({ pop: true, quick }); else pinBase(false);
      if (y !== null && !going) stay(y);                         // off the story's entry: the page stands where it stood
    }
  });
  // back from another page with this one kept alive (Safari, Firefox): nothing may be left locked or half open
  addEventListener('pageshow', ev => {
    if (!ev.persisted) return;
    const wants = history.state && history.state.reader;
    if (!reading && !contents.classList.contains('open')) { inert(false); if (!wants) pinBase(false); }
    if (reading && !wants) closeReader({ pop: true, quick: true });
  });

  /* ---------- start: the entry in the address (archive), else where the visitor was, else the newest ---------- */
  const onSingle = () => { if (!busy) mount(); };
  if (SINGLE.addEventListener) SINGLE.addEventListener('change', onSingle); else SINGLE.addListener(onSingle);   // Safari 13 and older
  let startSlug = '', back = null;
  // the archive's fragment names an entry (journal/#slug). The homepage's fragment is the page's own and is never read as one
  if (!HOME) { try { startSlug = decodeURIComponent(location.hash.slice(1)); } catch (err) { /* a mangled address is not an entry */ } }
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    const saved = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (saved && nav && (nav.type === 'back_forward' || nav.type === 'reload') && (!startSlug || startSlug === saved.slug)) {
      region = entries.some(e => e.region === saved.region) ? saved.region : 'all'; query = saved.query || '';
      if (search) search.value = query;
      press(region);
      startSlug = startSlug || saved.slug;
      if (saved.open && typeof saved.y === 'number') back = saved;   // the visitor left through an open story: the page returns to where the book was
    }
  } catch (err) { /* no storage: start at the newest */ }
  if (startSlug && !entries.some(e => e.slug === startSlug)) startSlug = '';
  if (startSlug) touched = true;
  try { apply(startSlug); stage(); }
  catch (err) { document.documentElement.classList.remove('js'); throw err; }   // the book could not start: the page falls back to the plain list

  // the homepage: the book's pictures and the archive's list wait until the section is close (or the visitor reaches for it).
  // So does its artwork: the sea, the leather and the paper are backgrounds that journal.css gives only to a book marked "art"
  // (plain navy and plain paper colour until then), so nothing of a section this far down is fetched with the first screen
  const arrive = () => { root.classList.add('art'); if (near && asked) return; near = true; $$('img[data-src]', pages).forEach(loadImg); warm(); ask(); };
  if (!HOME) root.classList.add('art');   // the Journal's own page: the book is the first screen
  if (HOME) {
    if (!near) {
      const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); arrive(); } }, { rootMargin: '150% 0px 150% 0px' });
      io.observe(root);
    } else arrive();
    for (const n of ['pointerdown', 'focusin']) root.addEventListener(n, arrive, { once: true, passive: true });
    // returned to this page by a reload from inside a story: the browser restores the scroll where it can; where it has not, the book's place is put back
    if (back) {
      let own = false;
      for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(n, () => { own = true; }, { once: true, passive: true, capture: true });
      // Safari on a phone restores late, after the load event, and holds the offset to the height of the page it came from (the
      // story's page, a third of this one): the place is looked at again for a few seconds, until the visitor moves the page
      const put = () => { if (!own && Math.abs(scrollY - back.y) > 4) scrollTo({ top: back.y, left: 0, behavior: 'instant' }); };
      const watch = () => { requestAnimationFrame(put); for (const ms of [250, 700, 1500, 3000]) setTimeout(put, ms); };
      if (document.readyState === 'complete') watch(); else addEventListener('load', watch, { once: true });
    }
  }

  if (location.search.includes('debug')) window.__journal = {
    state: () => ({ idx, n: results.length, slug: results[idx] && results[idx].slug, region, query, busy, reading: reading && reading.slug, single, built: pages.querySelectorAll('.pg').length, mode: HOME ? 'home' : 'archive', total: entries.length, asked, near, pinned: !!pin }),
    go, jump, setRegion, setQuery: v => { if (search) search.value = v; query = v; apply(); },
    setEntries: list => { entries = list.map((e, i) => Object.assign({ slug: 'x' + i, url: PAGE + 'x' + i + '/', regionText: e.region || 'Test', dateText: e.date || '', alt: '', excerpt: '', kw: '', cover: '' }, e)); region = 'all'; query = ''; apply(); }
  };
})();
