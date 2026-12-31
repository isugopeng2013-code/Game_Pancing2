import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioEngine } from './audio';
import { ANGLER_FACING_YAW, AnglerModelHandle, AnglerPose, createFishermanModel } from './characters';
import {
  CHARACTERS,
  FISH_LIST,
  FISH_SPECIES,
  getBait,
  getFishFightProfile,
  getLine,
  getLocation,
  getReel,
  getRod,
} from './data';
import { createFishingEnvironment, EnvironmentHandle } from './environment';
import { createFishModel, FishModelHandle } from './fishModels';
import { haptics } from './haptics';
import {
  CameraMode,
  CharacterId,
  FightAudioPhase,
  FightWarningType,
  FishSpecies,
  FishingPhase,
  GameSettings,
  HudSnapshot,
  LineObstacle,
  LiveCatchPayload,
  VisualQuality,
} from './types';

interface SwimmingFish {
  id: number;
  species: FishSpecies;
  weightKg: number;
  lengthCm: number;
  model: FishModelHandle;
  homeX: number;
  homeZ: number;
  phaseOffset: number;
  wanderRadius: number;
  speed: number;
  depthY: number;
  state: 'patrol' | 'approach' | 'nibble' | 'hooked';
}

interface Ripple {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface SplashDrop {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

// Reusable module-scope math helpers (zero per-frame GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _rayOrigin = new THREE.Vector2();
const _waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export type EngineMode = 'menu' | 'character_preview' | 'playing';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCatch: (payload: LiveCatchPayload) => void;
  onCastComplete: () => void;
  onLineBrokenOrLost: (reason: 'lost' | 'snapped', fishName: string | null) => void;
  onFallIn?: (fishName: string | null, penaltyRm: number) => void;
  onContextLost?: () => void;
}

const JETTY_DECK_Y = 0.65;
const LINE_POINTS = 28;
const LINE_OBS_CLEARANCE = 0.11;

/** Closest point on segment AB to P, written into `out` (zero GC). */
function closestPointOnSegment(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  out: THREE.Vector3
): void {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (lenSq > 1e-6) {
    t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  out.set(ax + abx * t, ay + aby * t, az + abz * t);
}

/**
 * Push a 3D line sample point outside a registered obstacle sphere/capsule.
 * Returns penetration depth (> 0) if deflected, else 0.
 */
function projectPointOutOfObstacle(
  p: THREE.Vector3,
  obs: LineObstacle,
  clearance: number,
  closestScratch: THREE.Vector3
): number {
  let cx = 0;
  let cy = 0;
  let cz = 0;
  if (obs.shape === 'sphere') {
    cx = obs.cx;
    cy = obs.cy;
    cz = obs.cz;
  } else {
    closestPointOnSegment(p.x, p.y, p.z, obs.ax, obs.ay, obs.az, obs.bx, obs.by, obs.bz, closestScratch);
    cx = closestScratch.x;
    cy = closestScratch.y;
    cz = closestScratch.z;
  }

  let dx = p.x - cx;
  let dy = p.y - cy;
  let dz = p.z - cz;
  const dist = Math.hypot(dx, dy, dz);
  const minDist = obs.radius + clearance;
  if (dist >= minDist) return 0;

  if (dist < 1e-4) {
    dx = 0;
    dy = 1;
    dz = 0.25;
    const inv = 1 / Math.hypot(dx, dy, dz);
    dx *= inv;
    dy *= inv;
    dz *= inv;
  } else {
    const inv = 1 / dist;
    dx *= inv;
    dy *= inv;
    dz *= inv;
    // Slight upward bias on low river obstacles so line rides over submerged edges smoothly
    if (dy < 0.2 && obs.kind !== 'post') {
      dy = Math.min(0.65, dy + 0.35);
      const norm = 1 / Math.hypot(dx, dy, dz);
      dx *= norm;
      dy *= norm;
      dz *= norm;
    }
  }

  const push = minDist - dist;
  p.x = cx + dx * minDist;
  p.y = Math.max(-0.35, cy + dy * minDist);
  p.z = cz + dz * minDist;
  return push;
}

/** Smoothly pushes fish/bobber XZ coordinates clear of solid rock/log footprints. */
function avoidObstaclesXZ(
  pos: { x: number; z: number },
  bodyRadius: number,
  obstacles: LineObstacle[],
  closestScratch: THREE.Vector3
): void {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.kind === 'post') continue;
    let cx = 0;
    let cz = 0;
    if (obs.shape === 'sphere') {
      if (obs.cy < -0.9) continue;
      cx = obs.cx;
      cz = obs.cz;
    } else {
      closestPointOnSegment(pos.x, 0, pos.z, obs.ax, obs.ay, obs.az, obs.bx, obs.by, obs.bz, closestScratch);
      cx = closestScratch.x;
      cz = closestScratch.z;
    }
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d = Math.hypot(dx, dz);
    const minD = obs.radius + bodyRadius;
    if (d < minD) {
      if (d < 1e-4) {
        pos.z = cz - minD;
      } else {
        pos.x = cx + (dx / d) * minD;
        pos.z = cz + (dz / d) * minD;
      }
    }
  }
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class FishingEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private env: EnvironmentHandle;
  private angler: AnglerModelHandle | null = null;
  private maxAnisotropy: number;
  private isSoftwareGl: boolean;
  private callbacks: EngineCallbacks;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private elapsedTime = 0;
  private hudEmitTimer = 0;

  // Game configuration
  private engineMode: EngineMode = 'menu';
  private cameraMode: CameraMode = 'third';
  private characterId: CharacterId = 'poi';
  private locationId = 'sungai_kinta';
  private rodId = 'rod_kinta_medium';
  private reelId = 'reel_kinta_2500';
  private lineId = 'line_mono_10';
  private baitId = 'cacing';
  private settings: GameSettings;

  // Angler position & controls
  private anglerX = 0;
  private anglerZ = 0.95;
  private readonly anglerBaseZ = 0.95;
  private balance = 1.0; // 0..1 footing balance during tug-of-war
  private tugLean = 0; // -1 (leaning back pulling) .. +1 (dragged forward toward edge)
  private pullBackActive = false;
  private pullBackVibeCooldown = 0;
  private balanceWarnCooldown = 0;
  private fallTimer = 0;
  private readonly fallDuration = 3.2;
  private walkInput = 0; // -1, 0, +1
  private keys = new Set<string>();
  private aimX = 0;
  private aimZ = -13.5;
  private aimZone: 'kiri' | 'tengah' | 'kanan' = 'tengah';
  private aimGapActive = false;
  private aimGapLabel: string | null = null;
  private isGapCast = false;
  private gapCycleIndex = 0;
  private isCharging = false;
  private isReeling = false;
  private crankVelocity = 0; // signed rad/s (+ CW reel in, - CCW ease/slack)
  private crankLastInputTime = -10;
  private crankKeyActive = false;
  private easeKeyActive = false;
  private crankTickAccum = 0;
  private crankHapticCount = 0;
  private rawCrankInput = 0; // un-resisted input angular velocity from player
  private crankResistance = 0; // 0..1 computed load resistance
  private backTorqueRadS = 0; // <= 0 slip/back-spin velocity during surge
  private dragSlipIntensity = 0; // 0..1 active drag slip strength
  private lineVibration = 0; // 0..1.5 dynamic rod tip / line tremor
  private fightWarning: FightWarningType = 'none';
  private warningIntensity = 0;
  private fightStage: FightAudioPhase = 'idle';
  private warningCueCooldown = 0;
  private nearBankVibeCooldown = 0;
  private nearBankSplashCooldown = 0;
  private snagActive = false;
  private snagObstacleLabel: string | null = null;
  private snagSeverity = 0;
  private snagCueCooldown = 0;
  private dragSlipVibeCooldown = 0;
  private linePts: THREE.Vector3[] = Array.from({ length: LINE_POINTS }, () => new THREE.Vector3());
  private lineFixedFlags: boolean[] = Array.from({ length: LINE_POINTS }, () => false);
  private dragLevel = 0.52; // 0.1 - 1.0
  private targetDepthM = 1.8;
  private previewYaw = 0;

  // Fishing state machine
  private phase: FishingPhase = 'idle';
  private castPower = 0;
  private castDir = 1;
  private castTimer = 0;
  private castStart = new THREE.Vector3();
  private castTarget = new THREE.Vector3();
  private castDuration = 0.8;
  private bobberPos = new THREE.Vector3(0, 0, -10);
  private bobberBaseY = 0.02;
  private fishingLine: THREE.Line;
  private linePositions: Float32Array;
  private lineMat: THREE.LineBasicMaterial;
  private baseLineColor = new THREE.Color('#c8d4cc');

  // Bite & fight state
  private waitTimer = 0;
  private nibbleCount = 0;
  private biteTimer = 0;
  private biteDuration = 2.6;
  private tension = 0;
  private highTensionTimer = 0;
  private slackTimer = 0;
  private fishStamina = 1.0;
  private fishSurging = false;
  private surgeTimer = 0;
  private surgeDir = 1;
  private thrashActive = false;
  private thrashIntensity = 0;
  private thrashTimer = 0;
  private thrashPhase = 0;
  private thrashVibeCooldown = 0;
  private thrashSplashCooldown = 0;
  private lateralFlipTimer = 0;
  private jumpActive = false;
  private jumpTimer = 0;
  private jumpDuration = 0.72;
  private jumpHeight = 0.9;
  private jumpCooldown = 2.6;
  private jumpVx = 0;
  private jumpVz = 0;
  private jumpTwistRate = 8.0;
  private jumpPeakSplashed = false;
  private jumpRecoveryTimer = 0;
  private currentFightCue: string | null = null;
  private hookedFish: SwimmingFish | null = null;
  private activeFish: SwimmingFish[] = [];
  private nextFishId = 1;
  private caughtDisplayMesh: THREE.Group | null = null;
  private statusText = 'Halakan ke Sungai Kinta dan tahan Lontar untuk mula.';
  private runVibeCooldown = 0;

  // Effects pools
  private ripples: Ripple[] = [];
  private drops: SplashDrop[] = [];
  private rippleGeo = new THREE.RingGeometry(0.18, 0.25, 28);
  private dropGeo = new THREE.SphereGeometry(0.045, 6, 6);
  private dropMat = new THREE.MeshBasicMaterial({ color: 0xe6f0ee, transparent: true, opacity: 0.8 });
  private raycaster = new THREE.Raycaster();

  // Camera smoothing
  private camPos = new THREE.Vector3(0.4, 2.55, 5.2);
  private camLook = new THREE.Vector3(0, 1.35, -3.5);
  private screenShake = 0;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialCharacter: CharacterId,
    rodId: string,
    reelId: string,
    lineId: string,
    baitId: string,
    callbacks: EngineCallbacks,
    initialLocationId = 'sungai_kinta'
  ) {
    this.container = container;
    this.settings = initialSettings;
    this.characterId = initialCharacter;
    this.locationId = initialLocationId;
    this.rodId = rodId;
    this.reelId = reelId;
    this.lineId = lineId;
    this.baitId = baitId;
    this.cameraMode = initialSettings.cameraDefault;
    this.callbacks = callbacks;
    this.statusText = `Halakan ke ${getLocation(this.locationId).name} dan tahan Lontar untuk mula.`;

    this.isSoftwareGl = detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 220);
    this.camera.position.copy(this.camPos);

    this.env = createFishingEnvironment(this.locationId, this.maxAnisotropy);
    this.scene.add(this.env.group);
    this.env.setQuality(initialSettings.visualQuality);
    this.env.updateAtmosphere(initialSettings.timeOfDay, initialSettings.weather, this.scene);
    this.applyQualityToRenderer(initialSettings.visualQuality);
    this.applyExposure(initialSettings);

    // Fishing line buffer
    this.linePositions = new Float32Array(LINE_POINTS * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(this.linePositions, 3));
    this.baseLineColor.set(getLine(this.lineId).color);
    this.lineMat = new THREE.LineBasicMaterial({ color: this.baseLineColor.clone(), transparent: true, opacity: 0.86 });
    this.fishingLine = new THREE.Line(lineGeo, this.lineMat);
    this.fishingLine.frustumCulled = false;
    this.fishingLine.visible = false;
    this.scene.add(this.fishingLine);

    this.rebuildAngler();
    this.spawnInitialFish();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.emitHud();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.engineMode !== 'playing') return;
    if (this.phase !== 'idle' && this.phase !== 'charging') return;
    this.handlePointerMove(e);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.engineMode === 'character_preview') {
      if (e.buttons === 1) {
        this.previewYaw += e.movementX * 0.01;
      }
      return;
    }
    if (this.engineMode !== 'playing') return;
    if (this.phase !== 'idle' && this.phase !== 'charging') return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayOrigin.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _rayOrigin.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayOrigin, this.camera);
    const hit = this.raycaster.ray.intersectPlane(_waterPlane, _v1);
    if (hit) {
      this.aimX = THREE.MathUtils.clamp(hit.x, -16, 16);
      this.aimZ = THREE.MathUtils.clamp(hit.z, -24, -4.2);
      this.updateAimMetadata();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.engineMode !== 'playing') return;
    this.keys.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
      if (this.phase === 'idle') {
        this.startChargeCast();
      } else if (this.phase === 'bite') {
        this.attemptHook();
      } else if (this.phase === 'floating' || this.phase === 'nibble' || this.phase === 'fighting') {
        // Space eases/slacks the line during fight or wait
        this.easeKeyActive = true;
        this.rawCrankInput = -3.4;
        this.crankVelocity = -3.4;
        this.crankLastInputTime = this.elapsedTime;
      } else if (this.phase === 'caught' || this.phase === 'lost' || this.phase === 'snapped') {
        this.resetToIdle();
      }
    } else if (e.code === 'KeyR' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (this.phase === 'floating' || this.phase === 'nibble' || this.phase === 'fighting') {
        this.crankKeyActive = true;
        this.setCrankVelocity(12.5);
      }
    } else if (e.code === 'KeyW' || e.code === 'Equal') {
      this.adjustDrag(0.08);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Minus') {
      this.adjustDrag(-0.08);
    } else if (e.code === 'KeyQ') {
      this.retrieveLineEarly();
    } else if (e.code === 'KeyX') {
      this.cycleDepth();
    } else if (e.code === 'Digit1' && (this.phase === 'idle' || this.phase === 'charging')) {
      this.setAimPreset('kiri');
    } else if (e.code === 'Digit2' && (this.phase === 'idle' || this.phase === 'charging')) {
      this.setAimPreset('tengah');
    } else if (e.code === 'Digit3' && (this.phase === 'idle' || this.phase === 'charging')) {
      this.setAimPreset('kanan');
    } else if (e.code === 'KeyG' && (this.phase === 'idle' || this.phase === 'charging')) {
      this.aimAtGap();
    } else if (
      (e.code === 'KeyB' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') &&
      this.phase === 'fighting'
    ) {
      this.setPullBack(true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'Space') {
      if (this.phase === 'charging') {
        this.releaseCast();
      }
      this.easeKeyActive = false;
    } else if (e.code === 'KeyR' || e.code === 'ArrowUp') {
      this.crankKeyActive = false;
    } else if (e.code === 'KeyB' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.setPullBack(false);
    }
  };

  private resetAnglerOrientation(resetFlex = false): void {
    this.tugLean = 0;
    this.anglerZ = this.anglerBaseZ;
    if (!this.angler) return;
    this.angler.root.position.set(this.anglerX, JETTY_DECK_Y, this.anglerZ);
    this.angler.resetOrientation(resetFlex);
  }

  private rebuildAngler(): void {
    if (this.angler) {
      this.scene.remove(this.angler.root);
    }
    const charSpec = CHARACTERS[this.characterId];
    const rod = getRod(this.rodId);
    const reel = getReel(this.reelId);
    this.angler = createFishermanModel(charSpec, rod, reel, this.maxAnisotropy);
    // Stand upright facing the river (-Z)
    this.angler.setFirstPersonVisibility(this.engineMode === 'playing' && this.cameraMode === 'first');
    this.resetAnglerOrientation(true);
    this.scene.add(this.angler.root);
  }

  private getLocationSpeciesPool(): FishSpecies[] {
    const poolMap: Record<string, (keyof typeof FISH_SPECIES)[]> = {
      // Sungai Kinta: classic Perak river native hotspot + udang galah, turtles & giant Asian species
      sungai_kinta: [
        'lampam', 'baung', 'sebarau', 'tengalan', 'kerai', 'jelawat', 'loma', 'haruan',
        'patin_buah', 'kelah', 'lampam_siam', 'tilapia_hitam', 'bujuk', 'baung_ekor_merah',
        'seluang', 'tengas', 'belida', 'rohu', 'udang_galah', 'labi_labi', 'biawak',
      ],
      // Lombong Dolah: deep mining lake predators, giant invasives & bonus reptiles
      lombong_dolah: [
        'toman', 'haruan', 'baung', 'peacock_bass', 'baung_ekor_merah', 'patin_siam',
        'keli_afrika', 'tilapia_hitam', 'kelabau', 'jelawat_siam',
        'ketutu', 'pacu', 'tongsan_kasar', 'patin_mekong', 'arapaima', 'biawak', 'ular_air',
      ],
      // Lombong Hasan Lembu: open cast lake with carp, barbs, catfish & silver/bighead carp
      lombong_hasan: [
        'kelabau', 'lampam_siam', 'jelawat_siam', 'tilapia_hitam', 'patin_siam', 'baung',
        'kalui', 'lampam', 'haruan', 'peacock_bass', 'keli_afrika',
        'puyu', 'keli_kampung', 'rohu', 'ikan_mas', 'tongsan_halus', 'pacu', 'kura_kura',
      ],
      // Lombong Teratai – Opah Nik: calm lotus pond home to small fighters, Kelisa, turtles & snakes
      lombong_teratai: [
        'haruan', 'bujuk', 'kalui', 'lampam', 'tilapia_hitam', 'peacock_bass', 'kelisa',
        'baung', 'loma', 'toman',
        'puyu', 'sepat', 'pelaga', 'seluang', 'keli_kampung', 'belida', 'kura_kura', 'ular_air',
      ],
      // Lombong Depan Rumah Ngah Alip: kampung pond with small natives, carp & bonus prawn/turtle
      lombong_ngah_alip: [
        'lampam', 'lampam_siam', 'tilapia_hitam', 'kalui', 'loma', 'baung', 'haruan',
        'kerai', 'tengalan', 'jelawat_siam',
        'puyu', 'sepat', 'pelaga', 'seluang', 'ikan_mas', 'rohu', 'udang_galah', 'kura_kura',
      ],
      // Lombong Kongsi: deep expansive mining lake for Asian trophy monsters
      lombong_kongsi: [
        'toman', 'peacock_bass', 'tapah', 'patin_siam', 'kelabau', 'baung_ekor_merah',
        'jelawat_siam', 'baung', 'haruan', 'tilapia_hitam', 'keli_afrika',
        'tongsan_halus', 'tongsan_kasar', 'pacu', 'patin_mekong', 'arapaima', 'biawak', 'labi_labi',
      ],
      // Takungan Tepi Landasan Kereta Api: ambush cover for snakeheads, eels, catfish & water snakes
      takungan_landasan: [
        'haruan', 'bujuk', 'toman', 'keli_afrika', 'tilapia_hitam', 'peacock_bass',
        'baung', 'loma', 'lampam_siam',
        'puyu', 'sepat', 'keli_kampung', 'tilan', 'ketutu', 'belida', 'ular_air', 'kura_kura',
      ],
      // Lubuk Reba Lama: wild jungle river bend — prime home for giants, natives & rare bonus creatures
      lubuk_reba_lama: [
        'kelah', 'temoleh', 'sebarau', 'tapah', 'patin_buah', 'kerai', 'tengalan',
        'jelawat', 'baung', 'bujuk', 'lampam', 'toman',
        'tengas', 'tilan', 'ketutu', 'belida', 'udang_galah', 'labi_labi', 'biawak', 'ular_air', 'arapaima',
      ],
    };
    const ids = poolMap[this.locationId];
    return ids ? ids.map((id) => FISH_SPECIES[id]) : FISH_LIST;
  }

  private getLocationCurrentX(): number {
    const baseMap: Record<string, number> = {
      lubuk_reba_lama: 0.56,
      sungai_kinta: 0.46,
      lombong_kongsi: 0.24,
      takungan_landasan: 0.22,
      lombong_dolah: 0.18,
      lombong_hasan: 0.16,
      lombong_ngah_alip: 0.09,
      lombong_teratai: 0.05,
    };
    const base = baseMap[this.locationId] ?? 0.2;
    const weatherMult = this.settings.weather === 'rain' ? 1.45 : this.settings.weather === 'cloudy' ? 1.12 : 1.0;
    const gust = Math.sin(this.elapsedTime * 0.35 + (this.locationId.length % 5)) * 0.28 + 0.72;
    return base * weatherMult * gust;
  }

  private pickWeightedLocationSpecies(): FishSpecies {
    const pool = this.getLocationSpeciesPool();
    let total = 0;
    for (const sp of pool) {
      total += sp.rarityWeight ?? 1.0;
    }
    let r = Math.random() * total;
    for (const sp of pool) {
      r -= sp.rarityWeight ?? 1.0;
      if (r <= 0) return sp;
    }
    return pool[0];
  }

  private spawnInitialFish(): void {
    this.activeFish.forEach((f) => this.scene.remove(f.model.group));
    this.activeFish = [];
    const pool = this.getLocationSpeciesPool();
    // Guarantee strong variety across small, giant & bonus species on load
    const count = 14;
    for (let i = 0; i < count; i++) {
      const species =
        i < Math.min(7, pool.length) ? pool[i] : this.pickWeightedLocationSpecies();
      this.spawnFish(species);
    }
  }

  private spawnFish(species: FishSpecies): SwimmingFish {
    const sizeT = Math.pow(Math.random(), 1.3);
    const weightKg = Number(
      THREE.MathUtils.lerp(species.minWeightKg, species.maxWeightKg, sizeT).toFixed(2)
    );
    const lengthCm = Math.round(
      THREE.MathUtils.lerp(species.minLengthCm, species.maxLengthCm, sizeT)
    );
    let visualScale = 0.54 + sizeT * 0.68;
    if (species.id === 'pelaga' || species.id === 'seluang') {
      visualScale = 0.34 + sizeT * 0.24;
    } else if (species.id === 'puyu' || species.id === 'sepat' || species.id === 'udang_galah') {
      visualScale = 0.42 + sizeT * 0.3;
    } else if (
      species.id === 'arapaima' ||
      species.id === 'patin_mekong' ||
      species.id === 'tapah' ||
      species.id === 'biawak'
    ) {
      visualScale = 0.92 + sizeT * 0.62;
    } else if (species.id === 'ular_air' || species.id === 'tongsan_kasar' || species.id === 'tongsan_halus') {
      visualScale = 0.78 + sizeT * 0.52;
    }
    const model = createFishModel(species.id, visualScale, this.maxAnisotropy);

    // Natural Kampung Pisang habitat depth zones driven by species profile
    let homeX = (Math.random() - 0.5) * 20;
    let homeZ = -7 - Math.random() * 14;
    let depthY = -0.35;

    if (species.depthZone === 'bottom') {
      homeX = -10 + Math.random() * 18;
      homeZ = -10 - Math.random() * 12;
      depthY = -0.62;
    } else if (species.depthZone === 'surface') {
      homeX = Math.random() < 0.5 ? -11 + Math.random() * 7 : 4 + Math.random() * 8;
      homeZ = -6.5 - Math.random() * 15;
      depthY = -0.22;
    } else {
      homeX = (Math.random() - 0.5) * 18;
      homeZ = -8 - Math.random() * 12;
      depthY = -0.38;
    }

    model.group.position.set(homeX, depthY, homeZ);
    this.scene.add(model.group);

    const fish: SwimmingFish = {
      id: this.nextFishId++,
      species,
      weightKg,
      lengthCm,
      model,
      homeX,
      homeZ,
      phaseOffset: Math.random() * Math.PI * 2,
      wanderRadius: 2.2 + Math.random() * 2.8,
      speed: species.swimSpeed * (0.85 + Math.random() * 0.35),
      depthY,
      state: 'patrol',
    };
    this.activeFish.push(fish);
    return fish;
  }

  private spawnRipple(x: number, z: number, maxScale = 3.2, maxAge = 1.4): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd9e8e4,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.rippleGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    this.scene.add(mesh);
    this.ripples.push({ mesh, age: 0, maxAge, maxScale });
  }

  private spawnSplashDrops(x: number, z: number, count = 10, power = 1.0): void {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.dropGeo, this.dropMat);
      mesh.position.set(x, 0.08, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 1.4) * power;
      this.scene.add(mesh);
      this.drops.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: (2.2 + Math.random() * 2.4) * power,
        vz: Math.sin(angle) * spd,
        age: 0,
        maxAge: 0.45 + Math.random() * 0.25,
      });
    }
  }

  // ---- PUBLIC API FOR REACT HUD & MENUS ----

  public setMode(mode: EngineMode): void {
    this.engineMode = mode;
    if (mode !== 'character_preview') {
      this.previewYaw = 0;
    }
    this.angler?.setFirstPersonVisibility(mode === 'playing' && this.cameraMode === 'first');
    this.env.targetRing.visible = mode === 'playing' && (this.phase === 'idle' || this.phase === 'charging');
  }

  public setCharacter(id: CharacterId): void {
    if (this.characterId === id) return;
    this.characterId = id;
    this.rebuildAngler();
  }

  public setLocation(locationId: string): void {
    const resolved = getLocation(locationId).id;
    if (this.locationId === resolved && this.env.locationId === resolved) return;
    this.locationId = resolved;

    // Tear down & dispose previous environment safely
    this.scene.remove(this.env.group);
    this.env.dispose();

    // Build distinct 3D environment for the selected Kampung Pisang spot
    this.env = createFishingEnvironment(resolved, this.maxAnisotropy);
    this.scene.add(this.env.group);
    this.env.setQuality(this.settings.visualQuality);
    this.env.updateAtmosphere(this.settings.timeOfDay, this.settings.weather, this.scene);
    this.applyExposure(this.settings);

    // Reset player & fish positions safely on the new casting deck
    this.anglerX = 0;
    this.aimX = 0;
    this.aimZ = -13.5;
    this.gapCycleIndex = 0;
    this.updateAimMetadata();
    this.angler?.root.position.set(this.anglerX, JETTY_DECK_Y, this.anglerZ);
    this.angler?.setFirstPersonVisibility(this.engineMode === 'playing' && this.cameraMode === 'first');
    this.spawnInitialFish();
    this.resetToIdle();
  }

  public setEquipment(rodId: string, reelId: string, lineId: string, baitId: string): void {
    this.rodId = rodId;
    this.reelId = reelId;
    this.lineId = lineId;
    this.baitId = baitId;
    this.angler?.setRodVisual(getRod(rodId), getReel(reelId));
    this.baseLineColor.set(getLine(lineId).color);
    this.lineMat.color.copy(this.baseLineColor);
  }

  private applyQualityToRenderer(quality: VisualQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
    }
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.renderer.setSize(w, h);
  }

  private applyExposure(settings: GameSettings): void {
    const base =
      settings.timeOfDay === 'noon'
        ? 0.96
        : settings.timeOfDay === 'morning'
          ? 1.04
          : settings.timeOfDay === 'afternoon'
            ? 1.08
            : settings.timeOfDay === 'dusk'
              ? 1.14
              : 1.24;
    const weatherAdj = settings.weather === 'rain' ? 0.95 : settings.weather === 'cloudy' ? 0.98 : 1.0;
    this.renderer.toneMappingExposure = base * weatherAdj;
  }

  public setSettings(settings: GameSettings): void {
    const qualityChanged = settings.visualQuality !== this.settings.visualQuality;
    this.settings = settings;
    if (qualityChanged) {
      this.applyQualityToRenderer(settings.visualQuality);
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.env.setQuality(settings.visualQuality);
    this.env.updateAtmosphere(settings.timeOfDay, settings.weather, this.scene);
    this.applyExposure(settings);
    audioEngine.applySettings(settings);
  }

  private getObstacleCenterXZ(obs: LineObstacle): { x: number; z: number; r: number } {
    if (obs.shape === 'sphere') {
      return { x: obs.cx, z: obs.cz, r: obs.radius };
    }
    return {
      x: (obs.ax + obs.bx) * 0.5,
      z: (obs.az + obs.bz) * 0.5,
      r: obs.radius + Math.hypot(obs.bx - obs.ax, obs.bz - obs.az) * 0.35,
    };
  }

  private evaluateAimGap(x: number, z: number): { active: boolean; label: string | null } {
    let nearRock = 0;
    let nearWood = 0;
    let overlapping = false;
    for (let i = 0; i < this.env.obstacles.length; i++) {
      const obs = this.env.obstacles[i];
      if (obs.kind === 'post') continue;
      let cx = 0;
      let cz = 0;
      if (obs.shape === 'sphere') {
        cx = obs.cx;
        cz = obs.cz;
      } else {
        closestPointOnSegment(x, 0, z, obs.ax, obs.ay, obs.az, obs.bx, obs.by, obs.bz, _v3);
        cx = _v3.x;
        cz = _v3.z;
      }
      const dist = Math.hypot(x - cx, z - cz);
      if (dist < obs.radius + 0.16) {
        overlapping = true;
      } else if (dist <= obs.radius + 3.2) {
        if (obs.kind === 'rock') nearRock++;
        else nearWood++;
      }
    }
    if (overlapping) return { active: false, label: null };
    if (nearRock >= 1 && nearWood >= 1) return { active: true, label: 'Celah Batu & Reba' };
    if (nearRock >= 2) return { active: true, label: 'Celah Batu' };
    if (nearWood >= 2) return { active: true, label: 'Celah Reba' };
    if (nearRock >= 1) return { active: true, label: 'Tepi Batu' };
    if (nearWood >= 1) return { active: true, label: 'Tepi Reba' };
    return { active: false, label: null };
  }

  private updateAimMetadata(): void {
    this.aimZone = this.aimX < -3.2 ? 'kiri' : this.aimX > 3.2 ? 'kanan' : 'tengah';
    const gap = this.evaluateAimGap(this.aimX, this.aimZ);
    this.aimGapActive = gap.active;
    this.aimGapLabel = gap.label;
  }

  public setAimPreset(zone: 'kiri' | 'tengah' | 'kanan'): void {
    if (this.phase !== 'idle' && this.phase !== 'charging') return;
    if (zone === 'kiri') {
      this.aimX = -9.2;
      this.aimZ = -13.2;
    } else if (zone === 'kanan') {
      this.aimX = 9.2;
      this.aimZ = -13.2;
    } else {
      this.aimX = 0;
      this.aimZ = -13.8;
    }
    const safe = { x: this.aimX, z: this.aimZ };
    avoidObstaclesXZ(safe, 0.52, this.env.obstacles, _v3);
    this.aimX = THREE.MathUtils.clamp(safe.x, -15.2, 15.2);
    this.aimZ = THREE.MathUtils.clamp(safe.z, -22.5, -4.6);
    this.updateAimMetadata();
    const label = zone === 'kiri' ? 'Kiri' : zone === 'kanan' ? 'Kanan' : 'Tengah';
    this.statusText = this.aimGapActive && this.aimGapLabel
      ? `Sasaran ${label} · ${this.aimGapLabel} (+25% peluang ragut).`
      : `Sasaran lontaran: ${label}. Tahan Lontar untuk melempar.`;
    this.emitHud();
  }

  public aimAtGap(): void {
    if (this.phase !== 'idle' && this.phase !== 'charging') return;
    const playable = this.env.obstacles.filter((o) => {
      if (o.kind === 'post') return false;
      const c = this.getObstacleCenterXZ(o);
      return c.z <= -4.4 && c.z >= -23.0 && Math.abs(c.x) <= 15.5;
    });

    const candidates: { x: number; z: number; label: string; score: number }[] = [];
    for (let i = 0; i < playable.length; i++) {
      const a = this.getObstacleCenterXZ(playable[i]);
      for (let j = i + 1; j < playable.length; j++) {
        const b = this.getObstacleCenterXZ(playable[j]);
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        if (dist < 2.2 || dist > 11.5) continue;
        const mx = THREE.MathUtils.clamp((a.x + b.x) * 0.5, -14.8, 14.8);
        const mz = THREE.MathUtils.clamp((a.z + b.z) * 0.5, -22.2, -5.0);
        const ev = this.evaluateAimGap(mx, mz);
        if (!ev.active || !ev.label) continue;
        const dedup = candidates.some((c) => Math.hypot(c.x - mx, c.z - mz) < 2.1);
        if (dedup) continue;
        candidates.push({
          x: mx,
          z: mz,
          label: ev.label,
          score: (dist >= 2.8 && dist <= 7.0 ? 2 : 1) + (ev.label === 'Celah Batu & Reba' ? 1.5 : 0),
        });
      }
    }

    if (candidates.length === 0) {
      // Fallback: place cleanly beside the nearest boulder or submerged log
      if (playable.length > 0) {
        const ref = this.getObstacleCenterXZ(playable[this.gapCycleIndex % playable.length]);
        this.gapCycleIndex++;
        const offsetX = ref.x > 0 ? -ref.r - 1.3 : ref.r + 1.3;
        this.aimX = THREE.MathUtils.clamp(ref.x + offsetX, -14.5, 14.5);
        this.aimZ = THREE.MathUtils.clamp(ref.z, -21.5, -5.2);
      } else {
        this.aimX = 0;
        this.aimZ = -13.5;
      }
    } else {
      candidates.sort((a, b) => b.score - a.score);
      const pick = candidates[this.gapCycleIndex % candidates.length];
      this.gapCycleIndex++;
      this.aimX = pick.x;
      this.aimZ = pick.z;
    }

    this.updateAimMetadata();
    this.statusText = this.aimGapLabel
      ? `Sasaran tepat: ${this.aimGapLabel}! (+25% peluang ragut).`
      : 'Sasaran celah batu/kayu dipilih. Tahan Lontar!';
    this.emitHud();
  }

  public cycleDepth(): void {
    const presets = [0.6, 1.2, 1.8, 2.5, 3.2];
    const idx = presets.findIndex((v) => Math.abs(v - this.targetDepthM) < 0.08);
    this.targetDepthM = presets[(idx + 1) % presets.length];
    this.statusText = `Kedalaman umpan ditetapkan pada ${this.targetDepthM.toFixed(1)} m.`;
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.angler?.setFirstPersonVisibility(
      this.engineMode === 'playing' && mode === 'first' && this.phase !== 'caught'
    );
  }

  public setWalkInput(dir: number): void {
    this.walkInput = dir;
  }

  public setPullBack(active: boolean): void {
    this.pullBackActive = active && this.phase === 'fighting';
    if (this.pullBackActive) {
      haptics.pullBack(this.settings.hapticsEnabled);
    }
  }

  public triggerShake(intensity = 0.58): void {
    this.screenShake = Math.max(this.screenShake, Math.max(0, Math.min(1.2, intensity)));
  }

  public adjustDrag(delta: number): void {
    this.dragLevel = THREE.MathUtils.clamp(this.dragLevel + delta, 0.1, 1.0);
    this.emitHud();
  }

  public setDragLevel(value: number): void {
    this.dragLevel = THREE.MathUtils.clamp(value, 0.1, 1.0);
    this.emitHud();
  }

  public startChargeCast(): void {
    if (this.phase !== 'idle') return;
    audioEngine.unlock();
    this.phase = 'charging';
    this.isCharging = true;
    this.castPower = 0.12;
    this.castDir = 1;
    this.statusText = this.aimGapActive && this.aimGapLabel
      ? `Lepaskan untuk lontar tepat ke ${this.aimGapLabel}!`
      : `Lepaskan untuk melontar ke ${getLocation(this.locationId).name}.`;
    this.emitHud();
  }

  public releaseCast(): void {
    if (this.phase !== 'charging') return;
    this.isCharging = false;
    this.phase = 'casting';
    this.castTimer = 0;

    const rod = getRod(this.rodId);
    const charSpec = CHARACTERS[this.characterId];
    const maxDist = Math.min(24.5, rod.castRangeM * (0.72 + charSpec.castBonus));
    const dist = THREE.MathUtils.lerp(5.5, maxDist, this.castPower);

    const dx = this.aimX - this.anglerX;
    const dz = this.aimZ - this.anglerZ;
    const angle = Math.atan2(dx, dz);

    const tx = THREE.MathUtils.clamp(this.anglerX + Math.sin(angle) * dist, -15.5, 15.5);
    const tz = THREE.MathUtils.clamp(this.anglerZ + Math.cos(angle) * dist, -23.5, -4.2);
    const safeCast = { x: tx, z: tz };
    avoidObstaclesXZ(safeCast, 0.45, this.env.obstacles, _v3);
    this.isGapCast = this.evaluateAimGap(safeCast.x, safeCast.z).active;

    this.angler?.getRodTipWorldPosition(this.castStart);
    this.castTarget.set(safeCast.x, 0.02, safeCast.z);
    this.castDuration = 0.45 + this.castPower * 0.48;
    this.env.bobberGroup.visible = true;
    this.env.bobberGroup.position.copy(this.castStart);
    this.fishingLine.visible = true;
    this.statusText = this.isGapCast ? 'Melontar tepat ke celah batu/reba...' : 'Sedang melontar...';

    audioEngine.playCastWhoosh(this.castPower);
    haptics.cast(this.settings.hapticsEnabled);
    this.callbacks.onCastComplete();
    this.emitHud();
  }

  public attemptHook(): void {
    if (this.phase !== 'bite' || !this.hookedFish) return;
    this.phase = 'fighting';
    this.tension = 0.42;
    this.highTensionTimer = 0;
    this.slackTimer = 0;
    this.fishStamina = 1.0;
    this.fishSurging = true;
    this.surgeTimer = 1.6;
    this.surgeDir = Math.random() < 0.5 ? -1 : 1;
    this.thrashActive = true;
    this.thrashIntensity = 0.65;
    this.thrashTimer = 1.1;
    this.thrashPhase = 0;
    this.thrashVibeCooldown = 0.35;
    this.thrashSplashCooldown = 0.25;
    this.lateralFlipTimer = 0.9;
    this.jumpActive = false;
    this.jumpTimer = 0;
    this.jumpCooldown = 1.4 + Math.random() * 1.4;
    this.jumpPeakSplashed = false;
    this.jumpRecoveryTimer = 0;
    this.currentFightCue = 'Meronta Kuat!';
    this.balance = 1.0;
    this.tugLean = 0.25;
    this.pullBackActive = false;
    this.anglerZ = this.anglerBaseZ;
    this.balanceWarnCooldown = 0.4;
    this.screenShake = 0.54;
    this.fightStage = 'hookset';
    this.fightWarning = 'thrash';
    this.warningIntensity = 0.65;
    this.warningCueCooldown = 0.5;
    this.statusText = `Kena ${this.hookedFish.species.localName}! Kawal brek & pusing mesin!`;

    audioEngine.playHookSet();
    haptics.hookset(this.settings.hapticsEnabled);
    this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 5.2, 1.8);
    this.spawnSplashDrops(this.bobberPos.x, this.bobberPos.z, 18, 1.3);
    this.emitHud();
  }

  public setReeling(active: boolean): void {
    this.isReeling = active;
    if (active) {
      this.setCrankVelocity(12.0);
    } else if (!this.crankKeyActive) {
      this.rawCrankInput = 0;
      this.crankVelocity = 0;
    }
  }

  public setCrankVelocity(radPerSec: number): void {
    const clamped = THREE.MathUtils.clamp(radPerSec, -12, 22);
    this.rawCrankInput = clamped;
    this.crankLastInputTime = this.elapsedTime;
    if (this.phase !== 'fighting') {
      this.crankVelocity = clamped;
    }
    this.isReeling = clamped > 0.35;
  }

  public setEasing(active: boolean): void {
    this.easeKeyActive = active;
    if (active) {
      this.rawCrankInput = -3.8;
      this.crankVelocity = -3.8;
      this.crankLastInputTime = this.elapsedTime;
      this.isReeling = false;
    } else if (!this.crankKeyActive) {
      this.rawCrankInput = 0;
      if (this.phase !== 'fighting') this.crankVelocity = 0;
    }
  }

  public landFish(): void {
    if (!this.hookedFish) return;
    if (this.phase !== 'fighting' && this.phase !== 'landing') return;
    const dist = this.getLineDistance();
    if (dist > 3.8) return;
    this.completeCatch();
  }

  public retrieveLineEarly(): void {
    if (this.phase === 'floating' || this.phase === 'nibble' || this.phase === 'bite') {
      this.resetToIdle();
    }
  }

  public resetToIdle(): void {
    this.phase = 'idle';
    this.isCharging = false;
    this.isReeling = false;
    this.rawCrankInput = 0;
    this.crankVelocity = 0;
    this.crankResistance = 0;
    this.backTorqueRadS = 0;
    this.dragSlipIntensity = 0;
    this.lineVibration = 0;
    this.fightWarning = 'none';
    this.warningIntensity = 0;
    this.fightStage = 'idle';
    this.snagActive = false;
    this.snagObstacleLabel = null;
    this.snagSeverity = 0;
    this.thrashActive = false;
    this.thrashIntensity = 0;
    this.jumpActive = false;
    this.jumpTimer = 0;
    this.jumpRecoveryTimer = 0;
    this.currentFightCue = null;
    this.crankKeyActive = false;
    this.easeKeyActive = false;
    this.pullBackActive = false;
    this.balance = 1.0;
    this.fallTimer = 0;
    this.resetAnglerOrientation(true);
    this.crankTickAccum = 0;
    this.tension = 0;
    this.castPower = 0;
    this.lineMat.color.copy(this.baseLineColor);
    this.env.bobberGroup.visible = false;
    this.fishingLine.visible = false;
    if (this.caughtDisplayMesh) {
      this.scene.remove(this.caughtDisplayMesh);
      this.caughtDisplayMesh = null;
    }
    if (this.hookedFish) {
      this.hookedFish.model.group.rotation.set(0, 0, 0);
      this.hookedFish.state = 'patrol';
      this.hookedFish = null;
    }
    this.isGapCast = false;
    this.updateAimMetadata();
    this.statusText = `Halakan ke ${getLocation(this.locationId).name} — kiri, tengah, kanan atau celah batu/kayu.`;
    this.env.targetRing.visible = this.engineMode === 'playing';
    this.angler?.setFirstPersonVisibility(this.engineMode === 'playing' && this.cameraMode === 'first');
    this.emitHud();
  }

  private getLineDistance(): number {
    return Math.hypot(this.bobberPos.x - this.anglerX, this.bobberPos.z - this.anglerZ);
  }

  private pickFishForBait(): SwimmingFish | null {
    const bait = getBait(this.baitId);
    const candidates = this.activeFish.filter((f) => f.state === 'patrol');
    if (candidates.length === 0) return null;

    let totalWeight = 0;
    const weights = candidates.map((f) => {
      const affinity = f.species.preferredBaits[bait.id] ?? 0.6;
      const timeBonus = f.species.bestTime.includes(this.settings.timeOfDay) ? 1.35 : 0.85;
      const isPredator =
        f.species.archetype === 'snakehead' ||
        f.species.archetype === 'predator_bass' ||
        f.species.archetype === 'tapah' ||
        f.species.archetype === 'arapaima' ||
        f.species.archetype === 'featherback' ||
        f.species.archetype === 'lizard' ||
        f.species.archetype === 'snake' ||
        f.species.id === 'sebarau' ||
        f.species.id === 'baung_ekor_merah' ||
        f.species.id === 'ketutu';
      const weatherBonus = this.settings.weather === 'rain' && isPredator ? 1.3 : 1.0;
      const depthBonus =
        f.species.depthZone === 'bottom'
          ? this.targetDepthM >= 2.4 ? 1.4 : 0.9
          : f.species.depthZone === 'surface'
            ? this.targetDepthM <= 1.2 ? 1.4 : 0.9
            : this.targetDepthM >= 1.2 && this.targetDepthM <= 2.5 ? 1.3 : 0.95;
      const distBonus = Math.max(
        0.55,
        1.4 - Math.hypot(f.model.group.position.x - this.bobberPos.x, f.model.group.position.z - this.bobberPos.z) / 18
      );
      const rarity = f.species.rarityWeight ?? 1.0;
      const w = Math.max(0.05, affinity * timeBonus * weatherBonus * depthBonus * distBonus * rarity);
      totalWeight += w;
      return w;
    });

    let r = Math.random() * totalWeight;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i];
    }
    return candidates[0];
  }

  private completeCatch(): void {
    const fish = this.hookedFish;
    if (!fish) return;
    this.phase = 'caught';
    this.isReeling = false;
    this.rawCrankInput = 0;
    this.crankVelocity = 0;
    this.crankResistance = 0;
    this.backTorqueRadS = 0;
    this.dragSlipIntensity = 0;
    this.lineVibration = 0;
    this.fightWarning = 'none';
    this.warningIntensity = 0;
    this.fightStage = 'landing';
    this.snagActive = false;
    this.snagObstacleLabel = null;
    this.snagSeverity = 0;
    this.thrashActive = false;
    this.thrashIntensity = 0;
    this.jumpActive = false;
    this.jumpTimer = 0;
    this.jumpRecoveryTimer = 0;
    this.currentFightCue = null;
    this.crankKeyActive = false;
    this.easeKeyActive = false;
    this.pullBackActive = false;
    this.balance = 1.0;
    this.tension = 0;
    this.lineMat.color.copy(this.baseLineColor);
    this.env.bobberGroup.visible = false;
    this.fishingLine.visible = false;

    audioEngine.playCatchFanfare();
    haptics.catch(this.settings.hapticsEnabled);

    // Show celebratory 3D fish held up cleanly above the bottom sheet (keep angler visible even in 1P)!
    this.angler?.setFirstPersonVisibility(false);
    this.resetAnglerOrientation(true);
    if (this.caughtDisplayMesh) this.scene.remove(this.caughtDisplayMesh);
    const trophy = createFishModel(fish.species.id, 0.86, this.maxAnisotropy);
    trophy.group.position.set(this.anglerX, JETTY_DECK_Y + 1.32, this.anglerZ - 0.56);
    trophy.group.rotation.set(0.12, Math.PI * 0.48, 0.08);
    this.caughtDisplayMesh = trophy.group;
    this.scene.add(this.caughtDisplayMesh);

    const rewardRm = Math.round(
      fish.species.baseValueRm * (0.7 + (fish.weightKg / fish.species.maxWeightKg) * 1.45)
    );

    const payload: LiveCatchPayload = {
      species: fish.species,
      weightKg: fish.weightKg,
      lengthCm: fish.lengthCm,
      rewardRm,
      baitName: getBait(this.baitId).name,
      isPersonalBestWeight: false,
      isPersonalBestLength: false,
    };

    this.scene.remove(fish.model.group);
    this.activeFish = this.activeFish.filter((f) => f.id !== fish.id);
    this.hookedFish = null;
    this.spawnFish(this.pickWeightedLocationSpecies());

    this.statusText = `Berjaya dinaikkan: ${fish.species.localName} — ${fish.weightKg.toFixed(2)} kg`;
    this.callbacks.onCatch(payload);
    this.emitHud();
  }

  private failCatch(reason: 'lost' | 'snapped'): void {
    const fishName = this.hookedFish?.species.localName ?? null;
    if (reason === 'snapped') {
      audioEngine.playLineSnap();
      haptics.snap(this.settings.hapticsEnabled);
      this.statusText = 'Tali putus! Longgarkan brek apabila ikan merentap kuat.';
    } else {
      audioEngine.playSplash(0.5);
      this.statusText = 'Ikan terlepas! Kekalkan tegangan tali yang stabil.';
    }
    this.phase = reason;
    this.isReeling = false;
    this.rawCrankInput = 0;
    this.crankVelocity = 0;
    this.crankResistance = 0;
    this.backTorqueRadS = 0;
    this.dragSlipIntensity = 0;
    this.lineVibration = 0;
    this.fightWarning = 'none';
    this.warningIntensity = 0;
    this.fightStage = 'idle';
    this.snagActive = false;
    this.snagObstacleLabel = null;
    this.snagSeverity = 0;
    this.thrashActive = false;
    this.thrashIntensity = 0;
    this.jumpActive = false;
    this.jumpTimer = 0;
    this.jumpRecoveryTimer = 0;
    this.currentFightCue = null;
    this.crankKeyActive = false;
    this.easeKeyActive = false;
    this.pullBackActive = false;
    this.balance = 1.0;
    this.resetAnglerOrientation(true);
    this.tension = 0;
    this.lineMat.color.copy(this.baseLineColor);
    this.env.bobberGroup.visible = false;
    this.fishingLine.visible = false;
    if (this.hookedFish) {
      this.hookedFish.model.group.rotation.set(0, 0, 0);
      this.hookedFish.state = 'patrol';
      this.hookedFish = null;
    }
    this.callbacks.onLineBrokenOrLost(reason, fishName);
    this.emitHud();
  }

  private triggerFallInRiver(): void {
    const fishName = this.hookedFish?.species.localName ?? null;
    const penaltyRm = this.hookedFish ? (this.hookedFish.species.difficulty === 3 ? 10 : 6) : 5;
    this.phase = 'fallen';
    this.fallTimer = 0;
    this.isReeling = false;
    this.rawCrankInput = 0;
    this.crankVelocity = 0;
    this.crankResistance = 0;
    this.backTorqueRadS = 0;
    this.dragSlipIntensity = 0;
    this.lineVibration = 0;
    this.fightWarning = 'none';
    this.warningIntensity = 0;
    this.fightStage = 'idle';
    this.snagActive = false;
    this.snagObstacleLabel = null;
    this.snagSeverity = 0;
    this.thrashActive = false;
    this.thrashIntensity = 0;
    this.jumpActive = false;
    this.jumpTimer = 0;
    this.jumpRecoveryTimer = 0;
    this.currentFightCue = 'TERGOLEK KE SUNGAI!';
    this.crankKeyActive = false;
    this.easeKeyActive = false;
    this.pullBackActive = false;
    this.balance = 0;
    this.tugLean = 1;
    this.tension = 0;
    this.lineMat.color.copy(this.baseLineColor);
    this.env.bobberGroup.visible = false;
    this.fishingLine.visible = false;
    if (this.hookedFish) {
      this.hookedFish.model.group.rotation.set(0, 0, 0);
      this.hookedFish.state = 'patrol';
      this.hookedFish = null;
    }
    // Keep angler visible during the hilarious fall!
    this.angler?.setFirstPersonVisibility(false);
    this.screenShake = 1.15;
    audioEngine.playBigFallSplash();
    haptics.fallIn(this.settings.hapticsEnabled);
    this.spawnSplashDrops(this.anglerX, -0.65, 42, 2.35);
    this.spawnRipple(this.anglerX, -0.65, 6.2, 2.6);
    this.spawnRipple(this.anglerX + 0.35, -0.85, 4.4, 2.1);
    this.statusText = 'Alamak! Tergolek masuk sungai la kome!';
    this.callbacks.onFallIn?.(fishName, penaltyRm);
    this.emitHud();
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      phase: this.phase,
      castPower: this.castPower,
      lineDistanceM: this.getLineDistance(),
      lineDepthM: this.phase === 'floating' || this.phase === 'nibble' || this.phase === 'bite' ? this.targetDepthM : 0,
      targetDepthM: this.targetDepthM,
      tension: this.tension,
      dragLevel: this.dragLevel,
      fishStamina: this.fishStamina,
      fishSurging: this.fishSurging,
      hookedFishName: this.hookedFish && (this.phase === 'fighting' || this.phase === 'landing') ? this.hookedFish.species.localName : null,
      statusText: this.statusText,
      biteTimeLeft: this.phase === 'bite' ? Math.max(0, this.biteTimer / this.biteDuration) : 0,
      canLand: this.phase === 'fighting' && this.getLineDistance() <= 3.8,
      isReeling: this.crankVelocity > 0.35,
      crankVelocityRadS: this.crankVelocity,
      isEasing: this.rawCrankInput < -0.5 || this.easeKeyActive,
      crankResistance: this.crankResistance,
      backTorqueRadS: this.backTorqueRadS,
      dragSlipIntensity: this.dragSlipIntensity,
      fightWarning: this.fightWarning,
      warningIntensity: this.warningIntensity,
      fightStage: this.fightStage,
      snagActive: this.snagActive,
      snagObstacleLabel: this.snagObstacleLabel,
      anglerX: this.anglerX,
      targetX: this.aimX,
      targetZ: this.aimZ,
      aimZone: this.aimZone,
      aimGapActive: this.aimGapActive,
      aimGapLabel: this.aimGapLabel,
      fishJumping: this.jumpActive,
      fishThrashing: this.thrashActive && this.thrashIntensity > 0.35,
      fightCue: this.currentFightCue,
      balance: this.balance,
      tugLean: this.tugLean,
      isPullingBack: this.pullBackActive,
      fallEdgeProgress: THREE.MathUtils.clamp((this.anglerBaseZ - this.anglerZ) / 0.79, 0, 1),
      penaltyCooldownSec: this.phase === 'fallen' ? Math.max(0, this.fallDuration - this.fallTimer) : 0,
      activeFishCount: this.activeFish.length,
    });
  }

  private updateFishingLine(dt: number): void {
    if (!this.fishingLine.visible || !this.angler) return;
    this.angler.getRodTipWorldPosition(_v1);
    _v2.copy(this.bobberPos);

    const posAttr = this.fishingLine.geometry.attributes.position as THREE.BufferAttribute;
    const slack =
      this.phase === 'fighting'
        ? Math.max(0, 1 - this.tension) * 0.44
        : this.phase === 'casting'
          ? 0.35
          : 0.68;
    const vibAmp =
      this.phase === 'fighting'
        ? this.lineVibration * (0.016 + this.tension * 0.036)
        : this.phase === 'bite'
          ? 0.025
          : 0;

    // Step 1: Seed initial catenary curve from rod tip to bobber/fish
    for (let i = 0; i < LINE_POINTS; i++) {
      const t = i / (LINE_POINTS - 1);
      const p = this.linePts[i];
      p.lerpVectors(_v1, _v2, t);
      const envelope = Math.sin(t * Math.PI);
      p.y -= envelope * slack;
      if (vibAmp > 0.001) {
        const freq = 11 + this.tension * 8;
        p.x += Math.sin(this.elapsedTime * 52 + t * freq) * envelope * vibAmp;
        p.y += Math.cos(this.elapsedTime * 44 + t * (freq * 0.8)) * envelope * vibAmp * 0.45;
      }
      this.lineFixedFlags[i] = false;
    }

    // Step 2: Check every interior line point against river rocks, fallen logs, jetty posts & sampan
    const obstacles = this.env.obstacles;
    let maxPen = 0;
    let hitLabel: string | null = null;
    if (this.phase !== 'casting') {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < LINE_POINTS - 1; i++) {
          const p = this.linePts[i];
          for (let j = 0; j < obstacles.length; j++) {
            const obs = obstacles[j];
            const pen = projectPointOutOfObstacle(p, obs, LINE_OBS_CLEARANCE, _v3);
            if (pen > 0) {
              this.lineFixedFlags[i] = true;
              if (pen > maxPen) {
                maxPen = pen;
                hitLabel = obs.label;
              }
            }
          }
        }
        // Smooth relaxation on non-colliding points so the line drapes tautly around deflected waypoints
        for (let i = 1; i < LINE_POINTS - 1; i++) {
          if (this.lineFixedFlags[i]) continue;
          const prev = this.linePts[i - 1];
          const next = this.linePts[i + 1];
          const p = this.linePts[i];
          p.x = p.x * 0.45 + (prev.x + next.x) * 0.275;
          p.y = p.y * 0.45 + (prev.y + next.y) * 0.275;
          p.z = p.z * 0.45 + (prev.z + next.z) * 0.275;
        }
      }
    }

    const wasSnagged = this.snagActive;
    this.snagCueCooldown = Math.max(0, this.snagCueCooldown - dt);
    if (maxPen > 0.015 && (this.phase === 'fighting' || this.phase === 'floating' || this.phase === 'nibble')) {
      this.snagActive = true;
      this.snagObstacleLabel = hitLabel;
      this.snagSeverity = THREE.MathUtils.clamp(maxPen / 0.65, 0.2, 1.0);
      if (!wasSnagged && this.snagCueCooldown <= 0) {
        audioEngine.playSnagCreak();
        haptics.snag(this.settings.hapticsEnabled);
        this.snagCueCooldown = 1.1;
      }
    } else {
      this.snagActive = false;
      this.snagObstacleLabel = null;
      this.snagSeverity = 0;
    }

    // Subtle visual tension warmth on fishing line during critical stress or obstacle rub
    if (this.phase === 'fighting' && this.tension > 0.74) {
      const t = THREE.MathUtils.clamp((this.tension - 0.74) / 0.24, 0, 1);
      this.lineMat.color.setRGB(
        THREE.MathUtils.lerp(this.baseLineColor.r, 1.0, t),
        THREE.MathUtils.lerp(this.baseLineColor.g, this.tension > 0.9 ? 0.28 : 0.68, t),
        THREE.MathUtils.lerp(this.baseLineColor.b, 0.22, t)
      );
    } else if (this.snagActive) {
      this.lineMat.color.setRGB(0.95, 0.76, 0.34);
    } else {
      this.lineMat.color.copy(this.baseLineColor);
    }

    for (let i = 0; i < LINE_POINTS; i++) {
      const p = this.linePts[i];
      posAttr.setXYZ(i, p.x, p.y, p.z);
    }
    posAttr.needsUpdate = true;
  }

  private updateSimulation(dt: number): void {
    this.elapsedTime += dt;
    this.env.update(this.elapsedTime, dt, this.settings.weather);

    // Keyboard walk on jetty
    let moveDir = this.walkInput;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveDir -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveDir += 1;
    moveDir = THREE.MathUtils.clamp(moveDir, -1, 1);

    if (this.engineMode === 'playing' && moveDir !== 0 && this.phase !== 'caught' && this.phase !== 'fallen') {
      this.anglerX = THREE.MathUtils.clamp(this.anglerX + moveDir * dt * 2.5, -3.5, 3.5);
      this.angler?.root.position.set(this.anglerX, JETTY_DECK_Y, this.anglerZ);
    }
    this.env.waterBounceLight.position.x = this.anglerX + 0.15;

    // Target ring pulse & precision rock/log gap emerald highlight
    this.env.targetRing.visible = this.engineMode === 'playing' && (this.phase === 'idle' || this.phase === 'charging');
    if (this.env.targetRing.visible) {
      this.env.targetRing.position.set(this.aimX, 0.05, this.aimZ);
      const s = 0.92 + Math.sin(this.elapsedTime * 3.2) * 0.08 + (this.phase === 'charging' ? this.castPower * 0.35 : 0);
      this.env.targetRing.scale.setScalar(this.aimGapActive ? s * 0.92 : s);
      const ringMat = this.env.targetRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(this.aimGapActive ? 0x3ef0a5 : 0xe6bf68);
      ringMat.opacity = this.aimGapActive ? 0.92 : 0.72;
    }

    // Swimming Fish AI (steers clear of river boulders & fallen logs)
    const fishPosTmp = { x: 0, z: 0 };
    for (const fish of this.activeFish) {
      if (fish.state === 'patrol') {
        const t = this.elapsedTime * 0.45 * fish.speed + fish.phaseOffset;
        const tx = fish.homeX + Math.cos(t) * fish.wanderRadius;
        const tz = fish.homeZ + Math.sin(t * 0.72) * (fish.wanderRadius * 0.65);
        const dx = tx - fish.model.group.position.x;
        const dz = tz - fish.model.group.position.z;
        fishPosTmp.x = fish.model.group.position.x + dx * dt * 0.85;
        fishPosTmp.z = fish.model.group.position.z + dz * dt * 0.85;
        avoidObstaclesXZ(fishPosTmp, 0.55, this.env.obstacles, _v3);
        fish.model.group.position.x = fishPosTmp.x;
        fish.model.group.position.z = fishPosTmp.z;
        fish.model.group.position.y = fish.depthY + Math.sin(this.elapsedTime * 1.4 + fish.phaseOffset) * 0.06;
        if (Math.hypot(dx, dz) > 0.01) {
          fish.model.group.rotation.y = Math.atan2(dx, dz);
        }
        fish.model.animate(this.elapsedTime, 0.25);
      } else if (fish.state === 'approach' || fish.state === 'nibble') {
        const dx = this.bobberPos.x - fish.model.group.position.x;
        const dz = this.bobberPos.z - fish.model.group.position.z;
        fishPosTmp.x = fish.model.group.position.x + dx * dt * 1.5;
        fishPosTmp.z = fish.model.group.position.z + dz * dt * 1.5;
        avoidObstaclesXZ(fishPosTmp, 0.45, this.env.obstacles, _v3);
        fish.model.group.position.x = fishPosTmp.x;
        fish.model.group.position.z = fishPosTmp.z;
        fish.model.group.position.y = THREE.MathUtils.lerp(fish.model.group.position.y, -0.22, dt * 1.8);
        if (Math.hypot(dx, dz) > 0.02) {
          fish.model.group.rotation.y = Math.atan2(dx, dz);
        }
        fish.model.animate(this.elapsedTime, fish.state === 'nibble' ? 0.6 : 0.42);
      }
    }

    // Update raw rotary crank angular velocity decay & keyboard holds
    if (this.phase === 'floating' || this.phase === 'nibble' || this.phase === 'fighting') {
      if (this.crankKeyActive) {
        this.rawCrankInput = THREE.MathUtils.lerp(this.rawCrankInput, 12.5, Math.min(1, dt * 10));
        this.crankLastInputTime = this.elapsedTime;
      } else if (this.easeKeyActive) {
        this.rawCrankInput = THREE.MathUtils.lerp(this.rawCrankInput, -4.0, Math.min(1, dt * 10));
        this.crankLastInputTime = this.elapsedTime;
      } else if (this.elapsedTime - this.crankLastInputTime > 0.085) {
        // Decay smoothly to stop when player pauses turning
        this.rawCrankInput *= Math.exp(-14 * dt);
        if (Math.abs(this.rawCrankInput) < 0.08) this.rawCrankInput = 0;
      }

      if (this.phase !== 'fighting') {
        this.crankVelocity = this.rawCrankInput;
        this.crankResistance = 0;
        this.backTorqueRadS = 0;
        this.dragSlipIntensity = 0;
        this.fightWarning = 'none';
        this.warningIntensity = 0;
        this.fightStage = this.phase === 'nibble' ? 'nibble' : 'idle';
      }
      this.isReeling = this.crankVelocity > 0.35;

      // Quarter-turn mechanical ratchet audio + half-turn haptic detent (scaled by resistance & phase)
      if (Math.abs(this.crankVelocity) > 0.4) {
        this.crankTickAccum += Math.abs(this.crankVelocity) * dt;
        const quarterTurn = Math.PI * 0.5;
        if (this.crankTickAccum >= quarterTurn) {
          this.crankTickAccum -= quarterTurn;
          this.crankHapticCount++;
          const speedRatio = Math.min(1.5, Math.abs(this.crankVelocity) / 11.5);
          audioEngine.playCrankTick(speedRatio, this.crankVelocity < 0, this.crankResistance, this.fightStage);
          if (this.crankHapticCount % 2 === 0) {
            haptics.crankTick(this.settings.hapticsEnabled, this.crankResistance);
          }
        }
      }
    } else {
      this.rawCrankInput = 0;
      this.crankVelocity = 0;
      this.crankResistance = 0;
      this.backTorqueRadS = 0;
      this.dragSlipIntensity = 0;
      this.isReeling = false;
    }

    // Fishing State Machine
    let pose: AnglerPose = Math.abs(moveDir) > 0.01 ? 'walk' : 'idle';
    let bendAmount = 0;
    let bendSide = 0;
    let reelAngVel = this.crankVelocity;
    let tipVib = 0;

    if (this.phase === 'charging') {
      pose = 'charge';
      this.castPower += this.castDir * dt * 1.15;
      if (this.castPower >= 1.0) {
        this.castPower = 1.0;
        this.castDir = -1;
      } else if (this.castPower <= 0.1) {
        this.castPower = 0.1;
        this.castDir = 1;
      }
    } else if (this.phase === 'casting') {
      pose = 'cast';
      this.castTimer += dt;
      const t = Math.min(1, this.castTimer / this.castDuration);
      this.bobberPos.lerpVectors(this.castStart, this.castTarget, t);
      this.bobberPos.y += Math.sin(t * Math.PI) * (2.6 + this.castPower * 2.8);
      this.env.bobberGroup.position.copy(this.bobberPos);

      if (t >= 1) {
        this.phase = 'floating';
        this.bobberPos.y = this.bobberBaseY;
        const bait = getBait(this.baitId);
        // Quick engaging wait time scaled by bait affinity & skilled gap-cast bonus (+25% faster bite!)
        const gapFactor = this.isGapCast ? 0.75 : 1.0;
        this.waitTimer = (2.6 + Math.random() * 3.8 * (1.2 - Math.min(0.4, bait.sinkRate * 0.25))) * gapFactor;
        this.nibbleCount = 0;
        this.statusText = this.isGapCast
          ? 'Umpan tepat di celah struktur! Menunggu ragutan...'
          : 'Menunggu ragutan ikan... Pusing perlahan atau kekalkan.';
        audioEngine.playSplash(0.65);
        this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 3.6, 1.5);
        this.spawnSplashDrops(this.bobberPos.x, this.bobberPos.z, 9, 0.8);
        this.emitHud();
      }
    } else if (this.phase === 'floating') {
      pose = 'wait';
      const currentX = this.getLocationCurrentX();
      if (currentX > 0.08 && this.crankVelocity <= 0.3 && !this.snagActive) {
        const drifted = {
          x: THREE.MathUtils.clamp(this.bobberPos.x + currentX * 0.22 * dt, -14.8, 14.8),
          z: this.bobberPos.z,
        };
        avoidObstaclesXZ(drifted, 0.35, this.env.obstacles, _v3);
        this.bobberPos.x = drifted.x;
        this.bobberPos.z = drifted.z;
      }
      this.bobberPos.y = this.bobberBaseY + Math.sin(this.elapsedTime * 3.2) * 0.028;
      this.env.bobberGroup.position.copy(this.bobberPos);

      if (this.crankVelocity > 0.3) {
        const speedNorm = THREE.MathUtils.clamp(this.crankVelocity / 11.5, 0.05, 1.85);
        reelAngVel = this.crankVelocity;
        const dx = this.anglerX - this.bobberPos.x;
        const dz = this.anglerZ - this.bobberPos.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.2) {
          const pullStep = dt * (this.snagActive ? 1.55 : 3.2) * speedNorm;
          const nextBob = {
            x: this.bobberPos.x + (dx / d) * pullStep,
            z: this.bobberPos.z + (dz / d) * pullStep,
          };
          avoidObstaclesXZ(nextBob, 0.35, this.env.obstacles, _v3);
          this.bobberPos.x = nextBob.x;
          this.bobberPos.z = nextBob.z;
          if (Math.random() < dt * 3.5 * speedNorm) {
            this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 1.4, 0.8);
          }
        } else {
          this.resetToIdle();
        }
      }

      this.waitTimer -= dt;
      if (this.waitTimer <= 0) {
        const chosen = this.pickFishForBait();
        if (chosen) {
          this.hookedFish = chosen;
          chosen.state = 'nibble';
          this.phase = 'nibble';
          this.waitTimer = 0.9 + Math.random() * 0.8;
          this.nibbleCount = 1;
          this.statusText = 'Ragutan! Bersedia untuk sentap...';
          audioEngine.playNibble();
          haptics.nibble(this.settings.hapticsEnabled);
          this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 2.2, 1.0);
          this.emitHud();
        } else {
          this.waitTimer = 2.0;
        }
      }
    } else if (this.phase === 'nibble') {
      pose = 'wait';
      this.fightStage = 'nibble';
      bendAmount = 0.14 + Math.sin(this.elapsedTime * 18) * 0.06;
      tipVib = 0.25;
      this.bobberPos.y = this.bobberBaseY - 0.06 + Math.sin(this.elapsedTime * 18) * 0.04;
      this.env.bobberGroup.position.copy(this.bobberPos);

      this.waitTimer -= dt;
      if (this.waitTimer <= 0) {
        if (this.nibbleCount < 2 && Math.random() < 0.45) {
          this.nibbleCount++;
          this.waitTimer = 0.75 + Math.random() * 0.65;
          audioEngine.playNibble();
          haptics.nibble(this.settings.hapticsEnabled);
          this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 2.5, 1.0);
        } else {
          this.phase = 'bite';
          this.biteDuration =
            this.hookedFish?.species.difficulty === 3
              ? 2.4
              : this.hookedFish?.species.difficulty === 2
                ? 2.75
                : 3.1;
          this.biteTimer = this.biteDuration;
          this.statusText = 'SENTAP! Tekan butang SENTAP sekarang!';
          audioEngine.playBiteAlert();
          haptics.strike(this.settings.hapticsEnabled);
          this.screenShake = Math.max(this.screenShake, 0.44);
          this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 4.4, 1.5);
          this.spawnSplashDrops(this.bobberPos.x, this.bobberPos.z, 14, 1.1);
          this.emitHud();
        }
      }
    } else if (this.phase === 'bite') {
      pose = 'wait';
      bendAmount = 0.42 + Math.sin(this.elapsedTime * 24) * 0.08;
      tipVib = 0.75;
      this.bobberPos.y = -0.18 + Math.sin(this.elapsedTime * 20) * 0.05;
      this.env.bobberGroup.position.copy(this.bobberPos);
      this.biteTimer -= dt;
      if (this.biteTimer <= 0) {
        this.failCatch('lost');
      }
    } else if (this.phase === 'fighting' && this.hookedFish) {
      pose = 'fight';
      const fish = this.hookedFish;
      const profile = getFishFightProfile(fish.species.id);
      const rod = getRod(this.rodId);
      const reel = getReel(this.reelId);
      const line = getLine(this.lineId);
      const charSpec = CHARACTERS[this.characterId];
      const curDistPre = this.getLineDistance();

      const weightRatio = THREE.MathUtils.clamp(
        (fish.weightKg - fish.species.minWeightKg) /
          Math.max(0.1, fish.species.maxWeightKg - fish.species.minWeightKg),
        0,
        1
      );

      // Species-specific tactile fight feel from universal profile registry
      const speciesResistanceBias =
        (profile.bottomGrind - 0.35) * 0.28 + (profile.thrashStrength - 1.0) * 0.08;
      const speciesSurgeTorque = 0.78 + profile.thrashStrength * 0.4;
      const speciesVibMult = THREE.MathUtils.clamp(0.88 + profile.thrashStrength * 0.38, 0.9, 1.55);

      const isTired = this.fishStamina < 0.36;
      const isNearBank = curDistPre <= 5.2 || isTired;
      const closeEnergyBoost = curDistPre < 6.0 && this.fishStamina > 0.2 ? 0.16 : 0;

      // Erratic lateral dart reversals during active fights (every species stays lively!)
      this.lateralFlipTimer -= dt;
      if (!this.jumpActive && this.lateralFlipTimer <= 0) {
        const flipScale = this.fishSurging ? 0.72 : 1.15;
        this.lateralFlipTimer =
          profile.dartRate * flipScale * (0.65 + Math.random() * 0.85) * (isTired ? 1.4 : 1.0);
        this.surgeDir = -this.surgeDir;
      }

      // Universal headshake / thrashing burst AI (every species thrashes, not just passive reeling!)
      this.thrashTimer -= dt;
      if (this.thrashTimer <= 0) {
        this.thrashActive = !this.thrashActive || (this.fishSurging && Math.random() < 0.65);
        this.thrashTimer = this.thrashActive
          ? 0.55 + Math.random() * 0.95 * (0.5 + this.fishStamina * 0.5)
          : 0.45 + Math.random() * 0.9 * (isTired ? 1.25 : 0.85);
      }
      const targetThrash = this.thrashActive
        ? THREE.MathUtils.clamp(
            profile.thrashStrength *
              (0.4 + this.fishStamina * 0.45 + weightRatio * 0.25 + closeEnergyBoost) *
              (this.fishSurging ? 1.18 : 0.78),
            0.22,
            1.0
          )
        : 0.12 + this.fishStamina * 0.12;
      this.thrashIntensity = THREE.MathUtils.lerp(this.thrashIntensity, targetThrash, Math.min(1, dt * 6.0));
      this.thrashPhase += dt * (profile.thrashFreq * (0.85 + this.thrashIntensity * 0.65));
      const thrashOsc = Math.sin(this.thrashPhase);

      // Surface breach / mid-fight parabolic jump AI
      this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
      this.jumpRecoveryTimer = Math.max(0, this.jumpRecoveryTimer - dt);

      const triggerBreach = () => {
        if (this.jumpActive || this.jumpCooldown > 0 || curDistPre < 3.4 || this.fishStamina < 0.22) {
          return false;
        }
        this.jumpActive = true;
        this.jumpDuration = profile.jumpDuration * (0.88 + Math.random() * 0.26);
        this.jumpTimer = this.jumpDuration;
        this.jumpHeight = profile.jumpHeight * (0.82 + weightRatio * 0.34);
        this.jumpTwistRate = profile.jumpTwistRate * (0.85 + Math.random() * 0.32);
        this.jumpPeakSplashed = false;
        this.jumpCooldown = (isTired ? 6.0 : 3.2) + Math.random() * 2.8;
        // Carry fish along a lively lateral/diagonal arc above the water
        const ldx = this.bobberPos.x - this.anglerX;
        const ldz = this.bobberPos.z - this.anglerZ;
        const ld = Math.hypot(ldx, ldz) || 1;
        const lnx = ldx / ld;
        const lnz = ldz / ld;
        const arcSide = this.surgeDir * (1.2 + Math.random() * 1.1);
        const arcOut = 0.55 + Math.random() * 0.65;
        this.jumpVx = -lnz * arcSide + lnx * arcOut;
        this.jumpVz = lnx * arcSide + lnz * arcOut;
        // Immediate breach spray, ripple, splash audio, screen punch & haptic kick
        this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 5.2, 1.45);
        this.spawnSplashDrops(this.bobberPos.x, this.bobberPos.z, 20, 1.38);
        audioEngine.playSplash(1.0);
        haptics.fishJump(this.settings.hapticsEnabled);
        this.screenShake = Math.max(this.screenShake, 0.36 + this.jumpHeight * 0.16);
        // Drain extra energy so jumping feels dramatic AND helps skilled players tire trophy fish
        this.fishStamina = Math.max(0.05, this.fishStamina - 0.065);
        return true;
      };

      // Alternate surging runs and resting phases
      this.surgeTimer -= dt;
      if (this.surgeTimer <= 0) {
        this.fishSurging = !this.fishSurging;
        this.surgeTimer = this.fishSurging
          ? 1.15 + Math.random() * 1.85 * fish.species.stamina
          : 0.75 + Math.random() * 1.15;
        this.surgeDir = Math.random() < 0.5 ? -1 : 1;
        if (this.fishSurging) {
          this.thrashActive = true;
          this.thrashTimer = Math.max(this.thrashTimer, 0.9);
          const powerFactor = THREE.MathUtils.clamp((fish.species.pullStrength - 0.7) / 1.2, 0, 1);
          this.screenShake = Math.max(this.screenShake, 0.24 + powerFactor * 0.22);
          haptics.fishRun(this.settings.hapticsEnabled);
          this.spawnRipple(fish.model.group.position.x, fish.model.group.position.z, 3.8 + powerFactor * 1.1, 1.3);
          this.spawnSplashDrops(fish.model.group.position.x, fish.model.group.position.z, 10 + Math.round(powerFactor * 6), 0.9 + powerFactor * 0.35);
          audioEngine.playSplash(0.62 + powerFactor * 0.38);
          if (Math.random() < profile.jumpChance) {
            triggerBreach();
          }
        }
      } else if (
        !this.jumpActive &&
        this.jumpCooldown <= 0 &&
        this.thrashActive &&
        this.thrashIntensity > 0.62 &&
        Math.random() < profile.jumpChance * 0.26 * dt
      ) {
        triggerBreach();
      }

      this.fightStage = this.fishSurging && !isTired ? 'surge' : isNearBank ? 'near_bank' : 'steady';

      // Periodic surface spray & haptic chatter while thrashing hard
      this.thrashVibeCooldown = Math.max(0, this.thrashVibeCooldown - dt);
      this.thrashSplashCooldown = Math.max(0, this.thrashSplashCooldown - dt);
      if (!this.jumpActive && this.thrashActive && this.thrashIntensity > 0.5) {
        if (this.thrashSplashCooldown <= 0) {
          this.thrashSplashCooldown = 0.48 + Math.random() * 0.35;
          this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 2.8 + this.thrashIntensity * 1.4, 1.0);
          this.spawnSplashDrops(this.bobberPos.x, this.bobberPos.z, Math.round(5 + this.thrashIntensity * 7), 0.75 + this.thrashIntensity * 0.3);
        }
        if (this.thrashVibeCooldown <= 0 && !this.fishSurging) {
          this.thrashVibeCooldown = 0.42;
          haptics.fishThrash(this.settings.hapticsEnabled);
          this.screenShake = Math.max(this.screenShake, 0.16 + this.thrashIntensity * 0.16);
        }
      }

      // Compute rotational resistance from Drag %, weight, species, tension, surge & active thrash kicks
      const thrashTorqueKick = this.thrashActive ? Math.max(0, thrashOsc) * this.thrashIntensity * 0.24 : 0;
      const rawResistance =
        0.1 +
        speciesResistanceBias +
        weightRatio * 0.22 +
        this.dragLevel * 0.18 +
        this.tension * 0.2 +
        (this.fishSurging && !isTired ? 0.16 * (0.5 + this.fishStamina * 0.5) : 0) +
        thrashTorqueKick +
        (this.snagActive ? 0.14 * this.snagSeverity : 0);
      this.crankResistance = THREE.MathUtils.clamp(rawResistance, 0.08, 0.9);

      // Compute fish pull vs tackle strength (challenging for giants/bonus/difficulty-3, fair when tired)
      const isBonusCreature = fish.species.ecoStatus === 'bonus';
      const difficultyBoost =
        fish.species.difficulty === 3 ? 1.18 : fish.species.difficulty === 2 ? 1.07 : 1.0;
      const bonusPullBoost = isBonusCreature ? 1.1 : 1.0;
      const gearStrength =
        rod.maxTensionKg * line.strengthMultiplier * (1 + charSpec.dragBonus);
      const weightFactor = 0.68 + (fish.weightKg / fish.species.maxWeightKg) * 0.92;
      const staminaPullScale = 0.18 + this.fishStamina * 0.82;
      const rawPull =
        fish.species.pullStrength *
        weightFactor *
        difficultyBoost *
        bonusPullBoost *
        (this.fishSurging ? (isTired ? 0.96 : 1.92) : 0.48 + this.thrashIntensity * 0.34) *
        staminaPullScale;

      const effectiveDrag = this.dragLevel * (reel.maxDragKg / 8.5);
      const rawCwNorm = THREE.MathUtils.clamp(Math.max(0, this.rawCrankInput) / 11.5, 0, 1.85);
      const easeCrank = Math.max(0, -Math.min(0, this.rawCrankInput / 11.5));

      // Back-torque / slip during strong surges OR sharp thrashing headshakes (never stalls tired near-bank fish!)
      const isStrongSurge = this.fishSurging && this.fishStamina > 0.24 && curDistPre > 3.6;
      const isThrashKick = this.thrashActive && this.thrashIntensity > 0.48 && thrashOsc > 0.46 && curDistPre > 3.4 && this.fishStamina > 0.22;
      const surgeSlipForce = isStrongSurge
        ? Math.max(
            0,
            (rawPull * speciesSurgeTorque * (1.3 - this.dragLevel * 0.68) - effectiveDrag * 0.4) * 3.8
          )
        : 0;
      const thrashSlipBurst = isThrashKick ? (1.45 + this.thrashIntensity * 2.8) * (0.48 + this.fishStamina * 0.52) : 0;
      const targetBackTorque =
        isStrongSurge || isThrashKick
          ? -THREE.MathUtils.clamp((isStrongSurge ? 1.8 + surgeSlipForce : 0) + thrashSlipBurst, 0, 10.8)
          : 0;
      this.backTorqueRadS = THREE.MathUtils.lerp(this.backTorqueRadS, targetBackTorque, Math.min(1, dt * 8.2));

      // Apply tactile resistance damping while keeping CW cranking directly responsive
      let effectiveVel = this.rawCrankInput;
      if (effectiveVel > 0) {
        effectiveVel *= 1 - this.crankResistance * 0.38;
      }
      if ((isStrongSurge || isThrashKick) && this.backTorqueRadS < -0.25) {
        const backPullFactor = rawCwNorm > 0.2 ? 0.38 : 0.92;
        effectiveVel += this.backTorqueRadS * backPullFactor;
      }
      this.crankVelocity = THREE.MathUtils.clamp(effectiveVel, -12, 22);
      this.isReeling = rawCwNorm > 0.03;

      // Active drag slip intensity drives drag zing audio, crank jitter, and continuous phone rumble
      const slipping = (isStrongSurge || isThrashKick) && (this.crankVelocity < 0.25 || this.tension > 0.52);
      this.dragSlipIntensity = slipping
        ? THREE.MathUtils.clamp(
            Math.abs(this.backTorqueRadS) / 6.8 + (this.tension > 0.6 ? (this.tension - 0.6) * 1.15 : 0),
            0.22,
            1.0
          )
        : 0;

      const posCrank = Math.max(0, THREE.MathUtils.clamp(this.crankVelocity / 11.5, 0, 1.85));

      // Tension dynamics: tougher snag spikes, thrashing spikes, mid-jump slack/snap risk, and easing counterplay
      const snagTensionSpike = this.snagActive ? 0.14 + this.snagSeverity * 0.16 : 0;
      const thrashTensionSpike = this.thrashActive ? (0.04 + thrashOsc * 0.1) * this.thrashIntensity : 0;
      const jumpTensionDelta = this.jumpActive
        ? rawCwNorm > 0.55
          ? 0.26 + rawCwNorm * 0.18 // Cranking blindly mid-jump risks a sudden snap spike!
          : -0.18 // Easing/angling mid-jump creates brief slack window
        : this.jumpRecoveryTimer > 0
          ? 0.08 // Hook settles with a satisfying punch on water re-entry
          : 0;
      const crankTensionBoost = isStrongSurge ? rawCwNorm * 0.38 : rawCwNorm * 0.14;
      const easeDrop = easeCrank * 0.34 + (this.easeKeyActive ? 0.15 : 0);

      const targetTension = THREE.MathUtils.clamp(
        (rawPull / Math.max(4.0, gearStrength)) * 2.8 * (0.52 + effectiveDrag * 0.78) +
          crankTensionBoost +
          thrashTensionSpike +
          jumpTensionDelta +
          snagTensionSpike -
          easeDrop -
          (rawCwNorm < 0.05 && !isStrongSurge && !this.jumpActive ? 0.12 : 0),
        0.04,
        1.16
      );

      // Smooth responsive tension tracking
      const tensionRate = this.jumpActive || (isStrongSurge && rawCwNorm > 0.2) ? 6.0 : easeCrank > 0.05 ? 4.8 : 4.2;
      this.tension = THREE.MathUtils.lerp(this.tension, targetTension, dt * tensionRate);
      this.tension = THREE.MathUtils.clamp(this.tension, 0, 1);

      // Drain fish stamina during active fight (hard thrashing & jumps tire fish faster!)
      const fatigueRate = (this.fishSurging ? 0.1 : 0.062) + (this.thrashActive ? 0.025 * this.thrashIntensity : 0);
      this.fishStamina = Math.max(0.05, this.fishStamina - dt * fatigueRate * (0.45 + this.tension));

      // Line distance update — clockwise cranking pulls fish smoothly closer when below snap threshold
      const dx = this.bobberPos.x - this.anglerX;
      const dz = this.bobberPos.z - this.anglerZ;
      const dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist;
      const nz = dz / dist;

      let nextX = this.bobberPos.x;
      let nextZ = this.bobberPos.z;
      let fishJumpY = 0;

      let seekingCover = false;
      const currentX = this.getLocationCurrentX();
      const wantsCover =
        isStrongSurge &&
        !isTired &&
        (fish.species.archetype === 'snakehead' ||
          fish.species.archetype === 'catfish' ||
          fish.species.archetype === 'tapah' ||
          fish.species.archetype === 'arapaima' ||
          fish.species.archetype === 'featherback' ||
          fish.species.archetype === 'eel' ||
          fish.species.archetype === 'turtle' ||
          fish.species.archetype === 'softshell' ||
          fish.species.archetype === 'lizard' ||
          fish.species.archetype === 'snake' ||
          fish.species.id === 'ketutu');

      if (this.jumpActive) {
        // Parabolic airborne leap trajectory above the water surface!
        this.jumpTimer -= dt;
        const progress = THREE.MathUtils.clamp(1 - this.jumpTimer / this.jumpDuration, 0, 1);
        fishJumpY = 4 * this.jumpHeight * progress * (1 - progress);
        nextX += this.jumpVx * dt;
        nextZ += this.jumpVz * dt;

        // Slight spray shimmer near apex of the leap
        if (!this.jumpPeakSplashed && progress >= 0.45) {
          this.jumpPeakSplashed = true;
          this.spawnSplashDrops(this.bobberPos.x, this.bobberPos.z, 10, 0.9);
        }

        // Resuming light cranking during breach helps keep control without snapping
        if (rawCwNorm > 0.08 && rawCwNorm < 0.65 && this.tension < 0.9) {
          const controlPull = reel.retrieveSpeed * 0.28 * rawCwNorm * dt;
          nextX -= nx * controlPull;
          nextZ -= nz * controlPull;
        }

        if (this.jumpTimer <= 0) {
          // Dramatic water re-entry splash!
          this.jumpActive = false;
          this.jumpRecoveryTimer = 0.42;
          fishJumpY = 0;
          this.spawnRipple(this.bobberPos.x, this.bobberPos.z, 5.8, 1.55);
          this.spawnSplashDrops(this.bobberPos.x, this.bobberPos.z, 22, 1.45);
          audioEngine.playSplash(0.95);
          haptics.fishRun(this.settings.hapticsEnabled);
          this.screenShake = Math.max(this.screenShake, 0.24);
        }
      } else {
        // Location river current pulls fighting fish steadily sideways toward downstream hazards
        if (currentX > 0.08) {
          nextX += currentX * (isTired ? 0.28 : 0.72) * dt;
        }

        // Obstacle-seeking AI: cover-loving predators, catfish & bonus reptiles bolt for snags!
        if (wantsCover && this.env.obstacles.length > 0) {
          let bestDist = 7.5;
          let targetOx = 0;
          let targetOz = 0;
          for (let i = 0; i < this.env.obstacles.length; i++) {
            const obs = this.env.obstacles[i];
            if (obs.kind === 'post') continue;
            const ox = obs.shape === 'sphere' ? obs.cx : (obs.ax + obs.bx) * 0.5;
            const oz = obs.shape === 'sphere' ? obs.cz : (obs.az + obs.bz) * 0.5;
            if (oz > -4.5) continue;
            const od = Math.hypot(ox - this.bobberPos.x, oz - this.bobberPos.z);
            if (od > 1.2 && od < bestDist) {
              bestDist = od;
              targetOx = ox;
              targetOz = oz;
              seekingCover = true;
            }
          }
          if (seekingCover) {
            const cdx = targetOx - this.bobberPos.x;
            const cdz = targetOz - this.bobberPos.z;
            const cd = Math.hypot(cdx, cdz) || 1;
            const boltSpd = (0.75 + fish.species.swimSpeed * 0.52) * (0.45 + this.fishStamina * 0.55) * dt;
            nextX += (cdx / cd) * boltSpd;
            nextZ += (cdz / cd) * boltSpd;
          }
        }

        // Erratic lateral zig-zag darting (calmer when tired near bank, still lively!)
        const dartMult = this.thrashActive ? 1.28 + this.thrashIntensity * 0.38 : 0.85;
        const lateralMove =
          this.surgeDir *
          (this.fishSurging && !isTired ? 2.25 : 0.68) *
          dartMult *
          fish.species.swimSpeed *
          (0.45 + this.fishStamina * 0.55) *
          dt;
        nextX += -nz * lateralMove;
        nextZ += nx * lateralMove;

        // Fish counter-pull: noticeable during strong surges & thrash kicks, minimal when Tired — Near Bank
        if (isStrongSurge) {
          const pullOut =
            (0.72 + this.dragSlipIntensity * 0.78) *
            dt *
            (1.18 - this.dragLevel * 0.55) *
            staminaPullScale;
          nextX += nx * pullOut;
          nextZ += nz * pullOut;
        } else if (this.fishSurging && isTired) {
          const weakPull = 0.25 * dt * staminaPullScale;
          nextX += nx * weakPull;
          nextZ += nz * weakPull;
        }

        // Immediate responsive pull-in whenever player turns crank CW and tension is below snap threshold
        if (rawCwNorm > 0.025 && this.tension < 0.94) {
          const surgeFactor = isStrongSurge ? 0.52 : isTired || isNearBank ? 1.42 : 1.04;
          const snagDrag = this.snagActive ? Math.max(0.26, 0.64 - this.snagSeverity * 0.36) : 1.0;
          const driveSpeed = Math.max(rawCwNorm * 0.85, posCrank);
          const pullIn = reel.retrieveSpeed * 0.78 * driveSpeed * surgeFactor * snagDrag * dt;
          nextX -= nx * pullIn;
          nextZ -= nz * pullIn;
        } else if (this.crankVelocity < -0.35 && isStrongSurge) {
          const giveLine = Math.min(0.85, Math.abs(this.crankVelocity) * 0.12) * dt;
          nextX += nx * giveLine;
          nextZ += nz * giveLine;
        }
      }

      reelAngVel = this.crankVelocity;

      // Keep fish inside playable channel AND steer clear of solid rocks / fallen logs
      const clampedPos = {
        x: THREE.MathUtils.clamp(nextX, -15.5, 15.5),
        z: THREE.MathUtils.clamp(nextZ, -23.5, -1.6),
      };
      avoidObstaclesXZ(clampedPos, 0.52, this.env.obstacles, _v3);

      this.bobberPos.x = clampedPos.x;
      this.bobberPos.z = clampedPos.z;
      const surfaceBob = this.thrashActive ? Math.abs(thrashOsc) * 0.08 * this.thrashIntensity : 0;
      this.bobberPos.y = -0.1 + fishJumpY + surfaceBob;
      this.env.bobberGroup.position.copy(this.bobberPos);

      // Update 3D fish position, breach pitch/twist & thrash headshake flail!
      fish.model.group.position.set(
        this.bobberPos.x,
        this.bobberPos.y - (this.jumpActive ? 0.02 : 0.12 + profile.bottomGrind * 0.12 * (1 - (isNearBank ? 0.65 : 0))),
        this.bobberPos.z
      );

      if (this.jumpActive) {
        const progress = THREE.MathUtils.clamp(1 - this.jumpTimer / this.jumpDuration, 0, 1);
        const heading = Math.atan2(this.jumpVx, this.jumpVz);
        // Pitch nose UP during launch, horizontal at apex, dive nose DOWN on re-entry + twist roll!
        const pitch = -Math.cos(progress * Math.PI) * 0.85;
        const twist = Math.sin(progress * Math.PI * 2.5 + this.elapsedTime * this.jumpTwistRate) * 0.65;
        fish.model.group.rotation.set(pitch, heading + twist * 0.25, twist);
        fish.model.animate(this.elapsedTime, 1.55, 1.0, true);
      } else {
        const baseYaw = Math.atan2(this.surgeDir * -nz, this.surgeDir * nx);
        const headShakeYaw = this.thrashActive ? thrashOsc * 0.28 * this.thrashIntensity : 0;
        const headShakeRoll = this.thrashActive ? Math.cos(this.thrashPhase * 1.15) * 0.24 * this.thrashIntensity : 0;
        fish.model.group.rotation.set(
          this.fishSurging ? -0.12 * profile.bottomGrind : 0,
          baseYaw + headShakeYaw,
          headShakeRoll
        );
        fish.model.animate(
          this.elapsedTime,
          isStrongSurge ? 1.12 : isNearBank ? 0.36 : 0.62,
          this.thrashIntensity,
          false
        );
      }

      // Dynamic rod bend & high-frequency tip/line vibration tied to crank, tension, surge, thrash & breach
      bendAmount = THREE.MathUtils.clamp(
        this.tension * 1.15 +
          posCrank * 0.18 +
          this.dragSlipIntensity * 0.22 +
          (this.thrashActive ? this.thrashIntensity * 0.16 : 0) +
          (this.jumpActive ? -0.12 : 0) +
          (this.snagActive ? 0.14 : 0),
        0.18,
        1.32
      );
      bendSide = THREE.MathUtils.clamp((this.bobberPos.x - this.anglerX) / 10, -1, 1);
      tipVib = THREE.MathUtils.clamp(
        (this.tension * 0.45 +
          (isStrongSurge ? 0.56 : 0.14) +
          (this.thrashActive ? this.thrashIntensity * 0.48 : 0) +
          (this.jumpActive ? 0.55 : 0) +
          Math.abs(this.crankVelocity) / 28 +
          (this.snagActive ? 0.3 : 0)) *
          speciesVibMult,
        0.1,
        1.65
      );
      this.lineVibration = tipVib;

      // Escalated audio drag zing tied to actual slip speed & fight phase
      const slipSpeedNorm = Math.abs(this.backTorqueRadS) / 6.0;
      audioEngine.updateReelDragTick(
        dt,
        slipping || (isStrongSurge && this.tension > 0.45),
        Math.max(this.tension, this.dragSlipIntensity),
        slipping,
        slipSpeedNorm,
        this.fightStage
      );

      // Warning & concise Malay cue detection (snap, jump, snag, slack, thrash, surge_slip)
      this.warningCueCooldown = Math.max(0, this.warningCueCooldown - dt);
      if ((this.tension > 0.81 && rawCwNorm > 0.35) || this.tension > 0.89) {
        this.fightWarning = 'snap';
        this.currentFightCue = 'Risiko Putus!';
        this.warningIntensity = THREE.MathUtils.clamp((this.tension - 0.77) / 0.2, 0.3, 1.0);
        if (this.warningCueCooldown <= 0) {
          audioEngine.playWarningCue('snap');
          haptics.snapWarning(this.settings.hapticsEnabled);
          this.warningCueCooldown = 0.65;
        }
      } else if (this.jumpActive) {
        this.fightWarning = 'jump';
        this.currentFightCue = rawCwNorm > 0.55 ? 'Kendur Sekejap!' : 'Ikan Meloncat!';
        this.warningIntensity = 0.9;
      } else if (this.snagActive) {
        this.fightWarning = 'snag';
        this.currentFightCue = `Sangkut: ${this.snagObstacleLabel ?? 'Halangan'}`;
        this.warningIntensity = this.snagSeverity;
      } else if (seekingCover) {
        this.fightWarning = 'surge_slip';
        this.currentFightCue = 'Lari ke Reba!';
        this.warningIntensity = 0.82;
      } else if (currentX > 0.42 && !isTired && !this.thrashActive) {
        this.fightWarning = 'none';
        this.currentFightCue = 'Arus Deras!';
        this.warningIntensity = 0.45;
      } else if (this.tension < 0.21 && !this.fishSurging && (rawCwNorm < 0.18 || this.slackTimer > 0.45)) {
        this.fightWarning = 'slack';
        this.currentFightCue = 'Kendur Sekejap!';
        this.warningIntensity = THREE.MathUtils.clamp((0.24 - this.tension) / 0.2, 0.3, 1.0);
        if (this.warningCueCooldown <= 0 && this.slackTimer > 0.55) {
          audioEngine.playWarningCue('slack');
          haptics.slackWarning(this.settings.hapticsEnabled);
          this.warningCueCooldown = 0.95;
        }
      } else if (isStrongSurge && this.dragSlipIntensity > 0.42 && this.crankVelocity < 0.2) {
        this.fightWarning = 'surge_slip';
        this.currentFightCue = 'Brek Gelincir!';
        this.warningIntensity = this.dragSlipIntensity;
      } else if (this.thrashActive && this.thrashIntensity > 0.54) {
        this.fightWarning = 'thrash';
        this.currentFightCue = 'Meronta Kuat!';
        this.warningIntensity = this.thrashIntensity;
      } else {
        this.fightWarning = 'none';
        this.currentFightCue = null;
        this.warningIntensity = 0;
      }

      // Phase-based intense haptic escalation: continuous drag-slip rumble, heavy surges & shaking rod
      this.runVibeCooldown -= dt;
      this.dragSlipVibeCooldown -= dt;
      this.nearBankVibeCooldown -= dt;
      this.nearBankSplashCooldown -= dt;
      if (slipping && this.dragSlipIntensity > 0.3 && this.dragSlipVibeCooldown <= 0) {
        this.dragSlipVibeCooldown = 0.24;
        haptics.dragSlip(this.settings.hapticsEnabled, this.dragSlipIntensity);
      }
      if (isStrongSurge && this.runVibeCooldown <= 0) {
        this.runVibeCooldown = this.tension > 0.65 ? 0.36 : 0.54;
        if (this.tension > 0.65) {
          haptics.heavyFight(this.settings.hapticsEnabled);
        } else {
          haptics.fishRun(this.settings.hapticsEnabled);
        }
        this.screenShake = Math.max(
          this.screenShake,
          Math.min(0.38, this.tension * 0.24 + this.dragSlipIntensity * 0.14)
        );
      } else if (!this.fishSurging && isNearBank && this.nearBankVibeCooldown <= 0) {
        this.nearBankVibeCooldown = 1.25;
        haptics.nearBank(this.settings.hapticsEnabled);
        if (this.nearBankSplashCooldown <= 0) {
          this.nearBankSplashCooldown = 1.9;
          audioEngine.playNearBankRoll();
          this.spawnRipple(fish.model.group.position.x, fish.model.group.position.z, 2.4, 1.1);
        }
      }

      if (this.tension > 0.92) {
        // Tighter stakes for giant/difficulty-3/bonus targets while staying fair on snags
        const snapRate = this.snagActive ? 0.78 : this.jumpActive ? 1.22 : isBonusCreature || fish.species.difficulty === 3 ? 1.15 : 1.0;
        this.highTensionTimer += dt * snapRate;
        this.statusText = this.snagActive
          ? `Tegangan tersangkut tinggi (${this.snagObstacleLabel ?? 'Halangan'})! Longgarkan (Space) atau gerak kiri/kanan!`
          : this.jumpActive
            ? 'Ikan meloncat! Kendur sekejap dan karau semula bila masuk air!'
            : 'Bahaya! Tali hampir putus — longgarkan kayuhan atau kurangkan brek!';
        if (this.highTensionTimer > 1.22) {
          this.failCatch('snapped');
        }
      } else {
        this.highTensionTimer = Math.max(0, this.highTensionTimer - dt * 0.9);
      }

      if (this.tension < 0.1 && !this.isReeling) {
        this.slackTimer += dt;
        if (this.slackTimer > 3.8) {
          this.failCatch('lost');
        }
      } else {
        this.slackTimer = Math.max(0, this.slackTimer - dt);
      }

      // === TUG-OF-WAR (TARIK DEPAN-BELAKANG) & FALL-IN RISK ===
      const monsterScale =
        0.55 +
        (fish.species.difficulty === 3 ? 0.52 : fish.species.difficulty === 2 ? 0.24 : 0.0) +
        (isBonusCreature ? 0.35 : 0) +
        Math.min(0.65, fish.weightKg / 22);
      const fishTugForce =
        monsterScale *
        (this.fishSurging ? 0.92 : 0.24) *
        (0.45 + this.fishStamina * 0.55) +
        (this.thrashActive ? this.thrashIntensity * 0.34 : 0) +
        (this.jumpActive ? 0.22 : 0);

      const playerBraceForce = this.pullBackActive ? 0.92 : 0.0;
      const netForwardPull = fishTugForce - playerBraceForce;

      // Physically lean angler forward/back & slide along the jetty deck!
      const targetLean = this.pullBackActive
        ? THREE.MathUtils.clamp(-0.78 + fishTugForce * 0.32, -0.95, 0.25)
        : THREE.MathUtils.clamp(netForwardPull * 0.95, -0.1, 1.0);
      this.tugLean = THREE.MathUtils.lerp(this.tugLean, targetLean, Math.min(1, dt * 6.5));

      const slideSpeed = netForwardPull > 0
        ? netForwardPull * 0.34
        : this.pullBackActive
          ? -0.52
          : -0.12;
      this.anglerZ = THREE.MathUtils.clamp(this.anglerZ + slideSpeed * dt, 0.14, 1.28);
      if (this.angler) {
        this.angler.root.position.set(this.anglerX, JETTY_DECK_Y, this.anglerZ);
        this.angler.root.rotation.order = 'YXZ';
        this.angler.root.rotation.set(0, ANGLER_FACING_YAW, 0);
      }

      // Drain Balance when dragged forward or during strong surges; recover when holding TARIK BELAKANG
      const balanceDelta = this.pullBackActive
        ? 0.38 - (this.fishSurging ? 0.14 : 0)
        : -(Math.max(0, fishTugForce - 0.18) * 0.28 + (this.anglerZ < 0.42 ? 0.18 : 0)) + 0.05;
      this.balance = THREE.MathUtils.clamp(this.balance + balanceDelta * dt, 0, 1);

      // Pulling back adds a slight heroic tension boost + tires fish faster!
      if (this.pullBackActive) {
        this.tension = Math.min(1, this.tension + dt * 0.11);
        this.fishStamina = Math.max(0.05, this.fishStamina - dt * 0.038);
        this.pullBackVibeCooldown -= dt;
        if (this.pullBackVibeCooldown <= 0) {
          this.pullBackVibeCooldown = 0.26;
          haptics.pullBack(this.settings.hapticsEnabled);
        }
      }

      // Danger feedback when about to tumble off the jetty
      this.balanceWarnCooldown -= dt;
      if ((this.balance < 0.34 || this.anglerZ < 0.36) && this.balanceWarnCooldown <= 0) {
        this.balanceWarnCooldown = 0.55;
        haptics.balanceWarn(this.settings.hapticsEnabled);
        this.screenShake = Math.max(this.screenShake, 0.32);
        this.currentFightCue = 'AWAS JATUH! TARIK!';
      }

      if (this.balance <= 0.005 || this.anglerZ <= 0.16) {
        this.triggerFallInRiver();
        // Skip rest of fight logic this tick
      } else {
        const curDist = this.getLineDistance();
        if (curDist <= 2.45 && (!this.fishSurging || isTired) && !this.jumpActive) {
          this.completeCatch();
        } else if (curDist <= 3.8 && !this.jumpActive) {
          this.statusText = `${fish.species.localName} sudah penat di tepi tebing! Tekan SAUK IKAN!`;
        } else if (this.balance < 0.35 || this.anglerZ < 0.38) {
          this.statusText = `AWAS! Imbangan goyah — tahan butang TARIK BELAKANG!`;
        } else if (this.jumpActive) {
          this.statusText = `${fish.species.localName} meloncat! Kendur sekejap, karau semula bila jatuh!`;
        } else if (this.fightWarning === 'snag') {
          this.statusText = `Tali bergesel pada ${this.snagObstacleLabel ?? 'halangan'}! Gerak kiri/kanan (A/D) atau longgar (Space).`;
        } else if (this.fightWarning === 'snap') {
          this.statusText = `Risiko putus! Perlahan kayuhan atau turun brek (${fish.species.localName}).`;
        } else if (this.fightWarning === 'slack') {
          this.statusText = `Kendur sekejap! Pusing mesin ikut jam untuk kekalkan ${fish.species.localName}.`;
        } else if (this.fightWarning === 'thrash') {
          this.statusText = `${fish.species.localName} meronta kuat! Tahan tegangan stabil.`;
        } else if (isStrongSurge) {
          this.statusText =
            this.dragSlipIntensity > 0.45
              ? `${fish.species.localName} merentap brek kuat! Tahan TARIK BELAKANG!`
              : `${fish.species.localName} sedang memecut! Kawal brek mesin.`;
        } else if (isTired) {
          this.statusText = `${fish.species.localName} semakin letih! Pusing mesin ikut jam untuk naikkan!`;
        } else {
          this.statusText = `Karau ${fish.species.localName} masuk dengan tenang!`;
        }
      }
    } else if (this.phase === 'fallen') {
      pose = 'fall';
      this.fallTimer += dt;
      const t = Math.min(1, this.fallTimer / 0.65);
      // Launch forward over edge and plunge into river — keep yaw anchored at ANGLER_FACING_YAW & pitch clamped!
      if (this.fallTimer < 0.65) {
        const y = THREE.MathUtils.lerp(JETTY_DECK_Y, -0.35, t * t) + Math.sin(t * Math.PI) * 0.45;
        const z = THREE.MathUtils.lerp(0.16, -0.85, t);
        const fallPitch = THREE.MathUtils.clamp(t * 0.36, 0, 0.36);
        const fallYaw = ANGLER_FACING_YAW + THREE.MathUtils.clamp(Math.sin(this.elapsedTime * 10) * 0.14, -0.18, 0.18);
        const fallRoll = THREE.MathUtils.clamp(Math.sin(t * Math.PI) * 0.18, -0.22, 0.22);
        if (this.angler) {
          this.angler.root.position.set(this.anglerX, y, z);
          this.angler.root.rotation.order = 'YXZ';
          this.angler.root.rotation.set(fallPitch, fallYaw, fallRoll);
        }
      } else {
        // Bob upright in the water with splashes until climbing back up
        const bobY = -0.35 + Math.sin(this.elapsedTime * 9.5) * 0.12;
        const bobPitch = THREE.MathUtils.clamp(0.18 + Math.sin(this.elapsedTime * 6) * 0.08, 0.08, 0.28);
        const bobYaw = ANGLER_FACING_YAW + THREE.MathUtils.clamp(Math.sin(this.elapsedTime * 7) * 0.14, -0.18, 0.18);
        const bobRoll = THREE.MathUtils.clamp(Math.sin(this.elapsedTime * 9) * 0.16, -0.22, 0.22);
        if (this.angler) {
          this.angler.root.position.set(this.anglerX, bobY, -0.85);
          this.angler.root.rotation.order = 'YXZ';
          this.angler.root.rotation.set(bobPitch, bobYaw, bobRoll);
        }
        if (Math.random() < dt * 7) {
          this.spawnSplashDrops(this.anglerX, -0.85, 4, 0.85);
          this.spawnRipple(this.anglerX, -0.85, 2.2, 1.0);
        }
      }
      if (this.fallTimer >= this.fallDuration) {
        this.resetToIdle();
      }
    } else if (this.phase === 'caught') {
      pose = 'celebrate';
      if (this.caughtDisplayMesh) {
        this.caughtDisplayMesh.position.x = this.anglerX;
        this.caughtDisplayMesh.position.y = JETTY_DECK_Y + 1.34 + Math.sin(this.elapsedTime * 3.0) * 0.035;
        this.caughtDisplayMesh.position.z = this.anglerZ - 0.56;
        this.caughtDisplayMesh.rotation.y = Math.PI * 0.48 + Math.sin(this.elapsedTime * 1.4) * 0.22;
      }
    }

    // Update angler animation & line geometry (with obstacle deflection)
    this.angler?.updateAnimation(
      pose,
      this.elapsedTime,
      dt,
      bendAmount,
      bendSide,
      this.castPower,
      reelAngVel,
      moveDir,
      tipVib,
      this.tugLean
    );
    this.updateFishingLine(dt);

    // Update ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.ripples.splice(i, 1);
      } else {
        const t = r.age / r.maxAge;
        r.mesh.scale.setScalar(1 + t * r.maxScale);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.62;
      }
    }

    // Update splash droplets
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.age >= d.maxAge) {
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
      } else {
        d.vy -= 9.8 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
      }
    }

    // Smooth camera choreography
    this.updateCamera(dt);

    // Emit HUD state smoothly (~18Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.055) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateCamera(dt: number): void {
    let targetX = this.anglerX + 1.15;
    let targetY = JETTY_DECK_Y + 1.95;
    let targetZ = this.anglerZ + 3.6;
    let lookX = this.anglerX;
    let lookY = JETTY_DECK_Y + 1.15;
    let lookZ = -10.5;
    let targetFov = 50;

    if (this.engineMode === 'menu') {
      // Hero composition framing angler facing Sungai Kinta with natural 3/4 view showing face & river
      const drift = Math.sin(this.elapsedTime * 0.22) * 0.45;
      targetX = this.anglerX + 2.35 + drift;
      targetY = JETTY_DECK_Y + 1.62;
      targetZ = this.anglerZ - 2.45;
      lookX = this.anglerX + 0.1;
      lookY = JETTY_DECK_Y + 1.25;
      lookZ = this.anglerZ + 0.6;
      targetFov = 46;
    } else if (this.engineMode === 'character_preview') {
      // Front-facing portrait inspection view showing real face & outfit clearly!
      const orbitAngle = this.previewYaw + Math.sin(this.elapsedTime * 0.35) * 0.16;
      const radius = 2.65;
      targetX = this.anglerX + Math.sin(orbitAngle) * radius;
      targetY = JETTY_DECK_Y + 1.48;
      targetZ = this.anglerZ - Math.cos(orbitAngle) * radius;
      lookX = this.anglerX;
      lookY = JETTY_DECK_Y + 1.32;
      lookZ = this.anglerZ;
      targetFov = 40;
    } else if (this.phase === 'caught') {
      // Dedicated trophy inspection framing (both 1P & 3P) placing head, tail & fins in the open upper 60%+ above the bottom sheet
      const aspect = Math.max(0.42, this.camera.aspect || 1.33);
      const isPortrait = aspect < 0.9;
      targetFov = isPortrait ? 50 : 45;
      const halfTanY = Math.tan(THREE.MathUtils.degToRad(targetFov * 0.5));
      const halfTanX = halfTanY * aspect;
      // Fit ~1.6m fish span comfortably with side breathing room regardless of viewport width
      const minDistForWidth = 0.88 / Math.max(0.18, halfTanX);
      const dist = isPortrait
        ? THREE.MathUtils.clamp(minDistForWidth, 2.75, 4.1)
        : THREE.MathUtils.clamp(Math.max(2.15, minDistForWidth), 2.15, 2.85);
      const fishY = JETTY_DECK_Y + 1.34;
      const fishZ = this.anglerZ - 0.56;
      targetX = this.anglerX + (isPortrait ? 0.18 : 0.48);
      targetY = fishY + 0.14;
      targetZ = fishZ - dist;
      // Pitch look target downward relative to the fish so it projects into the upper-center (~34-38% from top) above the bottom sheet
      const verticalLift = dist * halfTanY * (isPortrait ? 0.34 : 0.32);
      lookX = this.anglerX;
      lookY = fishY - verticalLift;
      lookZ = fishZ + 0.2;
    } else if (this.cameraMode === 'first') {
      // Unobstructed eye-level 1P camera positioned clear of jetty props & angler body rig
      targetX = this.anglerX;
      targetY = JETTY_DECK_Y + 1.56;
      targetZ = this.anglerZ - 0.12;
      lookX = this.phase === 'floating' || this.phase === 'fighting' || this.phase === 'bite' || this.phase === 'nibble'
        ? THREE.MathUtils.lerp(this.anglerX, this.bobberPos.x, 0.55)
        : THREE.MathUtils.lerp(this.anglerX, this.aimX, 0.35);
      lookY = this.phase === 'fighting' ? 0.15 : 0.35;
      lookZ = this.phase === 'floating' || this.phase === 'fighting' || this.phase === 'bite' || this.phase === 'nibble'
        ? THREE.MathUtils.lerp(-10, this.bobberPos.z, 0.5)
        : -16.5;
      const crankFovPull =
        this.phase === 'fighting' ? Math.max(0, this.crankVelocity) * 0.14 : 0;
      targetFov =
        this.phase === 'fighting'
          ? 52 + (this.fishSurging ? 4.2 : 0) - crankFovPull - this.tension * 1.4
          : 52;
    } else {
      // Third-person gameplay camera over right shoulder
      targetX = this.anglerX + 1.25;
      targetY = JETTY_DECK_Y + 2.15;
      targetZ = this.anglerZ + 3.55;
      lookX =
        this.phase === 'fighting' || this.phase === 'floating' || this.phase === 'bite' || this.phase === 'nibble'
          ? THREE.MathUtils.lerp(this.anglerX, this.bobberPos.x, 0.52)
          : THREE.MathUtils.lerp(this.anglerX, this.aimX, 0.32);
      lookY = 0.45;
      lookZ =
        this.phase === 'fighting' || this.phase === 'floating' || this.phase === 'bite' || this.phase === 'nibble'
          ? THREE.MathUtils.lerp(-3, this.bobberPos.z, 0.6)
          : -10;
      const crankFovPull =
        this.phase === 'fighting' ? Math.max(0, this.crankVelocity) * 0.15 : 0;
      targetFov =
        this.phase === 'fighting'
          ? 49 + (this.fishSurging ? 4.6 : 0) - crankFovPull - this.tension * 1.6
          : 49;
    }

    // Dramatic camera pullback when angler tumbles into the river so the whole splash is visible!
    if (this.phase === 'fallen') {
      targetX = this.anglerX + 2.45;
      targetY = 2.05;
      targetZ = 2.65;
      lookX = this.anglerX;
      lookY = 0.25;
      lookZ = -0.65;
      targetFov = 56;
    }

    const k = 1 - Math.exp(-5.2 * dt);
    this.camPos.x = THREE.MathUtils.lerp(this.camPos.x, targetX, k);
    this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, targetY, k);
    this.camPos.z = THREE.MathUtils.lerp(this.camPos.z, targetZ, k);

    this.camLook.x = THREE.MathUtils.lerp(this.camLook.x, lookX, k);
    this.camLook.y = THREE.MathUtils.lerp(this.camLook.y, lookY, k);
    this.camLook.z = THREE.MathUtils.lerp(this.camLook.z, lookZ, k);

    // Punchy continuous fight shake proportional to tension, surge runs, drag slip, low balance & crank speed
    const fightMicroShake =
      this.phase === 'fighting'
        ? this.tension * 0.072 +
          (this.fishSurging ? 0.11 : 0) +
          this.dragSlipIntensity * 0.085 +
          (this.balance < 0.35 ? (0.35 - this.balance) * 0.25 : 0) +
          (this.pullBackActive ? 0.045 : 0) +
          Math.min(1, Math.abs(this.crankVelocity) / 14) * 0.028
        : 0;
    const totalShake = this.screenShake + fightMicroShake;

    if (totalShake > 0.001) {
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * totalShake,
        this.camPos.y + (Math.random() - 0.5) * totalShake,
        this.camPos.z
      );
      this.screenShake *= Math.exp(-6.2 * dt);
    } else {
      this.camera.position.copy(this.camPos);
    }

    this.camera.lookAt(this.camLook);
    if (totalShake > 0.04) {
      this.camera.rotation.z += (Math.random() - 0.5) * Math.min(0.14, totalShake * 0.14);
    }
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, k);
      this.camera.updateProjectionMatrix();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.08);
    this.updateSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.env.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
