import * as THREE from 'three';
import {
  createCarbonFiberTextures,
  createCorkPbrTextures,
  createFabricPbrTextures,
  createKopiahPbrTextures,
  createSculptedFaceTexture,
  createSkinPbrTextures,
} from './textures';
import { FishermanCharacter, ReelSpec, RodSpec } from './types';

export type AnglerPose =
  | 'idle'
  | 'walk'
  | 'charge'
  | 'cast'
  | 'wait'
  | 'hook'
  | 'fight'
  | 'celebrate'
  | 'fall';

export const ANGLER_FACING_YAW = Math.PI;

export interface AnglerModelHandle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  rodGroup: THREE.Group;
  reelHandlePivot: THREE.Group;
  rodTipWorld: THREE.Vector3;
  setRodVisual: (rod: RodSpec, reel: ReelSpec) => void;
  setFirstPersonVisibility: (isFirstPerson: boolean) => void;
  resetOrientation: (resetFlex?: boolean) => void;
  updateAnimation: (
    pose: AnglerPose,
    time: number,
    dt: number,
    bendAmount: number,
    bendSide: number,
    chargePower: number,
    reelAngularVelocity: number,
    walkSpeed: number,
    tipVibration?: number,
    tugLean?: number
  ) => void;
  getRodTipWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
}

const ROD_SEGMENTS = 12;

/** Builds an articulated 5-finger human hand (palm + thumb + 4 curled fingers). */
function createArticulatedHand(
  skinMat: THREE.Material,
  side: number,
  gripCurl = 0.72,
  scale = 1.0
): THREE.Group {
  const hand = new THREE.Group();

  // Slightly arched anatomical palm
  const palmGeo = new THREE.BoxGeometry(0.068, 0.082, 0.026, 2, 2, 2);
  const pos = palmGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Round edges slightly for organic palm feel
    const taper = y < -0.02 ? 0.88 : 1.0;
    const round = 1 - Math.min(0.28, (x * x) * 140 + (y * y) * 35);
    pos.setXYZ(i, x * taper, y, z * (0.85 + round * 0.28));
  }
  palmGeo.computeVertexNormals();
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(0, -0.036, 0);
  palm.castShadow = true;
  hand.add(palm);

  // Subtle knuckle ridge
  const knuckleRidge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.014, 0.048, 5, 10),
    skinMat
  );
  knuckleRidge.rotation.z = Math.PI / 2;
  knuckleRidge.position.set(0, -0.072, 0.002);
  hand.add(knuckleRidge);

  // 4 articulated fingers (index, middle, ring, pinky)
  const fingerSpecs = [
    { x: -side * 0.025, len1: 0.034, len2: 0.026, r: 0.0086, curl: gripCurl * 0.96 },
    { x: -side * 0.008, len1: 0.039, len2: 0.029, r: 0.009, curl: gripCurl * 1.04 },
    { x: side * 0.009, len1: 0.036, len2: 0.027, r: 0.0086, curl: gripCurl * 1.08 },
    { x: side * 0.025, len1: 0.029, len2: 0.022, r: 0.0074, curl: gripCurl * 1.12 },
  ];

  for (const f of fingerSpecs) {
    const fBase = new THREE.Group();
    fBase.position.set(f.x, -0.073, 0.003);
    fBase.rotation.x = -f.curl * 0.78;
    const seg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.r, f.len1 * 0.65, 4, 8),
      skinMat
    );
    seg1.position.y = -f.len1 * 0.45;
    seg1.castShadow = true;
    fBase.add(seg1);

    const fMid = new THREE.Group();
    fMid.position.set(0, -f.len1 * 0.85, 0);
    fMid.rotation.x = -f.curl * 0.92;
    const seg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.r * 0.86, f.len2 * 0.6, 4, 8),
      skinMat
    );
    seg2.position.y = -f.len2 * 0.42;
    fMid.add(seg2);

    fBase.add(fMid);
    hand.add(fBase);
  }

  // Opposable 2-segment thumb
  const thumbBase = new THREE.Group();
  thumbBase.position.set(-side * 0.034, -0.026, 0.012);
  thumbBase.rotation.set(-0.55 - gripCurl * 0.35, side * 0.25, side * 0.48);
  const tSeg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0102, 0.024, 4, 8), skinMat);
  tSeg1.position.y = -0.018;
  thumbBase.add(tSeg1);

  const thumbTip = new THREE.Group();
  thumbTip.position.set(0, -0.032, 0);
  thumbTip.rotation.x = -0.45 - gripCurl * 0.42;
  const tSeg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0086, 0.02, 4, 8), skinMat);
  tSeg2.position.y = -0.014;
  thumbTip.add(tSeg2);
  thumbBase.add(thumbTip);
  hand.add(thumbBase);

  hand.scale.setScalar(scale);
  return hand;
}

/** Builds a realistic contoured rubber fishing boot (no boxy shapes!). */
function createFishingBoot(bootMat: THREE.Material, soleMat: THREE.Material, w: number): THREE.Group {
  const boot = new THREE.Group();

  // Contoured boot shaft with slight calf flare & top collar
  const shaftPts = [
    new THREE.Vector2(0.056 * w, 0.0),
    new THREE.Vector2(0.06 * w, 0.045),
    new THREE.Vector2(0.063 * w, 0.095),
    new THREE.Vector2(0.067 * w, 0.135),
    new THREE.Vector2(0.061 * w, 0.145),
  ];
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(shaftPts, 16), bootMat);
  shaft.position.y = -0.885;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  boot.add(shaft);

  // Sculpted collar rim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.064 * w, 0.009, 8, 18), bootMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.745;
  boot.add(collar);

  // Rounded vamp / instep / toe box
  const vampGeo = new THREE.SphereGeometry(0.062 * w, 16, 12);
  vampGeo.scale(0.92, 0.68, 1.85);
  const vamp = new THREE.Mesh(vampGeo, bootMat);
  vamp.position.set(0, -0.875, 0.052);
  vamp.castShadow = true;
  vamp.receiveShadow = true;
  boot.add(vamp);

  // Thick lugged rubber sole & heel counter
  const soleGeo = new THREE.CapsuleGeometry(0.052 * w, 0.135, 6, 12);
  soleGeo.rotateX(Math.PI / 2);
  soleGeo.scale(1.06, 0.34, 1.04);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.position.set(0, -0.905, 0.056);
  sole.receiveShadow = true;
  boot.add(sole);

  const heelGeo = new THREE.CylinderGeometry(0.052 * w, 0.05 * w, 0.028, 14);
  const heel = new THREE.Mesh(heelGeo, soleMat);
  heel.position.set(0, -0.906, -0.012);
  boot.add(heel);

  // Subtle tongue & lace panel
  const laces = new THREE.Mesh(new THREE.BoxGeometry(0.044 * w, 0.065, 0.018), soleMat);
  laces.position.set(0, -0.815, 0.058);
  laces.rotation.x = -0.35;
  boot.add(laces);

  return boot;
}

export function createFishermanModel(
  character: FishermanCharacter,
  rod: RodSpec,
  reel: ReelSpec,
  anisotropy = 4
): AnglerModelHandle {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const bodyGroup = new THREE.Group();
  bodyGroup.rotation.order = 'YXZ';
  root.add(bodyGroup);

  const w = character.buildWidth;
  const d = character.buildDepth;

  // ---- PBR TEXTURE SETS ----
  const skinPbr = createSkinPbrTextures(character.skinHex, anisotropy);
  const shirtPbr = createFabricPbrTextures(character.shirtHex, anisotropy);
  const vestPbr = createFabricPbrTextures(character.vestHex, anisotropy);
  const vestPocketPbr = createFabricPbrTextures('#2c362e', anisotropy);
  const pantsPbr = createFabricPbrTextures(character.pantsHex, anisotropy);
  const corkPbr = createCorkPbrTextures(anisotropy);
  const carbonPbr = createCarbonFiberTextures(rod.color, anisotropy);

  const skinMat = new THREE.MeshPhysicalMaterial({
    map: skinPbr.map,
    normalMap: skinPbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: skinPbr.roughnessMap,
    roughness: 0.62,
    metalness: 0.01,
    sheen: 0.2,
    sheenColor: new THREE.Color('#c86f54'),
    sheenRoughness: 0.85,
  });

  const shirtMat = new THREE.MeshPhysicalMaterial({
    map: shirtPbr.map,
    normalMap: shirtPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: shirtPbr.roughnessMap,
    roughness: 0.9,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#e2dfd8'),
  });

  const vestMat = new THREE.MeshPhysicalMaterial({
    map: vestPbr.map,
    normalMap: vestPbr.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: vestPbr.roughnessMap,
    roughness: 0.86,
    metalness: 0.02,
    sheen: 0.42,
    sheenRoughness: 0.88,
    sheenColor: new THREE.Color('#8e9484'),
  });

  const vestPocketMat = new THREE.MeshPhysicalMaterial({
    map: vestPocketPbr.map,
    normalMap: vestPocketPbr.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.88,
    sheen: 0.35,
  });

  const pantsMat = new THREE.MeshPhysicalMaterial({
    map: pantsPbr.map,
    normalMap: pantsPbr.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: pantsPbr.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.9,
  });

  const bootMat = new THREE.MeshPhysicalMaterial({
    color: character.bootsHex,
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.16,
    clearcoatRoughness: 0.55,
  });
  const bootSoleMat = new THREE.MeshStandardMaterial({
    color: 0x1e1d1b,
    roughness: 0.9,
    metalness: 0.02,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x2b221a,
    roughness: 0.52,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29c4e,
    roughness: 0.24,
    metalness: 0.9,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#1b1714',
    roughness: 0.82,
    metalness: 0.04,
  });

  // ---- ANATOMICAL LEGS (Lathe-contoured thighs & calves, boots flush on y = 0) ----
  const createLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.112 * w, 0.92, 0);

    const thighPts = [
      new THREE.Vector2(0.068 * w, -0.44),
      new THREE.Vector2(0.072 * w, -0.34),
      new THREE.Vector2(0.082 * w, -0.2),
      new THREE.Vector2(0.089 * w, -0.06),
      new THREE.Vector2(0.086 * w, 0.01),
    ];
    const thigh = new THREE.Mesh(new THREE.LatheGeometry(thighPts, 16), pantsMat);
    thigh.scale.set(1, 1, 0.95);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    // Gusseted cargo pocket with flap
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.145, 0.108),
      pantsMat
    );
    pocket.position.set(side * 0.083 * w, -0.22, 0.005);
    hip.add(pocket);
    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.032, 0.112),
      vestPocketMat
    );
    flap.position.set(side * 0.084 * w, -0.156, 0.005);
    hip.add(flap);

    // Knee cap contour
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.069 * w, 14, 10), pantsMat);
    knee.scale.set(0.95, 1.0, 0.98);
    knee.position.set(0, -0.44, 0.006);
    hip.add(knee);

    const calfPts = [
      new THREE.Vector2(0.056 * w, -0.78),
      new THREE.Vector2(0.062 * w, -0.64),
      new THREE.Vector2(0.071 * w, -0.52),
      new THREE.Vector2(0.067 * w, -0.43),
    ];
    const calf = new THREE.Mesh(new THREE.LatheGeometry(calfPts, 16), pantsMat);
    calf.scale.set(0.96, 1, 1.04);
    calf.castShadow = true;
    hip.add(calf);

    const boot = createFishingBoot(bootMat, bootSoleMat, w);
    hip.add(boot);

    return hip;
  };

  const leftLegPivot = createLeg(1);
  const rightLegPivot = createLeg(-1);
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // ---- PELVIS, BELT, LOOPS & TACKLE POUCH ----
  const pelvisPts = [
    new THREE.Vector2(0.172 * w, 0.0),
    new THREE.Vector2(0.188 * w, 0.06),
    new THREE.Vector2(0.182 * w, 0.12),
    new THREE.Vector2(0.174 * w, 0.15),
  ];
  const pelvis = new THREE.Mesh(new THREE.LatheGeometry(pelvisPts, 20), pantsMat);
  pelvis.scale.set(1, 1, 0.72 * d);
  pelvis.position.y = 0.89;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  bodyGroup.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.178 * w, 0.022, 8, 28),
    leatherMat
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.74 * d, 0.88);
  belt.position.y = 1.022;
  bodyGroup.add(belt);

  // Brass belt buckle + loop keepers
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.018), brassMat);
  buckle.position.set(0, 1.022, 0.145 * d);
  bodyGroup.add(buckle);
  for (const ang of [-0.95, 0.95, 2.2, -2.2]) {
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.052, 0.02), pantsMat);
    loop.position.set(Math.sin(ang) * 0.18 * w, 1.022, Math.cos(ang) * 0.132 * d);
    loop.rotation.y = ang;
    bodyGroup.add(loop);
  }

  // Soft waist tackle pouch on hip
  const pouch = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.042, 0.072, 6, 12),
    vestMat
  );
  pouch.scale.set(0.95, 1.0, 1.25);
  pouch.position.set(0.2 * w, 0.985, 0.02);
  pouch.castShadow = true;
  bodyGroup.add(pouch);
  const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.036, 0.112), vestPocketMat);
  pouchFlap.position.set(0.2 * w, 1.032, 0.02);
  bodyGroup.add(pouchFlap);

  // ---- SCULPTED ANATOMICAL TORSO & LAYERED UTILITY VEST ----
  const torsoPts = [
    new THREE.Vector2(0.168 * w, 0.0),
    new THREE.Vector2(0.174 * w, 0.1),
    new THREE.Vector2(0.196 * w, 0.22),
    new THREE.Vector2(0.222 * w, 0.34),
    new THREE.Vector2(0.214 * w, 0.42),
    new THREE.Vector2(0.11 * w, 0.465),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 24), shirtMat);
  torso.scale.set(1, 1, 0.68 * d);
  torso.position.y = 1.02;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Soft shirt collar band
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.088 * w, 0.016, 8, 22),
    shirtMat
  );
  collarRing.rotation.x = Math.PI / 2 + 0.12;
  collarRing.scale.set(1.0, 0.9, 1.0);
  collarRing.position.set(0, 1.472, 0.004);
  bodyGroup.add(collarRing);

  // Contoured utility fishing vest wrapping torso
  const vestPts = [
    new THREE.Vector2(0.184 * w, 0.0),
    new THREE.Vector2(0.19 * w, 0.1),
    new THREE.Vector2(0.212 * w, 0.22),
    new THREE.Vector2(0.232 * w, 0.33),
    new THREE.Vector2(0.224 * w, 0.39),
  ];
  const vestBack = new THREE.Mesh(
    new THREE.LatheGeometry(vestPts, 18, Math.PI * 0.56, Math.PI * 0.88),
    vestMat
  );
  vestBack.scale.set(1, 1, 0.72 * d);
  vestBack.position.y = 1.045;
  vestBack.castShadow = true;
  vestBack.receiveShadow = true;
  bodyGroup.add(vestBack);

  for (const side of [-1, 1]) {
    // Curved front vest panels
    const panelStart = side === 1 ? 0.14 : Math.PI * 2 - 1.38;
    const vestPanel = new THREE.Mesh(
      new THREE.LatheGeometry(vestPts, 14, panelStart, 1.24),
      vestMat
    );
    vestPanel.scale.set(1, 1, 0.74 * d);
    vestPanel.position.y = 1.045;
    vestPanel.castShadow = true;
    bodyGroup.add(vestPanel);

    // Shoulder vest straps
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * w, 0.045, 0.22 * d),
      vestMat
    );
    strap.position.set(side * 0.135 * w, 1.44, 0.0);
    strap.rotation.z = -side * 0.16;
    strap.castShadow = true;
    bodyGroup.add(strap);

    // Chest zippered pocket with flap + brass D-ring
    const chestPocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.094 * w, 0.092, 0.03),
      vestPocketMat
    );
    chestPocket.position.set(side * 0.112 * w, 1.31, 0.146 * d);
    chestPocket.rotation.y = side * 0.24;
    bodyGroup.add(chestPocket);

    const chestFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.098 * w, 0.026, 0.034),
      vestMat
    );
    chestFlap.position.set(side * 0.112 * w, 1.348, 0.148 * d);
    chestFlap.rotation.y = side * 0.24;
    bodyGroup.add(chestFlap);

    const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0028, 6, 14), brassMat);
    dRing.position.set(side * 0.08 * w, 1.26, 0.166 * d);
    bodyGroup.add(dRing);

    // Lower bellow utility pocket
    const lowerPocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.112 * w, 0.105, 0.034),
      vestPocketMat
    );
    lowerPocket.position.set(side * 0.118 * w, 1.145, 0.145 * d);
    lowerPocket.rotation.y = side * 0.24;
    bodyGroup.add(lowerPocket);
  }

  // Smooth anatomical rounded shoulders
  const shoulderGeo = new THREE.SphereGeometry(0.092 * w, 16, 12);
  shoulderGeo.scale(1.15, 0.9, 0.96 * d);
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(shoulderGeo, shirtMat);
    sh.position.set(side * 0.22 * w, 1.41, 0);
    sh.castShadow = true;
    bodyGroup.add(sh);
  }

  // ---- NECK & SCULPTED 3D HEAD/FACE (faces local +Z -> world -Z river, parallel with body & rod) ----
  const headGroup = new THREE.Group();
  headGroup.rotation.order = 'YXZ';
  headGroup.position.set(0, 1.47, 0);
  bodyGroup.add(headGroup);

  const neckPts = [
    new THREE.Vector2(0.068 * w, 0.0),
    new THREE.Vector2(0.058 * w, 0.045),
    new THREE.Vector2(0.056 * w, 0.09),
    new THREE.Vector2(0.058 * w, 0.115),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckPts, 16), skinMat);
  neck.castShadow = true;
  headGroup.add(neck);

  // Cranial oval
  const craniumGeo = new THREE.SphereGeometry(0.115, 32, 26);
  craniumGeo.scale(0.89, 1.1, 0.98);
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.position.y = 0.175;
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Jawline & chin contour facing local +Z
  const jawGeo = new THREE.SphereGeometry(0.088, 22, 16);
  jawGeo.scale(0.88, 0.72, 0.9);
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, 0.123, 0.024);
  headGroup.add(jaw);

  // Curved front 3D face plate mapped with crisp procedural face texture (facing local +Z)
  const faceTexture = createSculptedFaceTexture(character.skinHex, anisotropy);
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: faceTexture,
    normalMap: skinPbr.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.64,
    metalness: 0.01,
    sheen: 0.16,
    sheenColor: new THREE.Color('#c87158'),
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const faceGeo = new THREE.SphereGeometry(
    0.1195,
    28,
    24,
    Math.PI * 0.5 - 0.84,
    1.68,
    Math.PI * 0.5 - 0.78,
    1.56
  );
  faceGeo.scale(0.9, 1.08, 1.01);
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.y = 0.172;
  headGroup.add(faceMesh);

  // Subtle sculpted 3D nose bridge & rounded tip pointing toward local +Z (river)
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 6, 10), skinMat);
  noseBridge.position.set(0, 0.168, 0.118);
  noseBridge.rotation.x = 0.24;
  headGroup.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 10, 8), skinMat);
  noseTip.position.set(0, 0.152, 0.125);
  headGroup.add(noseTip);

  // Contoured outer ears (helix rim + soft inner ear bowl)
  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.1, 0.168, -0.004);
    earGroup.rotation.y = -side * 0.22;

    const helix = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 8, 14), skinMat);
    helix.scale.set(0.75, 1.25, 0.72);
    earGroup.add(helix);

    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), skinMat);
    lobe.position.set(0, -0.02, 0.002);
    earGroup.add(lobe);

    headGroup.add(earGroup);
  }

  // Headwear / hair sitting cleanly above brows so the 3D face facing the river is unobstructed
  if (character.hatStyle === 'kopiah') {
    const kopiahPbr = createKopiahPbrTextures(anisotropy);
    const kopiahMat = new THREE.MeshPhysicalMaterial({
      map: kopiahPbr.map,
      normalMap: kopiahPbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: kopiahPbr.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.5,
      sheenRoughness: 0.92,
      sheenColor: new THREE.Color('#c2bab0'),
    });
    const kopiahGeo = new THREE.SphereGeometry(0.122, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.46);
    kopiahGeo.scale(0.94, 1.03, 1.0);
    const kopiah = new THREE.Mesh(kopiahGeo, kopiahMat);
    kopiah.position.set(0, 0.218, -0.006);
    kopiah.castShadow = true;
    headGroup.add(kopiah);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.013, 10, 32), kopiahMat);
    rim.scale.set(0.96, 1.03, 1.0);
    rim.rotation.x = Math.PI / 2 - 0.1;
    rim.position.set(0, 0.228, -0.003);
    headGroup.add(rim);

    // CylinderGeometry theta=0 is +Z face -> open front, hair on back & sides
    const sideBackHair = new THREE.Mesh(
      new THREE.CylinderGeometry(0.103, 0.092, 0.075, 20, 1, false, Math.PI * 0.45, Math.PI * 1.1),
      hairMat
    );
    sideBackHair.scale.set(0.96, 1, 0.96);
    sideBackHair.position.set(0, 0.182, -0.02);
    headGroup.add(sideBackHair);
  } else {
    const hairCapGeo = new THREE.SphereGeometry(0.119, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.48);
    hairCapGeo.scale(0.92, 1.08, 1.02);
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.position.set(0, 0.205, -0.01);
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    // SphereGeometry phi=1.5*PI is -Z back -> leaving +Z face cleanly open
    const backHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.109, 18, 14, Math.PI * 0.95, Math.PI * 1.1, Math.PI * 0.22, Math.PI * 0.54),
      hairMat
    );
    backHair.scale.set(0.91, 1.06, 0.96);
    backHair.position.set(0, 0.172, -0.022);
    headGroup.add(backHair);

    for (let i = 0; i < 24; i++) {
      const f = i / 23;
      const yaw = (f - 0.5) * 1.75;
      const lift = Math.sin(f * Math.PI) * 0.02;
      const r = 0.098 + (i % 3) * 0.005;
      const start = new THREE.Vector3(Math.sin(yaw) * r * 0.65, 0.305 - Math.abs(yaw) * 0.028, Math.cos(yaw) * 0.015 - 0.01);
      const mid = new THREE.Vector3(Math.sin(yaw) * r * 0.88, 0.285 + lift * 0.45, Math.cos(yaw) * 0.072);
      const tip = new THREE.Vector3(
        Math.sin(yaw + (i % 2 === 0 ? 0.14 : -0.1)) * r * 0.94,
        0.252 + (i % 3) * 0.008,
        Math.cos(yaw) * 0.1 - Math.abs(yaw) * 0.015
      );
      const lockGeo = new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(start, mid, tip),
        7,
        0.008 + (i % 2) * 0.003,
        6,
        false
      );
      const lock = new THREE.Mesh(lockGeo, hairMat);
      headGroup.add(lock);
    }
  }

  // ---- ARMS (Contoured Lathe limbs + wristwatch + articulated 5-finger hands) ----
  const createArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.236 * w, 1.41, 0);

    // Short shirt sleeve with hem cuff
    const sleevePts = [
      new THREE.Vector2(0.064 * w, -0.185),
      new THREE.Vector2(0.063 * w, -0.08),
      new THREE.Vector2(0.068 * w, 0.0),
    ];
    const sleeve = new THREE.Mesh(new THREE.LatheGeometry(sleevePts, 16), shirtMat);
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const upperPts = [
      new THREE.Vector2(0.047 * w, -0.29),
      new THREE.Vector2(0.052 * w, -0.22),
      new THREE.Vector2(0.055 * w, -0.16),
    ];
    const upper = new THREE.Mesh(new THREE.LatheGeometry(upperPts, 14), skinMat);
    upper.castShadow = true;
    shoulder.add(upper);

    // Elbow contour
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.046 * w, 12, 10), skinMat);
    elbow.position.y = -0.29;
    shoulder.add(elbow);

    // Forearm pivot (elbow)
    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.29, 0);
    shoulder.add(forearmPivot);

    const forePts = [
      new THREE.Vector2(0.033 * w, -0.265),
      new THREE.Vector2(0.04 * w, -0.18),
      new THREE.Vector2(0.048 * w, -0.075),
      new THREE.Vector2(0.046 * w, 0.0),
    ];
    const forearm = new THREE.Mesh(new THREE.LatheGeometry(forePts, 14), skinMat);
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    // Rugged angler wristwatch on left arm
    if (side === 1) {
      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038 * w, 0.037 * w, 0.022, 16),
        leatherMat
      );
      strap.position.y = -0.232;
      forearmPivot.add(strap);
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.01, 14),
        new THREE.MeshStandardMaterial({ color: 0x3b4042, metalness: 0.85, roughness: 0.25 })
      );
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(0.038 * w, -0.232, 0.0);
      forearmPivot.add(bezel);
    }

    // Articulated 5-finger hand
    const hand = createArticulatedHand(skinMat, side, 0.86, 0.94 * w);
    hand.position.set(0, -0.265, 0);
    forearmPivot.add(hand);

    return { shoulder, forearmPivot };
  };

  const rightArm = createArm(-1);
  const leftArm = createArm(1);
  bodyGroup.add(rightArm.shoulder, leftArm.shoulder);

  // ---- HERO FISHING ROD & PRECISION SPINNING REEL ----
  // Dedicated clean first-person anchor on root (sibling of bodyGroup) so 1P hides 100% of body/vest/torso meshes
  const fpRodRoot = new THREE.Group();
  fpRodRoot.position.set(-0.18, 1.24, 0.84);
  root.add(fpRodRoot);

  const rodGroup = new THREE.Group();
  rodGroup.rotation.order = 'YXZ';
  rodGroup.position.set(0, -0.28, 0.04);
  rodGroup.rotation.set(Math.PI * 0.28, 0, 0);
  rightArm.forearmPivot.add(rodGroup);

  const corkMat = new THREE.MeshStandardMaterial({
    map: corkPbr.map,
    normalMap: corkPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: corkPbr.roughnessMap,
    roughness: 0.82,
    metalness: 0.0,
  });
  const evaMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e20,
    roughness: 0.88,
    metalness: 0.04,
  });
  const rodBlankMat = new THREE.MeshPhysicalMaterial({
    map: carbonPbr.map,
    normalMap: carbonPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: carbonPbr.roughnessMap,
    color: rod.color,
    roughness: 0.24,
    metalness: 0.48,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
  });
  const reelBodyMat = new THREE.MeshPhysicalMaterial({
    color: reel.color,
    roughness: 0.22,
    metalness: 0.88,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
  });
  const spoolMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad57,
    roughness: 0.18,
    metalness: 0.95,
  });
  const lineWrapMat = new THREE.MeshStandardMaterial({
    color: 0xc2d4cf,
    roughness: 0.42,
    metalness: 0.12,
  });
  const guideMat = new THREE.MeshStandardMaterial({
    color: 0xe3e8ea,
    metalness: 0.95,
    roughness: 0.14,
  });
  const sicRingMat = new THREE.MeshStandardMaterial({
    color: 0x171a1c,
    metalness: 0.6,
    roughness: 0.12,
  });
  const trimGoldMat = new THREE.MeshStandardMaterial({
    color: 0xc59a45,
    metalness: 0.92,
    roughness: 0.22,
  });
  const tipAccentMat = new THREE.MeshStandardMaterial({
    color: 0xee5533,
    emissive: 0x5c1a0f,
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });

  // Butt fighting cap + split Portuguese cork / EVA grip
  const buttCap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 0.036, 16), evaMat);
  buttCap.position.y = -0.255;
  rodGroup.add(buttCap);
  const buttTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.0215, 0.0215, 0.008, 16), trimGoldMat);
  buttTrim.position.y = -0.236;
  rodGroup.add(buttTrim);

  const rearCork = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0205, 0.13, 16), corkMat);
  rearCork.position.y = -0.17;
  rodGroup.add(rearCork);

  const splitCarbon = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0135, 0.085, 14), rodBlankMat);
  splitCarbon.position.y = -0.065;
  rodGroup.add(splitCarbon);

  // Skeletonized reel seat with locking hood
  const reelSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.115, 16), evaMat);
  reelSeat.position.y = 0.032;
  rodGroup.add(reelSeat);
  const seatHood = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.02, 16), trimGoldMat);
  seatHood.position.y = 0.088;
  rodGroup.add(seatHood);

  const foreGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.019, 0.095, 16), corkMat);
  foreGrip.position.y = 0.142;
  rodGroup.add(foreGrip);

  const windingCheck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.01, 14), trimGoldMat);
  windingCheck.position.y = 0.19;
  rodGroup.add(windingCheck);

  // Precision Spinning Reel mounted beneath reel seat
  const reelMount = new THREE.Group();
  reelMount.position.set(0, 0.038, -0.082);
  rodGroup.add(reelMount);

  const reelStem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.02, 0.086), reelBodyMat);
  reelStem.position.set(0, 0.004, 0.042);
  reelMount.add(reelStem);

  const reelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.026, 0.062, 18), reelBodyMat);
  reelBody.rotation.x = Math.PI / 2;
  reelMount.add(reelBody);

  // Rotor body & curved tubular bail arm
  const rotorHead = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.024, 18), reelBodyMat);
  rotorHead.rotation.x = Math.PI / 2;
  rotorHead.position.set(0, 0.022, -0.006);
  reelMount.add(rotorHead);

  for (const s of [-1, 1]) {
    const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.044, 0.014), reelBodyMat);
    rArm.position.set(s * 0.034, 0.036, 0.004);
    reelMount.add(rArm);
  }

  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.035, 0.056, 0.004),
    new THREE.Vector3(-0.028, 0.068, 0.038),
    new THREE.Vector3(0, 0.072, 0.046),
    new THREE.Vector3(0.028, 0.068, 0.038),
    new THREE.Vector3(0.035, 0.056, 0.004),
  ]);
  const bailWire = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 14, 0.0028, 8, false), guideMat);
  reelMount.add(bailWire);

  const lineRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.011, 10), trimGoldMat);
  lineRoller.rotation.z = Math.PI / 2;
  lineRoller.position.set(-0.035, 0.056, 0.008);
  reelMount.add(lineRoller);

  // Ported anodized aluminum spool + wound braided line
  const spoolFlangeBot = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.007, 20), spoolMat);
  spoolFlangeBot.rotation.x = Math.PI / 2;
  spoolFlangeBot.position.set(0, 0.028, -0.02);
  reelMount.add(spoolFlangeBot);

  const lineWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0265, 0.0265, 0.036, 20), lineWrapMat);
  lineWrap.rotation.x = Math.PI / 2;
  lineWrap.position.set(0, 0.028, -0.002);
  reelMount.add(lineWrap);

  const spoolFlangeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.008, 20), spoolMat);
  spoolFlangeTop.rotation.x = Math.PI / 2;
  spoolFlangeTop.position.set(0, 0.028, 0.018);
  reelMount.add(spoolFlangeTop);

  // Front drag dial knob
  const dragKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.012, 16), evaMat);
  dragKnob.rotation.x = Math.PI / 2;
  dragKnob.position.set(0, 0.028, 0.027);
  reelMount.add(dragKnob);

  // CNC crank arm + cork T-knob
  const reelHandlePivot = new THREE.Group();
  reelHandlePivot.position.set(0.036, 0, -0.002);
  reelMount.add(reelHandlePivot);

  const handleArm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.068, 0.011), guideMat);
  handleArm.position.y = 0.028;
  reelHandlePivot.add(handleArm);

  const knobPin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.024, 8), trimGoldMat);
  knobPin.rotation.z = Math.PI / 2;
  knobPin.position.set(0.011, 0.056, 0);
  reelHandlePivot.add(knobPin);

  const handleKnob = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.018, 6, 12), corkMat);
  handleKnob.rotation.z = Math.PI / 2;
  handleKnob.position.set(0.02, 0.056, 0);
  reelHandlePivot.add(handleKnob);

  // ---- FIRST-PERSON FOREGROUND HANDS (Only visible in 1P, zero sightline obstruction!) ----
  const fpRightHandGroup = new THREE.Group();
  const fpRightFore = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.036, 0),
        new THREE.Vector2(0.044, -0.14),
        new THREE.Vector2(0.054, -0.32),
      ],
      14
    ),
    skinMat
  );
  fpRightFore.position.set(0.0, 0.02, -0.02);
  fpRightFore.rotation.set(0.95, 0.1, -0.4);
  fpRightHandGroup.add(fpRightFore);
  const fpRightHand = createArticulatedHand(skinMat, -1, 1.08, 1.02);
  fpRightHand.position.set(0.004, 0.06, 0.018);
  fpRightHand.rotation.set(-1.35, -0.12, 0.15);
  fpRightHandGroup.add(fpRightHand);
  fpRightHandGroup.visible = false;
  rodGroup.add(fpRightHandGroup);

  const fpLeftHandGroup = new THREE.Group();
  const fpLeftHand = createArticulatedHand(skinMat, 1, 1.02, 0.94);
  fpLeftHand.position.set(0.042, 0.058, 0.0);
  fpLeftHand.rotation.set(-Math.PI * 0.48, Math.PI * 0.5, 0.08);
  fpLeftHandGroup.add(fpLeftHand);
  const fpLeftWrist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.036, 0.16, 12),
    skinMat
  );
  fpLeftWrist.position.set(0.115, 0.028, -0.035);
  fpLeftWrist.rotation.set(0.25, -0.1, 1.2);
  fpLeftHandGroup.add(fpLeftWrist);
  fpLeftHandGroup.visible = false;
  reelHandlePivot.add(fpLeftHandGroup);

  // ---- SEGMENTED FLEXIBLE CARBON FIBER ROD BLANK WITH SiC GUIDES ----
  const rodSegments: THREE.Group[] = [];
  const segLen = 0.175;
  let parentObj: THREE.Object3D = rodGroup;
  for (let i = 0; i < ROD_SEGMENTS; i++) {
    const segGroup = new THREE.Group();
    segGroup.position.set(0, i === 0 ? 0.19 : segLen, 0);
    const rBot = THREE.MathUtils.lerp(0.0135, 0.003, i / ROD_SEGMENTS);
    const rTop = THREE.MathUtils.lerp(0.0135, 0.0024, (i + 1) / ROD_SEGMENTS);
    const blank = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, segLen + 0.01, 10),
      i >= ROD_SEGMENTS - 2 ? tipAccentMat : rodBlankMat
    );
    blank.position.y = segLen * 0.5;
    blank.castShadow = true;
    segGroup.add(blank);

    // Metallic ferrule / thread wrap accent
    if (i === 5) {
      const ferrule = new THREE.Mesh(
        new THREE.CylinderGeometry(rBot * 1.18, rBot * 1.22, 0.028, 10),
        trimGoldMat
      );
      ferrule.position.y = 0.012;
      segGroup.add(ferrule);
    }

    // Stainless SiC ceramic lined guide rings
    if (i % 2 === 0 || i === ROD_SEGMENTS - 1) {
      const ringRadius = THREE.MathUtils.lerp(0.019, 0.0058, i / ROD_SEGMENTS);
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop * 1.14, rTop * 1.16, 0.018, 8),
        trimGoldMat
      );
      wrap.position.y = segLen * 0.88;
      segGroup.add(wrap);

      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(0.0032, ringRadius * 0.9, ringRadius * 0.9),
        guideMat
      );
      foot.position.set(0, segLen * 0.89, -ringRadius * 0.5 - rTop);
      foot.rotation.x = 0.48;
      segGroup.add(foot);

      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(ringRadius, 0.0021, 6, 14),
        guideMat
      );
      frame.position.set(0, segLen * 0.92, -ringRadius - 0.006);
      segGroup.add(frame);

      const sic = new THREE.Mesh(
        new THREE.TorusGeometry(ringRadius * 0.82, 0.0014, 5, 12),
        sicRingMat
      );
      sic.position.copy(frame.position);
      segGroup.add(sic);
    }

    parentObj.add(segGroup);
    rodSegments.push(segGroup);
    parentObj = segGroup;
  }

  const tipMarker = new THREE.Object3D();
  tipMarker.position.set(0, segLen, 0);
  parentObj.add(tipMarker);

  const rodTipWorld = new THREE.Vector3();
  let curBend = 0;
  let curSide = 0;
  let curPower = 0;
  let animPhase = 0;
  let lastPose: AnglerPose = 'idle';

  root.scale.setScalar(character.heightScale);
  root.quaternion.identity();
  root.rotation.order = 'YXZ';
  root.rotation.set(0, ANGLER_FACING_YAW, 0);

  const setRodVisual = (nextRod: RodSpec, nextReel: ReelSpec) => {
    rodBlankMat.color.set(nextRod.color);
    reelBodyMat.color.set(nextReel.color);
  };

  let firstPersonActive = false;

  const applyRodRestTransform = () => {
    rodGroup.quaternion.identity();
    rodGroup.rotation.order = 'YXZ';
    if (firstPersonActive) {
      if (rodGroup.parent !== fpRodRoot) {
        fpRodRoot.add(rodGroup);
      }
      fpRodRoot.position.set(-0.18, 1.24, 0.84);
      rodGroup.position.set(0, 0, 0);
      rodGroup.scale.setScalar(0.38);
      rodGroup.rotation.set(0.78, -0.35, 0.08);
    } else {
      if (rodGroup.parent !== rightArm.forearmPivot) {
        rightArm.forearmPivot.add(rodGroup);
      }
      rodGroup.position.set(0, -0.28, 0.04);
      rodGroup.scale.setScalar(1);
      rodGroup.rotation.set(Math.PI * 0.28, 0, 0);
    }
  };

  const resetOrientation = (resetFlex = false) => {
    root.quaternion.identity();
    root.rotation.order = 'YXZ';
    root.rotation.set(0, ANGLER_FACING_YAW, 0);

    bodyGroup.position.set(0, 0, 0);
    bodyGroup.quaternion.identity();
    bodyGroup.rotation.order = 'YXZ';
    bodyGroup.rotation.set(0.04, 0, 0);

    headGroup.quaternion.identity();
    headGroup.rotation.order = 'YXZ';
    headGroup.rotation.set(0.08, 0, 0);

    leftLegPivot.quaternion.identity();
    leftLegPivot.rotation.set(0.04, 0, 0);
    rightLegPivot.quaternion.identity();
    rightLegPivot.rotation.set(-0.05, 0, 0);

    rightArm.shoulder.quaternion.identity();
    rightArm.shoulder.rotation.set(-0.85, 0, 0.06);
    rightArm.forearmPivot.quaternion.identity();
    rightArm.forearmPivot.rotation.set(-0.55, 0, 0);

    leftArm.shoulder.quaternion.identity();
    leftArm.shoulder.rotation.set(-0.9, 0, -0.18);
    leftArm.forearmPivot.quaternion.identity();
    leftArm.forearmPivot.rotation.set(-0.58, 0, 0);

    applyRodRestTransform();

    if (resetFlex) {
      curBend = 0;
      curSide = 0;
      curPower = 0;
      for (let i = 0; i < ROD_SEGMENTS; i++) {
        rodSegments[i].quaternion.identity();
        rodSegments[i].rotation.set(0, 0, 0);
      }
    }
  };

  const setFirstPersonVisibility = (isFirstPerson: boolean) => {
    const modeChanged = firstPersonActive !== isFirstPerson;
    firstPersonActive = isFirstPerson;
    bodyGroup.visible = !isFirstPerson;
    fpRightHandGroup.visible = isFirstPerson;
    fpLeftHandGroup.visible = isFirstPerson;

    if (modeChanged || (isFirstPerson ? rodGroup.parent !== fpRodRoot : rodGroup.parent !== rightArm.forearmPivot)) {
      applyRodRestTransform();
      if (!isFirstPerson) {
        bodyGroup.position.set(0, 0, 0);
        bodyGroup.quaternion.identity();
        bodyGroup.rotation.order = 'YXZ';
        bodyGroup.rotation.set(0.04, 0, 0);
        headGroup.quaternion.identity();
        headGroup.rotation.order = 'YXZ';
        headGroup.rotation.set(0.08, 0, 0);
        leftLegPivot.quaternion.identity();
        leftLegPivot.rotation.set(0.04, 0, 0);
        rightLegPivot.quaternion.identity();
        rightLegPivot.rotation.set(-0.05, 0, 0);
      }
    }
  };

  const updateAnimation = (
    pose: AnglerPose,
    time: number,
    dt: number,
    bendAmount: number,
    bendSide: number,
    chargePower: number,
    reelAngularVelocity: number,
    walkSpeed: number,
    tipVibration = 0,
    tugLean = 0
  ) => {
    // Cleanly reset all Euler/quaternion axes whenever recovering from a fall
    if (lastPose === 'fall' && pose !== 'fall') {
      resetOrientation(true);
    }
    lastPose = pose;

    const k = 1 - Math.exp(-10 * dt);
    curBend = THREE.MathUtils.lerp(curBend, bendAmount, k);
    curSide = THREE.MathUtils.lerp(curSide, bendSide, k);
    curPower = THREE.MathUtils.lerp(curPower, chargePower, k);

    const breathe = Math.sin(time * 2.1) * 0.012;
    bodyGroup.position.set(0, breathe, 0);

    let rArmX = -0.85;
    let rArmZ = 0.06;
    let rForeX = -0.55;
    let lArmX = -0.9;
    let lArmZ = -0.18;
    let lForeX = -0.58;
    let rodPitch = 1.02;
    let torsoPitch = 0.04;
    let torsoRoll = 0;
    let headPitch = 0.08;

    if (pose === 'walk') {
      animPhase += dt * 7.5;
      const swing = Math.sin(animPhase) * Math.min(1, Math.abs(walkSpeed) * 0.8);
      leftLegPivot.rotation.x = THREE.MathUtils.clamp(swing * 0.36, -0.42, 0.42);
      rightLegPivot.rotation.x = THREE.MathUtils.clamp(-swing * 0.36, -0.42, 0.42);
      bodyGroup.position.set(0, Math.abs(Math.cos(animPhase)) * 0.025, 0);
      torsoPitch = 0.06;
    } else {
      leftLegPivot.rotation.x = THREE.MathUtils.lerp(leftLegPivot.rotation.x, 0.04, k);
      rightLegPivot.rotation.x = THREE.MathUtils.lerp(rightLegPivot.rotation.x, -0.05, k);
    }
    leftLegPivot.rotation.y = 0;
    leftLegPivot.rotation.z = 0;
    rightLegPivot.rotation.y = 0;
    rightLegPivot.rotation.z = 0;

    if (pose === 'charge') {
      rArmX = -1.65 - curPower * 0.75;
      rForeX = -0.45 - curPower * 0.3;
      lArmX = -1.35 - curPower * 0.45;
      rodPitch = 0.35 - curPower * 0.55;
      torsoPitch = -0.12 - curPower * 0.14;
      headPitch = -0.04;
    } else if (pose === 'cast') {
      rArmX = -1.15;
      rForeX = -0.22;
      lArmX = -1.0;
      rodPitch = 1.38;
      torsoPitch = 0.14;
    } else if (pose === 'wait') {
      rArmX = -0.78 + Math.sin(time * 1.4) * 0.03;
      rForeX = -0.62;
      lArmX = -0.86;
      lForeX = -0.68;
      rodPitch = 0.96 + Math.sin(time * 1.4) * 0.025;
      torsoPitch = 0.05;
    } else if (pose === 'hook') {
      rArmX = -1.75;
      rForeX = -0.45;
      lArmX = -1.45;
      rodPitch = 0.45;
      torsoPitch = -0.18;
    } else if (pose === 'fight') {
      const lean = THREE.MathUtils.clamp(tugLean, -1, 1);
      rArmX = -1.25 - lean * 0.24 + Math.sin(time * 9.0) * 0.05 * curBend;
      rArmZ = THREE.MathUtils.clamp(curSide * 0.22, -0.35, 0.35);
      rForeX = -0.62 + Math.max(0, lean) * 0.22;
      lArmX = -1.1 - lean * 0.22;
      lForeX = -0.78 + Math.max(0, lean) * 0.18;
      rodPitch = THREE.MathUtils.clamp(0.72 + curBend * 0.32 + lean * 0.22, 0.35, 1.38);
      // Controlled forward/back lean: never exceeds ~27 deg so character stays upright
      torsoPitch = THREE.MathUtils.clamp(-0.12 - curBend * 0.06 + lean * 0.42, -0.44, 0.48);
      torsoRoll = THREE.MathUtils.clamp(curSide * 0.08, -0.14, 0.14);
      headPitch = THREE.MathUtils.clamp(0.1 - lean * 0.16, -0.25, 0.28);
      if (lean > 0.35) {
        // Braced stumble when dragged toward edge
        leftLegPivot.rotation.x = THREE.MathUtils.clamp(0.2 + Math.sin(time * 18) * 0.08 * lean, -0.36, 0.36);
        rightLegPivot.rotation.x = THREE.MathUtils.clamp(-0.28 - Math.sin(time * 18) * 0.08 * lean, -0.36, 0.36);
      } else if (lean < -0.35) {
        // Strong planted stance leaning back pulling the monster!
        leftLegPivot.rotation.x = -0.24;
        rightLegPivot.rotation.x = 0.2;
      }
    } else if (pose === 'fall') {
      // Comical flailing forward lunge into the river — strictly clamped so it never flips 180 deg!
      rArmX = -1.95 + Math.sin(time * 22) * 0.48;
      rArmZ = 0.4 + Math.cos(time * 19) * 0.28;
      rForeX = -0.32;
      lArmX = -1.85 + Math.cos(time * 20) * 0.48;
      lArmZ = -0.45 - Math.sin(time * 21) * 0.28;
      lForeX = -0.32;
      leftLegPivot.rotation.x = THREE.MathUtils.clamp(0.35 + Math.sin(time * 24) * 0.32, -0.5, 0.65);
      rightLegPivot.rotation.x = THREE.MathUtils.clamp(-0.3 - Math.sin(time * 24) * 0.32, -0.5, 0.65);
      rodPitch = THREE.MathUtils.clamp(1.25 + Math.sin(time * 14) * 0.22, 0.9, 1.55);
      torsoPitch = THREE.MathUtils.clamp(0.46 + Math.sin(time * 12) * 0.14, 0.3, 0.62);
      torsoRoll = THREE.MathUtils.clamp(Math.sin(time * 14) * 0.16, -0.2, 0.2);
      headPitch = THREE.MathUtils.clamp(-0.18 + Math.cos(time * 10) * 0.08, -0.3, 0.04);
    } else if (pose === 'celebrate') {
      rArmX = -1.45;
      rForeX = -0.5;
      lArmX = -1.55;
      lForeX = -0.6;
      rodPitch = 0.55;
      torsoPitch = -0.04;
      headPitch = 0.02;
    }

    torsoPitch = THREE.MathUtils.clamp(torsoPitch, -0.45, 0.65);
    torsoRoll = THREE.MathUtils.clamp(torsoRoll, -0.22, 0.22);
    headPitch = THREE.MathUtils.clamp(headPitch, -0.32, 0.32);
    rodPitch = THREE.MathUtils.clamp(rodPitch, -0.3, 1.55);

    if (firstPersonActive) {
      let fpPitch = 0.78 + Math.sin(time * 1.4) * 0.015;
      let fpYaw = -0.35;
      let fpRoll = 0.08;
      let fpYOffset = Math.sin(time * 1.4) * 0.008;
      if (pose === 'charge') {
        fpPitch = 0.36 - curPower * 0.28;
        fpYOffset = curPower * 0.04;
      } else if (pose === 'cast') {
        fpPitch = 1.18;
        fpYOffset = -0.04;
      } else if (pose === 'wait') {
        fpPitch = 0.74 + Math.sin(time * 1.4) * 0.014;
      } else if (pose === 'hook') {
        fpPitch = 0.38;
        fpYOffset = 0.06;
      } else if (pose === 'fight') {
        const lean = THREE.MathUtils.clamp(tugLean, -1, 1);
        fpPitch = 0.62 + curBend * 0.32 + lean * 0.24;
        fpRoll = 0.08 - curSide * 0.14;
        fpYaw = -0.32 + curSide * 0.12;
        fpYOffset = -0.02 - lean * 0.05 + Math.sin(time * 8.5) * 0.01 * curBend;
      } else if (pose === 'fall') {
        fpPitch = 1.25;
        fpRoll = Math.sin(time * 16) * 0.28;
        fpYOffset = -0.2;
      }
      fpPitch = THREE.MathUtils.clamp(fpPitch, 0.08, 1.38);
      fpYaw = THREE.MathUtils.clamp(fpYaw, -0.65, 0.25);
      fpRoll = THREE.MathUtils.clamp(fpRoll, -0.36, 0.36);

      fpRodRoot.position.set(-0.18, 1.24 + fpYOffset, 0.84);
      rodGroup.rotation.order = 'YXZ';
      rodGroup.rotation.x = THREE.MathUtils.lerp(rodGroup.rotation.x, fpPitch, k);
      rodGroup.rotation.y = THREE.MathUtils.lerp(rodGroup.rotation.y, fpYaw, k);
      rodGroup.rotation.z = THREE.MathUtils.lerp(rodGroup.rotation.z, fpRoll, k);

      // Keep foreground left hand oriented upright as crank rotates
      fpLeftHandGroup.rotation.x = -reelHandlePivot.rotation.x * 0.85;
    } else {
      rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rArmX, k);
      rightArm.shoulder.rotation.y = 0;
      rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rArmZ, k);
      rightArm.forearmPivot.rotation.x = THREE.MathUtils.lerp(rightArm.forearmPivot.rotation.x, rForeX, k);
      rightArm.forearmPivot.rotation.y = 0;
      rightArm.forearmPivot.rotation.z = 0;

      leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lArmX, k);
      leftArm.shoulder.rotation.y = 0;
      leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lArmZ, k);
      leftArm.forearmPivot.rotation.x = THREE.MathUtils.lerp(leftArm.forearmPivot.rotation.x, lForeX, k);
      leftArm.forearmPivot.rotation.y = 0;
      leftArm.forearmPivot.rotation.z = 0;

      rodGroup.rotation.order = 'YXZ';
      rodGroup.rotation.x = THREE.MathUtils.lerp(rodGroup.rotation.x, rodPitch, k);
      rodGroup.rotation.y = THREE.MathUtils.lerp(rodGroup.rotation.y, 0, k);
      rodGroup.rotation.z = THREE.MathUtils.lerp(rodGroup.rotation.z, 0, k);

      bodyGroup.rotation.order = 'YXZ';
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, torsoPitch, k);
      bodyGroup.rotation.y = 0;
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, torsoRoll, k);

      headGroup.rotation.order = 'YXZ';
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, headPitch, k);
      headGroup.rotation.y = 0;
      headGroup.rotation.z = 0;
    }

    if (Math.abs(reelAngularVelocity) > 0.05) {
      reelHandlePivot.rotation.x += dt * reelAngularVelocity;
    }

    const vib = Math.max(0, Math.min(1.5, tipVibration));
    for (let i = 0; i < ROD_SEGMENTS; i++) {
      const frac = (i + 1) / ROD_SEGMENTS;
      const tipWeight = Math.max(0, frac - 0.32) / 0.68;
      const tremorX = vib * tipWeight * tipWeight * Math.sin(time * 36 + i * 0.9) * 0.072;
      const tremorZ = vib * tipWeight * Math.sin(time * 27 + i * 1.1) * 0.032;
      const segBend = curBend * (0.032 + frac * frac * 0.2) * rod.flexFactor + tremorX;
      const lateral = curSide * curBend * frac * 0.068 + tremorZ;
      rodSegments[i].rotation.x = segBend;
      rodSegments[i].rotation.z = lateral;
    }
  };

  const getRodTipWorldPosition = (out: THREE.Vector3): THREE.Vector3 => {
    root.updateMatrixWorld(true);
    tipMarker.getWorldPosition(out);
    rodTipWorld.copy(out);
    return out;
  };

  return {
    root,
    bodyGroup,
    headGroup,
    rightArmPivot: rightArm.shoulder,
    leftArmPivot: leftArm.shoulder,
    rightForearmPivot: rightArm.forearmPivot,
    leftForearmPivot: leftArm.forearmPivot,
    leftLegPivot,
    rightLegPivot,
    rodGroup,
    reelHandlePivot,
    rodTipWorld,
    setRodVisual,
    setFirstPersonVisibility,
    resetOrientation,
    updateAnimation,
    getRodTipWorldPosition,
  };
}
