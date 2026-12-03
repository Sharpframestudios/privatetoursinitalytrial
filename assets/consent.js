/* The cookie choice and Google Analytics (2026-12-03). Every page loads this file (review/sections/chrome.js, at the
   foot of the footer). The old WordPress site sent every visit to Google Analytics 4 (G-X7192YZTB9) without asking; the new
   site asks first. Nothing goes to Google until the visitor presses Accept, and Decline is as easy as Accept.
   - The choice is kept in this browser for six months (localStorage "plti-consent"), then asked again.
   - "Cookie settings" in the footer's legal line opens the question again; a Decline after an Accept deletes the _ga cookies.
   - Analytics run only on the real domain: the trial copy, the review server and the tests show the question but never
     load Google's script. Advertising storage and signals stay denied in every case (Google consent mode). */
(function () {
  var ID = 'G-X7192YZTB9', KEY = 'plti-consent', KEEP = 182 * 864e5;
  var LIVE = location.hostname === 'privateluxurytoursinitaly.com';
  var me = document.currentScript, root = me ? me.src.replace(/assets\/consent\.js.*$/, '') : '/';
  var box, loaded = false, held = null;

  function read() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && (v.c === 'granted' || v.c === 'denied') && Date.now() - v.t < KEEP) return v.c; } catch (e) {}
    return held;
  }
  function keep(c) { held = c; try { localStorage.setItem(KEY, JSON.stringify({ c: c, t: Date.now() })); } catch (e) {} }

  function gtag() { (window.dataLayer = window.dataLayer || []).push(arguments); }
  function load() {
    if (loaded || !LIVE) return;
    loaded = true; window.gtag = gtag;
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    gtag('js', new Date()); gtag('config', ID);
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function stop() {
    if (loaded) gtag('consent', 'update', { analytics_storage: 'denied' });
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (p) {
      var n = p.split('=')[0].trim(); if (!/^_ga/.test(n)) return;
      ['', '; domain=' + host, '; domain=.' + host].forEach(function (d) { document.cookie = n + '=; Max-Age=0; path=/' + d; });
    });
  }

  function choose(c) {
    keep(c); c === 'granted' ? load() : stop();
    if (box) { box.classList.remove('is-in'); setTimeout(function () { if (box && !box.classList.contains('is-in')) box.hidden = true; }, 400); }
  }
  function ask() {
    if (!box) {
      box = document.createElement('div');
      box.className = 'consent'; box.id = 'consent'; box.hidden = true;
      box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Cookie choice');
      box.innerHTML = '<p class="consent-label">Cookies</p>' +
        '<p class="consent-text">May we use Google Analytics cookies to see how visitors use this site? You can change your choice at any time under Cookie settings, at the foot of every page. <a href="' + root + 'privacy-policy/">Privacy policy</a></p>' +
        '<div class="consent-buttons"><button type="button" data-consent="denied">Decline</button><button type="button" data-consent="granted">Accept</button></div>';
      box.addEventListener('click', function (e) { var b = e.target.closest('[data-consent]'); if (b) choose(b.getAttribute('data-consent')); });
      document.body.appendChild(box);
    }
    box.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('is-in'); }); });
  }

  function start() {
    var c = read();
    if (c === 'granted') load(); else if (!c) ask();
    var open = document.querySelectorAll('[data-consent-open]');
    for (var i = 0; i < open.length; i++) { open[i].hidden = false; open[i].addEventListener('click', ask); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
