/** 16-bit 像素奇幻 RPG 美術（本機相對路徑 WebP）與介面 SVG 圖示。 */
import type { TrackId } from '../game/levels';

export type CursorMood = 'normal' | 'thinking' | 'happy' | 'surprised';

export const HERO_BANNER = './assets/images/banners/hero_banner.webp';
export const VICTORY_BANNER = './assets/images/banners/victory_banner.webp';
export const STARDUST_COIN = './assets/images/items/stardust_coin.webp';
export const APOTHECARY_SCENE = './assets/images/scenes/scene_apothecary.webp';

let activeFlameSkin: string | null = null;
export function setActiveFlame(id: string | null): void {
  activeFlameSkin = id;
}

export const TRACK_ART: Record<TrackId, { src: string; place: string }> = {
  unix: { src: './assets/images/tracks/track_unix.webp', place: '霧語森林・指令王國' },
  bash: { src: './assets/images/tracks/track_bash.webp', place: '星符學院・卷軸工坊' },
  git: { src: './assets/images/tracks/track_git.webp', place: '白塔城堡・時之書殿堂' },
};

export const SCENE_ART: Record<string, string> = {
  root_sanctum: './assets/images/scenes/scene_root_sanctum.webp',
  home_mistwood: './assets/images/scenes/scene_home_mistwood.webp',
  etc_codex: './assets/images/scenes/scene_etc_codex.webp',
  var_log: './assets/images/scenes/scene_var_log.webp',
  tmp_camp: './assets/images/scenes/scene_tmp_camp.webp',
  bin_library: './assets/images/scenes/scene_bin_library.webp',
  staracademy: './assets/images/scenes/scene_staracademy.webp',
  whitetower: './assets/images/scenes/scene_whitetower.webp',
  echomine: './assets/images/scenes/scene_echomine.webp',
  king_vault: './assets/images/scenes/scene_king_vault.webp',
  apothecary: './assets/images/scenes/scene_apothecary.webp',
};

const NPC_ART: Record<string, string> = {
  king: './assets/images/characters/npc_king.webp',
  bran: './assets/images/characters/npc_bran.webp',
  elin: './assets/images/characters/npc_elin.webp',
  baldo: './assets/images/characters/npc_baldo.webp',
  mog: './assets/images/characters/npc_mog.webp',
  note: './assets/images/characters/npc_note.webp',
  golem: './assets/images/characters/golem_rogue.webp',
};

/** 小火精「游標」16-bit 像素立繪（支援星露藥舖兌換的火焰外觀與 4 種表情）。 */
export function cursorImg(size = 40, mood: CursorMood = 'normal', extraClass = ''): string {
  const src =
    activeFlameSkin && (mood === 'normal' || mood === 'happy')
      ? `./assets/images/items/${activeFlameSkin}.webp`
      : `./assets/images/characters/cursor_${mood}.webp`;
  return `<img class="pixel-art cursor-sprite pearl ${extraClass}" src="${src}" width="${size}" height="${size}" alt="" aria-hidden="true" decoding="async" />`;
}

/** 角色頭像：支援奇幻王國 NPC 與小火精「游標」。 */
export function characterImg(who: string, size = 40): string | null {
  if (who === 'cursor' || who === 'pearl') return cursorImg(size, 'normal');
  const src = NPC_ART[who];
  if (!src) return null;
  return `<img class="pixel-art npc-sprite" src="${src}" width="${size}" height="${size}" alt="" aria-hidden="true" loading="lazy" decoding="async" />`;
}

/** 吉祥物頭像（升級為 16-bit 像素小火精「游標」）。 */
export function pearlSvg(size = 40, extraClass = ''): string {
  const mood: CursorMood = extraClass.includes('jump') ? 'happy' : extraClass.includes('think') ? 'thinking' : extraClass.includes('oops') ? 'surprised' : 'normal';
  return cursorImg(size, mood, extraClass);
}

/** 舊版 SVG 保留備用（未使用）。 */
let uid = 0;
export function _legacyPearlSvg(size = 40, extraClass = ''): string {
  const id = `pg${++uid}`;
  return `<svg class="pearl ${extraClass}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">
<defs><radialGradient id="${id}" cx="36%" cy="30%" r="72%"><stop offset="0" stop-color="#9a6a48"/><stop offset=".5" stop-color="#4d2c1b"/><stop offset="1" stop-color="#26130a"/></radialGradient></defs>
<ellipse cx="32" cy="60" rx="18" ry="3" fill="#000" opacity=".25"/>
<circle cx="32" cy="33" r="26" fill="url(#${id})"/>
<ellipse cx="21" cy="19" rx="7.5" ry="4.2" fill="#fff" opacity=".38" transform="rotate(-28 21 19)"/>
<ellipse class="pearl-eye" cx="24" cy="35" rx="4.2" ry="5.2" fill="#fff"/><circle cx="25" cy="36" r="2.5" fill="#1b0f08"/><circle cx="26" cy="34.6" r=".9" fill="#fff"/>
<ellipse class="pearl-eye" cx="40" cy="35" rx="4.2" ry="5.2" fill="#fff"/><circle cx="41" cy="36" r="2.5" fill="#1b0f08"/><circle cx="42" cy="34.6" r=".9" fill="#fff"/>
<ellipse cx="16.5" cy="44" rx="4.2" ry="2.4" fill="#ff8fa3" opacity=".75"/>
<ellipse cx="47.5" cy="44" rx="4.2" ry="2.4" fill="#ff8fa3" opacity=".75"/>
<path d="M27.5 45 q4.5 4.6 9 0" stroke="#1b0f08" stroke-width="2.4" fill="none" stroke-linecap="round"/>
</svg>`;
}


/** 紙條圖示。 */
export function noteSvg(size = 40): string {
  return `<svg class="note-icon" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">
<path d="M14 8 h30 l10 10 v38 h-40z" fill="#fff4d6"/>
<path d="M44 8 v10 h10" fill="#f0dca8"/>
<path d="M21 26 h24 M21 34 h24 M21 42 h16" stroke="#c9a96a" stroke-width="3" stroke-linecap="round"/>
<circle cx="47" cy="47" r="7" fill="#ff6b4a"/><path d="M44 47 l2.2 2.2 4 -4.4" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
</svg>`;
}

export const ICONS = {
  folder: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.3l2 2h8.7A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" fill="currentColor"/></svg>`,
  folderOpen: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.3l2 2h8.7A1.5 1.5 0 0 1 21 8.5V10H7.2a2 2 0 0 0-1.9 1.4L3 18.5z" fill="currentColor" opacity=".55"/><path d="M5.3 11.4A2 2 0 0 1 7.2 10h14.3a1 1 0 0 1 .95 1.3l-2.1 6.3A2 2 0 0 1 18.4 19H3z" fill="currentColor"/></svg>`,
  file: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 3h8l5 5v12.5A.5.5 0 0 1 18.5 21h-12A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6 3z" fill="currentColor" opacity=".9"/><path d="M14 3v5h5" fill="#000" opacity=".25"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h.5A1.5 1.5 0 0 1 19 11.5v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-8A1.5 1.5 0 0 1 6.5 10zm2 0h6V8a3 3 0 0 0-6 0z" fill="currentColor"/></svg>`,
  star: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="currentColor"/></svg>`,
  check: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bulb: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.6V17h6v-1.1c0-.6.3-1.2.8-1.6A6.5 6.5 0 0 0 12 2.5zM9.5 19h5v1a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2z" fill="currentColor"/></svg>`,
  restart: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5a7 7 0 1 1-6.6 4.7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M4 4v5.5h5.5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  map: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M2.5 6.2L9 3.5l6 2.5 5.6-2.3a.6.6 0 0 1 .9.5v13.6l-6.5 2.7-6-2.5-5.6 2.3a.6.6 0 0 1-.9-.5z" fill="currentColor"/><path d="M9 3.5v14M15 6v14" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  branch: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="6" cy="5" r="2.4" fill="currentColor"/><circle cx="6" cy="19" r="2.4" fill="currentColor"/><circle cx="18" cy="8" r="2.4" fill="currentColor"/><path d="M6 7.4v9.2M18 10.4c0 4-6 3.6-11 7" stroke="currentColor" stroke-width="2" fill="none"/></svg>`,
  box: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3l8.5 4.3L12 11.6 3.5 7.3z" fill="currentColor"/><path d="M3 8.6l8.2 4.2V21L3 16.8z" fill="currentColor" opacity=".75"/><path d="M21 8.6l-8.2 4.2V21l8.2-4.2z" fill="currentColor" opacity=".5"/></svg>`,
  // ── 實心圖示（取代介面上的 emoji，各平台顯示一致、跟著文字顏色走）──
  tools: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M21.6 6.6a.9.9 0 0 0-1.5-.3l-2.8 2.8-2.4-2.4 2.8-2.8a.9.9 0 0 0-.3-1.5 6 6 0 0 0-7.9 7.3l-6.7 6.7a2.2 2.2 0 0 0 3.1 3.1l6.7-6.7a6 6 0 0 0 7-6.2z" fill="currentColor"/></svg>`,
  quiz: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 3.5A1.5 1.5 0 0 1 9.5 2h5A1.5 1.5 0 0 1 16 3.5V4h2.5A1.5 1.5 0 0 1 20 5.5v15a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20.5v-15A1.5 1.5 0 0 1 5.5 4H8z" fill="currentColor"/><path d="M8 13l2.8 2.8L16.5 10" stroke="#000" stroke-opacity=".4" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill-rule="evenodd" d="M7 3h10v2h3a1 1 0 0 1 1 1v1.5a4.5 4.5 0 0 1-4.3 4.5A5 5 0 0 1 13 14.9V17h3a1 1 0 0 1 1 1v3H7v-3a1 1 0 0 1 1-1h3v-2.1A5 5 0 0 1 7.3 12 4.5 4.5 0 0 1 3 7.5V6a1 1 0 0 1 1-1h3zm10 4v2.9a2.5 2.5 0 0 0 2-2.4V7zM7 7H5v.5a2.5 2.5 0 0 0 2 2.4z" fill="currentColor"/></svg>`,
  book: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v15.5H6.5a1 1 0 0 0 0 2H20V22H6.5A2.5 2.5 0 0 1 4 19.5z" fill="currentColor"/></svg>`,
  flask: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8.5 2h7v2h-1v5l5.4 9.2A2.5 2.5 0 0 1 17.7 22H6.3a2.5 2.5 0 0 1-2.2-3.8L9.5 9V4h-1z" fill="currentColor"/><path d="M6.4 16h11.2" stroke="#000" stroke-opacity=".3" stroke-width="2"/></svg>`,
  search: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill-rule="evenodd" d="M10.5 3a7.5 7.5 0 0 1 6.1 11.9l4.2 4.2a1.3 1.3 0 0 1-1.8 1.8l-4.2-4.2A7.5 7.5 0 1 1 10.5 3zm0 2.6a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8z" fill="currentColor"/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2l2.3 6.7L21 11l-6.7 2.3L12 20l-2.3-6.7L3 11l6.7-2.3zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z" fill="currentColor"/></svg>`,
  warning: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill-rule="evenodd" d="M10.3 3.5a2 2 0 0 1 3.4 0l8.2 14a2 2 0 0 1-1.7 3H3.8a2 2 0 0 1-1.7-3zM11 9v5.5h2V9zm0 7v2h2v-2z" fill="currentColor"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor"/><rect x="13" y="3" width="8" height="8" rx="1.5" fill="currentColor"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor"/><rect x="13" y="13" width="8" height="8" rx="1.5" fill="currentColor"/></svg>`,
  compass: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm4.5 5.5l-6.3 2.7-2.7 6.3 6.3-2.7z" fill="currentColor"/></svg>`,
  terminal: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M2.5 5.5A1.5 1.5 0 0 1 4 4h16a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5z" fill="currentColor"/><path d="M6.5 9l3 3-3 3M12 15.5h5" stroke="#000" stroke-opacity=".4" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  play: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 4.6v14.8a1 1 0 0 0 1.5.9l11.8-7.4a1 1 0 0 0 0-1.8L8.5 3.7A1 1 0 0 0 7 4.6z" fill="currentColor"/></svg>`,
  user: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="8" r="4.5" fill="currentColor"/><path d="M3.5 21a8.5 8.5 0 0 1 17 0z" fill="currentColor"/></svg>`,
  users: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="9" cy="8" r="3.8" fill="currentColor"/><path d="M1.5 20a7.5 7.5 0 0 1 15 0z" fill="currentColor"/><circle cx="17" cy="9" r="3" fill="currentColor" opacity=".6"/><path d="M15.6 13.2A6.5 6.5 0 0 1 22.5 20h-4.4a9 9 0 0 0-2.5-6.8z" fill="currentColor" opacity=".6"/></svg>`,
  medal: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 2h4.2l2.3 5.2-3.4 1.6zM18 2h-4.2l-1.6 3.6 2 4.4z" fill="currentColor" opacity=".6"/><circle cx="12" cy="15" r="6.5" fill="currentColor"/><path d="M12 11.3l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="#000" opacity=".3"/></svg>`,
  bag: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill-rule="evenodd" d="M7 7V6a5 5 0 0 1 10 0v1h2.6a1 1 0 0 1 1 1.1l-1.1 12a1.5 1.5 0 0 1-1.5 1.4H6a1.5 1.5 0 0 1-1.5-1.4l-1.1-12a1 1 0 0 1 1-1.1zm2 0h6V6a3 3 0 0 0-6 0z" fill="currentColor"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2.5l5.5 5.5h-3.7v6.5h-3.6V8H6.5z" fill="currentColor"/><path d="M3 15h4v2.5h10V15h4v4.5A1.5 1.5 0 0 1 19.5 21h-15A1.5 1.5 0 0 1 3 19.5z" fill="currentColor"/></svg>`,
  download: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10.2 2.5h3.6V9h3.7L12 14.5 6.5 9h3.7z" fill="currentColor"/><path d="M3 15h4v2.5h10V15h4v4.5A1.5 1.5 0 0 1 19.5 21h-15A1.5 1.5 0 0 1 3 19.5z" fill="currentColor"/></svg>`,
};
