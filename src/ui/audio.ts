/** 純前端離線音訊管理：10 項互動音效（已移除背景音樂），支援瀏覽器首次互動解鎖與靜音存檔。 */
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

const SFX_VOLUME = 0.55;

interface AudioPref {
  muted: boolean;
}

export class AudioManager {
  private muted: boolean;
  private unlocked = false;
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
    if (!this.muted) this.play('button_click');
    for (const fn of this.listeners) fn(this.muted);
    return this.muted;
  }

  setBgm(_key: BgmKey): void {
    /* 已移除背景音樂，僅保留互動音效 */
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
