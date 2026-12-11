/**
 * Poseert de twee handen uit handen.glb als in "De schepping van Adam"
 * --------------------------------------------------------------
 * Het model bevat twee identieke RECHTERhanden met elk een eigen armature.
 *  - God (rechts in beeld): rechterhand, wijst naar links, wijsvinger gestrekt.
 *  - Adam (links in beeld): gespiegelde hand (= linkerhand), wijst naar rechts,
 *    iets omlaag, vingers slap met een licht hangende wijsvinger.
 * Vingertoppen komen vlak bij elkaar, zonder te raken.
 *
 * Werkwijze per hand: vingers buigen via de bones → huidige richting
 * (pols → wijsvingertop) en handpalm meten → rotatie berekenen die dat op de
 * doelrichting zet → verschuiven zodat de top op zijn plek staat.
 */

// Botten in het rig (zie Blender): per vinger de keten van basis naar top
var VINGERS = {
  wijs:  ['Bone.012', 'Bone', 'Bone.001', 'Bone.002'],
  midden:['Bone.013', 'Bone.003', 'Bone.004', 'Bone.005'],
  ring:  ['Bone.014', 'Bone.006', 'Bone.007', 'Bone.008'],
  pink:  ['Bone.015', 'Bone.009', 'Bone.010', 'Bone.011'],
  duim:  ['Bone.021', 'Bone.017', 'Bone.018', 'Bone.019']
};
var POLS = 'Bone.016';        // hand (draait in de pols)
var ONDERARM = 'Bone.020';    // onderarm

// Buiging per vingerkootje (rad). Negatief = richting handpalm.
export var POSE = {
  god:  { wijs: 0.02, midden: 0.30, ring: 0.42, pink: 0.50, duim: 0, pols: 0.12 },
  adam: { wijs: 0.20, midden: 0.36, ring: 0.46, pink: 0.52, duim: 0, pols: 0.55 }
};

// richting = richting van de ONDERARM (elleboog → pols); de hand hangt daarna
// door de polsbuiging (POSE.pols) vanzelf iets omlaag.
export var OPSTELLING = {
  gat: 0.16,                                 // ruimte tussen de vingertoppen (model-eenheden)
  god:  { richting: [-1, -0.1, 0], handpalm: [0, -1, -0.25], top: [0, 0.03, 0] },
  adam: { richting: [1, 0.32, 0],  handpalm: [0, -1, -0.25], top: [0, -0.03, 0] }
};

// GLTFLoader haalt '.' e.d. uit namen ("Bone.002" → "Bone002") en maakt dubbele
// namen uniek met "_1", "_2" (beide handen hebben dezelfde botnamen); vergelijk genormaliseerd
function norm(naam) {
  return String(naam).replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '').replace(/_\d+$/, '');
}

function bot(root, naam) {
  var doel = norm(naam);
  var gevonden = null;
  root.traverse(function (o) { if (!gevonden && o.isBone && norm(o.name) === doel) gevonden = o; });
  if (!gevonden) throw new Error('[creatie] bot niet gevonden: ' + naam);
  return gevonden;
}

function wereldPos(THREE, obj) {
  return obj.getWorldPosition(new THREE.Vector3());
}

/** Wijsvingertop ≈ laatste kootje + 80% van zijn lengte verder. */
function wijsTop(THREE, root) {
  var a = wereldPos(THREE, bot(root, VINGERS.wijs[2]));
  var b = wereldPos(THREE, bot(root, VINGERS.wijs[3]));
  return b.clone().add(b.clone().sub(a).multiplyScalar(0.8));
}

function buigVingers(root, pose) {
  bot(root, POLS).rotation.x -= pose.pols || 0;   // pols: hand richting handpalm
  Object.keys(VINGERS).forEach(function (vinger) {
    var hoek = pose[vinger] || 0;
    VINGERS[vinger].forEach(function (naam, i) {
      var b = bot(root, naam);
      // eerste kootje iets minder, de rest gelijk (natuurlijker)
      if (b) b.rotation.x -= hoek * (i === 0 ? 0.6 : 1);
    });
  });
}

/** Rechtshandige basis uit richting d en zijvector s: [d, s', d×s'] */
function basis(THREE, d, s) {
  d = d.clone().normalize();
  s = s.clone().sub(d.clone().multiplyScalar(s.dot(d))).normalize();
  var n = new THREE.Vector3().crossVectors(d, s);
  return new THREE.Matrix4().makeBasis(d, s, n);
}

function richt(THREE, root, doel, gespiegeld) {
  root.parent.updateMatrixWorld(true);

  // Huidig: richting onderarm → pols, zijvector pink → wijsvinger
  var pols = wereldPos(THREE, bot(root, POLS));
  var d = pols.clone().sub(wereldPos(THREE, bot(root, ONDERARM)));
  var s = wereldPos(THREE, bot(root, VINGERS.wijs[0])).sub(wereldPos(THREE, bot(root, VINGERS.pink[0])));
  var nu = basis(THREE, d, s);

  // Doel: n = d × s wijst bij een rechterhand van de handpalm af, bij een
  // (gespiegelde) linkerhand naar de handpalm toe.
  var dT = new THREE.Vector3().fromArray(doel.richting).normalize();
  var palm = new THREE.Vector3().fromArray(doel.handpalm).normalize();
  var nT = gespiegeld ? palm : palm.clone().negate();
  var sT = new THREE.Vector3().crossVectors(nT, dT);   // zodat dT × sT = nT
  var straks = basis(THREE, dT, sT);

  // R = straks · nu⁻¹ (orthonormaal → transpose)
  var R = straks.clone().multiply(nu.clone().transpose());
  var q = new THREE.Quaternion().setFromRotationMatrix(R);

  root.quaternion.premultiply(q);
  root.position.applyQuaternion(q);
  root.updateMatrixWorld(true);
}

function verschuifTop(THREE, root, doelTop) {
  var top = wijsTop(THREE, root);
  root.position.add(new THREE.Vector3().fromArray(doelTop).sub(top));
  root.updateMatrixWorld(true);
}

/** Bovenste voorouder van obj direct onder model. */
function topVan(obj, model) {
  while (obj.parent && obj.parent !== model) obj = obj.parent;
  return obj;
}

/**
 * Eén groep per hand met daarin de mesh én zijn skelet, zodat we elke hand
 * als geheel kunnen draaien/spiegelen. Werkt ook als de hiërarchie bij het
 * comprimeren is geplet (gltf-transform haalt lege ouder-nodes weg).
 */
function handGroepen(THREE, model) {
  model.updateMatrixWorld(true);
  var meshes = [];
  model.traverse(function (o) { if (o.isSkinnedMesh) meshes.push(o); });

  return meshes.map(function (mesh) {
    var delen = [topVan(mesh, model), topVan(mesh.skeleton.bones[0], model)];
    var groep = new THREE.Group();
    groep.name = 'hand-' + mesh.name;
    model.add(groep);
    delen.forEach(function (deel) {
      if (deel.parent !== groep) groep.attach(deel);   // behoudt wereldpositie
    });
    return groep;
  });
}

/**
 * @returns {{god: THREE.Object3D, adam: THREE.Object3D}} de twee handgroepen
 */
export function poseerCreatie(THREE, model) {
  var groepen = handGroepen(THREE, model);
  var god = groepen[0];
  var adam = groepen[1];

  // Adam = linkerhand: spiegel in lokale x
  adam.scale.x *= -1;

  buigVingers(god, POSE.god);
  buigVingers(adam, POSE.adam);

  richt(THREE, god, OPSTELLING.god, false);
  richt(THREE, adam, OPSTELLING.adam, true);

  var g = OPSTELLING.gat / 2;
  verschuifTop(THREE, god,  [ g + OPSTELLING.god.top[0],  OPSTELLING.god.top[1],  OPSTELLING.god.top[2]]);
  verschuifTop(THREE, adam, [-g + OPSTELLING.adam.top[0], OPSTELLING.adam.top[1], OPSTELLING.adam.top[2]]);

  return { god: god, adam: adam };
}
