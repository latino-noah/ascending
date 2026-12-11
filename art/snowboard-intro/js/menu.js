/**
 * Menu-component: push-drawer van rechts
 * --------------------------------------------------------------
 * - Knop rechtsboven opent/sluit; de drawer schuift in en duwt de hele pagina
 *   (#smooth-wrapper) even ver naar links (CSS: html.is-menu-open).
 * - Sluiten: knop, Esc, klik op de weggeschoven pagina, of een link kiezen.
 * - Toegankelijk: aria-expanded, focus naar het menu en terug naar de knop,
 *   pagina is `inert` zolang het menu open is (en het menu als het dicht is).
 * - Scroll staat uit zolang het menu open is (ook ScrollSmoother).
 */
(function () {
  'use strict';

  var html = document.documentElement;
  var knop = document.querySelector('.menu-knop');
  var tekst = knop.querySelector('.menu-knop__tekst');
  var menu = document.getElementById('menu');
  var overlay = document.querySelector('.menu-overlay');
  var pagina = document.getElementById('smooth-wrapper');
  var open = false;

  function smoother() {
    return window.ScrollSmoother && ScrollSmoother.get();
  }

  function zet(nuOpen) {
    if (nuOpen === open) return;
    open = nuOpen;

    html.classList.toggle('is-menu-open', open);
    knop.setAttribute('aria-expanded', String(open));
    knop.setAttribute('aria-label', open ? 'Menu sluiten' : 'Menu openen');
    tekst.textContent = open ? 'Close' : 'Menu';

    menu.inert = !open;
    pagina.inert = open;

    var s = smoother();
    if (s) s.paused(open);

    if (open) {
      // Focus pas na de eerste frame, zodat de transitie niet hapert
      requestAnimationFrame(function () {
        var eerste = menu.querySelector('a');
        if (eerste) eerste.focus({ preventScroll: true });
      });
    } else {
      knop.focus({ preventScroll: true });
    }
  }

  knop.addEventListener('click', function () { zet(!open); });
  overlay.addEventListener('click', function () { zet(false); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && open) zet(false);
  });

  // Link gekozen: eerst sluiten (zet scroll weer aan), daarna handelt
  // smooth-scroll.js de ankerlink af (die luistert op document, dus later).
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) zet(false);
  });
})();
