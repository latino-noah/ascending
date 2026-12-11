/**
 * Galerij-component: gebogen 3D-carrousel voor "Work" (three.js)
 * --------------------------------------------------------------
 * - Projectkaarten staan op de binnenkant van een cilinder: de actieve kaart
 *   recht voor je, de buren buigen naar je toe.
 * - Horizontale scroll: de sectie pint vast en verticaal scrollen draait de
 *   cilinder (ScrollTrigger, met snap op elke kaart).
 * - Data komt uit de bestaande lijst (.project__link): titel, soort, href, data-beeld.
 * - Klik op een zijkaart = daarheen scrollen; klik op de middelste = open project.
 *   Pijltjestoetsen werken ook (scrollen de pagina naar de kaart).
 * - Tijdens het bewegen een lichte RGB-verschuiving.
 * - Reduced motion / geen WebGL / geen GSAP / fout: de lijst blijft gewoon staan.
 *
 * Werkt alleen via een server (npx serve), niet via file://.
 */

var KAART = { b: 1.6, h: 1.0, gat: 0.22, hoek: 0.035 };   // maat (16:10), ruimte, hoekafronding
var STRAAL = 3.2;            // straal van de cilinder
var CAMERA_Z = 0.8;          // camera iets achter het midden → zijkaarten komen naar je toe
var VULLING = { breed: 0.42, smal: 0.78 };   // deel van de breedte voor de middelste kaart
var VOLG = 0.1;              // hoe snel de draaiing de scroll volgt (0–1)
var RGB = 0.6;               // sterkte RGB-verschuiving bij beweging
var SCROLL_PER_KAART = 0.7;  // scrollafstand per kaart, in schermhoogtes

var sectie = document.querySelector('.werk');
var houder = sectie && sectie.querySelector('.galerij');
var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
var aantal = sectie ? sectie.querySelectorAll('.project__link').length : 0;

// Gedeeld tussen de scroll-pin en de 3D-scène: voortgang 0–1
var scroll = { voortgang: 0, trigger: null };

function heeftWebGL() {
  try {
    var c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

if (houder && aantal > 1 && !reduceMotion && window.gsap && window.ScrollTrigger && heeftWebGL()) {
  // Meteen de galerij-opmaak + pin, zodat de paginahoogte vanaf het begin klopt
  sectie.classList.add('is-galerij');
  gsap.registerPlugin(ScrollTrigger);

  scroll.trigger = ScrollTrigger.create({
    trigger: sectie,
    start: 'top top',
    end: function () { return '+=' + (aantal - 1) * window.innerHeight * SCROLL_PER_KAART; },
    pin: true,
    scrub: true,
    invalidateOnRefresh: true,
    refreshPriority: -1,          // na de "Wat we doen"-pin erboven meten
    snap: {
      snapTo: 1 / (aantal - 1),   // altijd netjes op één kaart
      duration: { min: 0.25, max: 0.6 },
      delay: 0.08,
      ease: 'power2.inOut'
    },
    onUpdate: function (st) { scroll.voortgang = st.progress; }
  });
  ScrollTrigger.refresh();

  // 3D pas laden als de sectie bijna in beeld is
  var lader = new IntersectionObserver(function (items) {
    if (!items[0].isIntersecting) return;
    lader.disconnect();
    start().catch(function (err) {
      // Terug naar de lijst
      scroll.trigger.kill(true);
      sectie.classList.remove('is-galerij');
      ScrollTrigger.refresh();
      console.warn('[galerij] 3D kon niet laden; lijst blijft staan.', err);
    });
  }, { rootMargin: '100% 0px' });
  lader.observe(sectie);
}

/** Scroll de pagina naar het punt waar kaart i voor staat. */
function scrollNaarKaart(i) {
  var st = scroll.trigger;
  if (!st) return;
  i = Math.max(0, Math.min(aantal - 1, i));
  var y = st.start + (st.end - st.start) * (i / (aantal - 1));
  var smoother = window.ScrollSmoother && ScrollSmoother.get();
  if (smoother) smoother.scrollTo(y, true);
  else window.scrollTo({ top: y, behavior: 'smooth' });
}

var VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

var FRAGMENT = /* glsl */`
  uniform sampler2D uTex;
  uniform float uHeeftTex;
  uniform vec2  uCover;
  uniform float uVerschuif;
  uniform float uHoek;
  uniform float uVerhouding;
  uniform float uFocus;
  varying vec2 vUv;

  // Afgeronde hoeken (signed distance van een afgeronde rechthoek)
  float hoeken(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(uVerhouding, 1.0);
    vec2 b = vec2(uVerhouding, 1.0) * 0.5 - uHoek;
    vec2 q = abs(p) - b;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uHoek;
    return 1.0 - smoothstep(0.0, 0.004, d);
  }

  void main() {
    vec2 uv = (vUv - 0.5) * uCover + 0.5;          // object-fit: cover
    vec3 kleur = vec3(0.02);
    if (uHeeftTex > 0.5) {
      vec2 s = vec2(uVerschuif, 0.0);
      kleur = vec3(
        texture2D(uTex, uv + s).r,
        texture2D(uTex, uv).g,
        texture2D(uTex, uv - s).b
      );
    }
    kleur *= mix(0.7, 1.0, uFocus);                // zijkaarten iets gedimd
    gl_FragColor = vec4(kleur, hoeken(vUv));
    #include <colorspace_fragment>
  }
`;

async function start() {
  var THREE = await import('three');

  var links = Array.prototype.slice.call(sectie.querySelectorAll('.project__link'));
  var items = links.map(function (a) {
    return {
      titel: a.querySelector('.project__titel').textContent.trim(),
      soort: a.querySelector('.project__soort').textContent.trim(),
      href: a.href,
      beeld: a.dataset.beeld
    };
  });
  var n = items.length;
  if (!n) return;

  var buhne = houder.querySelector('.galerij__buhne');
  var canvas = houder.querySelector('.galerij__canvas');
  var info = {
    link: houder.querySelector('.galerij__link'),
    titel: houder.querySelector('.galerij__titel'),
    soort: houder.querySelector('.galerij__soort'),
    teller: houder.querySelector('.galerij__teller'),
    blok: houder.querySelector('.galerij__info')
  };

  // --- Renderer, scène, camera -------------------------------------------
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(25, 1, 0.1, 50);
  camera.position.set(0, 0, CAMERA_Z);

  var ring = new THREE.Group();
  scene.add(ring);

  var STAP = (KAART.b + KAART.gat) / STRAAL;   // hoek tussen twee kaarten
  var loader = new THREE.TextureLoader();

  // --- Kaarten: vlakken die op de cilinder gebogen worden ------------------
  var kaarten = items.map(function (item, i) {
    var geo = new THREE.PlaneGeometry(KAART.b, KAART.h, 48, 1);
    var pos = geo.attributes.position;
    for (var v = 0; v < pos.count; v++) {
      var a = i * STAP + pos.getX(v) / STRAAL;
      pos.setXYZ(v, STRAAL * Math.sin(a), pos.getY(v), -STRAAL * Math.cos(a));
    }
    geo.computeBoundingSphere();

    var mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTex: { value: null },
        uHeeftTex: { value: 0 },
        uCover: { value: new THREE.Vector2(1, 1) },
        uVerschuif: { value: 0 },
        uHoek: { value: KAART.hoek },
        uVerhouding: { value: KAART.b / KAART.h },
        uFocus: { value: 1 }
      }
    });

    if (item.beeld) {
      loader.load(item.beeld, function (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        var beeldV = tex.image.width / tex.image.height;
        var kaartV = KAART.b / KAART.h;
        mat.uniforms.uCover.value.set(
          beeldV > kaartV ? kaartV / beeldV : 1,
          beeldV > kaartV ? 1 : beeldV / kaartV
        );
        mat.uniforms.uTex.value = tex;
        mat.uniforms.uHeeftTex.value = 1;
      });
    }

    var mesh = new THREE.Mesh(geo, mat);
    mesh.userData.index = i;
    ring.add(mesh);
    return mesh;
  });

  // --- Formaat: middelste kaart vult VULLING van de breedte ----------------
  function pasFormaatAan() {
    var w = buhne.clientWidth;
    var h = buhne.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    var afstand = STRAAL + CAMERA_Z;
    var vulling = camera.aspect > 1 ? VULLING.breed : VULLING.smal;
    var tanB = KAART.b / (vulling * 2 * afstand * camera.aspect);
    var tanH = KAART.h / (0.7 * 2 * afstand);          // nooit hoger dan 70%
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(tanB, tanH)));
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(pasFormaatAan).observe(buhne);
  pasFormaatAan();

  // --- Staat: volgt de scroll-voortgang --------------------------------------
  var max = (n - 1) * STAP;
  var huidig = scroll.voortgang * max, vorige = huidig;
  var actief = -1;

  function klem(x) { return Math.min(max, Math.max(0, x)); }

  function toonInfo(i) {
    var item = items[i];
    info.titel.textContent = item.titel;
    info.soort.textContent = item.soort;
    info.teller.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
    info.link.href = item.href;
    info.blok.animate(
      [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
      { duration: 400, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
  }

  // --- Klik: zijkaart = daarheen scrollen, middelste = open project ----------
  var raycaster = new THREE.Raycaster();
  var muis = new THREE.Vector2();

  buhne.addEventListener('click', function (e) {
    var r = canvas.getBoundingClientRect();
    muis.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(muis, camera);
    var raak = raycaster.intersectObjects(kaarten)[0];
    if (!raak) return;
    var i = raak.object.userData.index;
    if (i === actief) window.open(items[i].href, '_blank', 'noopener');
    else scrollNaarKaart(i);
  });

  // Handje alleen boven een kaart
  buhne.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var r = canvas.getBoundingClientRect();
    muis.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(muis, camera);
    buhne.style.cursor = raycaster.intersectObjects(kaarten).length ? 'pointer' : '';
  });

  // --- Toetsenbord -------------------------------------------------------------
  buhne.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { scrollNaarKaart(actief + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { scrollNaarKaart(actief - 1); e.preventDefault(); }
    if (e.key === 'Enter') window.open(items[actief].href, '_blank', 'noopener');
  });

  // --- Loop (alleen als zichtbaar) -------------------------------------------
  var loopt = false;

  function frame() {
    if (!loopt) return;
    huidig += (scroll.voortgang * max - huidig) * VOLG;
    var snelheid = huidig - vorige;
    vorige = huidig;
    ring.rotation.y = huidig;

    var verschuif = Math.max(-0.02, Math.min(0.02, snelheid * RGB));
    kaarten.forEach(function (k, i) {
      var afstand = Math.abs(i * STAP - huidig) / STAP;   // 0 = midden, 1 = buur
      k.material.uniforms.uFocus.value = 1 - Math.min(1, afstand);
      k.material.uniforms.uVerschuif.value = verschuif;
    });

    var nu = Math.round(klem(huidig) / STAP);
    if (nu !== actief) { actief = nu; toonInfo(nu); }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(function (items) {
    var zichtbaar = items[0].isIntersecting;
    if (zichtbaar && !loopt) { loopt = true; requestAnimationFrame(frame); }
    if (!zichtbaar) loopt = false;
  }).observe(buhne);
}
