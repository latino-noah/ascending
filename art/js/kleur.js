/**
 * ColorFade-component
 * --------------------------------------------------------------
 * Bij het naar beneden scrollen fadet de foto weg en kleurt de pagina-
 * achtergrond mee naar de kleur van de foto, zodat de hero naadloos
 * overloopt in de rest van de pagina.
 *
 * De kleur wordt automatisch uit de ONDERRAND van de foto gehaald
 * (gemiddelde van de onderste 25%), want daar zit de overgang.
 *
 * Let op: automatisch uitlezen werkt alleen via een server (npx serve, je
 * hosting). Bij openen via file:// blokkeert de browser dat; dan wordt
 * `data-kleur` op de <img> gebruikt. Pas die aan als je de foto vervangt.
 *
 * Lichte kleur (bijv. sneeuw)? Dan wordt de tekst eronder automatisch donker.
 */
(function () {
  'use strict';

  /** Gemiddelde kleur van de onderste `deel` van de foto, of null. */
  function leesKleur(img, deel) {
    try {
      var w = 40, h = 40;
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d', { willReadFrequently: true });

      var bronH = img.naturalHeight * deel;
      ctx.drawImage(img, 0, img.naturalHeight - bronH, img.naturalWidth, bronH, 0, 0, w, h);

      var data = ctx.getImageData(0, 0, w, h).data;   // gooit bij file:// een SecurityError
      var r = 0, g = 0, b = 0, n = data.length / 4;
      for (var i = 0; i < data.length; i += 4) {
        r += data[i]; g += data[i + 1]; b += data[i + 2];
      }
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    } catch (e) {
      return null;
    }
  }

  function hexNaarRgb(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
  }

  /** Relatieve helderheid (0 = zwart, 1 = wit). */
  function helderheid(rgb) {
    var c = rgb.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function ColorFade(hero, opties) {
    this.hero = hero;
    this.img = hero.querySelector('.hero__img');
    this.opties = opties;
  }

  /** Maakt de scroll-gekoppelde fade aan. Aanroepen ná de intro. */
  ColorFade.prototype.start = function () {
    var self = this;
    // Wacht tot de foto er echt is (anders kan de kleur niet gelezen worden)
    var klaar = this.img.complete ? Promise.resolve() : this.img.decode().catch(function () {});
    klaar.then(function () { self.bouw(); });
  };

  ColorFade.prototype.bouw = function () {
    var rgb = leesKleur(this.img, 0.25) || hexNaarRgb(this.img.dataset.kleur) || [17, 17, 17];
    var kleur = 'rgb(' + rgb.join(',') + ')';
    var tekst = helderheid(rgb) > 0.45 ? '#111111' : '#f5f5f3';
    var html = document.documentElement;

    gsap.registerPlugin(ScrollTrigger);

    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: this.hero,
        start: 'top top',
        end: this.opties.eind,   // waar de fade klaar is
        scrub: true
      }
    })
      // Pagina-achtergrond en -tekst lopen naar de fotokleur
      .to(html, { '--pagina-bg': kleur, '--pagina-tekst': tekst }, 0)
      // Foto, gradient en hero-UI faden weg
      .to(this.hero.querySelector('.hero__full'), { autoAlpha: 0 }, 0)
      .to(this.hero.querySelector('.hero__shade'), { autoAlpha: 0 }, 0)
      .to(this.hero.querySelector('.hero__ui'), { autoAlpha: 0 }, 0);

    ScrollTrigger.refresh();
  };

  window.ColorFade = ColorFade;
})();
