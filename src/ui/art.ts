/** 16-bit 像素奇幻 RPG 美術（本機相對路徑 WebP）與介面 SVG 圖示。 */
import type { TrackId } from '../game/levels';

export type CursorMood = 'normal' | 'thinking' | 'happy' | 'surprised';

export const HERO_BANNER = './assets/images/banners/hero_banner.webp';
export const VICTORY_BANNER = './assets/images/banners/victory_banner.webp';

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

/** 小火精「游標」16-bit 像素立繪（4 種表情）。 */
export function cursorImg(size = 40, mood: CursorMood = 'normal', extraClass = ''): string {
  return `<img class="pixel-art cursor-sprite pearl ${extraClass}" src="./assets/images/characters/cursor_${mood}.webp" width="${size}" height="${size}" alt="" aria-hidden="true" decoding="async" />`;
}

/** 角色頭像：支援奇幻王國 NPC 與小火精「游標」。 */
export function characterImg(who: string, size = 40): string | null {
  if (who === 'cursor' || who === 'pearl') return cursorImg(size, 'normal');
  const src = NPC_ART[who];
  if (!src) return null;
  return `<img class="pixel-art npc-sprite" src="${src}" width="${size}" height="${size}" alt="" aria-hidden="true" decoding="async" />`;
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

/** 阿嬤：灰髮包頭、圓眼鏡。 */
export function grandmaSvg(size = 40): string {
  return `<svg class="grandma" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">
<circle cx="32" cy="12" r="9" fill="#d9d4cf"/>
<circle cx="32" cy="35" r="22" fill="#d9d4cf"/>
<circle cx="32" cy="38" r="18" fill="#f3c9a4"/>
<path d="M14 33 q18 -18 36 0 q-4 -12 -18 -12 q-14 0 -18 12z" fill="#d9d4cf"/>
<circle cx="25" cy="38" r="5.2" fill="none" stroke="#5a4636" stroke-width="2"/>
<circle cx="39" cy="38" r="5.2" fill="none" stroke="#5a4636" stroke-width="2"/>
<path d="M30.2 38 h3.6" stroke="#5a4636" stroke-width="2"/>
<circle cx="25" cy="38.5" r="1.6" fill="#3a2a20"/><circle cx="39" cy="38.5" r="1.6" fill="#3a2a20"/>
<ellipse cx="20" cy="46" rx="3.4" ry="2" fill="#ff9e9e" opacity=".6"/><ellipse cx="44" cy="46" rx="3.4" ry="2" fill="#ff9e9e" opacity=".6"/>
<path d="M28 48 q4 3.4 8 0" stroke="#7a4a36" stroke-width="2" fill="none" stroke-linecap="round"/>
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
  map: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/><path d="M9 4v13.5M15 6.5V20" stroke="currentColor" stroke-width="2"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  branch: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="6" cy="5" r="2.4" fill="currentColor"/><circle cx="6" cy="19" r="2.4" fill="currentColor"/><circle cx="18" cy="8" r="2.4" fill="currentColor"/><path d="M6 7.4v9.2M18 10.4c0 4-6 3.6-11 7" stroke="currentColor" stroke-width="2" fill="none"/></svg>`,
  box: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3.5 8.2L12 4l8.5 4.2v8.6L12 21l-8.5-4.2z" fill="currentColor" opacity=".35"/><path d="M3.5 8.2L12 12.4l8.5-4.2M12 12.4V21" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/><path d="M3.5 8.2L12 4l8.5 4.2v8.6L12 21l-8.5-4.2z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>`,
};
