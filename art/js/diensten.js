/**
 * Diensten-component: "Wat we doen" met horizontale scroll
 * --------------------------------------------------------------
 * start()          → sectie pint vast; verticaal scrollen schuift de kaarten
 *                    horizontaal. Spooktekst beweegt trager mee (parallax),
 *                    volgende kaart staat gedimd, snapt per kaart.
 * startStatisch()  → reduced motion / geen GSAP: swipe-strip met snap (CSS).
 *
 * In beide modi: tabs onderin springen naar een kaart en de actieve tab
 * krijgt .is-actief.
 */
(function () {
  'use strict';

  var GEDIMD = 0.25;        // opacity van kaarten die nog niet aan de beurt zijn
  var GHOST_SNELHEID = [0.35, -0.2];   // parallax per spookregel (negatief = andere kant op)

  function Diensten(root) {
    this.root = root;
    this.pin = root.querySelector('.diensten__pin');
    this.venster = root.querySelector('.diensten__venster');
    this.track = root.querySelector('.diensten__track');
    this.kaarten = Array.prototype.slice.call(root.querySelectorAll('.dienst'));
    this.tabs = Array.prototype.slice.call(root.querySelectorAll('.diensten__tab'));
    this.ghosts = Array.prototype.slice.call(root.querySelectorAll('.ghost'));
    this.voortgang = root.querySelector('.diensten__voortgang span');
    this.actief = -1;
  }

  /** Markeer tab i als actief. */
  Diensten.prototype.zetActief = function (i) {
    if (i === this.actief) return;
    this.actief = i;
    this.tabs.forEach(function (tab, j) {
      tab.classList.toggle('is-actief', j === i);
      if (j === i) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    });
  };

  /** Tabs: klik → ga naar kaart i (de modus bepaalt hoe). */
  Diensten.prototype.bindTabs = function (gaNaar) {
    this.tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();   // niet ook door de ankerlink-handler van smooth-scroll
        gaNaar(i);
      });
    });
  };

  // ---------------------------------------------------------------------------
  // Horizontale scroll (GSAP)
  // ---------------------------------------------------------------------------
  Diensten.prototype.start = function () {
    var self = this;
    var kaarten = this.kaarten;
    var n = kaarten.length;
    var eerste = kaarten[0];
    var laatste = kaarten[n - 1];

    gsap.registerPlugin(ScrollTrigger);
    this.root.classList.add('is-horizontaal');

    // Zo ver moet de track naar links tot de laatste kaart op de marge staat
    function afstand() {
      return laatste.offsetLeft - eerste.offsetLeft;
    }

    var scroll = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: this.pin,
        start: 'top top',
        end: function () { return '+=' + afstand(); },  // 1px scroll = 1px horizontaal
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
        snap: {
          snapTo: 1 / (n - 1),                           // altijd netjes op één kaart
          duration: { min: 0.25, max: 0.7 },
          delay: 0.08,
          ease: 'power2.inOut'
        },
        onUpdate: function (st) {
          self.zetActief(Math.round(st.progress * (n - 1)));
        }
      }
    })
      .to(this.track, { x: function () { return -afstand(); } }, 0)
      .to(this.voortgang, { scaleX: 1 }, 0);

    // Spooktekst: trager (of tegengesteld) mee voor diepte
    this.ghosts.forEach(function (ghost, i) {
      var v = GHOST_SNELHEID[i] || 0.3;
      scroll.fromTo(ghost,
        { x: function () { return v < 0 ? afstand() * v : 0; } },
        { x: function () { return v < 0 ? 0 : -afstand() * v; } },
        0);
    });

    // Volgende kaart gedimd; licht op terwijl hij naar de marge schuift
    kaarten.slice(1).forEach(function (kaart) {
      gsap.fromTo(kaart, { opacity: GEDIMD }, {
        opacity: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: kaart,
          containerAnimation: scroll,
          start: 'left 75%',
          end: 'left 25%',
          scrub: true
        }
      });
    });

    // Tabs: scroll naar het punt waar kaart i op zijn plek staat
    this.bindTabs(function (i) {
      var st = scroll.scrollTrigger;
      var y = st.start + (st.end - st.start) * (i / (n - 1));
      var smoother = window.ScrollSmoother && ScrollSmoother.get();
      if (smoother) smoother.scrollTo(y, true);
      else window.scrollTo({ top: y, behavior: 'smooth' });
    });

    this.zetActief(0);
    ScrollTrigger.refresh();
  };

  // ---------------------------------------------------------------------------
  // Statisch: swipe-strip
  // ---------------------------------------------------------------------------
  Diensten.prototype.startStatisch = function () {
    var self = this;
    var venster = this.venster;
    var kaarten = this.kaarten;

    function marge() { return kaarten[0].offsetLeft; }

    this.bindTabs(function (i) {
      venster.scrollTo({ left: kaarten[i].offsetLeft - marge(), behavior: 'auto' });
    });

    venster.addEventListener('scroll', function () {
      var stap = kaarten[1].offsetLeft - kaarten[0].offsetLeft;
      self.zetActief(Math.round(venster.scrollLeft / stap));
    }, { passive: true });

    this.zetActief(0);
  };

  window.Diensten = Diensten;
})();
