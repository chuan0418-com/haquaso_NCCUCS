import type { Plugin } from 'vite';
/** 建置時產生 dist/sw.js（PWA 離線快取） */
export function serviceWorker(buildId: string): Plugin;
