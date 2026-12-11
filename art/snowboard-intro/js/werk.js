/**
 * Werk-component: projectlijst onder de 3D-handen
 * --------------------------------------------------------------
 * - Rijen komen gestaggerd binnen bij het scrollen (ScrollTrigger.batch).
 * - Desktop (muis): een preview-afbeelding (data-beeld) volgt de cursor.
 * - Reduced motion / geen GSAP: gewoon zichtbaar, geen bewegende preview.
 */
(function () {
  'use strict';

  var sectie = document.querySelector('.werk');
  if (!sectie) return;

  var rijen = sectie.querySelectorAll('.project');
  var links = sectie.querySelectorAll('.project__link');
  var lijst = sectie.querySelector('.werk__lijst');
  var preview = sectie.querySelector('.werk__preview');
  var previewImg = preview.querySelector('img');

  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var heeftMuis = matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (!window.gsap || reduceMotion) return;

  // --- Rijen inanimeren -------------------------------------------------------
  if (window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.set(rijen, { autoAlpha: 0, y: 40 });
    ScrollTrigger.batch(rijen, {
      start: 'top 92%',
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 });
      }
    });
  }

  // --- Preview volgt de muis --------------------------------------------------
  if (!heeftMuis) return;

  var naarX = gsap.quickTo(preview, 'x', { duration: 0.5, ease: 'power3.out' });
  var naarY = gsap.quickTo(preview, 'y', { duration: 0.5, ease: 'power3.out' });
  var zichtbaar = false;

  // Positie relatief aan de sectie (klopt ook met ScrollSmoother-transforms)
  function volg(e, direct) {
    var r = sectie.getBoundingClientRect();
    var x = e.clientX - r.left - preview.offsetWidth / 2;
    var y = e.clientY - r.top - preview.offsetHeight / 2;
    if (direct) { gsap.set(preview, { x: x, y: y }); naarX(x); naarY(y); }
    else { naarX(x); naarY(y); }
  }

  function toon(e) {
    if (!zichtbaar) volg(e, true);
    zichtbaar = true;
    gsap.to(preview, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
  }

  function verberg() {
    zichtbaar = false;
    gsap.to(preview, { autoAlpha: 0, scale: 0.92, duration: 0.3, ease: 'power2.in', overwrite: 'auto' });
  }

  gsap.set(preview, { scale: 0.92 });

  // Bestanden die niet laden onthouden we, zodat er nooit een kapot plaatje verschijnt
  var kapot = {};
  previewImg.addEventListener('error', function () {
    kapot[previewImg.getAttribute('src')] = true;
    verberg();
  });

  links.forEach(function (link) {
    link.addEventListener('mouseenter', function (e) {
      var bron = link.dataset.beeld;
      if (!bron || kapot[bron]) { verberg(); return; }
      if (previewImg.getAttribute('src') !== bron) previewImg.src = bron;
      toon(e);
    });
  });

  sectie.addEventListener('mousemove', function (e) { if (zichtbaar) volg(e); });
  lijst.addEventListener('mouseleave', verberg);
})();
