import { getLocale } from '../i18n/locale';

export function isEngineEnglish(): boolean {
  return getLocale() === 'en';
}

export function engineText(zh: string, en: string): string {
  return isEngineEnglish() ? en : zh;
}
