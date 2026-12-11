/**
 * SmoothScroll-component (GSAP ScrollSmoother)
 * --------------------------------------------------------------
 * - Zachte, "nalopende" scroll op desktop (muis/trackpad).
 * - Op touch blijft het native scrollen (voelt daar beter en is sneller).
 * - Staat op pauze zolang de intro loopt; intro.js zet hem daarna aan.
 * - Ankerlinks (#trips, #top, …) scrollen via de smoother mee.
 * - Bij prefers-reduced-motion wordt hij niet aangemaakt: gewoon native scroll.
 *
 * Vereist in de HTML: #smooth-wrapper > #smooth-content rond alle content.
 * Vaste elementen (zoals de preloader) staan búiten de wrapper.
 */
(function () {
  'use strict';

  function SmoothScroll(options) {
    gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

    this.smoother = ScrollSmoother.create({
      wrapper: '#smooth-wrapper',
      content: '#smooth-content',
      smooth: options.smooth,   // seconden "naloop"
      smoothTouch: false,       // native scroll op touch
      normalizeScroll: false
    });

    this.bindAnchors();
  }

  SmoothScroll.prototype.pause = function () { this.smoother.paused(true); };

  SmoothScroll.prototype.resume = function () {
    this.smoother.paused(false);
    ScrollTrigger.refresh();
  };

  /** Ankerlinks laten scrollen via de smoother i.p.v. te springen. */
  SmoothScroll.prototype.bindAnchors = function () {
    var smoother = this.smoother;

    document.addEventListener('click', function (e) {
      var link = e.target.closest('a[href^="#"]');
      if (!link || smoother.paused()) return;

      var id = link.getAttribute('href');
      if (id.length < 2) return;   // href="#" e.d.: niets doen
      var target = id === '#top' ? 0 : document.querySelector(id);
      if (target === null) return;

      e.preventDefault();
      smoother.scrollTo(target, true, 'top top');
      history.replaceState(null, '', id);
    });
  };

  window.SmoothScroll = SmoothScroll;
})();
