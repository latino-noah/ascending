/**
 * About-component: tekst komt gestaggerd binnen bij het scrollen
 * --------------------------------------------------------------
 * - Alles met [data-onthul] in .about schuift en fadet in (ScrollTrigger.batch).
 * - Reduced motion / geen GSAP: gewoon zichtbaar.
 */
(function () {
  'use strict';

  var sectie = document.querySelector('.about');
  if (!sectie || !window.gsap || !window.ScrollTrigger) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  gsap.registerPlugin(ScrollTrigger);

  var delen = sectie.querySelectorAll('[data-onthul]');
  gsap.set(delen, { autoAlpha: 0, y: 40 });

  ScrollTrigger.batch(delen, {
    start: 'top 90%',
    once: true,
    refreshPriority: -2,   // pas meten ná de pins erboven ("Wat we doen" en Work)
    onEnter: function (batch) {
      gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.09 });
    }
  });
})();
