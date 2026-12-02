/* The Privacy Policy page (review/build-privacy.js, review/src/privacy/privacy.css). The page needs no script: its
   list of sections is plain links to the sections' own headings, and every word of the policy is in the markup.
   This only marks, in that list, the section that is being read (aria-current="location"), and when a link of the list
   is followed it hands the keyboard and a screen reader to that section's heading, so reading goes on from there.
   Nothing is hidden or moved, and nothing is measured while the page stands still. */
(() => {
  'use strict';
  const nav = document.querySelector('[data-privacy-toc]');
  if (!nav || !window.requestAnimationFrame) return;
  const links = [...nav.querySelectorAll('ol a[href^="#"]')];
  const heads = links.map(a => document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)))).filter(Boolean);
  if (heads.length !== links.length) return;
  const secs = heads.map(h => h.closest('section') || h);
  let cur = -1;
  const mark = i => { if (i === cur) return; cur = i; links.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }); };
  // the section whose head has last passed under the header's foot (none before the first has: nothing is marked in
  // the page's own head). Looked at when the page has moved, once a frame at the most, and never while it stands still
  const pick = () => { asked = false; const line = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h'), 10) || 76) + 40; let best = -1; secs.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) best = i; }); mark(best); };
  let asked = false;
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(pick); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask, { passive: true });
  addEventListener('hashchange', ask);
  addEventListener('pageshow', ask);
  pick();
  // a link of the list followed: the heading takes the focus (it can: tabindex -1), without a second scroll
  nav.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const h = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
    if (h) setTimeout(() => { try { h.focus({ preventScroll: true }); } catch (err) { /* an old browser: the fragment has done its work */ } }, 0);
  });
})();
