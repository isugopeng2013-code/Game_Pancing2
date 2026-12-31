export type CharacterId = 'poi' | 'ke';

export type CameraMode = 'third' | 'first';

export type TimeOfDay = 'morning' | 'noon' | 'afternoon' | 'dusk' | 'night';

export type WeatherType = 'clear' | 'cloudy' | 'rain';

export type VisualQuality = 'low' | 'medium' | 'high';

export type FishingPhase =
  | 'idle'
  | 'charging'
  | 'casting'
  | 'floating'
  | 'nibble'
  | 'bite'
  | 'fighting'
  | 'landing'
  | 'caught'
  | 'lost'
  | 'snapped'
  | 'fallen';

export type FishSpeciesId =
  // Ikan Asli Tempatan yang Biasa Ditemui
  | 'lampam'
  | 'baung'
  | 'sebarau'
  | 'tengalan'
  | 'kerai'
  | 'jelawat'
  | 'kalui'
  | 'haruan'
  | 'toman'
  | 'bujuk'
  | 'kelabau'
  | 'tapah'
  | 'loma'
  // Ikan Kecil & Pelbagai Spesies Asia / Malaysia
  | 'puyu'
  | 'sepat'
  | 'seluang'
  | 'pelaga'
  | 'keli_kampung'
  | 'tilan'
  | 'ketutu'
  | 'tengas'
  | 'belida'
  // Ikan Besar / Gergasi Asia & Malaysia
  | 'tongsan_halus'
  | 'tongsan_kasar'
  | 'pacu'
  | 'rohu'
  | 'ikan_mas'
  | 'patin_mekong'
  | 'arapaima'
  // Spesies Terancam / Bernilai Tinggi
  | 'kelah'
  | 'temoleh'
  | 'kelisa'
  | 'patin_buah'
  // Ikan Pendatang / Invasif
  | 'tilapia_hitam'
  | 'lampam_siam'
  | 'peacock_bass'
  | 'baung_ekor_merah'
  | 'jelawat_siam'
  | 'keli_afrika'
  | 'patin_siam'
  // Haiwan Ajaib / Bonus
  | 'udang_galah'
  | 'kura_kura'
  | 'labi_labi'
  | 'biawak'
  | 'ular_air';

export type FishEcoStatus = 'asli' | 'terancam' | 'invasif' | 'bonus';

export type FishBodyArchetype =
  | 'carp'
  | 'catfish'
  | 'snakehead'
  | 'predator_bass'
  | 'arowana'
  | 'gourami'
  | 'tapah'
  | 'tilapia'
  | 'featherback'
  | 'eel'
  | 'arapaima'
  | 'prawn'
  | 'turtle'
  | 'softshell'
  | 'lizard'
  | 'snake';

export type ActiveModal =
  | null
  | 'leaderboard'
  | 'locations'
  | 'tackle'
  | 'collection'
  | 'profile'
  | 'settings';

export interface PlayerProfile {
  name: string;
  avatarUrl: string;
  avatarPresetId: string;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  avatarData: string;
  score: number;
  totalLanded: number;
  heaviestKg: number;
  bestFishName: string;
  updatedAt: number;
}

export interface FishermanCharacter {
  id: CharacterId;
  name: string;
  fullName: string;
  referencePhoto: string;
  photoObjectPosition: string;
  hometown: string;
  styleTitle: string;
  bio: string;
  skinHex: string;
  shirtHex: string;
  vestHex: string;
  pantsHex: string;
  bootsHex: string;
  hatStyle: 'none' | 'kopiah';
  hatHex?: string;
  buildWidth: number;
  buildDepth: number;
  heightScale: number;
  preferredTechnique: string;
  castBonus: number;
  dragBonus: number;
}

export interface FishSpecies {
  id: FishSpeciesId;
  localName: string;
  scientificName: string;
  category: string;
  ecoStatus: FishEcoStatus;
  alsoSensitive?: boolean;
  archetype: FishBodyArchetype;
  description: string;
  conservationNote?: string;
  minWeightKg: number;
  maxWeightKg: number;
  minLengthCm: number;
  maxLengthCm: number;
  difficulty: 1 | 2 | 3;
  swimSpeed: number;
  pullStrength: number;
  stamina: number;
  depthZone: 'bottom' | 'mid' | 'surface';
  bestTime: TimeOfDay[];
  baseValueRm: number;
  preferredBaits: Record<string, number>; // baitId -> affinity multiplier
  bodyColor: string;
  bellyColor: string;
  finColor: string;
  accentColor?: string;
  pattern?: 'scales' | 'stripes' | 'bars' | 'mottled' | 'smooth' | 'ocellus';
  bodyLengthUnits?: number;
  bodyHeightRatio?: number;
  bodyWidthRatio?: number;
  rarityWeight?: number; // Lower = rarer spawn chance (default 1.0)
  biteBehavior: string;
}

export interface CatalogFishPreview {
  localName: string;
  scientificName: string;
  group: string;
  note: string;
}

export interface LocationInfo {
  id: string;
  name: string;
  subtitle: string;
  waterType: 'River' | 'Mining Lake' | 'Reservoir';
  playable: boolean;
  depthMeters: string;
  bottomType: string;
  atmosphere: string;
  speciesList: string[];
  difficultyLabel: string;
  isDraftName?: boolean;
  mapX: number; // 0-100 for interactive kampung map
  mapY: number;
}

export interface RodSpec {
  id: string;
  name: string;
  power: 'Light' | 'Medium' | 'Medium-Heavy';
  lengthFt: string;
  maxTensionKg: number;
  castRangeM: number;
  flexFactor: number;
  priceRm: number;
  color: string;
  description: string;
}

export interface ReelSpec {
  id: string;
  name: string;
  size: string;
  type: 'Spinning';
  maxDragKg: number;
  retrieveSpeed: number;
  smoothness: number;
  priceRm: number;
  color: string;
  description: string;
}

export interface LineSpec {
  id: string;
  name: string;
  material: 'Monofilament' | 'Fluorocarbon' | 'Braided';
  testLb: number;
  strengthMultiplier: number;
  visibilityFactor: number;
  priceRm: number;
  color: string;
}

export interface BaitSpec {
  id: string;
  name: string;
  category: 'Natural Bait' | 'Artificial Lure' | 'Live Bait';
  targetText: string;
  sinkRate: number;
  priceRm: number;
  color: string;
  description: string;
}

export interface CatchRecord {
  id: string;
  speciesId: FishSpeciesId;
  speciesName: string;
  scientificName: string;
  weightKg: number;
  lengthCm: number;
  rewardRm: number;
  locationId: string;
  locationName: string;
  anglerId: CharacterId;
  anglerName?: string;
  pointsEarned?: number;
  baitUsed: string;
  caughtAt: number;
  released: boolean;
  isNewRecordWeight?: boolean;
  isNewRecordLength?: boolean;
}

export interface PlayerProgress {
  selectedCharacter: CharacterId;
  playerProfile: PlayerProfile;
  totalScore: number;
  selectedLocationId: string;
  playerTitle: string;
  coinsRm: number;
  ownedRodIds: string[];
  ownedReelIds: string[];
  ownedLineIds: string[];
  ownedBaitIds: string[];
  equippedRodId: string;
  equippedReelId: string;
  equippedLineId: string;
  equippedBaitId: string;
  catches: CatchRecord[];
  totalCasts: number;
  totalLanded: number;
  totalLost: number;
  totalReleased: number;
  bestCatchBySpecies: Partial<Record<FishSpeciesId, { weightKg: number; lengthCm: number }>>;
}

export type AudioDialogMode = 'original_only' | 'mixed';

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  audioDialogMode: AudioDialogMode;
  hapticsEnabled: boolean;
  cameraDefault: CameraMode;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  visualQuality: VisualQuality;
  showHints: boolean;
}

export interface LiveCatchPayload {
  species: FishSpecies;
  weightKg: number;
  lengthCm: number;
  rewardRm: number;
  baitName: string;
  isPersonalBestWeight: boolean;
  isPersonalBestLength: boolean;
}

export interface FishFightProfile {
  thrashFreq: number; // Headshake oscillation speed (Hz)
  thrashStrength: number; // 0.5..1.5 torque/vibration intensity
  dartRate: number; // Seconds between erratic lateral direction flips
  jumpChance: number; // 0..1 chance to breach on surge/thrash burst
  jumpHeight: number; // Peak jump arc height in meters above water
  jumpDuration: number; // Airtime duration in seconds
  jumpTwistRate: number; // Body twist/flail speed while airborne
  bottomGrind: number; // 0..1 tendency to stay deep/heavy
}

export type FightWarningType = 'none' | 'slack' | 'snap' | 'surge_slip' | 'snag' | 'jump' | 'thrash';

export type FightAudioPhase =
  | 'idle'
  | 'nibble'
  | 'hookset'
  | 'steady'
  | 'surge'
  | 'near_bank'
  | 'landing';

export interface LineObstacleSphere {
  id: string;
  label: string;
  kind: 'rock' | 'post' | 'prop' | 'weed' | 'buoy';
  shape: 'sphere';
  cx: number;
  cy: number;
  cz: number;
  radius: number;
}

export interface LineObstacleCapsule {
  id: string;
  label: string;
  kind: 'log' | 'post' | 'branch' | 'prop' | 'weed' | 'wreck';
  shape: 'capsule';
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
}

export type LineObstacle = LineObstacleSphere | LineObstacleCapsule;

export interface HudSnapshot {
  phase: FishingPhase;
  castPower: number; // 0-1
  lineDistanceM: number;
  lineDepthM: number;
  targetDepthM: number;
  tension: number; // 0-1
  dragLevel: number; // 0.1-1
  fishStamina: number; // 0-1
  fishSurging: boolean;
  hookedFishName: string | null;
  statusText: string;
  biteTimeLeft: number; // 0-1
  canLand: boolean;
  isReeling: boolean;
  crankVelocityRadS: number; // signed rad/s (positive = CW reel in, negative = CCW ease/back-spin)
  isEasing: boolean;
  crankResistance: number; // 0-1 perceived rotational resistance
  backTorqueRadS: number; // <= 0 slip/back-spin torque from fish surge
  dragSlipIntensity: number; // 0-1 active drag slip strength
  fightWarning: FightWarningType;
  warningIntensity: number; // 0-1
  fightStage: FightAudioPhase;
  snagActive: boolean;
  snagObstacleLabel: string | null;
  anglerX: number;
  targetX: number;
  targetZ: number;
  aimZone?: 'kiri' | 'tengah' | 'kanan';
  aimGapActive?: boolean;
  aimGapLabel?: string | null;
  fishJumping?: boolean;
  fishThrashing?: boolean;
  fightCue?: string | null;
  balance?: number; // 0-1 angler footing balance during tug-of-war
  tugLean?: number; // -1 (leaning back) to +1 (dragged forward toward river edge)
  isPullingBack?: boolean;
  fallEdgeProgress?: number; // 0 (safe) to 1 (teetering at edge of jetty)
  penaltyCooldownSec?: number; // countdown before climbing back after falling in
  activeFishCount: number;
}
