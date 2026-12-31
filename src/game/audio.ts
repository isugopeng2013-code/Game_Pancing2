import { FightAudioPhase, GameSettings } from './types';

class FishingAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private riverSource: AudioBufferSourceNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private musicTimer: number | null = null;
  private birdTimer: number | null = null;
  private reelClickTimer = 0;
  private musicPlaying = false;
  private initialized = false;
  private settings: GameSettings = {
    masterVolume: 0.78,
    musicVolume: 0.45,
    sfxVolume: 0.85,
    muted: false,
    hapticsEnabled: true,
    cameraDefault: 'third',
    timeOfDay: 'afternoon',
    weather: 'clear',
    visualQuality: 'high',
    showHints: true,
    audioDialogMode: 'mixed',
  };

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.rainGain = this.ctx.createGain();
      this.windGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.sfxGain);
      this.rainGain.connect(this.sfxGain);
      this.windGain.connect(this.sfxGain);
      this.masterGain.connect(this.ctx.destination);

      this.initialized = true;
      this.applySettings(this.settings);
      this.startAmbienceLoops();
      this.startBirdScheduler();
    } catch {
      // Ignore Web Audio errors in restricted environments
    }
  }

  public applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.06);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume, now, 0.12);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.06);
    const rainTarget = settings.weather === 'rain' ? 0.32 : settings.weather === 'cloudy' ? 0.04 : 0.0;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.4);
    if (this.windGain) {
      const windTarget = settings.weather === 'rain' ? 0.14 : settings.weather === 'cloudy' ? 0.085 : 0.055;
      this.windGain.gain.setTargetAtTime(windTarget, now, 0.5);
    }
  }

  public setMusicPlaying(active: boolean): void {
    this.musicPlaying = active;
    if (!this.initialized) return;
    if (active && this.musicTimer === null) {
      this.startMusicLoop();
    } else if (!active && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public setMenuDucking(inMenu: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const target = inMenu ? this.settings.musicVolume : this.settings.musicVolume * 0.32;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  private createNoiseBuffer(durationSec: number, pink: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 0.6;
      } else {
        data[i] = white * 0.5;
      }
    }
    return buffer;
  }

  private startAmbienceLoops(): void {
    if (!this.ctx || !this.ambienceGain || !this.rainGain) return;

    // Sungai Kinta gentle rushing current
    const riverBuffer = this.createNoiseBuffer(4.0, true);
    this.riverSource = this.ctx.createBufferSource();
    this.riverSource.buffer = riverBuffer;
    this.riverSource.loop = true;

    const riverFilter = this.ctx.createBiquadFilter();
    riverFilter.type = 'bandpass';
    riverFilter.frequency.value = 380;
    riverFilter.Q.value = 0.7;

    this.ambienceGain.gain.value = 0.22;
    this.riverSource.connect(riverFilter);
    riverFilter.connect(this.ambienceGain);
    this.riverSource.start();

    // Rain ambience layer
    const rainBuffer = this.createNoiseBuffer(3.0, false);
    this.rainSource = this.ctx.createBufferSource();
    this.rainSource.buffer = rainBuffer;
    this.rainSource.loop = true;

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1200;

    this.rainGain.gain.value = this.settings.weather === 'rain' ? 0.32 : 0;
    this.rainSource.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainSource.start();

    // Gentle tropical breeze rustling through riverside palms & canopy
    if (this.windGain) {
      const windBuffer = this.createNoiseBuffer(5.0, true);
      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = windBuffer;
      this.windSource.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 620;
      windFilter.Q.value = 0.55;

      const windLfo = this.ctx.createOscillator();
      const windLfoGain = this.ctx.createGain();
      windLfo.frequency.value = 0.13;
      windLfoGain.gain.value = 260;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);
      windLfo.start();

      this.windGain.gain.value = this.settings.weather === 'rain' ? 0.14 : 0.055;
      this.windSource.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windSource.start();
    }

    if (this.musicPlaying && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Warm D-major pentatonic Malaysian riverside motif
    const melody = [293.66, 369.99, 440.0, 587.33, 493.88, 440.0, 369.99, 329.63, 293.66, 329.63, 369.99, 440.0];
    const bass = [146.83, 146.83, 110.0, 123.47];
    let step = 0;

    const playNote = () => {
      if (!this.ctx || !this.musicGain || this.settings.muted || this.settings.musicVolume <= 0.01) return;
      const now = this.ctx.currentTime;
      const freq = melody[step % melody.length];

      // Acoustic plucked string voice
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.value = freq;
      osc2.frequency.value = freq * 2;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.9);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.14, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 1.4);
      osc2.stop(now + 1.4);

      if (step % 4 === 0) {
        const bFreq = bass[Math.floor(step / 4) % bass.length];
        const bOsc = this.ctx.createOscillator();
        const bEnv = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.value = bFreq;
        bEnv.gain.setValueAtTime(0.001, now);
        bEnv.gain.linearRampToValueAtTime(0.11, now + 0.2);
        bEnv.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);
        bOsc.connect(bEnv);
        bEnv.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 2.5);
      }

      step++;
    };

    playNote();
    this.musicTimer = window.setInterval(playNote, 920);
  }

  private startBirdScheduler(): void {
    if (this.birdTimer !== null) return;
    this.birdTimer = window.setInterval(() => {
      if (!this.ctx || !this.sfxGain || this.settings.muted) return;
      if (this.settings.timeOfDay === 'night') {
        if (Math.random() < 0.45) this.playFrogCroak();
        if (Math.random() < 0.5) this.playCricketChirp();
      } else if (this.settings.timeOfDay === 'dusk') {
        if (Math.random() < 0.35) this.playCricketChirp();
        if (Math.random() < 0.28) this.playBirdChirp();
      } else {
        if (Math.random() < 0.4) this.playBirdChirp();
      }
    }, 3400);
  }

  private playCricketChirp(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freq = 3950 + Math.random() * 480;
    for (let p = 0; p < 3; p++) {
      const start = now + p * 0.055;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.0005, start);
      env.gain.linearRampToValueAtTime(0.011, start + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0004, start + 0.042);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.048);
    }
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const base = 1800 + Math.random() * 900;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.16);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.035, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0005, now + 0.2);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  private playFrogCroak(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(118, now + 0.14);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.045, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCastWhoosh(power: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const buffer = this.createNoiseBuffer(0.35, false);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1500 + power * 900, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.32);
    filter.Q.value = 1.6;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24 * (0.6 + power * 0.4), now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
  }

  public playSplash(intensity = 0.6): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const buffer = this.createNoiseBuffer(0.5, false);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + intensity * 700, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.4);
    filter.Q.value = 0.8;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);

    // Subtle water plop tone
    const osc = this.ctx.createOscillator();
    const pEnv = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
    pEnv.gain.setValueAtTime(0.14 * intensity, now);
    pEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(pEnv);
    pEnv.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playNibble(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.05);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.12, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playBiteAlert(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    [980, 1320].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.22, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.26);
    });
    this.playSplash(0.85);
  }

  public playHookSet(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    // Crisp rod load sweep + taut line thump
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.12);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1250;
    env.gain.setValueAtTime(0.22, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);

    const thump = this.ctx.createOscillator();
    const tEnv = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(135, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    tEnv.gain.setValueAtTime(0.24, now);
    tEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thump.connect(tEnv);
    tEnv.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.15);

    this.playSplash(0.95);
  }

  public updateReelDragTick(
    dt: number,
    active: boolean,
    intensity: number,
    isDragSlip: boolean,
    slipSpeedNorm = 0.5,
    phase: FightAudioPhase = 'steady'
  ): void {
    if (!active || !this.ctx || !this.sfxGain || this.settings.muted) return;
    this.reelClickTimer -= dt;
    if (this.reelClickTimer > 0) return;

    const slipBoost = Math.max(0, Math.min(1.6, slipSpeedNorm));
    const interval = isDragSlip
      ? Math.max(0.018, 0.068 - intensity * 0.032 - slipBoost * 0.018)
      : Math.max(0.042, 0.115 - intensity * 0.055);
    this.reelClickTimer = interval;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    const isSurge = phase === 'surge';
    const isNearBank = phase === 'near_bank';

    osc.type = isDragSlip ? (isSurge ? 'sawtooth' : 'square') : 'triangle';
    const baseFreq = isDragSlip
      ? (isSurge ? 2250 : 1750) + intensity * 950 + slipBoost * 450
      : isNearBank
        ? 880 + intensity * 300
        : 1180 + intensity * 520;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.018);

    filter.type = 'bandpass';
    filter.frequency.value = isDragSlip ? 2600 : 1500;
    filter.Q.value = isDragSlip ? 1.8 : 1.0;

    const peakGain = isDragSlip
      ? Math.min(0.11, 0.055 + intensity * 0.035 + slipBoost * 0.02)
      : isNearBank
        ? 0.025
        : 0.035;
    env.gain.setValueAtTime(peakGain, now);
    env.gain.exponentialRampToValueAtTime(0.0008, now + (isDragSlip ? 0.019 : 0.022));

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.024);
  }

  public playCrankTick(
    speedRatio: number,
    isEasing: boolean,
    resistance = 0,
    phase: FightAudioPhase = 'steady'
  ): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const clamped = Math.max(0.15, Math.min(1.5, speedRatio));
    const res = Math.max(0, Math.min(1, resistance));

    if (isEasing) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(510 - res * 90, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.024);
      env.gain.setValueAtTime(0.028 + res * 0.014, now);
    } else if (phase === 'surge') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1080 + clamped * 420 + res * 320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.024);
      env.gain.setValueAtTime(0.048 + res * 0.022, now);
    } else if (phase === 'near_bank') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760 + clamped * 260, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.028);
      env.gain.setValueAtTime(0.036, now);
    } else {
      // Strained heavier click pitch lowers slightly while metallic bite increases with resistance
      osc.type = res > 0.55 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(940 + clamped * 380 - res * 180, now);
      osc.frequency.exponentialRampToValueAtTime(480 - res * 110, now + 0.024);
      env.gain.setValueAtTime(0.042 + res * 0.024, now);
    }

    env.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public playWarningCue(kind: 'slack' | 'snap'): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    if (kind === 'snap') {
      // Taut high-wire creak/ping
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(1780, now + 0.08);
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.085, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 950;
      osc.connect(filter);
      filter.connect(env);
    } else {
      // Soft dull slack dip
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(185, now + 0.11);
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.075, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(env);
    }
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playNearBankRoll(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    this.playSplash(0.38);
  }

  public playSnagCreak(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.14);
    filter.type = 'bandpass';
    filter.frequency.value = 580;
    filter.Q.value = 2.4;
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playLineSnap(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    env.gain.setValueAtTime(0.26, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playCatchFanfare(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 587.33];
    chord.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      const t = now + i * 0.09;
      osc.type = 'triangle';
      osc.frequency.value = f;
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.16, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  public playBigFallSplash(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;

    // Massive body impact boom
    const boom = this.ctx.createOscillator();
    const bEnv = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(160, now);
    boom.frequency.exponentialRampToValueAtTime(38, now + 0.36);
    bEnv.gain.setValueAtTime(0.45, now);
    bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    boom.connect(bEnv);
    bEnv.connect(this.sfxGain);
    boom.start(now);
    boom.stop(now + 0.45);

    // Wide roaring splash burst + bubbly tail
    const buffer = this.createNoiseBuffer(1.15, true);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.98);
    filter.Q.value = 0.65;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.55, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);

    // Secondary water glugs
    [0.24, 0.42, 0.62].forEach((offset, i) => {
      const glug = this.ctx!.createOscillator();
      const gEnv = this.ctx!.createGain();
      const t = now + offset;
      glug.type = 'sine';
      glug.frequency.setValueAtTime(190 + i * 35, t);
      glug.frequency.exponentialRampToValueAtTime(85 + i * 15, t + 0.14);
      gEnv.gain.setValueAtTime(0.16, t);
      gEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      glug.connect(gEnv);
      gEnv.connect(this.sfxGain!);
      glug.start(t);
      glug.stop(t + 0.18);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.birdTimer !== null) {
      window.clearInterval(this.birdTimer);
      this.birdTimer = null;
    }
    try {
      this.riverSource?.stop();
      this.rainSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore
    }
  }
}

export const audioEngine = new FishingAudioEngine();
