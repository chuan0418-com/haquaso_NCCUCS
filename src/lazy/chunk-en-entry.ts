/** 獨立分包入口：dist/assets/chunk-en.js（全 61 關英文劇情、線索與提示，按需載入）。 */
import { BASH_LEVELS_EN } from '../i18n/levels-en-bash';
import { GIT_LEVELS_EN } from '../i18n/levels-en-git';
import { UNIX_LEVELS_EN } from '../i18n/levels-en-unix';
import { FULL_HINTS_EN, RESCUE_HINTS_EN } from '../i18n/learning-hints-en';

globalThis.__SQ_REGISTER_EN__?.({
  levels: {
    ...UNIX_LEVELS_EN,
    ...BASH_LEVELS_EN,
    ...GIT_LEVELS_EN,
  },
  fullHints: FULL_HINTS_EN,
  rescueHints: RESCUE_HINTS_EN,
});
