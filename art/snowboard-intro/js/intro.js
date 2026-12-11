/**
 * Intro – bouwt de ene master-timeline
 * --------------------------------------------------------------
 * Alle timings staan in T. Aanpassen = alleen hier.
 *
 *   vooraf        Toverstaf-loader (preloader.play(), ±6s) + wachten op de foto
 *   0.0  – 0.5s   Loader fadet uit
 *   0.35 – 1.15s  Foto komt klein binnen (van onder + clip-path reveal)
 *   1.35 – 2.75s  Flip naar fullscreen + parallax in de foto
 *   2.45s →       Hero-UI
 *
 * Is de foto na de loader nog niet geladen, dan wacht de timeline tot hij er is.
 */
(function () {
  'use strict';

  var T = {
    // Toverstaf-loader uitfaden (label 'count'). De loader-animatie zelf
    // draait vóór de timeline (preloader.play()), dus 0 = einde loader.
    count: 0,
    countOut: 0.5,

    // Foto binnen (overlapt iets met het uitfaden)
    enter: 0.35,
    enterDur: 0.8,

    // Zoom
    zoom: 1.35,
    zoomDur: 1.4,
    parallaxFrom: 1.2,

    // UI
    ui: 2.45,

    // Smooth scroll: seconden dat de pagina "naloopt" (0 = uit)
    smooth: 1.2,

    // Kleur-fade bij scrollen: klaar wanneer de onderkant van de hero
    // op deze hoogte van het scherm staat ('bottom 40%' = 60% weggescrold)
    fadeEind: 'bottom 40%'
  };

  var html = document.documentElement;
  var preloader = new Preloader(document.querySelector('.preloader'), document.querySelector('.hero__img'));
  var hero = new Hero(document.querySelector('.hero'));

  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gsapReady = window.gsap && window.Flip && window.CustomEase;
  var smoothReady = gsapReady && window.ScrollTrigger && window.ScrollSmoother;

  // Foto fadet bij scrollen naar de achtergrondkleur (ook bij reduced motion:
  // het is alleen een kleur-/opacity-overgang, geen beweging)
  var kleurFade = window.gsap && window.ScrollTrigger
    ? new ColorFade(document.querySelector('.hero'), { eind: T.fadeEind })
    : null;

  // "Wat we doen": horizontale scroll, of bij reduced motion / zonder GSAP
  // een swipe-strip (de tabs werken in beide gevallen)
  var diensten = new Diensten(document.querySelector('.diensten'));
  var dienstenScroll = !reduceMotion && window.gsap && window.ScrollTrigger;

  // --- Geen animatie: direct de fullscreen hero, native scroll -------------
  if (reduceMotion || !gsapReady) {
    preloader.hide();
    hero.showStatic();
    html.classList.remove('is-intro');
    if (kleurFade) kleurFade.start();
    diensten.startStatisch();
    return;
  }

  gsap.registerPlugin(Flip, CustomEase);
  CustomEase.create('zoom', '0.76, 0, 0.24, 1');

  window.scrollTo(0, 0);

  // Smooth scroll aanmaken, maar op pauze zolang de intro loopt
  var smooth = smoothReady ? new SmoothScroll({ smooth: T.smooth }) : null;
  if (smooth) smooth.pause();

  var done = false;
  function finish() {
    if (done) return;
    done = true;
    hero.finish();
    html.classList.remove('is-intro');   // scroll weer aan
    if (smooth) smooth.resume();
    if (kleurFade) kleurFade.start();
    if (dienstenScroll) diensten.start(); else diensten.startStatisch();
    window.removeEventListener('resize', onResize);
  }

  // --- Master-timeline -------------------------------------------------------
  var tl = gsap.timeline({ paused: true, onComplete: finish });

  tl.addLabel('count', T.count)
    .addLabel('enter', T.enter)
    .addLabel('zoom', T.zoom)
    .addLabel('ui', T.ui);

  preloader.addTo(tl, T);
  hero.addTo(tl, T);

  // Eerst de toverstaf-animatie (+ wachten op de foto), dan fade + foto-zoom
  preloader.play().then(function () { if (!done) tl.play(); });

  // Flip meet posities bij de start; bij resize/rotatie tijdens de intro
  // springen we naar de eindstaat i.p.v. met verkeerde maten verder te gaan.
  // (Alleen breedte: mobiele adresbalken veranderen de hoogte ook.)
  var startWidth = window.innerWidth;
  function onResize() {
    if (window.innerWidth === startWidth) return;
    tl.progress(1);
    preloader.hide();
    finish();
  }
  window.addEventListener('resize', onResize);
})();
