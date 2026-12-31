/**
 * Perak dialect voice & funny dialog engine for Kampung Pisang: Angler's Legend.
 * Always prioritizes the user's 3 original uploaded .wav recordings for:
 *  - mula  ("Jom kome mancing di Kampung Pisang!")
 *  - dapat ("Buyong, awok dapat ikan!" -> "(ketawa) K.E, jangan dengki!")
 *  - gelak (real laugh slice repeated from clip 2)
 *
 * In 'mixed' mode, adds randomized funny Perak dialect quips (with cooldowns,
 * optional custom /public/audio/*.mp3|.wav file support, and ms-MY Web Speech API fallback).
 */

import { AudioDialogMode } from './types';

export type VoiceLineId = 'mula' | 'dapat' | 'jatuh' | 'gelak' | 'lepas' | 'putus';

export type DialogCategory =
  | 'small_fish'
  | 'big_record'
  | 'fall_line'
  | 'snap_line'
  | 'bonus_trash'
  | 'high_tension'
  | 'rain'
  | 'dalca';

interface OriginalClipDef {
  files: string[];
  gapMs?: number;
  text: string;
  laughFromFile?: {
    url: string;
    startSec: number;
    durationSec: number;
    rates: number[];
    gapSec: number;
  };
  followUpCategory?: DialogCategory;
}

interface DialogEntry {
  text: string;
  customFiles: string[];
  pitch?: number;
  rate?: number;
}

function resolveAssetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}

function getCandidateUrls(relPath: string): string[] {
  const clean = relPath.replace(/^\/+/, '');
  const primary = resolveAssetUrl(clean);
  const rootFallback = `/${clean}`;
  return primary === rootFallback ? [primary] : [primary, rootFallback];
}

const REL_CLIP_MULA = 'assets/aistudio/Recorder_-_20261231-0959_7cec1e78.wav';
const REL_CLIP_DAPAT_1 = 'assets/aistudio/Recorder_-_20261231-0959_1__2bc29247.wav';
const REL_CLIP_DAPAT_2 = 'assets/aistudio/Recorder_-_20261231-0959_2__68fb5718.wav';

const CLIP_MULA = resolveAssetUrl(REL_CLIP_MULA);
const CLIP_DAPAT_1 = resolveAssetUrl(REL_CLIP_DAPAT_1);
const CLIP_DAPAT_2 = resolveAssetUrl(REL_CLIP_DAPAT_2);

const LAUGH_SLICE = {
  url: CLIP_DAPAT_2,
  startSec: 0.06,
  durationSec: 0.58,
  rates: [1.05, 1.13, 0.97],
  gapSec: 0.065,
};

const VOICE_CLIPS: Record<VoiceLineId, OriginalClipDef> = {
  mula: {
    files: [CLIP_MULA],
    text: 'Jom kome mancing di Kampung Pisang!',
  },
  dapat: {
    files: [CLIP_DAPAT_1, CLIP_DAPAT_2],
    gapMs: 120,
    text: 'Buyong, awok dapat ikan! K.E, jangan dengki!',
  },
  gelak: {
    files: [CLIP_DAPAT_2],
    laughFromFile: LAUGH_SLICE,
    text: 'Wek! Hahaha!',
  },
  jatuh: {
    files: [CLIP_DAPAT_2],
    laughFromFile: LAUGH_SLICE,
    text: 'Wek! Hahaha! Gedebush! Basah lencun kome!',
    followUpCategory: 'fall_line',
  },
  lepas: {
    files: [CLIP_DAPAT_2],
    laughFromFile: LAUGH_SLICE,
    text: 'Wek! Hahaha! Adeh, ikan terlepas!',
    followUpCategory: 'snap_line',
  },
  putus: {
    files: [CLIP_DAPAT_2],
    laughFromFile: LAUGH_SLICE,
    text: 'Wek! Hahaha! Adeh, tali dah putus!',
    followUpCategory: 'snap_line',
  },
};

export const DIALOG_BANK: Record<DialogCategory, DialogEntry[]> = {
  small_fish: [
    {
      text: 'Alah, setakat Lampam Siam ni... kucing kat jeti pun buat muka!',
      customFiles: ['/audio/ikan_kecil_1.mp3', '/audio/ikan_kecil_1.wav'],
      pitch: 1.06,
      rate: 1.02,
    },
    {
      text: 'Kecik benor kome! Lepas je la, bagi dia membesar dulu.',
      customFiles: ['/audio/ikan_kecil_2.mp3', '/audio/ikan_kecil_2.wav'],
      pitch: 1.04,
      rate: 1.04,
    },
    {
      text: 'Ni nak buat pekasam ke nak masuk akuarium kat dapur?',
      customFiles: ['/audio/ikan_kecil_3.mp3', '/audio/ikan_kecil_3.wav'],
      pitch: 1.08,
      rate: 1.02,
    },
  ],
  big_record: [
    {
      text: 'Fuhhh! Ni bukan ikan biasa, ni lesen besar nak kenduri sekampung!',
      customFiles: ['/audio/rekod_besar_1.mp3', '/audio/rekod_besar_1.wav'],
      pitch: 1.12,
      rate: 1.05,
    },
    {
      text: 'Ya Allah, monster sungai! Rekod baharu Kampung Pisang kome!',
      customFiles: ['/audio/rekod_besar_2.mp3', '/audio/rekod_besar_2.wav'],
      pitch: 1.1,
      rate: 1.04,
    },
    {
      text: 'Lesen besar dah naik! Gulai tempoyak malam ni memang padu!',
      customFiles: ['/audio/rekod_besar_3.mp3', '/audio/rekod_besar_3.wav'],
      pitch: 1.08,
      rate: 1.05,
    },
  ],
  fall_line: [
    {
      text: 'Gedebush! Basah lencun kome!',
      customFiles: ['/audio/jatuh_air_1.mp3', '/audio/jatuh_air_1.wav'],
      pitch: 1.14,
      rate: 1.08,
    },
    {
      text: 'Alamak, terus terjun berenang! Ikan pun tergelak kat bawah!',
      customFiles: ['/audio/jatuh_air_2.mp3', '/audio/jatuh_air_2.wav'],
      pitch: 1.12,
      rate: 1.06,
    },
    {
      text: 'Haa elok benor! Terus mandi sungai la kome petang ni!',
      customFiles: ['/audio/jatuh_air_3.mp3', '/audio/jatuh_air_3.wav'],
      pitch: 1.08,
      rate: 1.05,
    },
  ],
  snap_line: [
    {
      text: 'Adeh, tali dah putus! Ikan tu balik cerita kat geng dia!',
      customFiles: ['/audio/tali_putus_1.mp3', '/audio/tali_putus_1.wav'],
      pitch: 1.08,
      rate: 1.05,
    },
    {
      text: 'Lucut jugak kome! Esok ikan tu datang bawak abang dia pulak!',
      customFiles: ['/audio/tali_putus_2.mp3', '/audio/tali_putus_2.wav'],
      pitch: 1.1,
      rate: 1.06,
    },
    {
      text: 'Waduh, terlepas! Longgarkan sikit brek mesin tu lain kali!',
      customFiles: ['/audio/tali_putus_3.mp3', '/audio/tali_putus_3.wav'],
      pitch: 1.04,
      rate: 1.04,
    },
  ],
  bonus_trash: [
    {
      text: 'Eh, selipar jepun siapa pulak ni? Sebelah je lagi nak cukupkan sepasang!',
      customFiles: ['/audio/ajaib_1.mp3', '/audio/ajaib_1.wav'],
      pitch: 1.12,
      rate: 1.05,
    },
    {
      text: 'Amboi, haiwan ajaib apa pulak sangkut kat mata kail ni kome?!',
      customFiles: ['/audio/ajaib_2.mp3', '/audio/ajaib_2.wav'],
      pitch: 1.14,
      rate: 1.05,
    },
    {
      text: 'Bukan ikan biasa ni... ni penghuni misteri Sungai Kinta!',
      customFiles: ['/audio/ajaib_3.mp3', '/audio/ajaib_3.wav'],
      pitch: 1.06,
      rate: 1.02,
    },
  ],
  high_tension: [
    {
      text: 'Tarik belakang Buyong! Jangan sampai terpelanting ke sungai!',
      customFiles: ['/audio/tegang_1.mp3', '/audio/tegang_1.wav'],
      pitch: 1.14,
      rate: 1.1,
    },
    {
      text: 'Kuatkan kaki kome! Jangan meluncur ke hujung jeti!',
      customFiles: ['/audio/tegang_2.mp3', '/audio/tegang_2.wav'],
      pitch: 1.1,
      rate: 1.08,
    },
    {
      text: 'Awas tali tegang benor! Tahan brek, tarik belakang!',
      customFiles: ['/audio/tegang_3.mp3', '/audio/tegang_3.wav'],
      pitch: 1.12,
      rate: 1.08,
    },
  ],
  rain: [
    {
      text: 'Hujan dah turun kome, cepat karau!',
      customFiles: ['/audio/hujan_1.mp3', '/audio/hujan_1.wav'],
      pitch: 1.06,
      rate: 1.05,
    },
    {
      text: 'Hujan lebat ni ikan galak makan, tapi hati-hati jeti licin!',
      customFiles: ['/audio/hujan_2.mp3', '/audio/hujan_2.wav'],
      pitch: 1.04,
      rate: 1.03,
    },
    {
      text: 'Guruh dah berbunyi kome! Cepat naikkan ikan sebelum basah lencun!',
      customFiles: ['/audio/hujan_3.mp3', '/audio/hujan_3.wav'],
      pitch: 1.08,
      rate: 1.06,
    },
  ],
  dalca: [
    {
      text: 'Dalca, dalca kome!',
      customFiles: [
        'audio/dalca_kome.wav',
        'audio/dalca_kome.mp3',
        'audio/dalca_kome_1.wav',
        'audio/dalca_kome_1.mp3',
      ],
      pitch: 0.96,
      rate: 1.08,
    },
  ],
};

const ALL_ORIGINAL_URLS = [CLIP_MULA, CLIP_DAPAT_1, CLIP_DAPAT_2];

const DEFAULT_COOLDOWN_MS: Record<DialogCategory, number> = {
  small_fish: 6000,
  big_record: 5000,
  fall_line: 1800,
  snap_line: 2000,
  bonus_trash: 5000,
  high_tension: 12000,
  rain: 18000,
  dalca: 7500,
};

class VoiceDialogEngine {
  private muted = false;
  private volume = 0.9;
  private mode: AudioDialogMode = 'mixed';
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();
  private activeSources: AudioBufferSourceNode[] = [];
  private fallbackAudios = new Map<string, HTMLAudioElement>();
  private currentAudio: HTMLAudioElement | null = null;
  private missingCustomFiles = new Set<string>();
  private lastCategoryIndex: Partial<Record<DialogCategory, number>> = {};
  private lastCategoryPlayedAt: Partial<Record<DialogCategory, number>> = {};
  private lastPlayedAt: Partial<Record<VoiceLineId, number>> = {};
  private gapTimer: number | null = null;
  private playSeq = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(14, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume * 2.9, this.ctx.currentTime);

        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }

    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.preload();
  }

  public configure(muted: boolean, volume: number, mode?: AudioDialogMode): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, volume));
    if (mode) this.mode = mode;

    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.volume * 2.9,
          this.ctx.currentTime,
          0.02
        );
      } catch {
        // Ignore
      }
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.volume = this.volume;
      } catch {
        // Ignore
      }
    }
    if (this.muted) {
      this.stop();
    } else {
      this.preload();
    }
  }

  public getMode(): AudioDialogMode {
    return this.mode;
  }

  public preload(): void {
    if (typeof window === 'undefined') return;
    if (typeof Audio !== 'undefined') {
      for (const url of ALL_ORIGINAL_URLS) {
        if (!this.fallbackAudios.has(url)) {
          try {
            const a = new Audio(url);
            a.preload = 'auto';
            this.fallbackAudios.set(url, a);
          } catch {
            // Ignore
          }
        }
      }
    }
    if (this.ctx) {
      for (const url of ALL_ORIGINAL_URLS) {
        void this.loadBuffer(url);
      }
    }
  }

  private async loadBuffer(urlOrRel: string): Promise<AudioBuffer | null> {
    const candidates = urlOrRel.startsWith('/') ? [urlOrRel] : getCandidateUrls(urlOrRel);
    for (const url of candidates) {
      const cached = this.buffers.get(url);
      if (cached) return cached;
      const inflight = this.loadingPromises.get(url);
      if (inflight) {
        const res = await inflight;
        if (res) return res;
        continue;
      }

      const ctx = this.ensureContext();
      if (!ctx) return null;

      const promise = (async () => {
        try {
          const res = await fetch(url);
          if (!res.ok) return null;
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html')) return null;
          const ab = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(ab);
          this.buffers.set(url, decoded);
          return decoded;
        } catch {
          return null;
        } finally {
          this.loadingPromises.delete(url);
        }
      })();

      this.loadingPromises.set(url, promise);
      const decoded = await promise;
      if (decoded) return decoded;
    }

    // If a full base-prefixed URL failed (e.g. host serving at /), try root fallback
    const base = import.meta.env.BASE_URL || '/';
    if (base !== '/' && urlOrRel.startsWith(base)) {
      const rootFallback = `/${urlOrRel.slice(base.length).replace(/^\/+/, '')}`;
      if (rootFallback !== urlOrRel) {
        return this.loadBuffer(rootFallback);
      }
    }
    return null;
  }

  public getSubtitle(id: VoiceLineId): string {
    return VOICE_CLIPS[id].text;
  }

  public pickDialogText(category: DialogCategory): string {
    const list = DIALOG_BANK[category];
    if (!list || list.length === 0) return '';
    const lastIdx = this.lastCategoryIndex[category] ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === lastIdx) {
      idx = (idx + 1) % list.length;
    }
    this.lastCategoryIndex[category] = idx;
    return list[idx].text;
  }

  public stop(): void {
    this.playSeq += 1;
    if (this.gapTimer !== null) {
      window.clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeSources = [];
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Plays one of the 3 original uploaded recordings first; in 'mixed' mode,
   * optionally follows up with a funny Perak dialect dialog line.
   */
  public async play(
    id: VoiceLineId,
    cooldownMs = 900,
    extraFollowUpCategory?: DialogCategory,
    onFollowUpStart?: (category: DialogCategory, text: string) => void
  ): Promise<string | null> {
    if (this.muted || this.volume <= 0.01) return null;
    const now = Date.now();
    const last = this.lastPlayedAt[id] ?? 0;
    if (now - last < cooldownMs) return null;
    this.lastPlayedAt[id] = now;

    const clip = VOICE_CLIPS[id];
    if (!clip) return null;

    this.stop();
    const seq = this.playSeq;

    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Proceed with fallback
      }
    }

    let followUpText: string | null = null;
    const targetFollowUp =
      this.mode === 'mixed' ? extraFollowUpCategory ?? clip.followUpCategory : undefined;

    if (clip.laughFromFile) {
      const cfg = clip.laughFromFile;
      let totalLaughMs = 1500;
      if (ctx && this.masterGain && ctx.state === 'running') {
        const buf = await this.loadBuffer(cfg.url);
        if (seq !== this.playSeq || this.muted) return null;
        if (buf) {
          totalLaughMs = this.playBufferSliceSequence(
            ctx,
            buf,
            cfg.startSec,
            cfg.durationSec,
            cfg.rates,
            cfg.gapSec,
            seq
          );
        } else {
          this.playMockLaughSynth(ctx, seq);
          totalLaughMs = 950;
        }
      } else {
        await this.playHtmlAudio(cfg.url, seq);
        totalLaughMs = 180;
      }

      if (targetFollowUp && seq === this.playSeq && !this.muted) {
        const ok = await this.waitGap(Math.max(120, Math.round(totalLaughMs + 60)), seq);
        if (ok) {
          followUpText = await this.playDialogInternal(
            targetFollowUp,
            seq,
            false,
            onFollowUpStart ? (text) => onFollowUpStart(targetFollowUp, text) : undefined
          );
        }
      }
      return followUpText;
    }

    // Play full original uploaded male .wav recording(s) sequentially (clip 1 -> clip 2 for 'dapat')
    if (clip.files.length > 0) {
      let anyPlayed = false;
      for (let i = 0; i < clip.files.length; i += 1) {
        if (seq !== this.playSeq || this.muted) return null;
        const url = clip.files[i];
        let playedThis = false;

        if (ctx && this.masterGain && ctx.state === 'running') {
          const buf = await this.loadBuffer(url);
          if (seq !== this.playSeq || this.muted) return null;
          if (buf) {
            playedThis = await this.playBufferFull(ctx, buf, seq);
          }
        }

        if (!playedThis && seq === this.playSeq && !this.muted) {
          playedThis = await this.playHtmlAudio(url, seq);
        }

        if (seq !== this.playSeq || this.muted) return null;
        if (playedThis) {
          anyPlayed = true;
        }

        if (i < clip.files.length - 1 && (clip.gapMs ?? 0) > 0) {
          const keepGoing = await this.waitGap(clip.gapMs ?? 0, seq);
          if (!keepGoing) return null;
        }
      }

      // Last-resort male-voice Web Speech fallback only if original .wav files could not play
      if (!anyPlayed && seq === this.playSeq && !this.muted) {
        const spokenParts =
          id === 'dapat'
            ? ['Buyong, awok dapat ikan!', 'Ha ha ha! K.E, jangan dengki!']
            : [clip.text];
        for (let i = 0; i < spokenParts.length; i += 1) {
          if (seq !== this.playSeq || this.muted) return null;
          await this.speakMalayAsync(spokenParts[i], 0.88, 1.0, seq);
          if (i < spokenParts.length - 1) {
            const keepGoing = await this.waitGap(140, seq);
            if (!keepGoing) return null;
          }
        }
      }

      if (targetFollowUp && seq === this.playSeq && !this.muted) {
        const ok = await this.waitGap(280, seq);
        if (ok) {
          followUpText = await this.playDialogInternal(
            targetFollowUp,
            seq,
            false,
            onFollowUpStart ? (text) => onFollowUpStart(targetFollowUp, text) : undefined
          );
        }
      }
    }

    return followUpText;
  }

  /**
   * Plays a random funny Perak dialect quip from the dialog bank (respects
   * audioDialogMode and per-category cooldown). Returns the spoken text if played.
   */
  public async playDialog(
    category: DialogCategory,
    cooldownMs?: number,
    ignoreMode = false,
    onStart?: (text: string) => void
  ): Promise<string | null> {
    if (this.muted || this.volume <= 0.01) return null;
    if (!ignoreMode && this.mode !== 'mixed') return null;

    const now = Date.now();
    const minWait = cooldownMs ?? DEFAULT_COOLDOWN_MS[category] ?? 6000;
    const last = this.lastCategoryPlayedAt[category] ?? 0;
    if (now - last < minWait) return null;

    this.stop();
    const seq = this.playSeq;
    return this.playDialogInternal(category, seq, ignoreMode, onStart);
  }

  private async playDialogInternal(
    category: DialogCategory,
    seq: number,
    ignoreMode: boolean,
    onStart?: (text: string) => void
  ): Promise<string | null> {
    if (this.muted || this.volume <= 0.01 || seq !== this.playSeq) return null;
    if (!ignoreMode && this.mode !== 'mixed') return null;

    const list = DIALOG_BANK[category];
    if (!list || list.length === 0) return null;

    const lastIdx = this.lastCategoryIndex[category] ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === lastIdx) {
      idx = (idx + 1) % list.length;
    }
    this.lastCategoryIndex[category] = idx;
    this.lastCategoryPlayedAt[category] = Date.now();

    const entry = list[idx];

    // 1. Try optional custom .mp3 / .wav in /public/audio/
    const ctx = this.ensureContext();
    for (const rawUrl of entry.customFiles) {
      const url = resolveAssetUrl(rawUrl);
      if (this.missingCustomFiles.has(url)) continue;
      if (seq !== this.playSeq || this.muted) return null;
      if (ctx && this.masterGain && ctx.state === 'running') {
        const buf = await this.loadBuffer(url);
        if (seq !== this.playSeq || this.muted) return null;
        if (buf) {
          onStart?.(entry.text);
          await this.playBufferFull(ctx, buf, seq);
          return entry.text;
        }
        this.missingCustomFiles.add(url);
      } else {
        this.missingCustomFiles.add(url);
      }
    }

    // 2. Fallback automatically to Web Speech API (Bahasa Melayu ms-MY, male-tuned)
    if (seq !== this.playSeq || this.muted) return null;
    onStart?.(entry.text);
    this.speakMalay(entry.text, Math.min(0.98, entry.pitch ?? 0.92), entry.rate ?? 1.04);
    return entry.text;
  }

  private pickMaleMalayVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
    const maleHint = /\b(male|lelaki|osman|rizal|arjun|daniel|david|mark|alex|andika|ardhi|haziq)\b/i;
    const femaleHint = /\b(female|wanita|yasmin|damayanti|siti|zainab|gadis|sara|putri|ayu|melati)\b/i;
    const langMatches = (v: SpeechSynthesisVoice, prefix: string) =>
      v.lang.toLowerCase().startsWith(prefix);

    const pools = [
      voices.filter((v) => langMatches(v, 'ms-my')),
      voices.filter((v) => langMatches(v, 'ms')),
      voices.filter((v) => langMatches(v, 'id-id')),
      voices.filter((v) => langMatches(v, 'id')),
    ];

    for (const pool of pools) {
      if (pool.length === 0) continue;
      const explicitMale = pool.find((v) => maleHint.test(v.name) && !femaleHint.test(v.name));
      if (explicitMale) return explicitMale;
      const nonFemale = pool.find((v) => !femaleHint.test(v.name));
      if (nonFemale) return nonFemale;
      return pool[0];
    }
    return undefined;
  }

  private speakMalay(text: string, pitch = 0.9, rate = 1.02): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ms-MY';
      utter.volume = Math.min(1, Math.max(0.25, this.volume));
      utter.pitch = pitch;
      utter.rate = rate;

      const msVoice = this.pickMaleMalayVoice(synth.getVoices());
      if (msVoice) {
        utter.voice = msVoice;
        utter.lang = msVoice.lang;
      }

      synth.speak(utter);
    } catch {
      // Ignore blocked speech synthesis errors
    }
  }

  private speakMalayAsync(text: string, pitch: number, rate: number, seq: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || seq !== this.playSeq || this.muted) {
        resolve(false);
        return;
      }
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'ms-MY';
        utter.volume = Math.min(1, Math.max(0.25, this.volume));
        utter.pitch = pitch;
        utter.rate = rate;
        const msVoice = this.pickMaleMalayVoice(synth.getVoices());
        if (msVoice) {
          utter.voice = msVoice;
          utter.lang = msVoice.lang;
        }
        let done = false;
        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          resolve(ok);
        };
        utter.onend = () => finish(seq === this.playSeq && !this.muted);
        utter.onerror = () => finish(false);
        synth.speak(utter);
        window.setTimeout(() => finish(seq === this.playSeq && !this.muted), 4800);
      } catch {
        resolve(false);
      }
    });
  }

  private playBufferFull(ctx: AudioContext, buf: AudioBuffer, seq: number): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      if (!this.masterGain || seq !== this.playSeq || this.muted) {
        resolve(false);
        return;
      }
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.masterGain);
        this.activeSources.push(src);
        src.onended = () => {
          this.activeSources = this.activeSources.filter((s) => s !== src);
          resolve(seq === this.playSeq && !this.muted);
        };
        src.start(0);
      } catch {
        resolve(false);
      }
    });
  }

  private playBufferSliceSequence(
    ctx: AudioContext,
    buf: AudioBuffer,
    startSec: number,
    durationSec: number,
    rates: number[],
    gapSec: number,
    seq: number
  ): number {
    if (!this.masterGain || seq !== this.playSeq || this.muted) return 0;
    const safeStart = Math.max(0, Math.min(buf.duration - 0.1, startSec));
    const safeDur = Math.max(0.15, Math.min(buf.duration - safeStart, durationSec));
    let cursor = ctx.currentTime + 0.01;
    let totalMs = 0;

    for (let i = 0; i < rates.length; i += 1) {
      const rate = rates[i];
      const segDur = safeDur / rate;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.setValueAtTime(rate, cursor);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, cursor);
        env.gain.linearRampToValueAtTime(1.12, cursor + 0.03);
        env.gain.setValueAtTime(1.12, cursor + Math.max(0.06, segDur - 0.07));
        env.gain.linearRampToValueAtTime(0.001, cursor + segDur);

        src.connect(env);
        env.connect(this.masterGain);
        this.activeSources.push(src);
        src.onended = () => {
          this.activeSources = this.activeSources.filter((s) => s !== src);
          try {
            env.disconnect();
          } catch {
            // Ignore
          }
        };
        src.start(cursor, safeStart, safeDur);
      } catch {
        // Ignore individual burst failure
      }
      cursor += segDur + gapSec;
      totalMs += (segDur + gapSec) * 1000;
    }
    return totalMs;
  }

  private playMockLaughSynth(ctx: AudioContext, seq: number): void {
    if (!this.masterGain || seq !== this.playSeq || this.muted) return;
    const base = ctx.currentTime + 0.01;
    const notes = [330, 310, 292, 274, 258, 305];
    notes.forEach((freq, idx) => {
      const t = base + idx * 0.14;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.82, t + 0.09);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150 - idx * 55, t);
      filter.Q.setValueAtTime(2.6, t);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.28, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.105);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  private playHtmlAudio(url: string, seq: number): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      if (typeof Audio === 'undefined' || seq !== this.playSeq || this.muted) {
        resolve(false);
        return;
      }
      let audio = this.fallbackAudios.get(url);
      if (!audio) {
        audio = new Audio(url);
        audio.preload = 'auto';
        this.fallbackAudios.set(url, audio);
      }
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.volume = this.volume;
      } catch {
        resolve(false);
        return;
      }
      this.currentAudio = audio;
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        audio!.removeEventListener('ended', onEnded);
        audio!.removeEventListener('error', onError);
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve(ok);
      };
      const onEnded = () => finish(seq === this.playSeq && !this.muted);
      const onError = () => finish(false);
      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onError);
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => finish(false));
      }
    });
  }

  private waitGap(ms: number, seq: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (seq !== this.playSeq || this.muted) {
        resolve(false);
        return;
      }
      this.gapTimer = window.setTimeout(() => {
        this.gapTimer = null;
        resolve(seq === this.playSeq && !this.muted);
      }, ms);
    });
  }
}

export const voiceEngine = new VoiceDialogEngine();
