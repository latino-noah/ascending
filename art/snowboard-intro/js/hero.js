/**
 * Hero-component
 * --------------------------------------------------------------
 * 1. Foto komt klein binnen in het midden (translate van onder + clip-path reveal)
 * 2. Flip: foto verhuist van .hero__slot naar .hero__full en groeit naar fullscreen
 * 3. Hero-UI (nav, titel per woord, plusjes, CTA) komt gestaggerd binnen
 *
 * Alleen transform, opacity en clip-path worden geanimeerd.
 *
 * Over vervorming: Flip met `scale: true` schaalt de container met losse
 * scaleX/scaleY (de verhouding verandert van 16:10 of 4:5 naar die van het scherm).
 * De <img> erin krijgt per frame een tegen-schaal, zodat zijn totale schaal
 * uniform blijft (geen vervorming) en hij het zichtbare vlak altijd vult (cover).
 * Daar komt de parallax-factor (1.2 → 1) nog bovenop.
 */
(function () {
  'use strict';

  function Hero(root) {
    this.root = root;
    this.slot = root.querySelector('.hero__slot');
    this.full = root.querySelector('.hero__full');
    this.media = root.querySelector('.hero__media');
    this.img = root.querySelector('.hero__img');
    this.shade = root.querySelector('.hero__shade');
    this.title = root.querySelector('.hero__title');
    // Overige UI (locatie, disciplines, intro, knoppen) in DOM-volgorde
    this.uiItems = root.querySelectorAll('.hero__ui [data-intro]:not(.hero__title)');

    this.words = this.splitWords(this.title);
  }

  /** Zet de titel om in woord-maskers; screenreaders lezen de hele titel. */
  Hero.prototype.splitWords = function (el) {
    var text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(/\s+/).map(function (w) {
      return '<span class="woord" aria-hidden="true"><span class="woord__in">' + w + '</span></span>';
    }).join('');
    return el.querySelectorAll('.woord__in');
  };

  /**
   * Houdt de foto onvervormd: totale schaal = max(sx, sy) × parallax.
   * @param {number} parallax  1.2 aan het begin, 1 aan het eind
   */
  Hero.prototype.syncImage = function (parallax) {
    var sx = gsap.getProperty(this.media, 'scaleX');
    var sy = gsap.getProperty(this.media, 'scaleY');
    var k = Math.max(sx, sy) * parallax;
    this.setImgX(k / sx);
    this.setImgY(k / sy);
  };

  /**
   * Voegt alle hero-animaties toe aan de master-timeline.
   * Verwacht labels 'enter', 'zoom' en 'ui' (zie intro.js).
   */
  Hero.prototype.addTo = function (tl, T) {
    var self = this;
    var media = this.media;

    this.setImgX = gsap.quickSetter(this.img, 'scaleX');
    this.setImgY = gsap.quickSetter(this.img, 'scaleY');

    // --- Flip voorbereiden -------------------------------------------------
    // Staat opnemen in de kleine positie, dan de foto naar de fullscreen-
    // container verhuizen. Flip.from zet hem visueel direct terug op de
    // kleine plek (via transforms) en animeert naar fullscreen.
    var state = Flip.getState(media);
    this.full.appendChild(media);

    var zoomEase = gsap.parseEase('zoom');
    var zoom = Flip.from(state, {
      scale: true,                 // transform i.p.v. width/height
      duration: T.zoomDur,
      ease: 'zoom',
      onUpdate: function () {
        var p = zoomEase(this.progress());
        self.syncImage(gsap.utils.interpolate(T.parallaxFrom, 1, p));
      }
    });

    // Startstaat forceren (zodat de tegen-schaal vanaf frame 1 klopt)
    zoom.progress(1).progress(0);
    this.syncImage(T.parallaxFrom);

    // --- 1. Foto komt binnen ------------------------------------------------
    tl
      .set(media, { autoAlpha: 1 }, 'enter')
      .fromTo(this.full,
        { yPercent: 100 },
        { yPercent: 0, duration: T.enterDur, ease: 'expo.out' },
        'enter')
      .fromTo(media,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: T.enterDur, ease: 'power3.out' },
        'enter');

    // --- 2. Zoom naar fullscreen ---------------------------------------------
    tl.add(zoom, 'zoom');

    // --- 3. Hero-UI ---------------------------------------------------------
    tl
      .fromTo(this.shade,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 1, ease: 'power1.out' },
        'ui-=0.4')

      .set(this.title, { autoAlpha: 1 }, 'ui')
      .fromTo(this.words,
        { yPercent: 110 },
        { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 },
        'ui')

      .fromTo(this.uiItems,
        { autoAlpha: 0, y: 10 },
        { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out', stagger: 0.08 },
        'ui+=0.2');
  };

  /** Eindstaat opruimen: foto wordt een gewone fullscreen cover-afbeelding. */
  Hero.prototype.finish = function () {
    if (window.gsap) {
      gsap.set([this.media, this.full, this.img], { clearProps: 'transform,clipPath' });
    }
    this.root.classList.add('is-ready');
  };

  /** Direct de eindstaat tonen (reduced motion of als GSAP niet laadt). */
  Hero.prototype.showStatic = function () {
    this.full.appendChild(this.media);
    this.root.querySelectorAll('[data-intro]').forEach(function (el) {
      el.style.visibility = 'visible';
    });
    this.root.classList.add('is-ready');
  };

  window.Hero = Hero;
})();
