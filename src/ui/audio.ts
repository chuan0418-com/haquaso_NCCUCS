/** 16-bit 像素復古奇幻 RPG 音訊管理：3 首無縫循環配樂＋10 項互動音效，純本機相對路徑，支援瀏覽器首次互動解鎖與靜音存檔。 */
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

const BGM_SRC: Record<BgmKey, string> = {
  home: './assets/audio/bgm_shellandia_home.mp3',
  unix: './assets/audio/bgm_shellandia_home.mp3',
  bash: './assets/audio/bgm_star_academy.mp3',
  git: './assets/audio/bgm_white_tower.mp3',
};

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

const BGM_VOLUME = 0.35;
const SFX_VOLUME = 0.75;

interface AudioPref {
  muted: boolean;
}

export class AudioManager {
  private muted: boolean;
  private unlocked = false;
  private currentSrc: string | null = null;
  private bgm: HTMLAudioElement | null = null;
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
        if (!this.muted && this.bgm && this.bgm.paused) {
          this.safePlay(this.bgm);
        }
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
    if (this.bgm) {
      if (this.muted) this.bgm.pause();
      else this.safePlay(this.bgm);
    }
    if (!this.muted) this.play('button_click');
    for (const fn of this.listeners) fn(this.muted);
    return this.muted;
  }

  setBgm(key: BgmKey): void {
    if (typeof Audio === 'undefined') return;
    const src = BGM_SRC[key];
    if (this.currentSrc === src && this.bgm) {
      if (!this.muted && this.unlocked && this.bgm.paused) this.safePlay(this.bgm);
      return;
    }
    if (this.bgm) {
      try {
        this.bgm.pause();
      } catch {
        /* 忽略 */
      }
    }
    this.currentSrc = src;
    try {
      const a = new Audio(src);
      a.loop = true;
      a.preload = 'auto';
      a.volume = BGM_VOLUME;
      this.bgm = a;
      if (!this.muted && this.unlocked) this.safePlay(a);
    } catch {
      this.bgm = null;
    }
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
      // 重疊播放時複製一份節點，避免截斷上一個音效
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
