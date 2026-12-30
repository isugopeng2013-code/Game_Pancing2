import * as THREE from 'three';
import { FISH_SPECIES } from './data';
import { createFinRayTexture, createFishPbrTextures } from './textures';
import { FishSpecies, FishSpeciesId } from './types';

export interface FishModelHandle {
  group: THREE.Group;
  tailPivot: THREE.Group;
  leftFin: THREE.Mesh;
  rightFin: THREE.Mesh;
  lengthUnits: number;
  animate: (time: number, swimRate: number, thrash?: number, airborne?: boolean) => void;
}

/**
 * Custom 3D Giant Freshwater Prawn — Udang Galah (Macrobrachium rosenbergii)
 * Iconic curved segmented carapace, shimmering cobalt-blue long cheliped claws,
 * sweeping antennae, stalked obsidian eyes, and fanned tail uropods.
 */
function createPrawnModel(sp: FishSpecies, scale: number): FishModelHandle {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(sp.bodyColor),
    roughness: 0.24,
    metalness: 0.16,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
    iridescence: 0.42,
  });
  const clawMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(sp.finColor), // Signature vivid blue claws!
    roughness: 0.22,
    metalness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const antennaMat = new THREE.MeshStandardMaterial({ color: 0x385e70, roughness: 0.45 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.12, metalness: 0.3 });

  // Cephalothorax (front head/carapace shell)
  const headGeo = new THREE.SphereGeometry(0.115, 16, 12);
  headGeo.scale(0.86, 0.82, 1.85);
  const head = new THREE.Mesh(headGeo, shellMat);
  head.position.set(0, 0.02, 0.14);
  head.castShadow = true;
  group.add(head);

  // Rostrum (serrated forward spear horn)
  const rostrum = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.22, 6), shellMat);
  rostrum.rotation.x = Math.PI / 2 - 0.12;
  rostrum.position.set(0, 0.055, 0.42);
  group.add(rostrum);

  // Curved segmented abdomen (5 overlapping plates tapering rearward)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.01, -0.05);
  for (let i = 0; i < 5; i++) {
    const r = 0.095 - i * 0.013;
    const segGeo = new THREE.SphereGeometry(r, 12, 10);
    segGeo.scale(0.86, 0.78, 1.08);
    const seg = new THREE.Mesh(segGeo, shellMat);
    seg.position.set(0, -i * 0.016 - Math.pow(i, 1.4) * 0.008, -i * 0.078);
    seg.castShadow = true;
    tailPivot.add(seg);
  }
  // Fanned tail uropods
  const tailFanGeo = new THREE.ConeGeometry(0.12, 0.18, 5);
  tailFanGeo.scale(1.25, 0.18, 1.0);
  const tailFan = new THREE.Mesh(tailFanGeo, clawMat);
  tailFan.rotation.x = -Math.PI / 2 - 0.25;
  tailFan.position.set(0, -0.13, -0.45);
  tailPivot.add(tailFan);
  group.add(tailPivot);

  // Signature LONG cobalt-blue cheliped claws extending forward!
  const armPivots: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.08, -0.02, 0.22);
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.34, 8), clawMat);
    seg1.rotation.x = Math.PI / 2;
    seg1.rotation.z = -s * 0.24;
    seg1.position.set(s * 0.04, 0, 0.16);
    arm.add(seg1);

    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.3, 8), clawMat);
    seg2.rotation.x = Math.PI / 2;
    seg2.rotation.z = s * 0.14;
    seg2.position.set(s * 0.07, 0.005, 0.44);
    arm.add(seg2);

    // Pincer fingers
    const pincerA = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.13, 6), clawMat);
    pincerA.rotation.x = Math.PI / 2;
    pincerA.position.set(s * 0.055, 0.018, 0.63);
    arm.add(pincerA);
    const pincerB = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.11, 6), clawMat);
    pincerB.rotation.x = Math.PI / 2;
    pincerB.position.set(s * 0.072, -0.008, 0.62);
    arm.add(pincerB);

    armPivots.push(arm);
    group.add(arm);

    // Stalked dark eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), eyeMat);
    eye.position.set(s * 0.058, 0.058, 0.32);
    group.add(eye);

    // Long sweeping sensory antennae
    const antCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(s * 0.04, 0.03, 0.34),
      new THREE.Vector3(s * 0.24, 0.08, 0.58),
      new THREE.Vector3(s * 0.32, -0.02, -0.25)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(antCurve, 14, 0.0045, 5, false), antennaMat));

    // Delicate walking legs underneath
    for (let li = 0; li < 3; li++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.16, 5), antennaMat);
      leg.position.set(s * 0.095, -0.065, 0.18 - li * 0.08);
      leg.rotation.z = s * 0.68;
      group.add(leg);
    }
  }

  const dummyLeft = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01));
  dummyLeft.visible = false;
  const dummyRight = dummyLeft.clone();
  group.add(dummyLeft, dummyRight);

  group.scale.setScalar(scale * 1.12);
  return {
    group,
    tailPivot,
    leftFin: dummyLeft,
    rightFin: dummyRight,
    lengthUnits: 0.96 * scale,
    animate: (time, swimRate, thrash = 0, airborne = false) => {
      const freq = 6 + swimRate * 8 + thrash * 9 + (airborne ? 6 : 0);
      tailPivot.rotation.x = Math.sin(time * freq) * (0.18 + thrash * 0.28 + (airborne ? 0.25 : 0));
      armPivots[0].rotation.y = Math.sin(time * (freq * 0.5)) * (0.12 + thrash * 0.2);
      armPivots[1].rotation.y = -Math.sin(time * (freq * 0.5)) * (0.12 + thrash * 0.2);
      group.rotation.z = Math.sin(time * (freq * 0.6)) * thrash * 0.18;
    },
  };
}

/**
 * Custom 3D Turtle / Softshell Turtle — Kura-Kura & Labi-Labi
 */
function createTurtleModel(sp: FishSpecies, scale: number, softshell: boolean): FishModelHandle {
  const group = new THREE.Group();
  const shellColor = new THREE.Color(sp.bodyColor);
  const bellyColor = new THREE.Color(sp.bellyColor);
  const skinColor = new THREE.Color(sp.finColor);
  const accentColor = new THREE.Color(sp.accentColor ?? '#d9be56');

  const carapaceMat = new THREE.MeshPhysicalMaterial({
    color: shellColor,
    roughness: softshell ? 0.32 : 0.42,
    metalness: 0.06,
    clearcoat: softshell ? 0.85 : 0.55,
    clearcoatRoughness: 0.22,
  });
  const plastronMat = new THREE.MeshStandardMaterial({ color: bellyColor, roughness: 0.58 });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: 0.44,
    clearcoat: 0.45,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });

  // Domed (Kura-Kura) vs Flat leathery disc (Labi-Labi) carapace shell
  const shellGeo = new THREE.SphereGeometry(0.32, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  shellGeo.scale(softshell ? 1.05 : 0.88, softshell ? 0.32 : 0.56, softshell ? 1.24 : 1.15);
  const shell = new THREE.Mesh(shellGeo, carapaceMat);
  shell.position.y = softshell ? -0.02 : -0.03;
  shell.castShadow = true;
  group.add(shell);

  // Scute edge rim on softshell Labi-Labi
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, softshell ? 0.04 : 0.024, 8, 24),
    softshell ? stripeMat : carapaceMat
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(softshell ? 1.08 : 0.88, softshell ? 1.24 : 1.15, 0.55);
  rim.position.y = -0.01;
  group.add(rim);

  // Belly plastron plate
  const bellyGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.055, 18);
  bellyGeo.scale(softshell ? 0.96 : 0.82, 1, softshell ? 1.12 : 1.05);
  const belly = new THREE.Mesh(bellyGeo, plastronMat);
  belly.position.y = -0.045;
  group.add(belly);

  // Subtle shell ridge keel on Kura-Kura
  if (!softshell) {
    const keel = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.52), stripeMat);
    keel.position.set(0, 0.14, 0);
    group.add(keel);
  }

  // Head & neck (pointed snorkel snout for Labi-Labi!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, softshell ? 0.28 : 0.18, 10), skinMat);
  neck.rotation.x = Math.PI / 2 - 0.1;
  neck.position.set(0, -0.01, softshell ? 0.44 : 0.37);
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), skinMat);
  head.scale.set(0.92, 0.82, 1.22);
  head.position.set(0, 0.005, softshell ? 0.56 : 0.46);
  group.add(head);

  if (softshell) {
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 8), skinMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.012, 0.65);
    group.add(snout);
  } else {
    // Yellow cheek stripes on Kura-Kura
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.12), stripeMat);
      st.position.set(s * 0.058, 0.01, 0.44);
      group.add(st);
    }
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeMat);
    eye.position.set(s * 0.048, 0.032, softshell ? 0.58 : 0.49);
    group.add(eye);
  }

  // 4 paddling legs
  const legGeo = new THREE.BoxGeometry(0.18, 0.048, 0.1);
  const leftFin = new THREE.Mesh(legGeo, skinMat);
  leftFin.position.set(0.28, -0.04, 0.18);
  leftFin.rotation.y = -0.35;
  group.add(leftFin);

  const rightFin = new THREE.Mesh(legGeo, skinMat);
  rightFin.position.set(-0.28, -0.04, 0.18);
  rightFin.rotation.y = 0.35;
  group.add(rightFin);

  const rearLegs: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const rl = new THREE.Mesh(legGeo, skinMat);
    rl.scale.set(0.95, 0.9, 1.15);
    rl.position.set(s * 0.25, -0.045, -0.22);
    rl.rotation.y = s * 0.55;
    rearLegs.push(rl);
    group.add(rl);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.04, -0.34);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.2, 8), skinMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.z = -0.09;
  tailPivot.add(tail);
  group.add(tailPivot);

  group.scale.setScalar(scale * 1.15);
  return {
    group,
    tailPivot,
    leftFin,
    rightFin,
    lengthUnits: (softshell ? 1.04 : 0.85) * scale,
    animate: (time, swimRate, thrash = 0) => {
      const f = 3.2 + swimRate * 5.2 + thrash * 6.5;
      const w = Math.sin(time * f);
      leftFin.rotation.y = -0.35 + w * (0.42 + thrash * 0.25);
      rightFin.rotation.y = 0.35 - w * (0.42 + thrash * 0.25);
      rearLegs[0].rotation.y = -0.55 - w * (0.32 + thrash * 0.22);
      rearLegs[1].rotation.y = 0.55 + w * (0.32 + thrash * 0.22);
      tailPivot.rotation.y = w * (0.28 + thrash * 0.35);
      group.rotation.z = Math.sin(time * f * 0.65) * thrash * 0.14;
    },
  };
}

/**
 * Custom 3D Asian Water Monitor Lizard — Biawak Air (Varanus salvator)
 */
function createLizardModel(sp: FishSpecies, scale: number): FishModelHandle {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(sp.bodyColor),
    roughness: 0.38,
    metalness: 0.08,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(sp.bellyColor), roughness: 0.55 });
  const bandMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(sp.accentColor ?? '#d6b64c'), roughness: 0.45 });

  // Muscular torso
  const torsoGeo = new THREE.SphereGeometry(0.14, 16, 12);
  torsoGeo.scale(0.95, 0.72, 2.75);
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.castShadow = true;
  group.add(torso);

  // Subtle yellow dorsal spot bands
  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.015, 6, 16), bandMat);
    band.position.set(0, 0.01, -0.22 + i * 0.15);
    band.scale.set(0.96, 0.68, 1);
    group.add(band);
  }

  // Pale underside stripe
  const under = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.58), bellyMat);
  under.position.y = -0.07;
  group.add(under);

  // Long muscular neck & tapered reptile head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.09, 0.3, 10), bodyMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, 0.025, 0.44);
  group.add(neck);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.28, 10), bodyMat);
  head.rotation.x = Math.PI / 2;
  head.scale.set(1.05, 1.0, 0.62);
  head.position.set(0, 0.032, 0.68);
  group.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0e0e0c });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeMat);
    e.position.set(s * 0.052, 0.055, 0.63);
    group.add(e);
  }

  // Splayed clawed legs tucked back during swimming
  const legGeo = new THREE.BoxGeometry(0.24, 0.048, 0.08);
  const leftFin = new THREE.Mesh(legGeo, bodyMat);
  leftFin.position.set(0.2, -0.03, 0.2);
  leftFin.rotation.y = -0.55;
  group.add(leftFin);

  const rightFin = new THREE.Mesh(legGeo, bodyMat);
  rightFin.position.set(-0.2, -0.03, 0.2);
  rightFin.rotation.y = 0.55;
  group.add(rightFin);

  const rearL = new THREE.Mesh(legGeo, bodyMat);
  rearL.position.set(0.21, -0.035, -0.2);
  rearL.rotation.y = -0.65;
  group.add(rearL);

  const rearR = new THREE.Mesh(legGeo, bodyMat);
  rearR.position.set(-0.21, -0.035, -0.2);
  rearR.rotation.y = 0.65;
  group.add(rearR);

  // Long powerful yellow-banded swimming tail!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.35);
  const tailSegs: THREE.Group[] = [];
  let parent: THREE.Object3D = tailPivot;
  for (let i = 0; i < 6; i++) {
    const segGroup = new THREE.Group();
    segGroup.position.set(0, 0, i === 0 ? 0 : -0.18);
    const r = 0.075 * (1 - i * 0.13);
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.85, r, 0.2, 8),
      i % 2 === 1 ? bandMat : bodyMat
    );
    seg.rotation.x = Math.PI / 2;
    seg.scale.set(0.65, 1.0, 1.15);
    seg.position.z = -0.1;
    segGroup.add(seg);
    parent.add(segGroup);
    tailSegs.push(segGroup);
    parent = segGroup;
  }
  group.add(tailPivot);

  group.scale.setScalar(scale * 1.1);
  return {
    group,
    tailPivot,
    leftFin,
    rightFin,
    lengthUnits: 1.72 * scale,
    animate: (time, swimRate, thrash = 0, airborne = false) => {
      const f = 4.2 + swimRate * 6.5 + thrash * 8.5 + (airborne ? 5 : 0);
      tailSegs.forEach((sg, i) => {
        sg.rotation.y = Math.sin(time * f - i * 0.55) * (0.2 + thrash * 0.22 + (airborne ? 0.18 : 0));
      });
      group.rotation.z = Math.sin(time * f * 0.6) * (thrash * 0.2 + (airborne ? 0.25 : 0));
      const legWave = Math.sin(time * f) * 0.18;
      leftFin.rotation.y = -0.55 + legWave;
      rightFin.rotation.y = 0.55 - legWave;
    },
  };
}

/**
 * Custom 3D Undulating Water Snake — Ular Air (Acrochordus javanicus)
 */
function createSnakeModel(sp: FishSpecies, scale: number): FishModelHandle {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(sp.bodyColor),
    roughness: 0.34,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });
  const bandMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(sp.accentColor ?? '#242018'),
    roughness: 0.4,
    clearcoat: 0.65,
  });

  // Tapered serpentine head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), bodyMat);
  head.scale.set(0.95, 0.72, 1.45);
  head.position.set(0, 0, 0.46);
  group.add(head);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), eyeMat);
    e.position.set(s * 0.044, 0.022, 0.5);
    group.add(e);
  }

  // Articulated 10-segment sinuous body for smooth S-wave swimming!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, 0.38);
  const segs: THREE.Group[] = [];
  let parent: THREE.Object3D = tailPivot;
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    g.position.set(0, 0, i === 0 ? 0 : -0.13);
    const t = i / 9;
    const r = Math.max(0.016, 0.058 * (1 - t * 0.72) * (0.85 + Math.sin(t * Math.PI) * 0.25));
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.92, r, 0.16, 10),
      i % 2 === 0 ? bodyMat : bandMat
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = -0.07;
    mesh.castShadow = true;
    g.add(mesh);
    parent.add(g);
    segs.push(g);
    parent = g;
  }
  group.add(tailPivot);

  const dummyL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01));
  dummyL.visible = false;
  const dummyR = dummyL.clone();
  group.add(dummyL, dummyR);

  group.scale.setScalar(scale * 1.12);
  return {
    group,
    tailPivot,
    leftFin: dummyL,
    rightFin: dummyR,
    lengthUnits: 1.68 * scale,
    animate: (time, swimRate, thrash = 0, airborne = false) => {
      const f = 5.8 + swimRate * 7.5 + thrash * 10 + (airborne ? 6 : 0);
      segs.forEach((sg, i) => {
        sg.rotation.y = Math.sin(time * f - i * 0.68) * (0.28 + thrash * 0.26 + (airborne ? 0.2 : 0));
      });
      group.rotation.z = Math.sin(time * f * 0.5) * (thrash * 0.26 + (airborne ? 0.3 : 0));
    },
  };
}

/**
 * Builds an anatomically lofted fish body geometry (+Z snout, -Z tail)
 * tailored to every freshwater fish archetype (including featherback, eel, arapaima).
 */
function buildOrganicBodyGeometry(sp: FishSpecies): {
  geo: THREE.BufferGeometry;
  bodyLen: number;
  maxHalfW: number;
  maxHalfHTop: number;
  maxHalfHBot: number;
} {
  const stations = 22;
  const rings = 22;
  const arch = sp.archetype;
  const hRatio = sp.bodyHeightRatio ?? 1.0;
  const wRatio = sp.bodyWidthRatio ?? 1.0;

  const defaultLen =
    arch === 'arapaima'
      ? 1.78
      : arch === 'eel'
        ? 1.58
        : arch === 'tapah'
          ? 1.56
          : arch === 'featherback'
            ? 1.36
            : arch === 'snakehead'
              ? 1.38
              : arch === 'arowana'
                ? 1.38
                : arch === 'predator_bass'
                  ? 1.18
                  : arch === 'catfish'
                    ? 1.16
                    : arch === 'gourami'
                      ? 1.02
                      : arch === 'tilapia'
                        ? 0.94
                        : 1.04;
  const bodyLen = sp.bodyLengthUnits ?? defaultLen;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let maxHalfW = 0.08;
  let maxHalfHTop = 0.09;
  let maxHalfHBot = 0.08;

  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const z = (0.5 - t) * bodyLen;

    let halfW = 0.01;
    let halfHTop = 0.01;
    let halfHBot = 0.01;

    if (arch === 'featherback') {
      // Belida: knife-like flat arched back tapering into thin tail
      const env = Math.pow(Math.sin(Math.pow(t, 0.52) * Math.PI), 0.85);
      const archBack = Math.exp(-Math.pow((t - 0.32) / 0.22, 2)) * 0.075;
      halfW = Math.max(0.007, env * 0.068);
      halfHTop = Math.max(0.008, env * 0.195 + archBack);
      halfHBot = Math.max(0.008, env * 0.235);
    } else if (arch === 'eel') {
      // Tilan: slender undulating spiny eel
      const env = Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.65);
      halfW = Math.max(0.008, env * 0.056);
      halfHTop = Math.max(0.008, env * 0.068);
      halfHBot = Math.max(0.008, env * 0.068);
    } else if (arch === 'arapaima') {
      // Giant armored cylinder widening at head and broad crimson rear
      const env = Math.pow(Math.sin(Math.pow(t, 0.66) * Math.PI), 0.72);
      const broadHead = t < 0.25 ? 0.035 : 0;
      halfW = Math.max(0.012, env * 0.142 + broadHead * 0.6);
      halfHTop = Math.max(0.01, env * 0.128 * (t < 0.28 ? 0.78 : 1.0));
      halfHBot = Math.max(0.01, env * 0.142);
    } else if (arch === 'carp') {
      const env = Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.9);
      const hump = Math.exp(-Math.pow((t - 0.34) / 0.24, 2)) * 0.052 * hRatio;
      halfW = Math.max(0.008, env * 0.105 * wRatio);
      halfHTop = Math.max(0.008, env * 0.255 * hRatio + hump);
      halfHBot = Math.max(0.008, env * 0.232 * hRatio);
    } else if (arch === 'gourami') {
      const env = Math.pow(Math.sin(Math.pow(t, 0.75) * Math.PI), 0.85);
      halfW = Math.max(0.009, env * 0.095);
      halfHTop = Math.max(0.009, env * 0.31);
      halfHBot = Math.max(0.009, env * 0.3);
    } else if (arch === 'tilapia') {
      const env = Math.pow(Math.sin(Math.pow(t, 0.7) * Math.PI), 0.86);
      const forehead = Math.exp(-Math.pow((t - 0.2) / 0.14, 2)) * 0.036;
      halfW = Math.max(0.009, env * 0.104);
      halfHTop = Math.max(0.009, env * 0.24 + forehead);
      halfHBot = Math.max(0.009, env * 0.22);
    } else if (arch === 'predator_bass') {
      const env = Math.pow(Math.sin(Math.pow(t, 0.68) * Math.PI), 0.84);
      const hump = Math.exp(-Math.pow((t - 0.21) / 0.13, 2)) * 0.04;
      halfW = Math.max(0.01, env * 0.118);
      halfHTop = Math.max(0.009, env * 0.195 + hump);
      halfHBot = Math.max(0.009, env * 0.175);
    } else if (arch === 'arowana') {
      const env = Math.pow(Math.sin(Math.pow(t, 0.62) * Math.PI), 0.82);
      const flatBack = t < 0.85 ? 0.62 : 0.9;
      halfW = Math.max(0.008, env * 0.072);
      halfHTop = Math.max(0.008, env * 0.108 * flatBack);
      halfHBot = Math.max(0.009, env * 0.165);
    } else if (arch === 'tapah') {
      const head = Math.exp(-Math.pow((t - 0.16) / 0.15, 2)) * 0.07;
      const env = Math.sin(Math.pow(t, 0.48) * Math.PI);
      const taper = t > 0.35 ? 1 - (t - 0.35) * 0.42 : 1.0;
      halfW = Math.max(0.009, env * 0.15 * taper + head);
      halfHTop = Math.max(0.008, env * 0.125 * (t < 0.28 ? 0.72 : 1.0));
      halfHBot = Math.max(0.008, env * 0.135 * (t < 0.24 ? 0.84 : 1.05));
    } else if (arch === 'catfish') {
      const isPatin =
        sp.id === 'patin_buah' || sp.id === 'patin_siam' || sp.id === 'patin_mekong';
      const env = Math.sin(Math.pow(t, isPatin ? 0.64 : 0.56) * Math.PI);
      const headBroad = isPatin ? 0.015 : Math.exp(-Math.pow((t - 0.16) / 0.14, 2)) * 0.044;
      const flat = !isPatin && t < 0.26 ? 0.76 : 1.0;
      halfW = Math.max(0.01, env * (isPatin ? 0.128 : 0.145) + headBroad);
      halfHTop = Math.max(0.008, env * (isPatin ? 0.162 : 0.125) * flat);
      halfHBot = Math.max(0.008, env * (isPatin ? 0.15 : 0.108) * (t < 0.28 && !isPatin ? 0.72 : 1.0));
    } else {
      const env = Math.pow(Math.sin(Math.pow(t, 0.68) * Math.PI), 0.85);
      const headFlat = t < 0.24 ? 0.74 : 1.0;
      halfW = Math.max(0.009, env * 0.114 + (t < 0.22 ? 0.015 : 0));
      halfHTop = Math.max(0.008, env * 0.102 * headFlat);
      halfHBot = Math.max(0.008, env * 0.098 * (t < 0.24 ? 0.82 : 1.0));
    }

    const gillFlare = Math.exp(-Math.pow((t - 0.24) / 0.045, 2)) * 0.012;
    halfW += gillFlare;

    if (halfW > maxHalfW) maxHalfW = halfW;
    if (halfHTop > maxHalfHTop) maxHalfHTop = halfHTop;
    if (halfHBot > maxHalfHBot) maxHalfHBot = halfHBot;

    for (let j = 0; j <= rings; j++) {
      const a = (j / rings) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = ca * halfW;
      const y = sa >= 0 ? sa * halfHTop : sa * halfHBot;
      const spine = sa > 0.7 && (arch === 'carp' || arch === 'gourami' || arch === 'featherback') ? 0.92 : 1.0;
      positions.push(x * spine, y, z);
      uvs.push(t, 1 - (sa * 0.5 + 0.5));
    }
  }

  const stride = rings + 1;
  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < rings; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, bodyLen, maxHalfW, maxHalfHTop, maxHalfHBot };
}

export function createFishModel(
  species: FishSpeciesId,
  scale = 1.0,
  anisotropy = 4
): FishModelHandle {
  const sp = FISH_SPECIES[species];
  const arch = sp.archetype;

  // Dispatch custom articulated 3D rigs for Haiwan Ajaib (Bonus Creatures)
  if (arch === 'prawn') return createPrawnModel(sp, scale);
  if (arch === 'turtle') return createTurtleModel(sp, scale, false);
  if (arch === 'softshell') return createTurtleModel(sp, scale, true);
  if (arch === 'lizard') return createLizardModel(sp, scale);
  if (arch === 'snake') return createSnakeModel(sp, scale);

  const group = new THREE.Group();
  const pbr = createFishPbrTextures(species, anisotropy);
  const finTex = createFinRayTexture(species, anisotropy);
  const isMetallic = arch === 'carp' || arch === 'arowana' || arch === 'featherback';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(isMetallic ? 0.92 : 0.65, isMetallic ? 0.92 : 0.65),
    roughnessMap: pbr.roughnessMap,
    roughness: isMetallic ? 0.2 : 0.29,
    metalness: sp.id === 'kelisa' ? 0.68 : sp.id === 'pelaga' ? 0.44 : isMetallic ? 0.48 : 0.14,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    iridescence: sp.id === 'kelisa' || sp.id === 'pelaga' ? 0.88 : isMetallic ? 0.52 : arch === 'predator_bass' ? 0.34 : 0.16,
    iridescenceIOR: 1.38,
    iridescenceThicknessRange: [120, 420],
  });

  const finMat = new THREE.MeshPhysicalMaterial({
    map: finTex,
    transparent: true,
    alphaTest: 0.08,
    opacity: 0.92,
    roughness: 0.26,
    metalness: 0.06,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const { geo: bodyGeo, bodyLen, maxHalfW, maxHalfHTop, maxHalfHBot } = buildOrganicBodyGeometry(sp);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x1e1814, roughness: 0.55 });
  const mouthW = arch === 'tapah' ? 0.16 : arch === 'arapaima' ? 0.18 : arch === 'catfish' ? 0.1 : 0.068;
  const mouthY = arch === 'arowana' ? 0.02 : arch === 'catfish' || arch === 'tapah' ? -0.022 : -0.008;
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(mouthW, 0.016, 0.06), mouthMat);
  mouth.position.set(0, mouthY, bodyLen * 0.468);
  group.add(mouth);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -bodyLen * 0.465);
  const tailShape = new THREE.Shape();
  if (sp.id === 'pelaga') {
    // Flowing royal betta veil tail
    tailShape.moveTo(0, 0.06);
    tailShape.bezierCurveTo(-0.18, 0.28, -0.34, 0.3, -0.38, 0);
    tailShape.bezierCurveTo(-0.34, -0.3, -0.18, -0.28, 0, -0.06);
  } else if (
    arch === 'snakehead' ||
    arch === 'arowana' ||
    arch === 'tilapia' ||
    arch === 'gourami' ||
    arch === 'predator_bass' ||
    arch === 'arapaima' ||
    arch === 'eel'
  ) {
    const rad = arch === 'arapaima' ? 0.28 : arch === 'arowana' ? 0.22 : arch === 'eel' ? 0.18 : 0.26;
    const hSpread = arch === 'arapaima' ? 0.22 : arch === 'eel' ? 0.08 : arch === 'tilapia' || arch === 'gourami' ? 0.19 : 0.15;
    tailShape.moveTo(0, 0.048);
    tailShape.bezierCurveTo(-0.14, hSpread, -rad, hSpread * 0.9, -rad, 0);
    tailShape.bezierCurveTo(-rad, -hSpread * 0.9, -0.14, -hSpread, 0, -0.048);
  } else {
    const forkLen = sp.id === 'kelah' || sp.id === 'sebarau' || sp.id === 'patin_siam' || sp.id === 'patin_mekong' ? 0.32 : 0.28;
    const span = sp.id === 'lampam' || sp.id === 'lampam_siam' ? 0.22 : 0.19;
    tailShape.moveTo(0, 0.05);
    tailShape.quadraticCurveTo(-0.18, span * 0.72, -forkLen, span);
    tailShape.quadraticCurveTo(-0.18, 0.04, -0.14, 0);
    tailShape.quadraticCurveTo(-0.18, -0.04, -forkLen, -span);
    tailShape.quadraticCurveTo(-0.18, -span * 0.72, 0, -0.05);
  }
  const tailGeo = new THREE.ShapeGeometry(tailShape);
  const tUv = tailGeo.attributes.uv;
  const tPos = tailGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    tUv.setXY(i, Math.min(1, Math.max(0, -tPos.getX(i) / 0.32)), tPos.getY(i) / 0.44 + 0.5);
  }
  tailGeo.rotateY(Math.PI / 2);
  const tailMesh = new THREE.Mesh(tailGeo, finMat);
  tailPivot.add(tailMesh);
  group.add(tailPivot);

  // Dorsal fin matched to archetype
  const dorsalShape = new THREE.Shape();
  if (arch === 'snakehead' || arch === 'tilapia' || arch === 'gourami' || arch === 'eel' || sp.id === 'keli_afrika' || sp.id === 'keli_kampung') {
    const fH = arch === 'tilapia' || arch === 'gourami' ? 0.14 : arch === 'eel' ? 0.065 : 0.115;
    dorsalShape.moveTo(-bodyLen * 0.32, 0);
    dorsalShape.quadraticCurveTo(-bodyLen * 0.22, fH, -bodyLen * 0.1, fH);
    dorsalShape.lineTo(bodyLen * 0.2, fH * 0.9);
    dorsalShape.quadraticCurveTo(bodyLen * 0.26, fH * 0.6, bodyLen * 0.28, 0);
  } else if (arch === 'arowana' || arch === 'arapaima') {
    dorsalShape.moveTo(-bodyLen * 0.44, 0);
    dorsalShape.quadraticCurveTo(-bodyLen * 0.34, 0.14, -bodyLen * 0.16, 0.1);
    dorsalShape.lineTo(-bodyLen * 0.08, 0);
  } else if (arch === 'predator_bass') {
    dorsalShape.moveTo(-0.26, 0);
    dorsalShape.quadraticCurveTo(-0.18, 0.15, -0.04, 0.1);
    dorsalShape.quadraticCurveTo(0.08, 0.18, 0.2, 0.14);
    dorsalShape.lineTo(0.24, 0);
  } else if (arch === 'featherback') {
    // Iconic tiny featherback dorsal fin perched high on the arched back
    dorsalShape.moveTo(-0.04, 0);
    dorsalShape.quadraticCurveTo(0.02, 0.14, 0.06, 0.12);
    dorsalShape.lineTo(0.08, 0);
  } else if (arch === 'carp') {
    dorsalShape.moveTo(-0.14, 0);
    dorsalShape.quadraticCurveTo(-0.08, 0.22, 0.02, 0.25);
    dorsalShape.quadraticCurveTo(0.11, 0.14, 0.17, 0.02);
    dorsalShape.lineTo(0.18, 0);
  } else {
    dorsalShape.moveTo(-0.02, 0);
    dorsalShape.quadraticCurveTo(0.06, arch === 'tapah' ? 0.12 : 0.18, 0.14, arch === 'tapah' ? 0.14 : 0.19);
    dorsalShape.lineTo(0.2, 0.01);
  }
  const dorsalGeo = new THREE.ShapeGeometry(dorsalShape);
  const dPos = dorsalGeo.attributes.position;
  const dUv = dorsalGeo.attributes.uv;
  for (let i = 0; i < dPos.count; i++) {
    dUv.setXY(i, Math.min(1, Math.max(0, dPos.getY(i) / 0.25)), dPos.getX(i) / 0.72 + 0.5);
  }
  dorsalGeo.rotateY(Math.PI / 2);
  const dorsalMesh = new THREE.Mesh(dorsalGeo, finMat);
  dorsalMesh.position.set(0, maxHalfHTop * 0.84, 0);
  group.add(dorsalMesh);

  if (arch === 'catfish' && sp.id !== 'keli_afrika' && sp.id !== 'keli_kampung') {
    const adShape = new THREE.Shape();
    adShape.moveTo(-0.12, 0);
    adShape.quadraticCurveTo(-0.04, 0.075, 0.08, 0.055);
    adShape.lineTo(0.11, 0);
    const adGeo = new THREE.ShapeGeometry(adShape);
    adGeo.rotateY(Math.PI / 2);
    const adMesh = new THREE.Mesh(adGeo, bodyMat);
    adMesh.position.set(0, maxHalfHTop * 0.62, -bodyLen * 0.26);
    group.add(adMesh);
  }

  const longAnal =
    arch === 'tapah' ||
    arch === 'snakehead' ||
    arch === 'arowana' ||
    arch === 'arapaima' ||
    arch === 'featherback' ||
    arch === 'eel' ||
    sp.id === 'keli_afrika' ||
    sp.id === 'keli_kampung';
  const analGeo = new THREE.PlaneGeometry(
    longAnal ? bodyLen * (arch === 'featherback' ? 0.58 : 0.42) : 0.18,
    arch === 'featherback' ? 0.13 : arch === 'tapah' ? 0.11 : 0.095
  );
  analGeo.rotateY(Math.PI / 2);
  const analMesh = new THREE.Mesh(analGeo, finMat);
  analMesh.position.set(0, -maxHalfHBot * 0.8, -bodyLen * (longAnal ? 0.18 : 0.22));
  group.add(analMesh);

  // Paired pelvic fins (trailing filaments on Kalui, Sepat & Pelaga!)
  const hasFilaments = sp.id === 'kalui' || sp.id === 'sepat' || sp.id === 'pelaga';
  const pelGeo = new THREE.PlaneGeometry(hasFilaments ? 0.24 : 0.1, hasFilaments ? 0.025 : 0.06);
  for (const s of [-1, 1]) {
    const pel = new THREE.Mesh(pelGeo, finMat);
    pel.position.set(s * 0.04, -maxHalfHBot * 0.82, hasFilaments ? 0.06 : -0.01);
    pel.rotation.set(hasFilaments ? 0.45 : 0.7, s * 0.5, -s * 0.4);
    group.add(pel);
  }

  const pecGeo = new THREE.PlaneGeometry(arch === 'arowana' || arch === 'arapaima' ? 0.26 : 0.16, arch === 'arowana' ? 0.1 : 0.085);
  const leftFin = new THREE.Mesh(pecGeo, finMat);
  leftFin.position.set(maxHalfW * 0.86, -0.028, bodyLen * 0.19);
  leftFin.rotation.set(0.28, 0.72, -0.35);
  group.add(leftFin);

  const rightFin = new THREE.Mesh(pecGeo, finMat);
  rightFin.position.set(-maxHalfW * 0.86, -0.028, bodyLen * 0.19);
  rightFin.rotation.set(0.28, -0.72, 0.35);
  group.add(rightFin);

  const eyeRadius = arch === 'catfish' || arch === 'tapah' || arch === 'eel' ? 0.022 : 0.028;
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x161614, roughness: 0.7 });
  const irisColor =
    sp.id === 'temoleh' || sp.id === 'rohu'
      ? 0xd43b2c
      : sp.id === 'peacock_bass'
        ? 0xde6d26
        : arch === 'carp'
          ? 0xe5d396
          : arch === 'snakehead'
            ? 0xd98f36
            : 0xc2a256;
  const irisMat = new THREE.MeshStandardMaterial({
    color: irisColor,
    roughness: 0.22,
    metalness: 0.55,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.34,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const eyeOffsetX = maxHalfW * 0.68;
  const eyeOffsetY = maxHalfHTop * 0.24;
  const eyeZ = bodyLen * 0.355;

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * eyeOffsetX, eyeOffsetY, eyeZ);

    eyeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 1.08, 12, 10), socketMat));
    const iris = new THREE.Mesh(new THREE.CircleGeometry(eyeRadius * 0.9, 14), irisMat);
    iris.position.x = side * eyeRadius * 0.85;
    iris.rotation.y = side * (Math.PI / 2);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.CircleGeometry(eyeRadius * 0.5, 12), pupilMat);
    pupil.position.x = side * eyeRadius * 0.9;
    pupil.rotation.y = side * (Math.PI / 2);
    eyeGroup.add(pupil);

    const cornea = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.98, 12, 10), corneaMat);
    cornea.position.x = side * eyeRadius * 0.38;
    eyeGroup.add(cornea);

    group.add(eyeGroup);
  }

  if (arch === 'catfish' || arch === 'tapah') {
    const barbelMat = new THREE.MeshStandardMaterial({
      color: sp.id === 'baung_ekor_merah' ? 0x26292b : 0x3b321f,
      roughness: 0.55,
    });
    const longScale = arch === 'tapah' ? 1.38 : sp.id === 'baung_ekor_merah' ? 1.25 : 1.0;
    const configs: [number, number, number, number, number, number, number][] = [
      [0.068, -0.008, bodyLen * 0.445, 0.24 * longScale, -0.07, -0.18 * longScale, 0.006],
      [-0.068, -0.008, bodyLen * 0.445, -0.24 * longScale, -0.07, -0.18 * longScale, 0.006],
      [0.044, 0.022, bodyLen * 0.44, 0.09, 0.03, -0.12, 0.0038],
      [-0.044, 0.022, bodyLen * 0.44, -0.09, 0.03, -0.12, 0.0038],
      [0.042, -0.034, bodyLen * 0.45, 0.12, -0.12, -0.06, 0.0046],
      [-0.042, -0.034, bodyLen * 0.45, -0.12, -0.12, -0.06, 0.0046],
      [0.02, -0.038, bodyLen * 0.46, 0.055, -0.105, -0.02, 0.004],
      [-0.02, -0.038, bodyLen * 0.46, -0.055, -0.105, -0.02, 0.004],
    ];
    for (const [x0, y0, z0, dx, dy, dz, radius] of configs) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(x0, y0, z0),
        new THREE.Vector3(x0 + dx * 0.62, y0 + dy * 0.28, z0 + 0.045),
        new THREE.Vector3(x0 + dx, y0 + dy, z0 + dz)
      );
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, radius, 6, false), barbelMat));
    }
  } else if (arch === 'arowana') {
    const barbelMat = new THREE.MeshStandardMaterial({ color: 0xc99c3c, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s * 0.018, 0.005, bodyLen * 0.48),
        new THREE.Vector3(s * 0.032, 0.03, bodyLen * 0.53),
        new THREE.Vector3(s * 0.05, 0.05, bodyLen * 0.56)
      );
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.005, 5, false), barbelMat));
    }
  }

  group.scale.setScalar(scale);

  return {
    group,
    tailPivot,
    leftFin,
    rightFin,
    lengthUnits: bodyLen * scale,
    animate: (time: number, swimRate: number, thrash = 0, airborne = false) => {
      const freq = 4.6 + swimRate * 7.2 + thrash * 8.5 + (airborne ? 6.5 : 0);
      const wave = Math.sin(time * freq);
      const snap = airborne ? Math.sin(time * (freq * 1.35)) : 0;
      const tailAmp = 0.28 + swimRate * 0.26 + thrash * 0.24 + (airborne ? 0.2 : 0);
      tailPivot.rotation.y = wave * tailAmp + snap * 0.14;
      bodyMesh.rotation.y = -wave * (0.055 + swimRate * 0.03 + thrash * 0.1 + (airborne ? 0.08 : 0));
      bodyMesh.rotation.z = (thrash * 0.22 + (airborne ? 0.34 : 0)) * Math.sin(time * (freq * 0.72));
      dorsalMesh.rotation.y = -wave * (0.04 + thrash * 0.09);
      const finSpread = airborne ? 0.55 : thrash * 0.22;
      leftFin.rotation.z = -0.35 - finSpread + Math.sin(time * (4.8 + swimRate * 2 + thrash * 6)) * (0.2 + thrash * 0.18);
      rightFin.rotation.z = 0.35 + finSpread - Math.sin(time * (4.8 + swimRate * 2 + thrash * 6)) * (0.2 + thrash * 0.18);
    },
  };
}
