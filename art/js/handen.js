/**
 * Handen-component: "De schepping van Adam" in 3D, onder "Wat we doen"
 * --------------------------------------------------------------
 * - three.js en het model (models/handen.glb) laden pas als de sectie bijna
 *   in beeld is; de intro blijft dus snel.
 * - De handen worden geposeerd zoals op het fresco (zie js/creatie.js).
 * - Beweging: bij het scrollen naderen de wijsvingers elkaar (zonder te raken),
 *   de handen zweven licht en kantelen een fractie naar de muis.
 * - Zilverwit, glanzend materiaal (het .glb heeft zelf geen kleuren).
 * - Rendert alleen zolang de sectie zichtbaar is.
 * - Reduced motion: één stilstaand beeld in de eindpositie.
 *
 * Let op: modules en het .glb laden niet via file://. Open de site via een
 * server, bijv.  npx serve .
 */
import { poseerCreatie } from './creatie.js';

var MODEL = 'models/handen.glb';

var MATERIAAL = {
  color: 0xf1f1ef,
  metalness: 0.85,
  roughness: 0.22,
  clearcoat: 1,
  clearcoatRoughness: 0.15
};

var BEWEGING = {
  uitElkaar: 0.35,    // extra afstand per hand aan het begin (model-eenheden)
  naderBegin: 0.15,   // scroll-voortgang waarop het naderen begint (0–1)
  naderEind: 0.55,    // ... en eindigt (handen op hun plek)
  muisKantel: 0.08,   // max kanteling (rad) richting de muis
  zweef: 0.012,       // zweef-amplitude
  volg: 0.07          // hoe snel alles de doelwaarde volgt (0–1)
};

// Breedte van de compositie t.o.v. het scherm. > 1 = de armen beginnen net
// buiten beeld (ook bij een lichte muiskanteling blijft het armeinde verborgen).
var BEELDVULLING = 1.16;

var sectie = document.querySelector('.handen');
var canvas = sectie && sectie.querySelector('.handen__canvas');
var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (sectie) {
  // Pas laden als de sectie binnen ±1 scherm afstand komt
  var lader = new IntersectionObserver(function (items) {
    if (!items[0].isIntersecting) return;
    lader.disconnect();
    start().catch(function (err) {
      console.warn('[handen] 3D kon niet laden. Open de site via een server (npx serve).', err);
    });
  }, { rootMargin: '100% 0px' });
  lader.observe(sectie);
}

async function start() {
  var THREE = await import('three');
  var { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  var { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  // Decoder voor meshopt-gecomprimeerde modellen (werkt ook met ongecomprimeerde)
  var { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');

  // --- Renderer, scène, camera -------------------------------------------
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  var scene = new THREE.Scene();
  var pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // Licht van boven (zoals op het fresco) + zacht tegenlicht voor de randen
  var key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(1, 6, 3);
  scene.add(key);
  var rand = new THREE.DirectionalLight(0xffffff, 1.2);
  rand.position.set(0, -2, -5);
  scene.add(rand);

  var camera = new THREE.PerspectiveCamera(24, 1, 0.01, 100);

  // --- Model + pose -----------------------------------------------------------
  var gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL);
  var model = gltf.scene;

  var mat = new THREE.MeshPhysicalMaterial(Object.assign({ side: THREE.DoubleSide }, MATERIAAL));
  model.traverse(function (o) { if (o.isMesh) o.material = mat; });

  scene.add(model);
  var handen = poseerCreatie(THREE, model);
  var basis = {
    god: handen.god.position.clone(),
    adam: handen.adam.position.clone()
  };

  // Maat van de compositie (precies, inclusief bone-houding)
  model.updateMatrixWorld(true);
  var box = new THREE.Box3().setFromObject(model, true);
  var maat = box.getSize(new THREE.Vector3());
  var midden = box.getCenter(new THREE.Vector3());
  model.position.sub(midden);   // compositie in het midden van de scène

  // Draaipunt in het midden, voor de muiskanteling
  var pivot = new THREE.Group();
  scene.add(pivot);
  pivot.add(model);

  // --- Formaat: camera zo ver dat de handen BEELDVULLING van de breedte vullen
  function pasFormaatAan() {
    var w = sectie.clientWidth;
    var h = sectie.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    var tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var afstandB = (maat.x / 2) / (tan * camera.aspect * BEELDVULLING);
    var afstandH = (maat.y / 2) / (tan * 0.6);   // nooit hoger dan 60% van het scherm
    camera.position.set(0, 0, Math.max(afstandB, afstandH) + maat.z / 2);
    camera.updateProjectionMatrix();
    if (reduceMotion) render();
  }
  new ResizeObserver(pasFormaatAan).observe(sectie);
  pasFormaatAan();

  function render() { renderer.render(scene, camera); }

  sectie.classList.add('is-geladen');

  if (reduceMotion) {
    render();
    return;
  }

  // --- Interactie -------------------------------------------------------------
  var muis = { x: 0, y: 0 };
  window.addEventListener('pointermove', function (e) {
    muis.x = (e.clientX / window.innerWidth) * 2 - 1;
    muis.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  // Scroll-voortgang van de sectie door het scherm (0 = komt onder binnen, 1 = boven weg).
  // getBoundingClientRect volgt ook de transform van ScrollSmoother.
  function scrollVoortgang() {
    var r = sectie.getBoundingClientRect();
    var p = (window.innerHeight - r.top) / (window.innerHeight + r.height);
    return Math.min(1, Math.max(0, p));
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  // --- Loop (alleen als zichtbaar) -------------------------------------------
  var klok = new THREE.Clock();
  var loopt = false;
  var afstand = BEWEGING.uitElkaar;

  function frame() {
    if (!loopt) return;
    var t = klok.getElapsedTime();

    // Naderen: van uitElkaar → 0 tussen naderBegin en naderEind
    var p = (scrollVoortgang() - BEWEGING.naderBegin) / (BEWEGING.naderEind - BEWEGING.naderBegin);
    var doelAfstand = BEWEGING.uitElkaar * (1 - easeOut(Math.min(1, Math.max(0, p))));
    afstand += (doelAfstand - afstand) * BEWEGING.volg;

    // Elk een eigen, iets verschoven zweefbeweging (God en Adam ademen niet synchroon)
    handen.god.position.set(
      basis.god.x + afstand,
      basis.god.y + Math.sin(t * 0.9) * BEWEGING.zweef,
      basis.god.z
    );
    handen.adam.position.set(
      basis.adam.x - afstand,
      basis.adam.y + Math.sin(t * 0.7 + 1.3) * BEWEGING.zweef,
      basis.adam.z
    );

    pivot.rotation.y += (muis.x * BEWEGING.muisKantel - pivot.rotation.y) * BEWEGING.volg;
    pivot.rotation.x += (muis.y * BEWEGING.muisKantel * 0.5 - pivot.rotation.x) * BEWEGING.volg;

    render();
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(function (items) {
    var zichtbaar = items[0].isIntersecting;
    if (zichtbaar && !loopt) { loopt = true; requestAnimationFrame(frame); }
    if (!zichtbaar) loopt = false;
  }).observe(sectie);
}
