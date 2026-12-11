/**
 * Preloader-component: toverstaf-intro
 * --------------------------------------------------------------
 * 1. Een stip valt en stuitert (valtijden ∝ √hoogte) met een gloed per tik
 * 2. De streep van de laatste I valt op de stip → "!"
 * 3. De I zwiept als toverstaf; de letters van PORTFOLIO vliegen uit de punt
 * 4. Stip verdwijnt in de I, subtitel komt binnen
 *
 * play() resolvet pas als de animatie klaar is ÉN de hero-foto geladen is.
 * Daarna speelt intro.js de master-timeline af: addTo() fadet de loader
 * daar uit, waarna de foto binnenkomt en inzoomt.
 */
(function () {
  'use strict';

  var TEXT = 'PORTFOLIO';
  var WAND = TEXT.lastIndexOf('I');

  // Easings
  var FALL = 'cubic-bezier(.55, 0, 1, .45)';     // zwaartekracht: versnellen
  var RISE = 'cubic-bezier(0, .55, .45, 1)';     // omhoog: afremmen
  var SMOOTH = 'cubic-bezier(.22, 1, .36, 1)';   // expo-out
  var SWING = 'cubic-bezier(.45, 0, .2, 1)';

  var HOLD_NA = 500; // ms dat het woord blijft staan voor de loader wegfadet

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /** Resolvet zodra de <img> geladen en gedecodeerd is (of faalt / timeout). */
  function waitForImage(img, timeoutMs) {
    var loaded = img.decode ? img.decode() : new Promise(function (resolve) {
      if (img.complete) return resolve();
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    });
    var timeout = wait(timeoutMs);
    // Een fout of timeout mag de intro nooit blokkeren
    return Promise.race([loaded.catch(function () {}), timeout]);
  }

  function Preloader(root, img) {
    this.root = root;
    this.woord = root.querySelector('.preloader__woord');
    this.lockup = root.querySelector('.preloader__lockup');
    this.sub = root.querySelector('.preloader__sub');
    this.stip = root.querySelector('.preloader__stip');
    this.glow = root.querySelector('.preloader__glow');
    this.ready = waitForImage(img, 8000);
    this.stopped = false;
  }

  Preloader.prototype.build = function () {
    var woord = this.woord;
    woord.textContent = '';
    TEXT.split('').forEach(function (c, i) {
      var s = document.createElement('span');
      s.className = 'preloader__letter';
      s.textContent = c;
      if (i === WAND) {
        var b = document.createElement('span');
        b.className = 'preloader__basis';
        s.appendChild(b);
      }
      woord.appendChild(s);
    });
    return Array.prototype.slice.call(woord.children);
  };

  Preloader.prototype.flash = function (strength, dur) {
    var glow = this.glow;
    glow.animate([
      { opacity: Math.max(+getComputedStyle(glow).opacity, .15), transform: 'translate(-50%,-50%) scale(.85)' },
      { opacity: Math.min(1, .55 + .45 * strength), transform: 'translate(-50%,-50%) scale(' + (1 + .15 * strength) + ')', offset: .12 },
      { opacity: .18, transform: 'translate(-50%,-50%) scale(1)' }
    ], { duration: dur, easing: 'ease-out', fill: 'forwards' });
  };

  /** Stuiterende stip: keyframes op basis van echte valtijden (t ∝ √h) */
  function bounceKeyframes(drop) {
    var heights = [drop, drop * .3, drop * .1, drop * .03];
    var unit = 720 / Math.sqrt(drop);  // ms per √px
    var frames = [];
    var contacts = [];
    var t = 0;

    frames.push({ t: 0, y: -drop, sx: .85, sy: 1.2, easing: FALL });
    heights.forEach(function (h, i) {
      t += Math.sqrt(h) * unit;
      var squash = Math.max(.08, .5 - i * .14);
      contacts.push({ t: t, strength: 1 - i * .28 });
      frames.push({ t: t, y: 0, sx: 1 + squash, sy: 1 - squash * .9, easing: 'ease-out' });
      t += 60;
      frames.push({ t: t, y: 0, sx: 1, sy: 1, easing: RISE });
      var next = heights[i + 1];
      if (next) {
        t += Math.sqrt(next) * unit;
        frames.push({ t: t, y: -next, sx: .95, sy: 1.06, easing: FALL });
      }
    });
    t += 120;
    frames.push({ t: t, y: 0, sx: 1, sy: 1 });

    var total = t;
    return {
      total: total,
      contacts: contacts,
      keyframes: frames.map(function (f) {
        return {
          transform: 'translate3d(0, ' + f.y + 'px, 0) scale(' + f.sx + ', ' + f.sy + ')',
          offset: f.t / total,
          easing: f.easing || 'linear'
        };
      })
    };
  }

  /** Speelt de toverstaf-animatie; resolvet als die klaar is én de foto er is. */
  Preloader.prototype.play = function () {
    var self = this;
    return this.animate()
      .catch(function () {
        // Mocht er iets misgaan: woord gewoon tonen, intro niet blokkeren
        self.root.querySelectorAll('.preloader__letter').forEach(function (el) { el.style.opacity = 1; });
      })
      .then(function () { return Promise.all([self.ready, wait(HOLD_NA)]); });
  };

  Preloader.prototype.animate = async function () {
    var self = this;
    var alive = function () { return !self.stopped; };
    var root = this.root, stip = this.stip, glow = this.glow, sub = this.sub;

    var els = this.build();
    var wand = els[WAND];

    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    if (!alive()) return;

    /* ---------- Metingen ---------- */
    var H = root.getBoundingClientRect();
    var fs = parseFloat(getComputedStyle(this.woord).fontSize);
    var wr = wand.getBoundingClientRect();
    var baseY = wand.querySelector('.preloader__basis').getBoundingClientRect().top - H.top;
    var cx = wr.left + wr.width / 2 - H.left;

    var dotSize = fs * .17;
    var gap = fs * .07;
    var dotCY = baseY + gap + dotSize / 2;

    stip.style.width = stip.style.height = dotSize + 'px';
    stip.style.left = cx - dotSize / 2 + 'px';
    stip.style.top = dotCY - dotSize / 2 + 'px';
    stip.style.transformOrigin = '50% 100%';

    glow.style.left = cx + 'px';
    glow.style.top = baseY - fs * .2 + 'px';

    var stemTop = wr.top - H.top + fs * .12;           // ongeveer de bovenkant van de I
    var stemLen = baseY - stemTop;
    wand.style.transformOrigin = '50% ' + (baseY - (wr.top - H.top)) + 'px'; // draaipunt = onderkant I

    /* ---------- 1. De stip valt en stuitert ---------- */
    var b = bounceKeyframes(dotCY + dotSize);
    stip.style.opacity = 1;
    var dotAnim = stip.animate(b.keyframes, { duration: b.total, fill: 'forwards' });
    b.contacts.forEach(function (c) {
      setTimeout(function () { if (alive()) self.flash(c.strength, 1000); }, c.t);
    });
    await dotAnim.finished;
    if (!alive()) return;
    await wait(250);

    /* ---------- 2. De streep valt op de stip -> "!" ---------- */
    wand.style.opacity = 1;
    var stemDrop = wr.bottom - H.top + 40;
    var stemFall = wand.animate([
      { transform: 'translate3d(0, ' + (-stemDrop) + 'px, 0) scale(.92, 1.12)', easing: FALL },
      { transform: 'translate3d(0, 0, 0) scale(1.12, .86)', offset: .62, easing: RISE },
      { transform: 'translate3d(0, ' + (-fs * .06) + 'px, 0) scale(.97, 1.04)', offset: .8, easing: FALL },
      { transform: 'translate3d(0, 0, 0) scale(1.02, .98)', offset: .92, easing: 'ease-out' },
      { transform: 'translate3d(0, 0, 0) scale(1, 1)' }
    ], { duration: 900 });

    setTimeout(function () {
      if (!alive()) return;
      self.flash(1.2, 1100);
      stip.animate([
        { transform: 'translate3d(0,0,0) scale(1, 1)' },
        { transform: 'translate3d(0,0,0) scale(1.35, .62)', offset: .25 },
        { transform: 'translate3d(0,0,0) scale(.94, 1.06)', offset: .6 },
        { transform: 'translate3d(0,0,0) scale(1, 1)' }
      ], { duration: 420, easing: 'ease-out', composite: 'replace' });
    }, 900 * .62);

    await stemFall.finished;
    if (!alive()) return;
    await wait(380);

    /* ---------- 3. Toverstaf-zwiep: letters vliegen uit de punt ---------- */
    var LEFT_ANGLE = -62, RIGHT_ANGLE = 42;
    var T_LEFT = 560, T_RIGHT = 520, T_SETTLE = 750;
    var T_TOTAL = T_LEFT + T_RIGHT + T_SETTLE;

    wand.animate([
      { transform: 'rotate(0deg)', easing: SWING },
      { transform: 'rotate(' + LEFT_ANGLE + 'deg)', offset: T_LEFT / T_TOTAL, easing: SWING },
      { transform: 'rotate(' + RIGHT_ANGLE + 'deg)', offset: (T_LEFT + T_RIGHT) / T_TOTAL, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: 'rotate(-9deg)', offset: .85, easing: 'ease-in-out' },
      { transform: 'rotate(3deg)', offset: .94, easing: 'ease-in-out' },
      { transform: 'rotate(0deg)' }
    ], { duration: T_TOTAL });

    function tip(angleDeg) {
      var a = angleDeg * Math.PI / 180;
      return { x: cx + stemLen * Math.sin(a), y: baseY - stemLen * Math.cos(a) };
    }

    var letters = els
      .map(function (el, i) { return { el: el, i: i }; })
      .filter(function (o) { return o.i !== WAND; })
      .map(function (o) {
        var r = o.el.getBoundingClientRect();
        var x = r.left + r.width / 2 - H.left;
        var y = r.top + r.height / 2 - H.top;
        return { el: o.el, x: x, y: y, dist: Math.abs(x - cx), dir: Math.sign(x - cx) };
      });

    var byDist = function (a, b) { return a.dist - b.dist; };
    var left = letters.filter(function (l) { return l.dir < 0; }).sort(byDist);
    var right = letters.filter(function (l) { return l.dir > 0; }).sort(byDist);

    // Wanneer wordt elke letter losgelaten (ms vanaf start zwiep) + bij welke hoek
    var schedule = [];
    left.forEach(function (l, n) {
      var p = left.length > 1 ? n / (left.length - 1) : 1;
      schedule.push(Object.assign({}, l, { at: 140 + p * (T_LEFT - 180), angle: LEFT_ANGLE * (.45 + .55 * p) }));
    });
    right.forEach(function (l, n) {
      var p = right.length > 1 ? n / (right.length - 1) : 1;
      schedule.push(Object.assign({}, l, { at: T_LEFT + 220 + p * 200, angle: RIGHT_ANGLE * (.6 + .4 * p) }));
    });

    var flights = schedule.map(function (l) {
      return new Promise(function (res) {
        setTimeout(function () {
          if (!alive()) return res();
          var t = tip(l.angle);
          var dx = t.x - l.x;
          var dy = t.y - l.y;
          var arc = fs * .55 + l.dist * .18;
          var spin = l.dir * -(160 + Math.random() * 80);
          var flipY = l.dir * -100;
          var flipX = 40 + Math.random() * 40;

          l.el.animate([
            { transform: 'perspective(900px) translate3d(' + dx + 'px, ' + dy + 'px, 0) rotate(' + spin + 'deg) rotateY(' + flipY + 'deg) rotateX(' + flipX + 'deg) scale(.25)', opacity: 0 },
            { opacity: 1, offset: .1 },
            { transform: 'perspective(900px) translate3d(' + dx * .38 + 'px, ' + (dy * .38 - arc) + 'px, 0) rotate(' + spin * .25 + 'deg) rotateY(' + flipY * .3 + 'deg) rotateX(' + flipX * .3 + 'deg) scale(1.06)', offset: .58 },
            { transform: 'perspective(900px) translate3d(0, 4px, 0) rotate(0deg) rotateY(0deg) rotateX(0deg) scale(1.02, .97)', offset: .86 },
            { transform: 'perspective(900px) translate3d(0, 0, 0) rotate(0deg) rotateY(0deg) rotateX(0deg) scale(1, 1)', opacity: 1 }
          ], {
            duration: 1050 + l.dist * .35,
            easing: 'cubic-bezier(.25, .8, .3, 1)',
            fill: 'both'
          }).finished.then(res, res);
        }, l.at);
      });
    });

    await Promise.all(flights);
    if (!alive()) return;

    /* ---------- 4. Stip verdwijnt in de I, subtitel ---------- */
    stip.getAnimations().forEach(function (a) { a.cancel(); });
    await stip.animate([
      { transform: 'translate3d(0,0,0) scale(1,1)', opacity: 1 },
      { transform: 'translate3d(0, ' + (-gap * .8) + 'px, 0) scale(.75, 1.1)', opacity: 1, offset: .45 },
      { transform: 'translate3d(0, ' + (-(gap + dotSize * .6)) + 'px, 0) scale(.2)', opacity: 0 }
    ], { duration: 520, easing: SMOOTH, fill: 'forwards' }).finished;
    if (!alive()) return;

    glow.animate([
      { opacity: getComputedStyle(glow).opacity },
      { opacity: .1 }
    ], { duration: 1200, easing: 'ease-out', fill: 'forwards' });

    await sub.animate([
      { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' }
    ], { duration: 900, easing: SMOOTH, fill: 'forwards' }).finished;
  };

  /**
   * Voegt het uitfaden van de loader toe aan de master-timeline (label 'count').
   * intro.js speelt de timeline pas af als play() klaar is.
   */
  Preloader.prototype.addTo = function (tl, T) {
    tl
      // (root faden, niet de kinderen: die hebben WAAPI-fills die inline styles overrulen)
      .to(this.lockup, { y: -16, scale: .96, duration: T.countOut, ease: 'power2.in' }, 'count')
      .to(this.root, { autoAlpha: 0, duration: T.countOut, ease: 'power2.in' }, 'count')
      .set(this.root, { display: 'none' });
  };

  /** Direct weg (reduced motion / resize tijdens de intro). */
  Preloader.prototype.hide = function () {
    this.stopped = true;
    this.root.style.display = 'none';
  };

  window.Preloader = Preloader;
})();
