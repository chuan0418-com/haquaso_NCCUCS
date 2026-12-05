/** 純前端離線音訊管理：柔和 Lo-Fi 合成環境配樂（Web Audio API）＋10 項互動音效，支援瀏覽器首次互動解鎖與靜音存檔。 */
import { load, save } from '../game/storage';

export type BgmKey = 'home' | 'unix' | 'bash' | 'git';

export type SfxKey =
  | 'spell_cast'
  | 'syntax_error'
  | 'level_clear'
  | 'badge_unlock'
  | 'page_turn'
  | 'cursor_chirp'
  | 'potion_drink'
  | 'git_commit'
  | 'fog_clear'
  | 'button_click';

const SFX_SRC: Record<SfxKey, string> = {
  spell_cast: './assets/audio/sfx_spell_cast.mp3',
  syntax_error: './assets/audio/sfx_syntax_error.mp3',
  level_clear: './assets/audio/sfx_level_clear.mp3',
  badge_unlock: './assets/audio/sfx_badge_unlock.mp3',
  page_turn: './assets/audio/sfx_page_turn.mp3',
  cursor_chirp: './assets/audio/sfx_cursor_chirp.mp3',
  potion_drink: './assets/audio/sfx_potion_drink.mp3',
  git_commit: './assets/audio/sfx_git_commit.mp3',
  fog_clear: './assets/audio/sfx_fog_clear.mp3',
  button_click: './assets/audio/sfx_button_click.mp3',
};

const BGM_VOLUME = 0.16;
const SFX_VOLUME = 0.55;

interface TrackPattern {
  /** 每拍秒數（約 72~78 BPM，舒緩專注） */
  stepSec: number;
  /** 四小節爵士七和弦（MIDI 音高） */
  chords: number[][];
  /** 柔和電鋼琴／鐘琴點綴旋律（0 代表休止） */
  melody: number[];
}

const PATTERNS: Record<BgmKey, TrackPattern> = {
  // 霧語村與首頁：溫暖 Cmaj7 → Am9 → Fmaj7 → G6
  home: {
    stepSec: 0.44,
    chords: [
      [48, 55, 59, 64],
      [45, 52, 55, 59],
      [41, 48, 52, 57],
      [43, 50, 55, 59],
    ],
    melody: [76, 0, 72, 74, 71, 0, 67, 0, 69, 0, 72, 76, 74, 0, 71, 0],
  },
  unix: {
    stepSec: 0.44,
    chords: [
      [48, 55, 59, 64],
      [45, 52, 55, 59],
      [41, 48, 52, 57],
      [43, 50, 55, 59],
    ],
    melody: [72, 0, 76, 79, 76, 0, 71, 0, 72, 0, 69, 72, 74, 0, 71, 0],
  },
  // 星符學院：輕快清澈 Dmaj7 → Bm7 → Gmaj7 → A6
  bash: {
    stepSec: 0.4,
    chords: [
      [50, 57, 61, 66],
      [47, 54, 57, 62],
      [43, 50, 54, 59],
      [45, 52, 57, 61],
    ],
    melody: [74, 0, 78, 81, 78, 0, 74, 0, 71, 0, 74, 78, 76, 0, 73, 0],
  },
  // 白塔城堡：沉靜優雅 Ebmaj7 → Cm9 → Abmaj7 → Bb6
  git: {
    stepSec: 0.46,
    chords: [
      [51, 58, 62, 67],
      [48, 55, 58, 62],
      [44, 51, 55, 60],
      [46, 53, 58, 62],
    ],
    melody: [75, 0, 79, 77, 74, 0, 70, 0, 72, 0, 75, 79, 77, 0, 74, 0],
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface AudioPref {
  muted: boolean;
}

export class AudioManager {
  private muted: boolean;
  private unlocked = false;
  private currentKey: BgmKey = 'home';
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private sfxPool = new Map<SfxKey, HTMLAudioElement>();
  private listeners = new Set<(muted: boolean) => void>();

  constructor() {
    this.muted = load<AudioPref>('audio', { muted: false }).muted;
    if (typeof window !== 'undefined') {
      const unlock = () => {
        if (this.unlocked) return;
        this.unlocked = true;
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        if (!this.muted) this.startSynth();
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  onChange(fn: (muted: boolean) => void): void {
    this.listeners.add(fn);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.unlocked = true;
    save('audio', { muted: this.muted });
    if (this.muted) this.stopSynth();
    else {
      this.startSynth();
      this.play('button_click');
    }
    for (const fn of this.listeners) fn(this.muted);
    return this.muted;
  }

  setBgm(key: BgmKey): void {
    if (this.currentKey === key && this.timer !== null) return;
    this.currentKey = key;
    this.step = 0;
    if (!this.muted && this.unlocked) {
      this.stopSynth();
      this.startSynth();
    }
  }

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = BGM_VOLUME;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  private startSynth(): void {
    if (this.muted || !this.ensureContext()) return;
    if (this.timer !== null) return;
    const pat = PATTERNS[this.currentKey];
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(BGM_VOLUME, now + 0.6);
    }
    const tick = () => {
      if (this.muted || !this.ctx || !this.master) return;
      const p = PATTERNS[this.currentKey];
      const now = this.ctx.currentTime;
      const bar = Math.floor(this.step / 4) % p.chords.length;
      const beatInBar = this.step % 4;

      // 每小節第一拍彈奏柔和暖電鋼琴和弦
      if (beatInBar === 0) {
        for (const midi of p.chords[bar]) {
          this.playTone(midiToHz(midi), now, p.stepSec * 3.8, 'triangle', 0.16, 950);
        }
      }
      // 點綴輕柔鐘琴旋律
      const mel = p.melody[this.step % p.melody.length];
      if (mel > 0) {
        this.playTone(midiToHz(mel), now, p.stepSec * 1.4, 'sine', 0.13, 1800);
      }
      this.step = (this.step + 1) % p.melody.length;
    };
    tick();
    this.timer = window.setInterval(tick, Math.round(pat.stepSec * 1000));
  }

  private stopSynth(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.linearRampToValueAtTime(0.0001, now + 0.2);
    }
  }

  private playTone(freq: number, start: number, dur: number, type: OscillatorType, peak: number, cutoff: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  play(key: SfxKey): void {
    if (this.muted || !this.unlocked || typeof Audio === 'undefined') return;
    try {
      let base = this.sfxPool.get(key);
      if (!base) {
        base = new Audio(SFX_SRC[key]);
        base.preload = 'auto';
        base.volume = SFX_VOLUME;
        this.sfxPool.set(key, base);
      }
      const node = base.paused ? base : (base.cloneNode(true) as HTMLAudioElement);
      node.volume = SFX_VOLUME;
      node.currentTime = 0;
      this.safePlay(node);
    } catch {
      /* 無音訊裝置或瀏覽器封鎖時靜默略過 */
    }
  }

  private safePlay(a: HTMLAudioElement): void {
    try {
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* 忽略自動播放阻擋 */
    }
  }
}
