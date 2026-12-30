import * as THREE from 'three';
import {
  createBarkPbrTextures,
  createConcretePbrTextures,
  createLeafClusterTexture,
  createPalmFrondTexture,
  createRockPbrTextures,
  createTerrainBankPbrTextures,
  createWaterNormalTexture,
  createWoodPlankTexture,
  createZincRoofPbrTextures,
} from './textures';
import { LineObstacle, TimeOfDay, VisualQuality, WeatherType } from './types';

export interface EnvironmentHandle {
  locationId: string;
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  waterUniforms: { uTime: { value: number }; uColor: { value: THREE.Color }; uDeepColor: { value: THREE.Color } };
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  waterBounceLight: THREE.PointLight;
  rainPoints: THREE.Points;
  bobberGroup: THREE.Group;
  targetRing: THREE.Mesh;
  obstacles: LineObstacle[];
  updateAtmosphere: (timeOfDay: TimeOfDay, weather: WeatherType, scene: THREE.Scene) => void;
  setQuality: (quality: VisualQuality) => void;
  update: (time: number, dt: number, weather: WeatherType) => void;
  dispose: () => void;
}

interface LocationEnvProfile {
  waterBaseHex: string;
  bedColor: number;
  bankTint: number;
  farBankDistZ: number;
  hillColor: number;
  hillHeightScale: number;
  hillSpreadZ: number;
  currentSpeed: number;
  waveAmp: number;
  fogBias: number;
  farReedZ: number;
  reedColor: number;
  reedCount: number;
  canopyColor: number;
  leafColor: number;
  reflectShoreHex: string;
  mistTintHex: string;
  mistHeight: number;
  landmarkCenterZ: number;
  landmarkHeight: number;
}

const LOCATION_PROFILES: Record<string, LocationEnvProfile> = {
  sungai_kinta: {
    waterBaseHex: '#24453d',
    bedColor: 0x1b1913,
    bankTint: 0xe6e8df,
    farBankDistZ: -56,
    hillColor: 0x26382d,
    hillHeightScale: 0.78,
    hillSpreadZ: -86,
    currentSpeed: 0.082,
    waveAmp: 0.92,
    fogBias: 0.0,
    farReedZ: -26.5,
    reedColor: 0x4c6230,
    reedCount: 130,
    canopyColor: 0x233b21,
    leafColor: 0x355329,
    reflectShoreHex: '#1d2b20',
    mistTintHex: '#d9cfb2',
    mistHeight: 2.6,
    landmarkCenterZ: -44,
    landmarkHeight: 1.0,
  },
  lombong_dolah: {
    waterBaseHex: '#163033',
    bedColor: 0x0b1214,
    bankTint: 0xb9825d,
    farBankDistZ: -54,
    hillColor: 0x44352a,
    hillHeightScale: 1.18,
    hillSpreadZ: -78,
    currentSpeed: 0.018,
    waveAmp: 0.36,
    fogBias: 0.0018,
    farReedZ: -25.0,
    reedColor: 0x575a31,
    reedCount: 75,
    canopyColor: 0x263420,
    leafColor: 0x394b28,
    reflectShoreHex: '#181c19',
    mistTintHex: '#cfc7ad',
    mistHeight: 3.1,
    landmarkCenterZ: -40,
    landmarkHeight: 1.35,
  },
  lombong_hasan: {
    waterBaseHex: '#2f4931',
    bedColor: 0x212014,
    bankTint: 0xb9c290,
    farBankDistZ: -61,
    hillColor: 0x32422a,
    hillHeightScale: 0.58,
    hillSpreadZ: -94,
    currentSpeed: 0.02,
    waveAmp: 0.42,
    fogBias: -0.0008,
    farReedZ: -30.5,
    reedColor: 0x627337,
    reedCount: 115,
    canopyColor: 0x2d4824,
    leafColor: 0x41602c,
    reflectShoreHex: '#232e1e',
    mistTintHex: '#dfd4b5',
    mistHeight: 2.3,
    landmarkCenterZ: -47,
    landmarkHeight: 0.95,
  },
  lombong_teratai: {
    waterBaseHex: '#1f4b3d',
    bedColor: 0x16241b,
    bankTint: 0xc5cfb8,
    farBankDistZ: -52,
    hillColor: 0x243b2c,
    hillHeightScale: 0.68,
    hillSpreadZ: -84,
    currentSpeed: 0.011,
    waveAmp: 0.22,
    fogBias: 0.001,
    farReedZ: -23.0,
    reedColor: 0x446b33,
    reedCount: 145,
    canopyColor: 0x244422,
    leafColor: 0x385e2a,
    reflectShoreHex: '#182b20',
    mistTintHex: '#d5dbc4',
    mistHeight: 2.8,
    landmarkCenterZ: -42,
    landmarkHeight: 1.05,
  },
  lombong_ngah_alip: {
    waterBaseHex: '#225854',
    bedColor: 0x2f2e22,
    bankTint: 0xd4d2b2,
    farBankDistZ: -55,
    hillColor: 0x2a4234,
    hillHeightScale: 0.6,
    hillSpreadZ: -88,
    currentSpeed: 0.013,
    waveAmp: 0.26,
    fogBias: -0.001,
    farReedZ: -25.8,
    reedColor: 0x4f6d34,
    reedCount: 95,
    canopyColor: 0x294b28,
    leafColor: 0x3f662d,
    reflectShoreHex: '#1b2d26',
    mistTintHex: '#d8dbc8',
    mistHeight: 2.4,
    landmarkCenterZ: -45,
    landmarkHeight: 0.95,
  },
  lombong_kongsi: {
    waterBaseHex: '#1c3b4c',
    bedColor: 0x0e181e,
    bankTint: 0xaea99a,
    farBankDistZ: -66,
    hillColor: 0x29393d,
    hillHeightScale: 0.64,
    hillSpreadZ: -102,
    currentSpeed: 0.032,
    waveAmp: 0.62,
    fogBias: -0.0012,
    farReedZ: -34.5,
    reedColor: 0x435634,
    reedCount: 70,
    canopyColor: 0x243829,
    leafColor: 0x344e32,
    reflectShoreHex: '#162328',
    mistTintHex: '#c9cfd1',
    mistHeight: 3.4,
    landmarkCenterZ: -52,
    landmarkHeight: 1.4,
  },
  takungan_landasan: {
    waterBaseHex: '#253c37',
    bedColor: 0x171913,
    bankTint: 0x918c84,
    farBankDistZ: -52,
    hillColor: 0x2d332e,
    hillHeightScale: 0.68,
    hillSpreadZ: -82,
    currentSpeed: 0.009,
    waveAmp: 0.24,
    fogBias: 0.0022,
    farReedZ: -22.8,
    reedColor: 0x575b34,
    reedCount: 185,
    canopyColor: 0x263623,
    leafColor: 0x364729,
    reflectShoreHex: '#1b201c',
    mistTintHex: '#c9c6b6',
    mistHeight: 2.9,
    landmarkCenterZ: -41,
    landmarkHeight: 1.15,
  },
  lubuk_reba_lama: {
    waterBaseHex: '#3d331f',
    bedColor: 0x1a130b,
    bankTint: 0x7e8f6d,
    farBankDistZ: -50,
    hillColor: 0x1a2e1e,
    hillHeightScale: 1.0,
    hillSpreadZ: -74,
    currentSpeed: 0.132,
    waveAmp: 1.18,
    fogBias: 0.0036,
    farReedZ: -21.5,
    reedColor: 0x335226,
    reedCount: 155,
    canopyColor: 0x19331c,
    leafColor: 0x284722,
    reflectShoreHex: '#172013',
    mistTintHex: '#c8c3a5',
    mistHeight: 3.3,
    landmarkCenterZ: -40,
    landmarkHeight: 1.35,
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashLocationId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Procedural soft radial mist cloud sprite texture (zero external requests). */
function createMistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  const blobs = [
    [128, 72, 110, 44, 0.38],
    [68, 78, 68, 34, 0.28],
    [186, 76, 74, 36, 0.3],
    [126, 56, 78, 28, 0.24],
  ];
  for (const [bx, by, rx, ry, a] of blobs) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 252, 240, ${a})`);
    g.addColorStop(0.55, `rgba(240, 236, 222, ${a * 0.42})`);
    g.addColorStop(1, 'rgba(240, 236, 222, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFishingEnvironment(
  locationId: string = 'sungai_kinta',
  anisotropy = 4
): EnvironmentHandle {
  const safeId = LOCATION_PROFILES[locationId] ? locationId : 'sungai_kinta';
  const profile = LOCATION_PROFILES[safeId];
  const rand = mulberry32(hashLocationId(safeId));

  const group = new THREE.Group();
  const bankPbr = createTerrainBankPbrTextures(anisotropy);
  const rockPbr = createRockPbrTextures(anisotropy);
  const barkPbr = createBarkPbrTextures(anisotropy);
  const concretePbr = createConcretePbrTextures(anisotropy);
  const wood = createWoodPlankTexture(anisotropy);
  const zincRoofPbr = createZincRoofPbrTextures('#4f5659', anisotropy);
  const zincRustPbr = createZincRoofPbrTextures('#5c4134', anisotropy);
  const palmFrondTex = createPalmFrondTexture(anisotropy);
  const leafClusterTex = createLeafClusterTexture(
    safeId === 'lubuk_reba_lama' ? 0.29 : safeId === 'lombong_hasan' ? 0.24 : 0.27,
    anisotropy
  );
  const waterNormal = createWaterNormalTexture(anisotropy);
  const mistTex = createMistTexture();

  const obstacles: LineObstacle[] = [];
  const glowingWindows: THREE.MeshStandardMaterial[] = [];
  const floatingProps: { mesh: THREE.Object3D; baseY: number; phase: number; amp: number }[] = [];
  const swayGroups: { obj: THREE.Object3D; baseZ: number; baseX: number; speed: number; amp: number; phase: number }[] = [];
  const beaconLights: THREE.MeshStandardMaterial[] = [];
  const mistPlanes: { mesh: THREE.Mesh; baseX: number; baseOpacity: number; speed: number; phase: number }[] = [];

  let currentQuality: VisualQuality = 'high';
  let currentWeather: WeatherType = 'clear';
  let currentTimeOfDay: TimeOfDay = 'afternoon';

  const registerMeshCapsule = (
    mesh: THREE.Mesh,
    halfLen: number,
    radius: number,
    id: string,
    label: string,
    kind: 'log' | 'post' | 'branch' | 'prop'
  ) => {
    mesh.updateMatrixWorld(true);
    const localA = new THREE.Vector3(0, -halfLen, 0).applyMatrix4(mesh.matrixWorld);
    const localB = new THREE.Vector3(0, halfLen, 0).applyMatrix4(mesh.matrixWorld);
    obstacles.push({
      id,
      label,
      kind,
      shape: 'capsule',
      ax: localA.x,
      ay: localA.y,
      az: localA.z,
      bx: localB.x,
      by: localB.y,
      bz: localB.z,
      radius,
    });
  };

  // ---- PHOTOREALISTIC RAYLEIGH/MIE SKY DOME (cumulus clouds + sun disc + night stars & moon) ----
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color('#3b4c57') },
    uHorizonColor: { value: new THREE.Color('#d1c29b') },
    uGlowColor: { value: new THREE.Color('#ffda96') },
    uCloudColor: { value: new THREE.Color('#ebe2cb') },
    uSunDir: { value: new THREE.Vector3(-0.22, 0.22, -0.95).normalize() },
    uCloudDensity: { value: 0.45 },
    uSunIntensity: { value: 1.0 },
    uNightFactor: { value: 0.0 },
    uTime: { value: 0 },
  };
  const skyGeo = new THREE.SphereGeometry(165, 36, 24);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform vec3 uCloudColor;
      uniform vec3 uSunDir;
      uniform float uCloudDensity;
      uniform float uSunIntensity;
      uniform float uNightFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.03 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        float grad = pow(h, 0.54);
        vec3 col = mix(uHorizonColor, uZenithColor, grad);

        // Mie forward scattering band along horizon toward sun/moon
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float horizonGlow = exp(-abs(dir.y) * 4.8) * (0.34 + 0.66 * pow(sunDot, 2.0));
        col += uGlowColor * horizonGlow * 0.48 * uSunIntensity;

        // Crisp sun/moon disc & soft atmospheric aureole
        float disc = smoothstep(0.9972, 0.9994, sunDot);
        float halo = pow(sunDot, 36.0) * 0.48 + pow(sunDot, 8.0) * 0.14;
        col += uGlowColor * (halo + disc * (uNightFactor > 0.5 ? 1.4 : 1.25)) * uSunIntensity;

        // Subtle twinkling night stars when dusk transitions to night
        if (uNightFactor > 0.05 && dir.y > 0.06) {
          vec2 starGrid = floor(dir.xz / (dir.y + 0.18) * 140.0);
          float sRand = hash(starGrid);
          if (sRand > 0.993) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.8 + sRand * 900.0);
            col += vec3(0.88, 0.93, 1.0) * twinkle * uNightFactor * smoothstep(0.06, 0.35, dir.y) * 0.85;
          }
        }

        // Layered billowing tropical fBM clouds with warm sunlit undersides
        if (dir.y > 0.01) {
          vec2 cuv = dir.xz / (dir.y + 0.22) * 1.1;
          float n1 = fbm(cuv + vec2(uTime * 0.011, uTime * 0.004));
          float n2 = fbm(cuv * 1.85 - vec2(uTime * 0.014, 0.0));
          float clouds = smoothstep(0.36, 0.84, n1 * 0.68 + n2 * 0.32);
          float litEdge = smoothstep(0.28, 0.66, n1 - n2 * 0.25 + pow(sunDot, 2.2) * 0.3);
          float fadeEdge = smoothstep(0.01, 0.15, dir.y) * smoothstep(0.99, 0.32, dir.y);
          vec3 cloudShadow = uCloudColor * 0.66;
          vec3 cloudLit = mix(uCloudColor * 0.98, uGlowColor * 1.12, pow(sunDot, 2.8) * 0.65);
          vec3 cCol = mix(cloudShadow, cloudLit, litEdge);
          col = mix(col, cCol, clouds * uCloudDensity * fadeEdge * 0.72);
        }

        if (dir.y < 0.0) {
          col = mix(uHorizonColor * 0.76, vec3(0.07, 0.09, 0.08), clamp(-dir.y * 4.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // ---- ATMOSPHERIC REFLECTIVE WATER SHADER ----
  const baseWaterColor = new THREE.Color(profile.waterBaseHex);
  const waterUniforms = {
    uTime: { value: 0 },
    uColor: { value: baseWaterColor.clone() },
    uDeepColor: { value: baseWaterColor.clone().multiplyScalar(0.45) },
  };

  const waterShaderUniforms = {
    uTime: waterUniforms.uTime,
    uBaseColor: waterUniforms.uColor,
    uDeepColor: waterUniforms.uDeepColor,
    uSkyZenith: skyUniforms.uZenithColor,
    uSkyHorizon: skyUniforms.uHorizonColor,
    uSunColor: skyUniforms.uGlowColor,
    uSunDir: skyUniforms.uSunDir,
    uSunIntensity: skyUniforms.uSunIntensity,
    uShoreReflectColor: { value: new THREE.Color(profile.reflectShoreHex) },
    uFogColor: { value: new THREE.Color('#c8bea2') },
    uFogDensity: { value: 0.013 },
    uWaveAmp: { value: profile.waveAmp },
    uCurrentSpeed: { value: profile.currentSpeed },
    uFarShoreZ: { value: profile.farReedZ },
    uQuality: { value: 2.0 }, // 0=low, 1=med, 2=high
    uRainRipples: { value: 0.0 },
  };

  const waterGeo = new THREE.PlaneGeometry(190, 150, 84, 64);
  waterGeo.rotateX(-Math.PI / 2);

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterShaderUniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform float uCurrentSpeed;
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying float vWaveH;

      void main() {
        vec3 p = position;
        float flow = uTime * (0.85 + uCurrentSpeed * 6.0);
        float w1 = sin((p.x * 0.42) + flow) * 0.03 * uWaveAmp;
        float w2 = cos((p.z * 0.56) - uTime * 0.92) * 0.024 * uWaveAmp;
        float w3 = sin(((p.x + p.z) * 0.88) + uTime * 1.95) * 0.013 * uWaveAmp;
        float w4 = cos(((p.x * 1.3 - p.z * 0.75)) + uTime * 2.55) * 0.008 * uWaveAmp;
        p.y += w1 + w2 + w3 + w4;
        vWaveH = w1 + w2 + w3 + w4;

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform vec3 uShoreReflectColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uWaveAmp;
      uniform float uCurrentSpeed;
      uniform float uFarShoreZ;
      uniform float uQuality;
      uniform float uRainRipples;

      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying float vWaveH;

      void main() {
        vec2 wp = vWorldPos.xz;
        float t = uTime;
        float drift = t * (0.35 + uCurrentSpeed * 8.5);

        float nx = 0.0;
        float nz = 0.0;
        float amp = 0.028 + uWaveAmp * 0.038;

        // 4-octave analytical wave normal perturbation
        nx += cos(wp.x * 0.52 + drift * 0.9 + sin(wp.y * 0.34) * 1.4) * amp;
        nz += sin(wp.y * 1.32 - t * 1.15 + wp.x * 0.25) * amp * 1.15;

        if (uQuality >= 0.9) {
          nx += cos(wp.x * 1.65 - drift * 1.35 + wp.y * 0.95) * amp * 0.48;
          nz += sin(wp.y * 2.85 + t * 1.75 - wp.x * 0.65) * amp * 0.56;
        }
        if (uQuality >= 1.9) {
          nx += sin(wp.x * 4.3 + drift * 2.1 + wp.y * 3.2) * amp * 0.26;
          nz += cos(wp.y * 5.8 - t * 2.5 + wp.x * 1.9) * amp * 0.28;
          nx += cos(wp.x * 8.6 - drift * 2.9 + wp.y * 7.2) * amp * 0.14;
          nz += sin(wp.y * 9.8 + t * 3.1 - wp.x * 5.4) * amp * 0.14;
        }

        // Concentric raindrop ripples
        if (uRainRipples > 0.01 && uQuality >= 0.9) {
          vec2 cell1 = fract(wp * 0.34 + vec2(0.0, t * 0.09)) - 0.5;
          vec2 cell2 = fract(wp * 0.51 + vec2(0.37, -t * 0.06)) - 0.5;
          float r1 = sin(length(cell1) * 34.0 - t * 8.2) * exp(-length(cell1) * 3.2);
          float r2 = sin(length(cell2) * 38.0 - t * 9.5 + 1.8) * exp(-length(cell2) * 3.8);
          nx += (r1 + r2) * 0.026 * uRainRipples;
          nz += (r1 - r2) * 0.026 * uRainRipples;
        }

        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);
        vec3 sunDirN = normalize(uSunDir);

        // Physically balanced Fresnel blend
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = mix(0.11, 0.95, pow(1.0 - ndotv, 3.4));

        // Sky dome reflection tint + warm golden horizon band
        float ry = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(ry, 0.54));
        float reflSunDot = max(dot(normalize(R), sunDirN), 0.0);
        skyRefl += uSunColor * pow(reflSunDot, 3.6) * 0.45 * uSunIntensity;

        // Mirrored shoreline tree silhouette reflection
        float farDist = vWorldPos.z - uFarShoreZ;
        float treeLineProfile =
          6.8 +
          sin(wp.x * 0.14) * 3.5 +
          cos(wp.x * 0.37 + 1.2) * 2.2 +
          sin(wp.x * 0.72) * 1.1;
        float shoreMask = 1.0 - smoothstep(0.0, treeLineProfile + 8.5, farDist);
        float sideEdgeMask = smoothstep(8.0, 22.0, abs(wp.x)) * 0.55;
        float silhouetteRefl = clamp(shoreMask * 0.88 + sideEdgeMask * 0.44, 0.0, 0.93);
        vec3 reflCol = mix(skyRefl, uShoreReflectColor * (0.72 + uSunIntensity * 0.35), silhouetteRefl);

        // Beer-Lambert shallow-to-deep absorption + emerald/amber subsurface scatter
        float edgeDepth = clamp(smoothstep(-1.2, -13.5, vWorldPos.z), 0.0, 1.0);
        vec3 waterBody = mix(uBaseColor * 1.22, uDeepColor, edgeDepth * 0.76);
        float sss = pow(max(dot(V, -sunDirN + vec3(0.0, 0.35, 0.0)), 0.0), 3.0) * 0.18;
        waterBody += mix(uBaseColor, vec3(0.28, 0.56, 0.44), 0.55) * sss * (1.0 - edgeDepth * 0.4);
        vec3 col = mix(waterBody, reflCol, fresnel);

        // Shimmering specular sun path
        float specTight = pow(reflSunDot, uQuality >= 1.9 ? 140.0 : 72.0) * 1.65;
        float specBroad = pow(reflSunDot, 16.0) * 0.38;
        col += uSunColor * (specTight + specBroad) * uSunIntensity * (0.55 + fresnel * 0.65);

        // Subtle organic shore foam lapping along near edge and far reed line
        float nearFoam = (1.0 - smoothstep(-0.2, 1.35, -vWorldPos.z)) * smoothstep(0.15, 0.55, sin(wp.x * 1.9 + t * 1.6) * 0.5 + 0.5);
        float farFoam = (1.0 - smoothstep(0.0, 1.5, abs(farDist))) * smoothstep(0.2, 0.7, cos(wp.x * 1.4 - t * 1.1) * 0.5 + 0.5);
        float crestFoam = smoothstep(0.036, 0.068, vWaveH) * 0.18;
        col = mix(col, mix(vec3(0.84, 0.87, 0.82), uSunColor, 0.2), clamp((nearFoam * 0.22 + farFoam * 0.2 + crestFoam), 0.0, 0.32));

        // Exponential distance mist blend so water melts seamlessly into horizon haze
        float dist = length(vViewPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.55));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.96));

        float alpha = mix(0.76, 0.985, smoothstep(-0.6, -8.5, vWorldPos.z));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, 0, -30);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Dark lake/river bed underneath water
  const bedGeo = new THREE.PlaneGeometry(190, 150);
  bedGeo.rotateX(-Math.PI / 2);
  const bedMat = new THREE.MeshStandardMaterial({ color: profile.bedColor, roughness: 1.0 });
  const bedMesh = new THREE.Mesh(bedGeo, bedMat);
  bedMesh.position.set(0, safeId === 'lombong_dolah' || safeId === 'lombong_kongsi' ? -2.6 : -1.8, -30);
  group.add(bedMesh);

  // ---- NEAR BANK (Player side, z > 1.2) ----
  const bankMat = new THREE.MeshStandardMaterial({
    map: bankPbr.map,
    normalMap: bankPbr.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: bankPbr.roughnessMap,
    color: profile.bankTint,
    roughness: 0.96,
    metalness: 0.0,
  });

  const nearBankGeo = new THREE.PlaneGeometry(160, 48, 48, 16);
  nearBankGeo.rotateX(-Math.PI / 2);
  const nPos = nearBankGeo.attributes.position;
  for (let i = 0; i < nPos.count; i++) {
    const x = nPos.getX(i);
    const z = nPos.getZ(i);
    const bankSlope = THREE.MathUtils.smoothstep(z, -24, -14);
    const steepness = safeId === 'lombong_dolah' ? 2.2 : safeId === 'lombong_hasan' ? 1.0 : 1.55;
    const undulation = Math.sin(x * 0.14 + safeId.length) * 0.25 + Math.cos(x * 0.06 + z * 0.1) * 0.35;
    nPos.setY(i, -0.7 + bankSlope * steepness + Math.max(0, z + 10) * 0.08 + undulation * bankSlope);
  }
  nearBankGeo.computeVertexNormals();
  const nearBank = new THREE.Mesh(nearBankGeo, bankMat);
  nearBank.position.set(0, 0, 22);
  nearBank.receiveShadow = true;
  group.add(nearBank);

  // ---- FAR BANK & LAYERED HORIZON RIDGES ----
  const farBankGeo = new THREE.PlaneGeometry(190, 62, 64, 24);
  farBankGeo.rotateX(-Math.PI / 2);
  const fPos = farBankGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const distFromWater = 31 - z;
    const slope = THREE.MathUtils.smoothstep(distFromWater, 0, safeId === 'lombong_dolah' ? 8 : 12);
    const farRise =
      safeId === 'lombong_dolah'
        ? 3.1
        : safeId === 'lombong_hasan'
          ? 1.15
          : safeId === 'takungan_landasan'
            ? 1.9
            : 1.65;
    const curveAmp = safeId === 'lombong_kongsi' ? 3.2 : safeId === 'takungan_landasan' ? 0.5 : 1.8;
    const bankCurve = Math.sin(x * 0.05 + hashLocationId(safeId) * 0.001) * curveAmp;
    const hills =
      Math.max(0, distFromWater - 12) * (safeId === 'lombong_dolah' ? 0.28 : 0.18) +
      (Math.sin(x * 0.09) * 1.4 + Math.cos(x * 0.045) * 2.2) * slope;
    fPos.setZ(i, z + bankCurve);
    fPos.setY(i, -0.6 + slope * farRise + hills * 0.45);
  }
  farBankGeo.computeVertexNormals();
  const farBank = new THREE.Mesh(farBankGeo, bankMat);
  farBank.position.set(0, 0, profile.farBankDistZ);
  farBank.receiveShadow = true;
  group.add(farBank);

  // Two layered organic rolling jungle/mountain ridge meshes fading smoothly into mist (zero low-poly cones!)
  const createRidgeMesh = (zPos: number, baseH: number, amp: number, color: THREE.ColorRepresentation, seedOff: number) => {
    const geo = new THREE.PlaneGeometry(240, 38, 72, 10);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ridgeCrest = Math.exp(-Math.pow((z + 2) / 14, 2));
      const profileH =
        baseH +
        (Math.sin(x * 0.042 + seedOff) * 0.45 +
          Math.cos(x * 0.088 + seedOff * 1.7) * 0.3 +
          Math.sin(x * 0.19 - seedOff) * 0.18 +
          Math.cos(x * 0.36 + seedOff * 2.3) * 0.07) *
          amp;
      pos.setY(i, Math.max(-1.0, profileH * ridgeCrest * profile.hillHeightScale));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 1.0, metalness: 0.0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, -0.5, zPos);
    return mesh;
  };
  group.add(createRidgeMesh(profile.hillSpreadZ, 12.5, 9.5, profile.hillColor, hashLocationId(safeId) * 0.01));
  group.add(
    createRidgeMesh(
      profile.hillSpreadZ - 28,
      20.0,
      14.0,
      new THREE.Color(profile.hillColor).lerp(new THREE.Color(profile.mistTintHex), 0.38),
      hashLocationId(safeId) * 0.023 + 1.5
    )
  );

  // ---- SHARED PBR MATERIALS ----
  const deckMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    normalMap: wood.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: wood.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
  });
  const postMat = new THREE.MeshStandardMaterial({
    map: barkPbr.map,
    normalMap: barkPbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: barkPbr.roughnessMap,
    roughness: 0.94,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb09464, roughness: 0.95 });
  const rockGeo = new THREE.IcosahedronGeometry(1, 2);
  // Subtle organic displacement so boulders read like eroded river granite, not faceted polygons
  const rPosAttr = rockGeo.attributes.position;
  for (let i = 0; i < rPosAttr.count; i++) {
    const vx = rPosAttr.getX(i);
    const vy = rPosAttr.getY(i);
    const vz = rPosAttr.getZ(i);
    const disp = 0.88 + 0.16 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.9 - vx * 1.7);
    rPosAttr.setXYZ(i, vx * disp, vy * (disp * 0.92), vz * disp);
  }
  rockGeo.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockPbr.map,
    normalMap: rockPbr.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: rockPbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.03,
  });
  const hRoofMat = new THREE.MeshStandardMaterial({
    map: zincRoofPbr.map,
    normalMap: zincRoofPbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: zincRoofPbr.roughnessMap,
    roughness: 0.56,
    metalness: 0.42,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.36,
    roughness: 0.68,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const leafClusterMat = new THREE.MeshStandardMaterial({
    map: leafClusterTex,
    alphaTest: 0.34,
    roughness: 0.76,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const concretePbrMat = new THREE.MeshStandardMaterial({
    map: concretePbr.map,
    normalMap: concretePbr.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: concretePbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkPbr.map,
    normalMap: barkPbr.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0x5c4b3a,
    roughness: 0.96,
  });
  const silhouetteMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.hillColor).multiplyScalar(0.68),
    roughness: 0.96,
    metalness: 0.08,
  });
  const distantSteelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.hillColor).multiplyScalar(0.62),
    roughness: 0.72,
    metalness: 0.45,
  });

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _col = new THREE.Color();

  // ---- PHOTOREALISTIC VEGETATION, KAMPUNG HOUSE & CURVED SAMPAN BUILDERS ----
  const frondGeo = new THREE.PlaneGeometry(1.55, 4.3, 3, 8);
  frondGeo.translate(0, 2.05, 0);
  const frPos = frondGeo.attributes.position;
  for (let i = 0; i < frPos.count; i++) {
    const x = frPos.getX(i);
    const y = frPos.getY(i);
    const t = Math.max(0, y / 4.2);
    // Natural graceful arch + slight V-fold along midrib
    const archZ = -Math.pow(t, 1.85) * 1.95;
    const vFold = -Math.abs(x) * 0.16;
    frPos.setZ(i, archZ + vFold);
  }
  frondGeo.computeVertexNormals();
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x4f5a2c, roughness: 0.65 });

  const createCoconutPalm = (x: number, y: number, z: number, height: number, lean: number) => {
    const palm = new THREE.Group();
    palm.position.set(x, y, z);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.42, height * 0.52, 0.25),
      new THREE.Vector3(lean, height, 0.45)
    );
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.19, 10, false), postMat);
    trunk.castShadow = true;
    palm.add(trunk);

    // Flared root collar at base
    const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.34, 0.65, 10), postMat);
    baseFlange.position.y = 0.25;
    palm.add(baseFlange);

    const top = curve.getPoint(1);
    const crown = new THREE.Group();
    crown.position.copy(top);

    // Cluster of coconuts nested beneath fronds
    for (let c = 0; c < 5; c++) {
      const ca = (c / 5) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), coconutMat);
      nut.scale.set(0.95, 1.15, 0.95);
      nut.position.set(Math.cos(ca) * 0.26, -0.22 - (c % 2) * 0.08, Math.sin(ca) * 0.26);
      crown.add(nut);
    }

    // 14 arching alpha-cutout serrated pinnate fronds in two natural tiers
    for (let f = 0; f < 14; f++) {
      const frond = new THREE.Mesh(frondGeo, leafMat);
      const tier = f < 7 ? 0 : 1;
      frond.rotation.y = (f / 7) * Math.PI * 2 + tier * 0.45;
      frond.rotation.x = tier === 0 ? 0.88 + (f % 2) * 0.14 : 1.32 + (f % 2) * 0.16;
      const sc = tier === 0 ? 0.92 : 1.04;
      frond.scale.set(sc, sc, sc);
      frond.castShadow = true;
      crown.add(frond);
    }
    palm.add(crown);
    swayGroups.push({ obj: crown, baseX: 0, baseZ: 0, speed: 0.9 + rand() * 0.4, amp: 0.035, phase: rand() * 6 });
    return palm;
  };

  const createKampungHouse = (
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = 1,
    wallHex = 0x5c422c,
    roofHex = 0x4b5154,
    withPorch = false
  ) => {
    const house = new THREE.Group();
    house.position.set(x, y, z);
    house.rotation.y = rotY;
    house.scale.setScalar(scale);

    const wallMat = new THREE.MeshStandardMaterial({
      map: wood.map,
      normalMap: wood.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: wallHex,
      roughness: 0.9,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.88 });
    const useRust = roofHex === 0x5c3e33 || roofHex === 0x594238;
    const roofM = new THREE.MeshStandardMaterial({
      map: useRust ? zincRustPbr.map : zincRoofPbr.map,
      normalMap: useRust ? zincRustPbr.normalMap : zincRoofPbr.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: useRust ? zincRustPbr.roughnessMap : zincRoofPbr.roughnessMap,
      color: roofHex,
      roughness: 0.56,
      metalness: 0.42,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.55, 4.4), wallMat);
    body.position.y = 2.15;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // Timber corner posts & horizontal waist rail
    for (const cx of [-3.2, 3.2]) {
      for (const cz of [-2.2, 2.2]) {
        const cp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, 0.18), trimMat);
        cp.position.set(cx, 2.15, cz);
        house.add(cp);
      }
    }

    const winMat = new THREE.MeshStandardMaterial({
      color: 0xf4c97a,
      emissive: 0xde9e3b,
      emissiveIntensity: 0.55,
      roughness: 0.36,
    });
    glowingWindows.push(winMat);
    for (const wx of [-1.75, 0.35, 2.15]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.88, 0.1), trimMat);
      frame.position.set(wx, 2.25, 2.22);
      house.add(frame);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.7), winMat);
      win.position.set(wx, 2.25, 2.28);
      house.add(win);
      // Timber window mullion bar
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.04), trimMat);
      bar.position.set(wx, 2.25, 2.29);
      house.add(bar);
    }

    // Authentic pitched Malay corrugated-zinc gable roof with eaves, bargeboards & gable vents
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-2.75, 0);
    roofShape.lineTo(0, 1.95);
    roofShape.lineTo(2.75, 0);
    roofShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 7.4, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    const gableBody = new THREE.Mesh(gableGeo, roofM);
    gableBody.position.set(-3.7, 3.4, 0);
    gableBody.castShadow = true;
    gableBody.receiveShadow = true;
    house.add(gableBody);
    // Wooden ridge beam & overhanging zinc eaves planes
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(7.65, 0.14, 0.28), trimMat);
    ridgeCap.position.set(0, 5.38, 0);
    house.add(ridgeCap);
    for (const side of [-1, 1]) {
      const eave = new THREE.Mesh(new THREE.BoxGeometry(7.65, 0.08, 3.45), roofM);
      eave.position.set(0, 4.38, side * 1.48);
      eave.rotation.x = side * Math.atan2(1.95, 2.75);
      eave.castShadow = true;
      house.add(eave);
      // Side bargeboard fascia trim
      for (const bx of [-3.74, 3.74]) {
        const barge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 3.48), trimMat);
        barge.position.set(bx, 4.36, side * 1.48);
        barge.rotation.x = side * Math.atan2(1.95, 2.75);
        house.add(barge);
      }
      // Gable end triangular wooden louver panel
      const vent = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.55), trimMat);
      vent.position.set(side * 3.71, 4.18, 0);
      vent.rotation.y = side * Math.PI * 0.5;
      house.add(vent);
    }

    for (const sx of [-2.8, 0, 2.8]) {
      for (const sz of [-1.8, 1.8]) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.45, 8), trimMat);
        stilt.position.set(sx, 0.4, sz);
        house.add(stilt);
      }
    }

    if (withPorch) {
      const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 1.9), deckMat);
      porchFloor.position.set(0, 0.92, 3.05);
      house.add(porchFloor);
      const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 2.25), roofM);
      porchRoof.position.set(0, 2.75, 3.0);
      porchRoof.rotation.x = 0.22;
      house.add(porchRoof);
      // Porch wooden railing
      const rail = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.08, 0.1), trimMat);
      rail.position.set(0, 1.62, 3.88);
      house.add(rail);
      for (const px of [-3.0, 0, 3.0]) {
        const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.85, 8), trimMat);
        pp.position.set(px, 1.82, 3.76);
        house.add(pp);
      }
      // Small wooden entrance steps
      for (let st = 0; st < 3; st++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.28), deckMat);
        step.position.set(0, 0.65 - st * 0.22, 4.1 + st * 0.24);
        house.add(step);
      }
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), winMat);
      lantern.position.set(0, 2.48, 3.65);
      house.add(lantern);
    }
    return house;
  };

  const createSampan = (x: number, y: number, z: number, rotY: number, hullHex: number, obsId: string, label: string) => {
    const boat = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
      map: wood.map,
      normalMap: wood.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      color: hullHex,
      roughness: 0.78,
    });
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-1.75, 0);
    hullShape.quadraticCurveTo(-0.85, 0.56, 0, 0.58);
    hullShape.quadraticCurveTo(0.85, 0.56, 1.75, 0);
    hullShape.quadraticCurveTo(0.85, -0.56, 0, -0.58);
    hullShape.quadraticCurveTo(-0.85, -0.56, -1.75, 0);
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = 0.22;
    hull.castShadow = true;
    boat.add(hull);

    // Interior recessed dark deck + thwart benches
    const interior = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x241d17, roughness: 0.95 })
    );
    interior.rotation.x = -Math.PI / 2;
    interior.position.y = 0.23;
    boat.add(interior);
    for (const bx of [-0.55, 0.45]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.88), deckMat);
      bench.position.set(bx, 0.24, 0);
      boat.add(bench);
    }
    boat.position.set(x, y, z);
    boat.rotation.y = rotY;
    group.add(boat);
    floatingProps.push({ mesh: boat, baseY: y, phase: rand() * Math.PI * 2, amp: 0.042 });
    obstacles.push({
      id: obsId,
      label,
      kind: 'prop',
      shape: 'capsule',
      ax: x - Math.cos(rotY) * 1.5,
      ay: y + 0.05,
      az: z + Math.sin(rotY) * 1.5,
      bx: x + Math.cos(rotY) * 1.5,
      by: y + 0.05,
      bz: z - Math.sin(rotY) * 1.5,
      radius: 0.68,
    });
  };

  const addInstancedRocks = (
    rockPositions: [number, number, number, number, number, number][],
    label: string,
    hue = 0.11,
    sat = 0.05
  ) => {
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    rockPositions.forEach(([x, y, z, sx, sy, sz], i) => {
      _p.set(x, y, z);
      _e.set(i * 0.4, i * 1.1, i * 0.25);
      _q.setFromEuler(_e);
      _s.set(sx, sy, sz);
      _m.compose(_p, _q, _s);
      rockInst.setMatrixAt(i, _m);
      _col.setHSL(hue, sat, 0.78 + (i % 4) * 0.05);
      rockInst.setColorAt(i, _col);
      obstacles.push({
        id: `${safeId}_rock_${i}`,
        label,
        kind: 'rock',
        shape: 'sphere',
        cx: x,
        cy: y,
        cz: z,
        radius: Math.max(sx, sz) * 0.88 + 0.08,
      });
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    group.add(rockInst);
  };

  const addRebaLog = (
    x: number,
    y: number,
    z: number,
    rot: [number, number, number],
    len: number,
    rTop: number,
    rBot: number,
    idPrefix: string,
    label: string,
    branches: number
  ) => {
    const rebaMat = new THREE.MeshStandardMaterial({
      map: barkPbr.map,
      normalMap: barkPbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.94,
      color: 0x5c4a35,
    });
    const log = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 12), rebaMat);
    log.rotation.set(rot[0], rot[1], rot[2]);
    log.position.set(x, y, z);
    log.castShadow = true;
    group.add(log);
    registerMeshCapsule(log, len * 0.49, Math.max(rTop, rBot) + 0.04, `${idPrefix}_main`, label, 'log');
    for (let i = 0; i < branches; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.095, 2.3, 7), rebaMat);
      b.rotation.set(0.25 + i * 0.28, i * 0.75, 0.55 - i * 0.35);
      b.position.set(x + (i - branches / 2) * 0.95, y + 0.22 + (i % 2) * 0.25, z + (i % 2 === 0 ? -0.3 : 0.45));
      group.add(b);
      registerMeshCapsule(b, 1.05, 0.14, `${idPrefix}_br_${i}`, 'Dahan Reba', 'branch');
    }
  };

  const addWeedPatch = (
    cx: number,
    cz: number,
    radius: number,
    bladeCount: number,
    idPrefix: string,
    label: string
  ) => {
    const weedGroup = new THREE.Group();
    weedGroup.position.set(cx, 0.02, cz);
    const bladeGeo = new THREE.PlaneGeometry(0.16, 0.65);
    bladeGeo.translate(0, 0.25, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x2c5c32,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
    for (let i = 0; i < bladeCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * radius * 0.92;
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      const hScale = 0.6 + rand() * 0.95;
      _p.set(bx, -0.18, bz);
      _e.set((rand() - 0.5) * 0.55, rand() * Math.PI, (rand() - 0.5) * 0.55);
      _q.setFromEuler(_e);
      _s.set(0.85 + rand() * 0.65, hScale, 1);
      _m.compose(_p, _q, _s);
      inst.setMatrixAt(i, _m);
      _col.setHSL(0.29 + (rand() - 0.5) * 0.06, 0.44, 0.24 + rand() * 0.16);
      inst.setColorAt(i, _col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    weedGroup.add(inst);
    group.add(weedGroup);
    swayGroups.push({
      obj: weedGroup,
      baseZ: 0,
      baseX: 0,
      speed: 1.15 + rand() * 0.4,
      amp: 0.06,
      phase: rand() * Math.PI * 2,
    });
    obstacles.push({
      id: idPrefix,
      label,
      kind: 'weed',
      shape: 'sphere',
      cx,
      cy: 0.0,
      cz,
      radius: radius * 0.9,
    });
  };

  const addBuoyMarker = (
    bx: number,
    bz: number,
    id: string,
    label: string,
    orangeFirst = true
  ) => {
    const bg = new THREE.Group();
    const buoyOrange = new THREE.MeshStandardMaterial({ color: 0xe66835, roughness: 0.35 });
    const buoyWhite = new THREE.MeshStandardMaterial({ color: 0xf0f2ee, roughness: 0.35 });
    const bBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 12, 10),
      orangeFirst ? buoyOrange : buoyWhite
    );
    bBody.scale.set(1, 1.18, 1);
    bg.add(bBody);
    const bStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.095, 12),
      orangeFirst ? buoyWhite : buoyOrange
    );
    bg.add(bStripe);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6),
      new THREE.MeshStandardMaterial({ color: 0x262d30, metalness: 0.7, roughness: 0.4 })
    );
    cap.position.y = 0.4;
    bg.add(cap);
    bg.position.set(bx, 0.08, bz);
    group.add(bg);
    floatingProps.push({ mesh: bg, baseY: 0.08, phase: rand() * Math.PI * 2, amp: 0.055 });
    obstacles.push({
      id,
      label,
      kind: 'buoy',
      shape: 'sphere',
      cx: bx,
      cy: 0.1,
      cz: bz,
      radius: 0.48,
    });
  };

  const addSunkenWreck = (
    x: number,
    z: number,
    rotY: number,
    idPrefix: string,
    label: string
  ) => {
    const wreck = new THREE.Group();
    wreck.position.set(x, -0.02, z);
    wreck.rotation.set(0.14, rotY, -0.18);
    const wreckMat = new THREE.MeshStandardMaterial({
      map: barkPbr.map,
      normalMap: barkPbr.normalMap,
      roughness: 0.96,
      color: 0x3b3228,
    });
    const keel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.26), wreckMat);
    keel.position.y = 0.06;
    wreck.add(keel);
    for (let i = -3; i <= 3; i++) {
      const ribH = 0.62 - Math.abs(i) * 0.07;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.56 - Math.abs(i) * 0.04, 0.055, 6, 12, Math.PI),
        wreckMat
      );
      rib.position.set(i * 0.46, 0.02, 0);
      rib.rotation.y = Math.PI / 2;
      rib.rotation.z = Math.PI;
      rib.scale.set(1, ribH / 0.56, 1);
      rib.castShadow = true;
      wreck.add(rib);
    }
    const bowPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.05, 7), wreckMat);
    bowPost.position.set(1.62, 0.35, 0);
    bowPost.rotation.z = -0.35;
    wreck.add(bowPost);
    group.add(wreck);
    obstacles.push({
      id: `${idPrefix}_hull`,
      label,
      kind: 'wreck',
      shape: 'capsule',
      ax: x - Math.cos(rotY) * 1.55,
      ay: 0.15,
      az: z + Math.sin(rotY) * 1.55,
      bx: x + Math.cos(rotY) * 1.55,
      by: 0.15,
      bz: z - Math.sin(rotY) * 1.55,
      radius: 0.72,
    });
  };

  // ---- DISTANT SILHOUETTE LANDMARK BUILDER (vast cinematic depth haze!) ----
  const landmarkGroup = new THREE.Group();
  const buildMiningTower = (x: number, y: number, z: number, scale = 1) => {
    const tower = new THREE.Group();
    tower.position.set(x, y, z);
    tower.scale.setScalar(scale);

    // Sculpted irregular earthen tailing heap footing
    const moundGeo = new THREE.IcosahedronGeometry(6.8, 3);
    const mPos = moundGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < mPos.count; vi++) {
      const mx = mPos.getX(vi);
      const my = mPos.getY(vi);
      const mz = mPos.getZ(vi);
      const noise = 0.85 + Math.sin(mx * 0.5 + mz * 0.4) * 0.14 + Math.cos(my * 0.8 - mx * 0.3) * 0.1;
      mPos.setXYZ(vi, mx * 1.65 * noise, Math.max(-0.4, my * 0.58 * noise), mz * 1.08 * noise);
    }
    moundGeo.computeVertexNormals();
    const mound = new THREE.Mesh(moundGeo, silhouetteMat);
    mound.position.y = 0.9;
    tower.add(mound);

    // Open trussed steel A-frame dredge tower silhouette with diagonal X-bracing
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-1.8, 1.8]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 9.4, 0.42), distantSteelMat);
        leg.position.set(lx, 6.2, lz);
        leg.rotation.z = lx > 0 ? 0.14 : -0.14;
        tower.add(leg);
      }
    }
    for (const ry of [4.2, 6.8, 9.4]) {
      const span = 4.6 - (ry - 4.2) * 0.25;
      const brace = new THREE.Mesh(new THREE.BoxGeometry(span, 0.32, 3.6), distantSteelMat);
      brace.position.set(0, ry, 0);
      tower.add(brace);
      for (const side of [-1, 1]) {
        const xDiag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.55, 0.18), distantSteelMat);
        xDiag.position.set(0, ry - 1.25, side * 1.78);
        xDiag.rotation.z = side * 0.86;
        tower.add(xDiag);
      }
    }
    const core = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.2, 3.0), silhouetteMat);
    core.position.set(-0.3, 11.4, 0.2);
    tower.add(core);

    // Slanted chute / tin dredge lattice boom arm
    const boom = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.72, 0.72), distantSteelMat);
    boom.position.set(4.8, 9.4, 0.3);
    boom.rotation.z = 0.24;
    tower.add(boom);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 8.2, 6), distantSteelMat);
    cable.position.set(4.6, 12.2, 0.3);
    cable.rotation.z = -1.1;
    tower.add(cable);
    const hoist = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 0.45), distantSteelMat);
    hoist.position.set(1.2, 13.6, 0);
    hoist.rotation.z = -0.32;
    tower.add(hoist);

    // Pitched corrugated gable tin shed roof silhouette
    const capShape = new THREE.Shape();
    capShape.moveTo(-2.5, 0);
    capShape.lineTo(0, 1.9);
    capShape.lineTo(2.5, 0);
    capShape.closePath();
    const capGeo = new THREE.ExtrudeGeometry(capShape, { depth: 4.4, bevelEnabled: false });
    capGeo.rotateY(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, silhouetteMat);
    cap.position.set(-2.5, 13.45, 0.2);
    tower.add(cap);

    // Faint warm work-lantern dot visible at dusk/night
    const dotMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xe69e3a,
      emissiveIntensity: 0.9,
    });
    beaconLights.push(dotMat);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), dotMat);
    dot.position.set(0.6, 8.8, 2.2);
    tower.add(dot);

    return tower;
  };

  if (safeId === 'lombong_dolah') {
    // Iconic old mining tower silhouette dead-ahead through mist (benchmark mood!)
    landmarkGroup.add(buildMiningTower(3.5, 0.4, -39.5, 1.15));
  } else if (safeId === 'lombong_kongsi') {
    // Huge distant iron dredge truss + silo on wide horizon
    landmarkGroup.add(buildMiningTower(11.5, 0.2, -52.5, 1.32));
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 9.2, 12), distantSteelMat);
    silo.position.set(-14.0, 4.6, -54.0);
    landmarkGroup.add(silo);
  } else if (safeId === 'takungan_landasan') {
    // Distant steel truss railway bridge silhouette vanishing in mist
    const deck = new THREE.Mesh(new THREE.BoxGeometry(58, 1.1, 3.2), distantSteelMat);
    deck.position.set(0, 6.2, -45.5);
    landmarkGroup.add(deck);
    for (let i = -24; i <= 24; i += 6) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), distantSteelMat);
      diag.position.set(i, 8.8, -44.2);
      diag.rotation.z = i % 12 === 0 ? 0.55 : -0.55;
      landmarkGroup.add(diag);
    }
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(58, 0.55, 2.4), distantSteelMat);
    topBeam.position.set(0, 10.6, -45.5);
    landmarkGroup.add(topBeam);
    for (const px of [-20, 0, 20]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.9, 7.2, 2.8), silhouetteMat);
      pier.position.set(px, 3.0, -45.5);
      landmarkGroup.add(pier);
    }
  } else if (safeId === 'lombong_teratai') {
    // Distant mosque dome & kampung rooflines peeking through soft mist
    const domeBase = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 6.2), silhouetteMat);
    domeBase.position.set(-14.5, 3.6, -44.0);
    landmarkGroup.add(domeBase);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.0, 14, 10), silhouetteMat);
    dome.position.set(-14.5, 6.4, -44.0);
    landmarkGroup.add(dome);
    const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 12.5, 8), silhouetteMat);
    minaret.position.set(-8.6, 7.2, -44.0);
    landmarkGroup.add(minaret);
  } else if (safeId === 'lubuk_reba_lama') {
    // Dramatic misty sculpted limestone karst monoliths with stratified bedding planes & mossy caps
    for (const [kx, kh, kr, kz] of [
      [-18, 22, 7.6, -48], [6, 26, 8.8, -52], [24, 19, 7.0, -46],
    ]) {
      const kGeo = new THREE.CylinderGeometry(kr * 0.42, kr, kh, 16, 8);
      const kPos = kGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < kPos.count; vi++) {
        const vx = kPos.getX(vi);
        const vy = kPos.getY(vi);
        const vz = kPos.getZ(vi);
        const hNorm = (vy + kh * 0.5) / kh;
        const strata = 0.86 + Math.sin(hNorm * 14.0 + kx) * 0.14;
        const crag = 0.84 + Math.cos(Math.atan2(vz, vx) * 5.0 + vy * 0.2) * 0.2;
        const taper = 1.0 - Math.pow(hNorm, 1.8) * 0.28;
        kPos.setXYZ(vi, vx * strata * crag * taper * 1.25, vy, vz * strata * crag * taper * 0.88);
      }
      kGeo.computeVertexNormals();
      const karst = new THREE.Mesh(kGeo, silhouetteMat);
      karst.position.set(kx, kh * 0.44, kz);
      landmarkGroup.add(karst);
    }
  } else {
    // Subtle distant village rooflines with authentic pitched gables + timber jetty outline
    const vhRoofShape = new THREE.Shape();
    vhRoofShape.moveTo(-2.2, 0);
    vhRoofShape.lineTo(0, 1.85);
    vhRoofShape.lineTo(2.2, 0);
    vhRoofShape.closePath();
    const vhRoofGeo = new THREE.ExtrudeGeometry(vhRoofShape, { depth: 6.2, bevelEnabled: false });
    vhRoofGeo.rotateY(Math.PI / 2);
    for (const [vx, vz, vs] of [[-18, -45, 0.85], [-4, -47, 1.0], [18, -46, 0.9]]) {
      const vh = new THREE.Group();
      vh.position.set(vx, 2.0, vz);
      vh.scale.setScalar(vs);
      const b = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 3.6), silhouetteMat);
      b.position.y = 1.4;
      vh.add(b);
      const r = new THREE.Mesh(vhRoofGeo, silhouetteMat);
      r.position.set(-3.1, 2.7, 0);
      vh.add(r);
      landmarkGroup.add(vh);
    }
    const farPier = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, 2.2), silhouetteMat);
    farPier.position.set(4.5, 0.72, profile.farReedZ - 0.5);
    landmarkGroup.add(farPier);
  }
  group.add(landmarkGroup);

  // ---- LAYERED DRIFTING SHORELINE MIST RIBBONS ----
  const mistBaseMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: new THREE.Color(profile.mistTintHex),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    fog: false,
  });
  const mistConfigs: [number, number, number, number, number, number][] = [
    [-22, profile.mistHeight, profile.farReedZ - 3.5, 42, 8.8, 0.36],
    [12, profile.mistHeight + 0.6, profile.farReedZ - 5.5, 46, 9.6, 0.42],
    [-4, profile.mistHeight + 1.8, profile.farReedZ - 14.0, 62, 13.5, 0.48],
    [28, profile.mistHeight + 0.4, profile.farReedZ - 4.0, 38, 8.2, 0.32],
    [-34, profile.mistHeight + 1.2, profile.farReedZ - 9.0, 44, 10.2, 0.35],
  ];
  mistConfigs.forEach(([mx, my, mz, mw, mh, op], i) => {
    const mat = mistBaseMat.clone();
    mat.opacity = op;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
    plane.position.set(mx, my, mz);
    group.add(plane);
    mistPlanes.push({
      mesh: plane,
      baseX: mx,
      baseOpacity: op,
      speed: 0.16 + (i % 3) * 0.08,
      phase: i * 1.4,
    });
  });

  // ---- ORGANIC DISTANT TROPICAL JUNGLE TREELINE (alpha-cutout crown billboards — zero ConeGeometry pines!) ----
  const treeWallGeo = new THREE.PlaneGeometry(7.2, 7.6);
  const treeWallCount = 54;
  const treeWallInst = new THREE.InstancedMesh(treeWallGeo, leafClusterMat, treeWallCount);
  for (let i = 0; i < treeWallCount; i++) {
    const px = -68 + (i / (treeWallCount - 1)) * 136 + (rand() - 0.5) * 4;
    const centerGap = Math.abs(px) < 6.5 ? -8.5 : 0;
    const pz = profile.farReedZ - 7.5 - rand() * 14 + centerGap;
    const sy = 0.85 + rand() * 1.1;
    const sx = 0.9 + rand() * 0.7;
    _p.set(px, sy * 2.9 + 0.5, pz);
    _e.set(0, (rand() - 0.5) * 0.6, 0);
    _q.setFromEuler(_e);
    _s.set(sx, sy, 1);
    _m.compose(_p, _q, _s);
    treeWallInst.setMatrixAt(i, _m);
    _col.setHSL(0.27 + (rand() - 0.5) * 0.04, 0.22, 0.42 + rand() * 0.16);
    treeWallInst.setColorAt(i, _col);
  }
  treeWallInst.instanceMatrix.needsUpdate = true;
  if (treeWallInst.instanceColor) treeWallInst.instanceColor.needsUpdate = true;
  group.add(treeWallInst);

  // ---- REALISTIC PLANKED TIMBER / CONCRETE CASTING PLATFORM (top ALWAYS flush at y = 0.65!) ----
  const jettyGroup = new THREE.Group();
  const buildStandardPlatform = (
    width: number,
    depth: number,
    centerZ: number,
    mat: THREE.Material,
    trimColor?: number,
    postCoords?: number[],
    isConcrete = false
  ) => {
    if (isConcrete) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, depth), mat);
      deck.position.set(0, 0.56, centerZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      jettyGroup.add(deck);
      // Chamfered concrete bumper curb along front edge
      const curb = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, 0.16, 0.18), mat);
      curb.position.set(0, 0.57, centerZ - depth / 2 + 0.04);
      jettyGroup.add(curb);
    } else {
      // Sub-deck structural stringer joists underneath planks
      for (const jx of [-width * 0.42, 0, width * 0.42]) {
        const joist = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, depth), postMat);
        joist.position.set(jx, 0.48, centerZ);
        jettyGroup.add(joist);
      }
      // Individual weathered timber planks with natural gaps & slight tone variation
      const plankCount = Math.max(10, Math.round(depth / 0.28));
      const plankD = (depth - (plankCount - 1) * 0.025) / plankCount;
      const plankGeo = new THREE.BoxGeometry(width, 0.075, plankD);
      const plankInst = new THREE.InstancedMesh(plankGeo, mat, plankCount);
      plankInst.castShadow = true;
      plankInst.receiveShadow = true;
      for (let i = 0; i < plankCount; i++) {
        const pz = centerZ - depth / 2 + plankD * 0.5 + i * (plankD + 0.025);
        _p.set(0, 0.612 + (rand() - 0.5) * 0.008, pz);
        _e.set(0, (rand() - 0.5) * 0.003, 0);
        _q.setFromEuler(_e);
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        plankInst.setMatrixAt(i, _m);
        _col.setScalar(0.84 + rand() * 0.26);
        plankInst.setColorAt(i, _col);
      }
      plankInst.instanceMatrix.needsUpdate = true;
      if (plankInst.instanceColor) plankInst.instanceColor.needsUpdate = true;
      jettyGroup.add(plankInst);
    }

    const beamMat = trimColor
      ? new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.85 })
      : postMat;
    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.14, 0.14), beamMat);
    frontBeam.position.set(0, 0.54, centerZ - depth / 2 + 0.02);
    jettyGroup.add(frontBeam);

    const wetMat = new THREE.MeshStandardMaterial({ color: 0x262119, roughness: 0.36, metalness: 0.05 });
    const xs = postCoords ?? [-width * 0.46, -width * 0.23, 0, width * 0.23, width * 0.46];
    const fz = centerZ - depth / 2 + 0.22;
    const bz = centerZ + depth / 2 - 0.3;
    for (const px of xs) {
      for (const pz of [fz, bz]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.128, 2.35, 12), postMat);
        post.position.set(px, -0.45, pz);
        post.castShadow = true;
        post.receiveShadow = true;
        jettyGroup.add(post);
        // Dark damp waterline stain collar near y=0
        const waterLine = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.132, 0.42, 12), wetMat);
        waterLine.position.set(px, 0.05, pz);
        jettyGroup.add(waterLine);
        if (pz < centerZ) {
          obstacles.push({
            id: `${safeId}_piling_${px.toFixed(1)}`,
            label: 'Tiang Jeti',
            kind: 'post',
            shape: 'capsule',
            ax: px,
            ay: -1.8,
            az: pz,
            bx: px,
            by: Math.abs(px) > width * 0.4 ? 1.07 : 0.72,
            bz: pz,
            radius: 0.16,
          });
        }
      }
    }
    for (const px of [xs[0], xs[xs.length - 1]]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.42, 12), postMat);
      cap.position.set(px, 0.86, fz);
      cap.castShadow = true;
      jettyGroup.add(cap);
      for (const cy of [0.76, 0.81, 0.86]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 7, 18), ropeMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.set(px, cy, fz);
        jettyGroup.add(coil);
      }
    }
  };

  const addCommonDeckProps = (leftX = -3.45, rightX = 3.4) => {
    // Detailed multi-latch hard tackle box with handle
    const tbGroup = new THREE.Group();
    tbGroup.position.set(leftX, 0.65, 2.25);
    tbGroup.rotation.y = 0.28;
    const tbBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.26, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x384d3b, roughness: 0.48, metalness: 0.14 })
    );
    tbBase.position.y = 0.13;
    tbBase.castShadow = true;
    tbGroup.add(tbBase);
    const tbLid = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.065, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x222923, roughness: 0.4, metalness: 0.22 })
    );
    tbLid.position.y = 0.28;
    tbGroup.add(tbLid);
    const latchMat = new THREE.MeshStandardMaterial({ color: 0xc29c4e, metalness: 0.85, roughness: 0.28 });
    for (const lx of [-0.15, 0.15]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.02), latchMat);
      latch.position.set(lx, 0.255, 0.16);
      tbGroup.add(latch);
    }
    const tbHandle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 12, Math.PI), latchMat);
    tbHandle.position.set(0, 0.31, 0);
    tbGroup.add(tbHandle);
    jettyGroup.add(tbGroup);

    // Galvanized live-bait bucket with rolled rim & wire bail handle
    const bkGroup = new THREE.Group();
    bkGroup.position.set(rightX, 0.65, 2.0);
    const metalBkMat = new THREE.MeshStandardMaterial({ color: 0x7a8388, roughness: 0.38, metalness: 0.72 });
    const bkBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.32, 18, 1, true), metalBkMat);
    bkBody.position.y = 0.16;
    bkBody.material.side = THREE.DoubleSide;
    bkBody.castShadow = true;
    bkGroup.add(bkBody);
    const bkBottom = new THREE.Mesh(new THREE.CircleGeometry(0.13, 18), metalBkMat);
    bkBottom.rotation.x = -Math.PI / 2;
    bkBottom.position.y = 0.01;
    bkGroup.add(bkBottom);
    const bkRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 20), metalBkMat);
    bkRim.rotation.x = Math.PI / 2;
    bkRim.position.y = 0.32;
    bkGroup.add(bkRim);
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.006, 5, 18, Math.PI), metalBkMat);
    bail.position.y = 0.31;
    bail.rotation.x = 0.6;
    bkGroup.add(bail);
    jettyGroup.add(bkGroup);

    // Resting landing net off to the side corner (strictly clear of 1P sightline!)
    const netGroup = new THREE.Group();
    netGroup.position.set(rightX + 0.25, 0.7, 2.65);
    netGroup.rotation.set(0.08, -0.5, 0.15);
    const netPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x262c2e, metalness: 0.8, roughness: 0.28 })
    );
    netPole.rotation.x = Math.PI / 2;
    netGroup.add(netPole);
    const netHoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.012, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0x262c2e, metalness: 0.82, roughness: 0.25 })
    );
    netHoop.rotation.x = Math.PI / 2;
    netHoop.position.set(0, 0, -0.88);
    netGroup.add(netHoop);
    const netBag = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0x1b2421, wireframe: true, transparent: true, opacity: 0.75 })
    );
    netBag.scale.set(1, 0.7, 1);
    netBag.position.set(0, 0, -0.88);
    netGroup.add(netBag);
    jettyGroup.add(netGroup);
  };

  // =========================================================================
  // LOCATION-SPECIFIC 3D PLATFORMS, FOREGROUND PROPS & OBSTACLES
  // =========================================================================
  if (safeId === 'sungai_kinta') {
    buildStandardPlatform(9.6, 4.2, 1.8, deckMat);
    addCommonDeckProps(-3.45, 3.4);

    // Detailed folding canvas angler chair with backrest, X-legs & armrests
    const chairGroup = new THREE.Group();
    chairGroup.position.set(3.6, 0.64, 2.85);
    chairGroup.rotation.y = -0.35;
    const chairCanvas = new THREE.MeshStandardMaterial({ color: 0x3b483d, roughness: 0.92, side: THREE.DoubleSide });
    const chairFrame = new THREE.MeshStandardMaterial({ color: 0x262928, metalness: 0.72, roughness: 0.38 });
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.44), chairCanvas);
    chairSeat.position.set(0, 0.42, 0);
    chairSeat.castShadow = true;
    chairGroup.add(chairSeat);
    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.04), chairCanvas);
    chairBack.position.set(0, 0.68, 0.24);
    chairBack.rotation.x = 0.16;
    chairBack.castShadow = true;
    chairGroup.add(chairBack);
    for (const side of [-0.23, 0.23]) {
      const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.56, 7), chairFrame);
      legA.position.set(side, 0.22, 0);
      legA.rotation.x = 0.68;
      chairGroup.add(legA);
      const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.56, 7), chairFrame);
      legB.position.set(side, 0.22, 0);
      legB.rotation.x = -0.68;
      chairGroup.add(legB);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.54, 7), chairFrame);
      post.position.set(side, 0.68, 0.24);
      post.rotation.x = 0.16;
      chairGroup.add(post);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 0.42), chairCanvas);
      arm.position.set(side, 0.62, 0.04);
      chairGroup.add(arm);
    }
    jettyGroup.add(chairGroup);

    addRebaLog(-8.6, 0.18, -9.2, [0.18, 0.35, 1.32], 6.2, 0.24, 0.34, 'kinta_reba', 'Batang Kayu Reba', 4);
    addRebaLog(7.6, 0.14, -14.8, [-0.14, -0.45, 1.28], 5.4, 0.2, 0.28, 'kinta_reba_r', 'Dahan Reba Arus', 3);
    addWeedPatch(-4.8, -15.4, 1.35, 22, 'kinta_weed_l', 'Rumpai Sungai');
    addWeedPatch(10.2, -9.8, 1.25, 18, 'kinta_weed_r', 'Rumpai Sungai');
    addBuoyMarker(3.4, -19.2, 'kinta_buoy_mid', 'Pelampung Arus', true);
    addInstancedRocks(
      [
        [-6.2, 0.15, -1.6, 1.1, 0.62, 0.9], [-7.8, 0.3, -2.5, 1.4, 0.78, 1.2],
        [6.4, 0.12, -1.2, 1.25, 0.55, 1.0], [8.2, 0.28, -3.1, 1.5, 0.75, 1.1],
        [-11.4, 0.4, -22, 2.1, 1.1, 1.5], [13.5, 0.25, -24, 2.4, 1.25, 1.7],
        [2.1, 0.05, -26.5, 1.6, 0.65, 1.3], [-16.2, 0.2, -11.5, 1.8, 0.8, 1.3],
        [15.8, 0.15, -14.2, 1.5, 0.7, 1.2], [-5.0, 0.48, 3.2, 0.9, 0.52, 0.8],
        [5.8, 0.45, 3.1, 1.0, 0.55, 0.85], [-21, 0.25, -24.5, 2.8, 1.3, 1.9],
        [23, 0.3, -26, 3.1, 1.4, 2.2], [-3.8, 0.02, -11.4, 1.05, 0.45, 0.92],
        [4.9, 0.04, -11.8, 1.15, 0.48, 0.96],
      ],
      'Batu Sungai'
    );
    group.add(createKampungHouse(8.5, 1.15, -34.5, 0.18));
    createSampan(-14.5, 0.14, -22.8, 0.25, 0x4f3a27, 'kinta_sampan', 'Sampan Kayu');
  } else if (safeId === 'lombong_dolah') {
    const darkDeckMat = deckMat.clone();
    darkDeckMat.color.setHex(0x8d8274);
    buildStandardPlatform(8.4, 4.4, 1.7, darkDeckMat, 0x3b3530, [-3.9, -1.9, 0, 1.9, 3.9]);
    addCommonDeckProps(-3.1, 3.1);

    const rustMat = new THREE.MeshStandardMaterial({ color: 0x5d4336, roughness: 0.78, metalness: 0.55 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.44, 14), rustMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(3.65, 0.93, 2.75);
    jettyGroup.add(drum);
    const drumStand = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.26, 0.32), rustMat);
    drumStand.position.set(3.65, 0.78, 2.75);
    jettyGroup.add(drumStand);

    const pilingCoords: [number, number, number, number][] = [
      [-5.8, -11.2, 2.2, 0.12], [-5.0, -12.1, 1.7, -0.08], [-4.1, -11.4, 2.6, 0.05],
      [7.4, -15.5, 2.8, -0.1], [8.3, -15.1, 1.9, 0.14], [1.4, -20.8, 1.5, -0.06],
    ];
    pilingCoords.forEach(([px, pz, h, lean], i) => {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, h + 1.8, 9), postMat);
      pile.position.set(px, h * 0.35 - 0.35, pz);
      pile.rotation.z = lean;
      pile.castShadow = true;
      group.add(pile);
      registerMeshCapsule(pile, (h + 1.8) * 0.48, 0.26, `dolah_pile_${i}`, 'Tiang Lombong Lama', 'post');
    });

    addRebaLog(-9.6, 0.9, -18.5, [0.15, 0.4, 0.25], 5.6, 0.14, 0.36, 'dolah_snag_l', 'Tunggak Reba', 3);
    addRebaLog(10.8, 0.45, -8.8, [-0.12, -0.5, 1.08], 5.8, 0.18, 0.32, 'dolah_snag_r', 'Balak Tenggelam', 3);
    addSunkenWreck(-1.8, -16.2, 0.38, 'dolah_wreck', 'Bangkai Sampan');
    addWeedPatch(4.8, -10.8, 1.35, 24, 'dolah_weed_r', 'Rumpai Lombong');
    addWeedPatch(-9.6, -13.2, 1.25, 20, 'dolah_weed_l', 'Rumpai Lombong');
    addBuoyMarker(3.8, -21.2, 'dolah_buoy', 'Pelampung Lombong', false);

    addInstancedRocks(
      [
        [-8.2, 0.35, -3.5, 1.9, 1.2, 1.4], [8.4, 0.4, -3.8, 2.2, 1.35, 1.6],
        [-14.5, 0.6, -21.0, 3.2, 1.9, 2.3], [14.8, 0.55, -21.5, 3.5, 2.0, 2.4],
        [0.4, 0.25, -25.2, 2.4, 1.25, 1.7], [-12.0, 0.18, -11.8, 1.8, 0.9, 1.3],
        [12.6, 0.22, -13.0, 2.0, 1.0, 1.4], [-4.9, 0.4, 3.0, 1.2, 0.7, 1.0],
        [5.2, 0.42, 3.0, 1.3, 0.72, 1.0],
      ],
      'Batu Lombong',
      0.06,
      0.16
    );

    // Sculpted terraced red-clay rock strata quarry walls (replacing flat box cliffs)
    const cliffMat = new THREE.MeshStandardMaterial({
      map: rockPbr.map,
      normalMap: rockPbr.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: rockPbr.roughnessMap,
      color: 0x7c4e36,
      roughness: 0.94,
    });
    const cliffMossMat = new THREE.MeshStandardMaterial({ color: 0x3f542c, roughness: 0.96 });
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.IcosahedronGeometry(5.6 + (i % 2) * 1.4, 3);
      const cp = cg.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < cp.count; vi++) {
        const vx = cp.getX(vi);
        const vy = cp.getY(vi);
        const vz = cp.getZ(vi);
        const step = Math.round(vy * 0.65) * 0.28 + Math.sin(vx * 0.45 + i) * 0.55;
        cp.setXYZ(vi, vx * 1.35 + step * 0.25, vy * 0.78 + Math.sin(vx * 0.35 + vz * 0.4) * 0.4, vz * 0.65);
      }
      cg.computeVertexNormals();
      const cliff = new THREE.Mesh(cg, cliffMat);
      cliff.position.set(-28 + i * 11.4, 2.5 + (i % 3) * 0.6, -31.5 - (i % 2) * 2.5);
      cliff.rotation.y = (rand() - 0.5) * 0.45;
      cliff.receiveShadow = true;
      group.add(cliff);
      // Overhanging scrub turf cap on quarry rim
      const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 1), cliffMossMat);
      cap.scale.set(2.2, 0.32, 1.1);
      cap.position.set(-28 + i * 11.4, 6.2 + (i % 3) * 0.6, -31.2 - (i % 2) * 2.5);
      group.add(cap);
    }
  } else if (safeId === 'lombong_hasan') {
    const plankMat = deckMat.clone();
    plankMat.color.setHex(0xb8a382);
    buildStandardPlatform(10.2, 4.1, 1.85, plankMat, 0x624e35);
    addCommonDeckProps(-3.8, 3.7);

    // Traditional timber pondok with pitched corrugated-zinc gable roof, rafters, knee braces & bench
    const pondok = new THREE.Group();
    pondok.position.set(11.8, 0.6, -29.2);
    pondok.rotation.y = -0.25;
    for (const px of [-2.0, 2.0]) {
      for (const pz of [-1.5, 1.5]) {
        const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.8, 10), postMat);
        pp.position.set(px, 1.4, pz);
        pp.castShadow = true;
        pondok.add(pp);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.08), postMat);
        brace.position.set(px * 0.88, 2.48, pz);
        brace.rotation.z = px > 0 ? 0.65 : -0.65;
        pondok.add(brace);
      }
    }
    const pFloor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 3.6), plankMat);
    pFloor.position.y = 0.45;
    pFloor.receiveShadow = true;
    pondok.add(pFloor);
    const pBench = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.48), plankMat);
    pBench.position.set(0, 0.96, -1.05);
    pondok.add(pBench);
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(5.15, 0.08, 2.38), hRoofMat);
      slope.position.set(0, 3.32, side * 1.0);
      slope.rotation.x = side * 0.52;
      slope.castShadow = true;
      pondok.add(slope);
    }
    const pRidge = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 0.2), postMat);
    pRidge.position.set(0, 3.92, 0);
    pondok.add(pRidge);
    group.add(pondok);

    const fenceXs = [-16, -13.5, -11, -8.5, -6.2, 6.2, 8.5, 11, 13.5, 16];
    fenceXs.forEach((fx, i) => {
      const fz = fx < 0 ? -0.4 - (Math.abs(fx) % 3) * 0.4 : -0.6 - (Math.abs(fx) % 2) * 0.6;
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 1.6, 8), postMat);
      fp.position.set(fx, 0.55, fz);
      fp.rotation.z = (rand() - 0.5) * 0.12;
      group.add(fp);
      if (Math.abs(fx) < 10) {
        registerMeshCapsule(fp, 0.78, 0.13, `hasan_fence_${i}`, 'Tiang Pagar', 'post');
      }
      if (i < fenceXs.length - 1 && Math.sign(fenceXs[i + 1]) === Math.sign(fx)) {
        for (const ry of [0.68, 1.08]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.085, 0.065), postMat);
          rail.position.set(fx + 1.25, ry, fz);
          group.add(rail);
        }
      }
    });

    addRebaLog(-5.4, 0.12, -11.8, [0.12, 0.3, 1.35], 4.8, 0.16, 0.24, 'hasan_log_l', 'Balak Terbenam', 2);
    addWeedPatch(5.8, -11.2, 1.4, 24, 'hasan_weed_r', 'Semak Air');
    addWeedPatch(-10.8, -18.4, 1.35, 22, 'hasan_weed_l', 'Semak Air');
    addBuoyMarker(0.8, -14.8, 'hasan_buoy_mid', 'Pelampung Sangkar', true);
    addBuoyMarker(6.5, -19.2, 'hasan_buoy_r', 'Pelampung Sangkar', false);
    addInstancedRocks(
      [
        [-9.2, 0.08, -14.5, 2.2, 0.45, 1.5], [10.4, 0.06, -16.8, 2.4, 0.48, 1.6],
        [-15.0, 0.18, -24.0, 2.0, 0.8, 1.4], [16.0, 0.2, -25.5, 2.2, 0.9, 1.5],
        [-6.5, 0.22, -2.1, 1.1, 0.5, 0.9], [6.8, 0.2, -1.9, 1.2, 0.52, 1.0],
        [4.2, 0.02, -8.8, 0.95, 0.44, 0.88],
      ],
      'Tebing Batu',
      0.13,
      0.08
    );
  } else if (safeId === 'lombong_teratai') {
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0xc5aa72,
      map: wood.map,
      roughness: 0.76,
    });
    buildStandardPlatform(9.2, 4.1, 1.8, bambooMat, 0x9b824e);
    addCommonDeckProps(-3.3, 3.3);

    // Traditional woven rattan bubu fish trap with hoop rings
    const bubuGroup = new THREE.Group();
    const bubuMat = new THREE.MeshStandardMaterial({
      color: 0xb59557,
      map: wood.map,
      roughness: 0.9,
    });
    const hoopMat = new THREE.MeshStandardMaterial({ color: 0x6e5128, roughness: 0.85 });
    const bubuBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 0.72, 14, 1, true), bubuMat);
    bubuBody.rotation.z = Math.PI / 2;
    bubuGroup.add(bubuBody);
    for (const [hx, hr] of [[-0.32, 0.245], [-0.08, 0.22], [0.16, 0.195], [0.34, 0.175]]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.015, 7, 16), hoopMat);
      hoop.position.x = hx;
      hoop.rotation.y = Math.PI / 2;
      bubuGroup.add(hoop);
    }
    bubuGroup.position.set(-3.75, 0.86, 1.25);
    bubuGroup.rotation.y = 0.4;
    jettyGroup.add(bubuGroup);

    group.add(createKampungHouse(2.4, 0.85, -27.2, 0.08, 1.12, 0x6b4b31, 0x5c3e33, true));

    // Gently cupped glossy wet lotus pads (not flat discs!)
    const padGeo = new THREE.CircleGeometry(0.62, 18, 0.18, Math.PI * 1.84);
    padGeo.rotateX(-Math.PI / 2);
    const padPos = padGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < padPos.count; vi++) {
      const px = padPos.getX(vi);
      const pz = padPos.getZ(vi);
      const r = Math.hypot(px, pz) / 0.62;
      padPos.setY(vi, r * r * 0.055 + Math.sin(Math.atan2(pz, px) * 5.0) * r * 0.012);
    }
    padGeo.computeVertexNormals();
    const padMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b7a38,
      roughness: 0.36,
      clearcoat: 0.55,
      clearcoatRoughness: 0.24,
      side: THREE.DoubleSide,
    });
    const padCount = 92;
    const padInst = new THREE.InstancedMesh(padGeo, padMat, padCount);
    const flowerPositions: [number, number, boolean][] = [];

    for (let i = 0; i < padCount; i++) {
      let px = 0;
      let pz = 0;
      const cluster = i % 4;
      if (cluster === 0) {
        px = -13 + rand() * 8.5;
        pz = -5.5 - rand() * 14.5;
      } else if (cluster === 1) {
        px = 4.5 + rand() * 10.5;
        pz = -6.0 - rand() * 15.0;
      } else if (cluster === 2) {
        px = -10 + rand() * 20;
        pz = -18.5 - rand() * 5.0;
      } else {
        px = (rand() - 0.5) * 14;
        pz = -9.5 - rand() * 8.0;
      }
      const sc = 0.68 + rand() * 0.72;
      _p.set(px, 0.045, pz);
      _e.set(0, rand() * Math.PI * 2, 0);
      _q.setFromEuler(_e);
      _s.set(sc, 1, sc);
      _m.compose(_p, _q, _s);
      padInst.setMatrixAt(i, _m);
      _col.setHSL(0.3 + (rand() - 0.5) * 0.05, 0.48, 0.34 + rand() * 0.14);
      padInst.setColorAt(i, _col);
      if (i % 4 === 0) {
        flowerPositions.push([px, pz, rand() > 0.35]);
      }
    }
    padInst.instanceMatrix.needsUpdate = true;
    if (padInst.instanceColor) padInst.instanceColor.needsUpdate = true;
    group.add(padInst);

    const pinkMat = new THREE.MeshPhysicalMaterial({ color: 0xe688a8, roughness: 0.42, sheen: 0.35 });
    const creamMat = new THREE.MeshPhysicalMaterial({ color: 0xf4ecd8, roughness: 0.42, sheen: 0.35 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xe5b842, roughness: 0.5 });
    const lotusPetalGeo = new THREE.SphereGeometry(0.09, 8, 6);
    lotusPetalGeo.scale(0.65, 1.35, 0.32);
    flowerPositions.forEach(([fx, fz, isPink]) => {
      const fl = new THREE.Group();
      fl.position.set(fx, 0.12, fz);
      const mat = isPink ? pinkMat : creamMat;
      // Layered curved lotus petals
      for (let p = 0; p < 8; p++) {
        const ang = (p / 8) * Math.PI * 2;
        const pet = new THREE.Mesh(lotusPetalGeo, mat);
        pet.position.set(Math.cos(ang) * 0.085, 0.05, Math.sin(ang) * 0.085);
        pet.rotation.set(0.55, -ang + Math.PI / 2, 0);
        fl.add(pet);
      }
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.06, 8), coreMat);
      core.position.y = 0.055;
      fl.add(core);
      group.add(fl);
    });

    addWeedPatch(-8.8, -11.4, 1.85, 28, 'teratai_weed_l', 'Selirat Teratai');
    addWeedPatch(8.8, -12.6, 1.85, 28, 'teratai_weed_r', 'Selirat Teratai');
    addWeedPatch(-1.4, -20.2, 1.75, 26, 'teratai_weed_far', 'Selirat Teratai');
    addRebaLog(4.6, 0.1, -9.2, [-0.08, 0.28, 1.42], 4.2, 0.12, 0.18, 'teratai_snag', 'Ranting Tenggelam', 3);
    addInstancedRocks(
      [
        [-8.0, 0.12, -2.5, 1.1, 0.5, 0.9], [8.5, 0.14, -2.8, 1.2, 0.55, 0.95],
        [-13.2, 0.2, -16.5, 1.6, 0.65, 1.2], [14.0, 0.18, -18.0, 1.5, 0.62, 1.1],
      ],
      'Batu Berlumut',
      0.24,
      0.14
    );
  } else if (safeId === 'lombong_ngah_alip') {
    buildStandardPlatform(9.6, 4.2, 1.8, deckMat);
    addCommonDeckProps(-3.5, 2.8);

    // Traditional Malay wakaf gazebo with pitched zinc gable roof, eaves, fascia & knee braces
    const wakaf = new THREE.Group();
    wakaf.position.set(5.45, 0.58, 2.15);
    const wFloor = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 2.7), deckMat);
    wFloor.position.y = 0.12;
    wFloor.receiveShadow = true;
    wakaf.add(wFloor);
    for (const wx of [-1.1, 1.1]) {
      for (const wz of [-1.1, 1.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.45, 10), postMat);
        post.position.set(wx, 1.35, wz);
        post.castShadow = true;
        wakaf.add(post);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.52, 0.075), postMat);
        brace.position.set(wx * 0.82, 2.28, wz);
        brace.rotation.z = wx > 0 ? 0.68 : -0.68;
        wakaf.add(brace);
      }
    }
    const wRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.22), deckMat);
    wRail.position.set(0, 0.72, 1.12);
    wakaf.add(wRail);
    const wBackRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.22), deckMat);
    wBackRail.position.set(0, 0.72, -1.12);
    wakaf.add(wBackRail);
    const wRoofMat = new THREE.MeshStandardMaterial({
      map: zincRoofPbr.map,
      normalMap: zincRoofPbr.normalMap,
      roughnessMap: zincRoofPbr.roughnessMap,
      color: 0x624634,
      roughness: 0.68,
      metalness: 0.34,
    });
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.08, 1.98), wRoofMat);
      slope.position.set(0, 2.95, side * 0.84);
      slope.rotation.x = side * 0.54;
      slope.castShadow = true;
      wakaf.add(slope);
    }
    const wRidge = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.12, 0.18), postMat);
    wRidge.position.set(0, 3.45, 0);
    wakaf.add(wRidge);
    jettyGroup.add(wakaf);

    group.add(createKampungHouse(-11.8, 0.9, -32.2, 0.28, 0.96, 0x6b533b, 0x594238, true));
    group.add(createKampungHouse(11.4, 0.95, -33.5, -0.22, 1.0, 0x594d3b, 0x3f574b, false));

    const raft = new THREE.Group();
    const raftMat = new THREE.MeshStandardMaterial({ color: 0xc5aa6c, roughness: 0.85 });
    for (let i = -2; i <= 2; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 7), raftMat);
      log.rotation.z = Math.PI / 2;
      log.position.z = i * 0.22;
      raft.add(log);
    }
    raft.position.set(12.2, 0.09, -20.5);
    raft.rotation.y = -0.35;
    group.add(raft);
    floatingProps.push({ mesh: raft, baseY: 0.09, phase: 0.8, amp: 0.03 });
    obstacles.push({
      id: 'ngah_alip_raft',
      label: 'Rakit Buluh',
      kind: 'prop',
      shape: 'capsule',
      ax: 12.2 - Math.cos(-0.35) * 1.4,
      ay: 0.12,
      az: -20.5 + Math.sin(-0.35) * 1.4,
      bx: 12.2 + Math.cos(-0.35) * 1.4,
      by: 0.12,
      bz: -20.5 - Math.sin(-0.35) * 1.4,
      radius: 0.65,
    });

    addRebaLog(-6.6, 0.12, -12.4, [0.1, 0.42, 1.38], 5.0, 0.16, 0.24, 'ngah_reba_l', 'Dahan Reba', 3);
    addWeedPatch(4.8, -11.6, 1.35, 22, 'ngah_weed_r', 'Rumpai Kolam');
    addWeedPatch(-9.8, -17.6, 1.3, 20, 'ngah_weed_l', 'Rumpai Kolam');
    addBuoyMarker(-1.8, -15.4, 'ngah_buoy_mid', 'Pelampung Jaring', true);
    addInstancedRocks(
      [
        [-7.2, 0.1, -1.6, 0.95, 0.42, 0.8], [7.4, 0.12, -1.8, 1.0, 0.45, 0.85],
        [-15.5, 0.18, -22.5, 1.5, 0.55, 1.1], [17.0, 0.15, -24.0, 1.4, 0.5, 1.0],
        [6.4, 0.04, -15.8, 1.1, 0.48, 0.95],
      ],
      'Batu Tebing',
      0.1,
      0.04
    );
  } else if (safeId === 'lombong_kongsi') {
    buildStandardPlatform(11.4, 4.4, 1.75, concretePbrMat, 0x454b4f, [-5.1, -2.5, 0, 2.5, 5.1], true);
    addCommonDeckProps(-4.4, 4.3);

    const railMat = new THREE.MeshStandardMaterial({ color: 0x2c3438, roughness: 0.45, metalness: 0.72 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffb84d,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    beaconLights.push(lampMat);
    for (const sx of [-5.2, 5.2]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.65, 8), railMat);
      pole.position.set(sx, 1.95, -0.2);
      pole.castShadow = true;
      jettyGroup.add(pole);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), lampMat);
      lamp.position.set(sx, 3.28, -0.2);
      jettyGroup.add(lamp);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.34), railMat);
      panel.position.set(sx, 3.4, -0.2);
      jettyGroup.add(panel);
    }

    createSampan(-13.8, 0.14, -18.5, 0.38, 0x3b5f7a, 'kongsi_boat_l', 'Bot Pancing');
    createSampan(14.5, 0.14, -22.2, -0.25, 0x7b4538, 'kongsi_boat_r', 'Bot Pancing');

    const buoySpots: [number, number][] = [[-7.2, -13.5], [7.8, -14.8], [-2.5, -24.5], [9.8, -26.5]];
    buoySpots.forEach(([bx, bz], i) => {
      addBuoyMarker(bx, bz, `kongsi_buoy_${i}`, 'Pelampung Penanda', i % 2 === 0);
    });
    addSunkenWreck(2.6, -15.8, -0.45, 'kongsi_wreck', 'Rangka Kapal Korek');
    addWeedPatch(-9.8, -10.8, 1.5, 26, 'kongsi_weed_l', 'Rumpai Dalam');
    addWeedPatch(10.6, -19.2, 1.4, 24, 'kongsi_weed_r', 'Rumpai Dalam');

    // Detailed corrugated-zinc mining pump shed with doorway, louver vent, steel truss & flanged pipe
    const shed = new THREE.Group();
    shed.position.set(-18.5, 0.8, -36.5);
    const shedWallMat = new THREE.MeshStandardMaterial({
      map: zincRustPbr.map,
      normalMap: zincRustPbr.normalMap,
      roughnessMap: zincRustPbr.roughnessMap,
      color: 0x677074,
      roughness: 0.66,
      metalness: 0.42,
    });
    const shedBase = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.36, 4.0), concretePbrMat);
    shedBase.position.y = 0.18;
    shed.add(shedBase);
    const shedBody = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.5, 3.6), shedWallMat);
    shedBody.position.y = 1.55;
    shedBody.castShadow = true;
    shed.add(shedBody);
    const doorway = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.95), new THREE.MeshStandardMaterial({ color: 0x161a1c, roughness: 0.95 }));
    doorway.position.set(-0.9, 1.25, 1.82);
    shed.add(doorway);
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 0.12), railMat);
    louver.position.set(1.1, 2.1, 1.8);
    shed.add(louver);
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.16, 4.45), hRoofMat);
    shedRoof.position.y = 2.92;
    shedRoof.rotation.x = 0.16;
    shed.add(shedRoof);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6.2, 12), railMat);
    pipe.rotation.x = 1.35;
    pipe.position.set(1.2, 0.2, 4.2);
    shed.add(pipe);
    for (const fz of [2.4, 5.2]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 12), railMat);
      flange.rotation.x = 1.35;
      flange.position.set(1.2, fz === 2.4 ? 0.58 : -0.02, fz);
      shed.add(flange);
    }
    group.add(shed);

    addInstancedRocks(
      [
        [-9.2, 0.18, -2.5, 1.4, 0.65, 1.1], [9.6, 0.2, -2.8, 1.5, 0.7, 1.2],
        [-20.5, 0.35, -31.5, 2.6, 1.2, 1.9], [21.5, 0.35, -32.0, 2.8, 1.3, 2.0],
      ],
      'Batu Kerikil Besar',
      0.56,
      0.04
    );
  } else if (safeId === 'takungan_landasan') {
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x52453a, map: wood.map, roughness: 0.94 });
    buildStandardPlatform(8.8, 3.9, 1.85, tieMat, 0x3b3530);
    addCommonDeckProps(-3.2, 3.2);

    // Sloped trapezoidal crushed-ballast railway embankment with normal-mapped rock
    const railGroup = new THREE.Group();
    const bermShape = new THREE.Shape();
    bermShape.moveTo(-3.9, 0);
    bermShape.lineTo(-2.1, 1.58);
    bermShape.lineTo(2.1, 1.58);
    bermShape.lineTo(3.9, 0);
    bermShape.closePath();
    const bermGeo = new THREE.ExtrudeGeometry(bermShape, { depth: 92, bevelEnabled: false });
    bermGeo.rotateY(Math.PI / 2);
    const ballastMat = new THREE.MeshStandardMaterial({
      map: rockPbr.map,
      normalMap: rockPbr.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: rockPbr.roughnessMap,
      color: 0x736f68,
      roughness: 0.96,
    });
    const ballast = new THREE.Mesh(bermGeo, ballastMat);
    ballast.position.set(-46, 0.08, -26.2);
    ballast.receiveShadow = true;
    railGroup.add(ballast);

    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x423326, roughness: 0.95 });
    const sleeperGeo = new THREE.BoxGeometry(0.28, 0.14, 2.35);
    const sleeperCount = 62;
    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    for (let i = 0; i < sleeperCount; i++) {
      _p.set(-44 + i * 1.45, 1.69, -26.2);
      _e.set(0, 0, 0);
      _q.setFromEuler(_e);
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      sleeperInst.setMatrixAt(i, _m);
    }
    sleeperInst.instanceMatrix.needsUpdate = true;
    railGroup.add(sleeperInst);

    // Steel I-beam rails (base foot + narrow web + polished crown)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa2a6, roughness: 0.28, metalness: 0.88 });
    const rustSteel = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.72, metalness: 0.6 });
    for (const rz of [-25.55, -26.85]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(92, 0.03, 0.13), rustSteel);
      foot.position.set(0, 1.77, rz);
      railGroup.add(foot);
      const web = new THREE.Mesh(new THREE.BoxGeometry(92, 0.09, 0.035), rustSteel);
      web.position.set(0, 1.82, rz);
      railGroup.add(web);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(92, 0.04, 0.075), steelMat);
      crown.position.set(0, 1.875, rz);
      railGroup.add(crown);
    }

    const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.6, 10), new THREE.MeshStandardMaterial({ color: 0x3b4042, metalness: 0.65, roughness: 0.45 }));
    mastPole.position.set(13.5, 4.3, -24.2);
    railGroup.add(mastPole);
    const sigBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.2, 0.34), new THREE.MeshStandardMaterial({ color: 0x1c1f21, roughness: 0.5 }));
    sigBox.position.set(13.5, 6.2, -24.0);
    railGroup.add(sigBox);
    // Visor hoods over signal lights
    for (const vy of [6.56, 6.12]) {
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 10, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x16191b, side: THREE.DoubleSide }));
      visor.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      visor.position.set(13.5, vy, -23.76);
      railGroup.add(visor);
    }
    const sigLight = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff5a45, emissive: 0xd93828, emissiveIntensity: 1.4 }));
    sigLight.position.set(13.5, 6.42, -23.82);
    beaconLights.push(sigLight.material as THREE.MeshStandardMaterial);
    railGroup.add(sigLight);
    const sigGreen = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5ae082, emissive: 0x2a8f48, emissiveIntensity: 0.9 }));
    sigGreen.position.set(13.5, 5.98, -23.82);
    railGroup.add(sigGreen);
    group.add(railGroup);

    const culvertMat = new THREE.MeshStandardMaterial({
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      roughness: 0.92,
      color: 0x80837e,
    });
    const culvert = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 3.2, 18), culvertMat);
    culvert.rotation.x = Math.PI / 2;
    culvert.position.set(-10.5, 0.35, -22.2);
    group.add(culvert);
    obstacles.push({
      id: 'rail_culvert',
      label: 'Pembetung Konkrit',
      kind: 'rock',
      shape: 'sphere',
      cx: -10.5,
      cy: 0.35,
      cz: -21.2,
      radius: 1.15,
    });

    addRebaLog(7.2, 0.14, -12.6, [0.05, 0.25, 1.52], 3.8, 0.16, 0.16, 'rail_tie_snag', 'Pengalas Landasan', 0);
    addRebaLog(-6.2, 0.1, -15.4, [0.1, -0.35, 1.42], 4.2, 0.14, 0.2, 'rail_tie_snag_l', 'Pengalas Tenggelam', 1);
    addWeedPatch(2.8, -16.2, 1.4, 24, 'rail_weed_r', 'Semak Takungan');
    addWeedPatch(-8.6, -10.2, 1.35, 22, 'rail_weed_l', 'Semak Takungan');
    addBuoyMarker(-3.2, -12.2, 'rail_buoy', 'Pelampung Lama', true);
    addInstancedRocks(
      [
        [-6.4, 0.18, -2.0, 1.2, 0.62, 1.0], [6.8, 0.2, -2.2, 1.35, 0.66, 1.05],
        [-13.5, 0.22, -23.0, 1.8, 0.72, 1.3], [15.0, 0.24, -22.8, 1.9, 0.78, 1.4],
        [1.5, 0.08, -19.2, 1.3, 0.5, 1.05], [-1.8, 0.05, -9.8, 1.15, 0.52, 0.96],
      ],
      'Batu Landasan',
      0.08,
      0.03
    );
  } else if (safeId === 'lubuk_reba_lama') {
    const mossyDeckMat = deckMat.clone();
    mossyDeckMat.color.setHex(0x887d63);
    buildStandardPlatform(9.0, 4.1, 1.8, mossyDeckMat, 0x3f3728);
    addCommonDeckProps(-3.3, 3.25);

    addRebaLog(-7.2, 0.38, -10.8, [0.16, 0.42, 1.24], 7.8, 0.32, 0.46, 'reba_lama_l1', 'Batang Pokok Hutan', 5);
    addRebaLog(8.4, 0.34, -13.2, [-0.14, -0.35, 1.28], 7.4, 0.28, 0.42, 'reba_lama_r1', 'Balak Condong', 5);
    addRebaLog(-2.4, 0.16, -18.8, [0.08, 0.18, 1.44], 6.4, 0.24, 0.34, 'reba_lama_mid', 'Longgokan Reba', 4);
    addSunkenWreck(2.2, -13.6, 0.65, 'reba_wreck', 'Bangkai Sampan Hutan');
    addWeedPatch(-9.2, -15.6, 1.55, 28, 'reba_weed_l', 'Akar Reba Tebal');
    addWeedPatch(10.2, -8.8, 1.45, 24, 'reba_weed_r', 'Akar Reba Tebal');

    addInstancedRocks(
      [
        [-5.8, 0.24, -2.1, 1.4, 0.78, 1.15], [6.2, 0.22, -1.8, 1.5, 0.75, 1.2],
        [-11.8, 0.38, -17.5, 2.2, 1.25, 1.6], [12.4, 0.36, -18.2, 2.4, 1.3, 1.8],
        [3.6, 0.18, -9.2, 1.4, 0.68, 1.1], [-14.2, 0.3, -6.5, 1.9, 0.95, 1.4],
        [14.0, 0.28, -7.0, 1.8, 0.9, 1.4], [-3.8, 0.08, -11.8, 1.15, 0.6, 1.0],
      ],
      'Batu Berlumut',
      0.28,
      0.18
    );
  }
  group.add(jettyGroup);

  // ---- COCONUT PALMS & KAMPUNG / JUNGLE TREES ----
  const palmLayout: [number, number, number, number, number][] =
    safeId === 'lombong_dolah'
      ? [[-19, 1.2, -31, 8.2, 1.5], [20, 1.4, -32, 9.0, -1.2]]
      : safeId === 'lubuk_reba_lama'
        ? [
            [-15.5, 0.7, -23.5, 9.2, 2.6], [15.0, 0.7, -24.5, 9.8, -2.4],
            [-17.2, 0.8, 3.8, 8.8, 2.4], [16.8, 0.8, 4.0, 9.0, -2.1],
          ]
        : [
            [-14.5, 0.6, profile.farReedZ - 2.2, 8.2, 1.6],
            [-9.5, 0.7, profile.farReedZ - 5.0, 9.6, -1.2],
            [12.2, 0.65, profile.farReedZ - 2.8, 8.8, -1.4],
            [18.5, 0.7, profile.farReedZ - 6.2, 10.2, 1.1],
            [-18.2, 0.8, 3.8, 9.4, 2.2],
            [17.4, 0.8, 4.2, 8.6, -1.8],
          ];
  palmLayout.forEach(([x, y, z, h, lean]) => group.add(createCoconutPalm(x, y, z, h, lean)));

  const treeCoords: [number, number, number, number][] =
    safeId === 'lubuk_reba_lama'
      ? [
          [-22, 0.7, -26, 1.45], [-13, 0.6, -28, 1.35], [-3, 0.9, -31, 1.55],
          [6.5, 0.8, -29, 1.5], [16, 0.7, -27, 1.45], [25, 1.0, -28, 1.65],
          [-28, 1.2, -25, 1.6], [2, 1.4, -39, 1.85], [-11, 1.5, -40, 1.8],
          [13, 1.4, -41, 1.9], [-9.2, 0.85, 5.8, 1.3], [9.6, 0.85, 5.6, 1.35],
        ]
      : [
          [-26, 0.7, profile.farReedZ - 6, 1.25], [-19, 0.6, profile.farReedZ - 9, 1.05],
          [-3, 0.9, profile.farReedZ - 11, 1.4], [5.5, 0.8, profile.farReedZ - 10, 1.2],
          [24, 0.7, profile.farReedZ - 9, 1.35], [32, 1.1, profile.farReedZ - 7, 1.5],
          [-34, 1.2, profile.farReedZ - 5, 1.4], [1.5, 1.4, profile.farReedZ - 18, 1.75],
          [-14, 1.5, profile.farReedZ - 19, 1.65], [16, 1.4, profile.farReedZ - 20, 1.8],
          [-11.5, 0.85, 6.2, 1.15], [11.8, 0.85, 6.5, 1.2],
        ];
  // ---- REALISTIC BRANCHING TROPICAL TREES WITH ALPHA-CUTOUT LEAF CLUSTERS (zero dodecahedrons!) ----
  const clusterPlaneGeo = new THREE.PlaneGeometry(3.2, 3.2);
  treeCoords.forEach(([x, y, z, s], idx) => {
    const t = new THREE.Group();
    t.position.set(x, y, z);

    // Slightly curved main trunk
    const trCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3((idx % 2 === 0 ? 0.25 : -0.22) * s, 1.9 * s, 0.1 * s),
      new THREE.Vector3((idx % 2 === 0 ? 0.12 : -0.1) * s, 3.6 * s, 0)
    );
    const tr = new THREE.Mesh(new THREE.TubeGeometry(trCurve, 8, 0.26 * s, 8, false), trunkMat);
    tr.castShadow = true;
    t.add(tr);

    // Forking limbs rising into canopy
    const crownBase = trCurve.getPoint(0.92);
    const crownGroup = new THREE.Group();
    crownGroup.position.copy(crownBase);
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + idx * 0.7;
      const bTip = new THREE.Vector3(Math.cos(ba) * 1.35 * s, 1.05 * s, Math.sin(ba) * 1.2 * s);
      const limb = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, -0.35 * s, 0), bTip), 4, 0.11 * s, 6, false),
        trunkMat
      );
      crownGroup.add(limb);

      // Crossed alpha-cutout broadleaf sprig cards on every bough tip
      for (let c = 0; c < 3; c++) {
        const card = new THREE.Mesh(clusterPlaneGeo, leafClusterMat);
        card.position.set(
          bTip.x + (rand() - 0.5) * 0.85 * s,
          bTip.y + (rand() - 0.2) * 0.65 * s,
          bTip.z + (rand() - 0.5) * 0.85 * s
        );
        card.rotation.set((rand() - 0.5) * 0.5, (c / 3) * Math.PI + rand() * 0.5, (rand() - 0.5) * 0.4);
        card.scale.setScalar((0.92 + rand() * 0.35) * s);
        card.castShadow = currentQuality === 'high';
        crownGroup.add(card);
      }
    }
    // Central upper crown filler sprigs
    for (let c = 0; c < 2; c++) {
      const topCard = new THREE.Mesh(clusterPlaneGeo, leafClusterMat);
      topCard.position.set(0, 1.55 * s, 0);
      topCard.rotation.set(-0.22, c * Math.PI * 0.5 + 0.3, 0);
      topCard.scale.setScalar(1.22 * s);
      crownGroup.add(topCard);
    }
    t.add(crownGroup);
    swayGroups.push({ obj: crownGroup, baseX: 0, baseZ: 0, speed: 0.65 + rand() * 0.35, amp: 0.022, phase: rand() * 6.2 });
    group.add(t);
  });

  // ---- INSTANCED CURVED REEDS & SHORELINE GRASS BLADES ----
  const bladeVerts: number[] = [];
  const bladeIndices: number[] = [];
  const segs = 4;
  for (let b = 0; b < 3; b++) {
    const baseOffset = bladeVerts.length / 3;
    const ang = b * 2.1 + 0.3;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const bLen = b === 0 ? 1.45 : b === 1 ? 1.18 : 1.02;
    const arch = 0.22 + b * 0.08;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = (1 - t * 0.88) * 0.042;
      const y = t * bLen - 0.15;
      const bend = t * t * arch;
      const cx = cosA * bend;
      const cz = sinA * bend;
      const px = -sinA * w;
      const pz = cosA * w;
      bladeVerts.push(cx - px, y, cz - pz, cx + px, y, cz + pz);
      if (s < segs) {
        const i0 = baseOffset + s * 2;
        bladeIndices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
      }
    }
  }
  const reedGeo = new THREE.BufferGeometry();
  reedGeo.setAttribute('position', new THREE.Float32BufferAttribute(bladeVerts, 3));
  reedGeo.setIndex(bladeIndices);
  reedGeo.computeVertexNormals();
  const reedMat = new THREE.MeshStandardMaterial({
    color: profile.reedColor,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const reedCount = profile.reedCount;
  const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
  for (let i = 0; i < reedCount; i++) {
    const onFar = i > reedCount * 0.45;
    const x = onFar
      ? -36 + ((i - reedCount * 0.45) / (reedCount * 0.55)) * 72 + (rand() - 0.5) * 2
      : (i % 2 === 0 ? -1 : 1) * (5.2 + rand() * 14);
    const z = onFar ? profile.farReedZ + rand() * 2.5 : -0.6 + rand() * 4.2;
    const h = 0.75 + rand() * (safeId === 'takungan_landasan' ? 1.25 : 0.95);
    _p.set(x, 0.02, z);
    _e.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    _q.setFromEuler(_e);
    _s.set(0.95 + rand() * 0.45, h, 0.95 + rand() * 0.45);
    _m.compose(_p, _q, _s);
    reedInst.setMatrixAt(i, _m);
    _col.setHSL(0.2 + (rand() - 0.5) * 0.08, 0.36, 0.36 + rand() * 0.16);
    reedInst.setColorAt(i, _col);
  }
  reedInst.instanceMatrix.needsUpdate = true;
  if (reedInst.instanceColor) reedInst.instanceColor.needsUpdate = true;
  reedInst.computeBoundingSphere();
  group.add(reedInst);

  // ---- AERODYNAMIC PELAMPUNG / FLOAT ----
  const bobberGroup = new THREE.Group();
  const bodyPts = [
    new THREE.Vector2(0.008, -0.14),
    new THREE.Vector2(0.024, -0.09),
    new THREE.Vector2(0.056, -0.02),
    new THREE.Vector2(0.052, 0.04),
    new THREE.Vector2(0.018, 0.11),
    new THREE.Vector2(0.009, 0.13),
  ];
  const floatBody = new THREE.Mesh(
    new THREE.LatheGeometry(bodyPts, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xf4f0e6, roughness: 0.2, clearcoat: 0.85, clearcoatRoughness: 0.15 })
  );
  const floatStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0545, 0.055, 0.045, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xd93c28, roughness: 0.2, clearcoat: 0.8 })
  );
  floatStripe.position.y = 0.015;
  const bStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd046, roughness: 0.22, emissive: 0x995810, emissiveIntensity: 0.55 })
  );
  bStem.position.y = 0.2;
  const bTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff4526, emissive: 0xc22a14, emissiveIntensity: 0.7 })
  );
  bTip.position.y = 0.3;
  const swivel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8),
    new THREE.MeshStandardMaterial({ color: 0x9c8248, metalness: 0.85, roughness: 0.28 })
  );
  swivel.position.y = -0.15;
  bobberGroup.add(floatBody, floatStripe, bStem, bTip, swivel);
  bobberGroup.visible = false;
  group.add(bobberGroup);

  // ---- PRECISION CAST AIMING RETICLE ----
  const targetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.66, 36),
    new THREE.MeshBasicMaterial({
      color: 0xe6bf68,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.21, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfff0c2,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  targetRing.add(innerRing);
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.set(0, 0.06, -13);
  group.add(targetRing);

  // ---- RAIN PARTICLES ----
  const rainCount = 900;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 44;
    rainPositions[i * 3 + 1] = Math.random() * 18;
    rainPositions[i * 3 + 2] = -28 + Math.random() * 34;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xc8d8d6,
    size: 0.11,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  group.add(rainPoints);

  // ---- CINEMATIC 3-POINT LIGHTING + WATER BOUNCE LIGHT FOR ROD & REEL ----
  const hemiLight = new THREE.HemisphereLight(0xc2d5d4, 0x3b442b, 0.9);
  hemiLight.position.set(0, 40, 0);
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffdaa0, 2.25);
  sunLight.position.set(-14, 19, -22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 85;
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  group.add(sunLight);

  // Rim light behind/left of angler tracing crisp metallic edges on rod guides & reel
  const rimLight = new THREE.DirectionalLight(0xf2d194, 0.95);
  rimLight.position.set(-12, 10, -24);
  group.add(rimLight);

  // Warm upward water-bounce fill right in front of the angler's jetty edge
  const waterBounceLight = new THREE.PointLight(0xe6c382, 1.85, 11, 1.8);
  waterBounceLight.position.set(0.25, 0.48, -0.55);
  group.add(waterBounceLight);

  const tmpWaterCol = new THREE.Color();
  const applyQualityVisuals = () => {
    const qVal = currentQuality === 'high' ? 2.0 : currentQuality === 'medium' ? 1.0 : 0.0;
    waterShaderUniforms.uQuality.value = qVal;
    waterBounceLight.visible = currentQuality !== 'low';
    sunLight.castShadow = currentQuality !== 'low';
    const targetShadow = currentQuality === 'high' ? 2048 : 1024;
    if (sunLight.shadow.mapSize.x !== targetShadow) {
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
      sunLight.shadow.mapSize.set(targetShadow, targetShadow);
    }
    mistPlanes.forEach((mp, idx) => {
      if (currentQuality === 'low') {
        mp.mesh.visible = false;
      } else if (currentQuality === 'medium') {
        mp.mesh.visible = idx < 3;
      } else {
        mp.mesh.visible = true;
      }
    });
    rainGeo.setDrawRange(0, currentQuality === 'low' ? 300 : currentQuality === 'medium' ? 560 : rainCount);
  };

  const setQuality = (quality: VisualQuality) => {
    currentQuality = quality;
    applyQualityVisuals();
  };

  const updateAtmosphere = (timeOfDay: TimeOfDay, weather: WeatherType, scene: THREE.Scene) => {
    currentTimeOfDay = timeOfDay;
    currentWeather = weather;

    const presets: Record<
      TimeOfDay,
      {
        zenith: string;
        horizon: string;
        glow: string;
        cloud: string;
        fog: string;
        fogDens: number;
        sunCol: string;
        sunInt: number;
        sunDir: [number, number, number];
        hemiSky: string;
        hemiGnd: string;
        hemiInt: number;
        rimCol: string;
        bounceCol: string;
        winGlow: number;
        waterLight: number;
        skySunInt: number;
      }
    > = {
      morning: {
        zenith: '#3e5c6b',
        horizon: '#d8ceb0',
        glow: '#ffe0a6',
        cloud: '#ede4cf',
        fog: '#cfc6ad',
        fogDens: 0.0135,
        sunCol: '#ffe2b0',
        sunInt: 2.15,
        sunDir: [0.35, 0.24, -0.9],
        hemiSky: '#c7dfe0',
        hemiGnd: '#424b32',
        hemiInt: 0.92,
        rimCol: '#f2dfb8',
        bounceCol: '#e8d09e',
        winGlow: 0.2,
        waterLight: 1.0,
        skySunInt: 1.0,
      },
      noon: {
        zenith: '#4b7496',
        horizon: '#c8d6db',
        glow: '#f6f0dc',
        cloud: '#e8edf0',
        fog: '#c4cfd3',
        fogDens: 0.0102,
        sunCol: '#fff5e0',
        sunInt: 2.45,
        sunDir: [0.18, 0.62, -0.76],
        hemiSky: '#bdd9eb',
        hemiGnd: '#475436',
        hemiInt: 1.05,
        rimCol: '#dce8ee',
        bounceCol: '#cedbe0',
        winGlow: 0.0,
        waterLight: 1.12,
        skySunInt: 0.92,
      },
      afternoon: {
        // Signature golden-overcast benchmark mood inspired by the reference screenshot!
        zenith: '#3c4c56',
        horizon: '#d2c298',
        glow: '#ffd98c',
        cloud: '#e6dabd',
        fog: '#c4b894',
        fogDens: 0.0132,
        sunCol: '#ffd082',
        sunInt: 2.35,
        sunDir: [-0.22, 0.2, -0.95],
        hemiSky: '#d4ccb0',
        hemiGnd: '#3f3d28',
        hemiInt: 0.88,
        rimCol: '#ffd58c',
        bounceCol: '#e8be72',
        winGlow: 0.45,
        waterLight: 0.92,
        skySunInt: 1.25,
      },
      dusk: {
        zenith: '#2a2d40',
        horizon: '#b88565',
        glow: '#ff9d57',
        cloud: '#b58e7d',
        fog: '#7f625a',
        fogDens: 0.016,
        sunCol: '#ff9b54',
        sunInt: 1.55,
        sunDir: [-0.32, 0.11, -0.94],
        hemiSky: '#8a6f78',
        hemiGnd: '#292820',
        hemiInt: 0.68,
        rimCol: '#ffae6e',
        bounceCol: '#cc8852',
        winGlow: 1.55,
        waterLight: 0.64,
        skySunInt: 1.1,
      },
      night: {
        zenith: '#0b121c',
        horizon: '#1e2c38',
        glow: '#8fb3d4',
        cloud: '#2e3e4d',
        fog: '#17222c',
        fogDens: 0.0185,
        sunCol: '#88add4',
        sunInt: 0.72,
        sunDir: [-0.2, 0.36, -0.91],
        hemiSky: '#2c4158',
        hemiGnd: '#111812',
        hemiInt: 0.48,
        rimCol: '#8db4db',
        bounceCol: '#597b9c',
        winGlow: 2.35,
        waterLight: 0.36,
        skySunInt: 0.68,
      },
    };

    const p = presets[timeOfDay];
    const isRain = weather === 'rain';
    const isCloudy = weather === 'cloudy';
    const weatherDim = isRain ? 0.62 : isCloudy ? 0.8 : 1.0;
    const cloudDens = isRain ? 0.88 : isCloudy ? 0.72 : 0.44;
    const sunMul = isRain ? 0.35 : isCloudy ? 0.58 : 1.0;

    skyUniforms.uZenithColor.value.set(p.zenith).multiplyScalar(weatherDim);
    skyUniforms.uHorizonColor.value.set(p.horizon).multiplyScalar(isRain ? 0.7 : isCloudy ? 0.9 : 1.0);
    skyUniforms.uGlowColor.value.set(p.glow);
    skyUniforms.uCloudColor.value.set(p.cloud).multiplyScalar(isRain ? 0.62 : 0.95);
    skyUniforms.uSunDir.value.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
    skyUniforms.uCloudDensity.value = cloudDens;
    skyUniforms.uSunIntensity.value = p.skySunInt * sunMul;
    skyUniforms.uNightFactor.value = timeOfDay === 'night' ? 1.0 : timeOfDay === 'dusk' ? 0.35 : 0.0;

    const fogCol = new THREE.Color(p.fog).multiplyScalar(isRain ? 0.72 : isCloudy ? 0.9 : 1.0);
    const fogDens = Math.max(0.007, p.fogDens + profile.fogBias + (isRain ? 0.0065 : isCloudy ? 0.003 : 0));
    scene.background = fogCol.clone();
    scene.fog = new THREE.FogExp2(fogCol, fogDens);

    waterShaderUniforms.uFogColor.value.copy(fogCol);
    waterShaderUniforms.uFogDensity.value = fogDens;
    waterShaderUniforms.uRainRipples.value = isRain ? 1.0 : 0.0;

    sunLight.color.set(p.sunCol);
    sunLight.intensity = p.sunInt * weatherDim;
    sunLight.position.set(p.sunDir[0] * 36, Math.max(8, p.sunDir[1] * 42), p.sunDir[2] * 36);
    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGnd);
    hemiLight.intensity = p.hemiInt * (isRain ? 0.85 : 1.0);
    rimLight.color.set(p.rimCol);
    rimLight.intensity = (timeOfDay === 'night' ? 0.55 : 1.05) * weatherDim;
    waterBounceLight.color.set(p.bounceCol);
    waterBounceLight.intensity = (timeOfDay === 'night' ? 0.85 : 2.1) * (isRain ? 0.68 : 1.0);

    mistPlanes.forEach((mp) => {
      const m = mp.mesh.material as THREE.MeshBasicMaterial;
      m.color.copy(fogCol).lerp(new THREE.Color(p.glow), 0.16);
      m.opacity = mp.baseOpacity * (isRain ? 1.25 : isCloudy ? 1.15 : 0.92) * (timeOfDay === 'night' ? 0.35 : 1.0);
    });

    glowingWindows.forEach((m) => {
      m.emissiveIntensity = p.winGlow;
    });
    beaconLights.forEach((m) => {
      m.emissiveIntensity = timeOfDay === 'night' ? 2.5 : timeOfDay === 'dusk' ? 1.9 : 1.1;
    });

    tmpWaterCol.copy(baseWaterColor).multiplyScalar(p.waterLight * (isRain ? 0.82 : 1.0));
    waterUniforms.uColor.value.copy(tmpWaterCol);
    waterUniforms.uDeepColor.value.copy(tmpWaterCol).multiplyScalar(0.42);
    rainPoints.visible = isRain;
    applyQualityVisuals();
  };

  const update = (time: number, dt: number, weather: WeatherType) => {
    waterUniforms.uTime.value = time;
    skyUniforms.uTime.value = time;
    waterNormal.offset.x = (time * profile.currentSpeed) % 1;
    waterNormal.offset.y = Math.sin(time * 0.15) * (0.025 + profile.currentSpeed * 0.25);

    // Subtle shimmer pulse on water bounce light reflecting onto rod/reel
    if (waterBounceLight.visible) {
      const baseInt = currentTimeOfDay === 'night' ? 0.85 : 2.05;
      waterBounceLight.intensity =
        baseInt * (currentWeather === 'rain' ? 0.68 : 1.0) * (0.94 + Math.sin(time * 2.1) * 0.08);
    }

    // Gentle drifting horizon mist
    if (currentQuality !== 'low') {
      for (let i = 0; i < mistPlanes.length; i++) {
        const mp = mistPlanes[i];
        if (!mp.mesh.visible) continue;
        mp.mesh.position.x = mp.baseX + Math.sin(time * mp.speed * 0.25 + mp.phase) * 4.2;
      }
    }

    // Gentle tropical breeze swaying palm crowns & canopy foliage
    for (let i = 0; i < swayGroups.length; i++) {
      const sw = swayGroups[i];
      sw.obj.rotation.z = sw.baseZ + Math.sin(time * sw.speed + sw.phase) * sw.amp;
      sw.obj.rotation.x = sw.baseX + Math.cos(time * sw.speed * 0.72 + sw.phase) * sw.amp * 0.6;
    }

    for (let i = 0; i < floatingProps.length; i++) {
      const fp = floatingProps[i];
      fp.mesh.position.y = fp.baseY + Math.sin(time * 1.45 + fp.phase) * fp.amp * (0.7 + profile.waveAmp * 0.35);
      fp.mesh.rotation.z = Math.sin(time * 1.05 + fp.phase) * 0.025 * profile.waveAmp;
    }

    if (weather === 'rain' && rainPoints.visible) {
      const limit = currentQuality === 'low' ? 300 : currentQuality === 'medium' ? 560 : rainCount;
      const attr = rainGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < limit; i++) {
        let y = attr.getY(i) - dt * 22;
        if (y < 0) y = 18;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  };

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        const g = (obj as THREE.Mesh).geometry;
        if (!disposedGeos.has(g)) {
          disposedGeos.add(g);
          g.dispose();
        }
      }
      const m = (obj as THREE.Mesh).material;
      if (m) {
        const mats = Array.isArray(m) ? m : [m];
        mats.forEach((mat) => {
          if (!disposedMats.has(mat)) {
            disposedMats.add(mat);
            mat.dispose();
          }
        });
      }
    });
    const disposeSet = (s: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }) => {
      s.map.dispose();
      s.normalMap.dispose();
      s.roughnessMap.dispose();
    };
    disposeSet(bankPbr);
    disposeSet(rockPbr);
    disposeSet(barkPbr);
    disposeSet(concretePbr);
    disposeSet(zincRoofPbr);
    disposeSet(zincRustPbr);
    disposeSet(wood);
    wood.bumpMap.dispose();
    palmFrondTex.dispose();
    leafClusterTex.dispose();
    waterNormal.dispose();
    mistTex.dispose();
  };

  return {
    locationId: safeId,
    group,
    waterMesh,
    waterUniforms,
    sunLight,
    hemiLight,
    rimLight,
    waterBounceLight,
    rainPoints,
    bobberGroup,
    targetRing,
    obstacles,
    updateAtmosphere,
    setQuality,
    update,
    dispose,
  };
}

export function createSungaiKintaEnvironment(anisotropy = 4): EnvironmentHandle {
  return createFishingEnvironment('sungai_kinta', anisotropy);
}
