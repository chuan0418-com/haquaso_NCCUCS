import { getLocale } from './locale';

/** Select a language for text whose English form is kept next to its source. */
export function bilingual(zh: string, en: string): string {
  return getLocale() === 'en' ? en : zh;
}
