import type { CommandDoc } from '../engine/docs';
import { bilingual } from './copy';
import { getLocale } from './locale';
import { sandboxEnglishReference } from './sandbox-en';

const USAGE_EN: Record<string, string> = {
  ls: 'ls [-a] [-l] [DIRECTORY]',
  cd: 'cd [DIRECTORY]',
  cat: 'cat FILE...',
  mkdir: 'mkdir [-p] DIRECTORY...',
  touch: 'touch FILE...',
  echo: 'echo [-n] TEXT [> FILE]',
  cp: 'cp [-r] SOURCE... DESTINATION',
  mv: 'mv SOURCE... DESTINATION',
  rm: 'rm [-r] [-f] PATH...',
  grep: 'grep [-E] [-i] [-n] [-r] [-v] [-c] PATTERN [FILE...]',
  '|': 'COMMAND | COMMAND',
  head: 'head [-n COUNT] [FILE]',
  tail: 'tail [-n COUNT] [FILE]',
  wc: 'wc [-l] [-w] [-c] [FILE]',
  sort: 'sort [-n] [-r] [-u] [FILE]',
  uniq: 'uniq [-c] [-d] [-u] [FILE]',
  tree: 'tree [-a] [DIRECTORY]',
  chmod: 'chmod [-R] MODE FILE...',
  sudo: 'sudo COMMAND...',
  su: 'su [-] [USER]',
  chown: 'chown [-R] OWNER FILE...',
  alias: "alias NAME='COMMAND'",
  apt: 'sudo apt update | sudo apt install PACKAGE',
  tar: 'tar -czf ARCHIVE.tar.gz SOURCE... | tar -xzf ARCHIVE.tar.gz',
  ln: 'ln -s [-f] TARGET LINK_NAME',
  du: 'du [-sh] [PATH...]',
  find: 'find PATH -name PATTERN [-exec COMMAND {} \\;]',
  xargs: 'COMMAND | xargs COMMAND',
  sed: "sed 's/OLD/NEW/g' [FILE]",
  awk: "awk '{ACTION}' [FILE]",
  curl: 'curl [-s] [-v] [-m SECONDS] [--retry COUNT] URL',
  jq: "jq [-r] 'FILTER' [FILE]",
  ssh: 'ssh ALIAS_OR_HOST [COMMAND]',
  scp: 'scp LOCAL_FILE ALIAS:REMOTE_PATH',
  rsync: 'rsync -av SOURCE DESTINATION',
  check_yaml: 'check_yaml FILE.yml',
  yamllint: 'yamllint [-s|--strict] FILE.yml [MORE_FILES...]',
  variable: 'NAME=value; echo "$NAME"',
  array: 'NAME=(A B); ${NAME[INDEX]}; "${NAME[@]}"',
  command: 'command [-v] COMMAND',
  quote: "echo \"$NAME\"; echo '$NAME'",
  '&&': 'COMMAND && COMMAND | COMMAND || COMMAND',
  '$( )': '$(COMMAND)',
  '$(( ))': '$((EXPRESSION))',
  if: 'if CONDITION; then COMMAND; else COMMAND; fi',
  for: 'for NAME in ITEMS; do COMMAND; done',
  while: 'while CONDITION; do COMMAND; done',
  case: 'case VALUE in PATTERN) COMMAND ;; esac',
  function: 'NAME() { COMMAND; }',
  script: 'bash FILE.sh',
  export: 'export [-n] NAME=value',
  read: 'while read -r NAME; do COMMAND; done < FILE',
  printf: 'printf FORMAT [ARGUMENT...]',
  source: 'source FILE',
  'git add': 'git add PATH... | git add .',
  'git commit': 'git commit -m "MESSAGE"',
  'git branch': 'git branch [NAME] | git branch -d NAME',
  'git switch': 'git switch BRANCH | git switch -c NEW_BRANCH',
  'git checkout': 'git checkout BRANCH_OR_COMMIT | git checkout -b NEW_BRANCH',
  'git merge': 'git merge BRANCH | git merge --abort',
  'git rebase': 'git rebase BRANCH | git rebase --continue | git rebase --abort',
  'git restore': 'git restore [--staged] PATH...',
  'git reset': 'git reset [--soft|--mixed|--hard] COMMIT',
  'git revert': 'git revert COMMIT',
  'git cherry-pick': 'git cherry-pick COMMIT',
  'git tag': 'git tag NAME',
  'git show': 'git show [COMMIT]',
  'git rm': 'git rm [--cached] FILE...',
  'git mv': 'git mv OLD NEW',
  'git config': 'git config [--global] KEY VALUE',
  tldr: 'tldr [COMMAND]',
  vim: 'vim FILE',
  docker: 'docker <images|build|run|ps|logs|exec|stop|rm|compose> [ARGS...]',
  edit: 'edit FILE',
  man: 'man COMMAND',
};

const EXTRA_GIT_EN: Record<string, string> = {
  'git reset': 'Move the branch tip. --hard also discards uncommitted tracked changes.',
  'git revert': 'Create a commit that reverses an earlier change.',
  'git stash': 'Set uncommitted changes aside and apply them again later.',
  'git cherry-pick': 'Apply a specific commit to the current branch.',
  'git reflog': 'Inspect recent reference updates and recover a lost commit.',
  'git bisect': 'Find the commit that introduced a problem by binary search.',
  'git tag': 'Assign a tag to a commit.',
  'git show': 'Show a commit message and its changes.',
  'git rm': 'Remove a tracked file. --cached keeps the working copy.',
  'git mv': 'Rename a tracked file and stage the change.',
  'git config': 'Read or set Git configuration.',
};

const LEARNED_EN: Record<string, string> = {
  'vim /搜尋': 'Vim search (/)',
  'awk 條件篩選': 'awk conditional filtering',
  'awk END 加總': 'awk END totals',
  '衝突標記': 'Conflict markers',
  'git log <分支>': 'git log <branch>',
  'YAML 縮排': 'YAML indentation',
  '自動化巡檢': 'Automated checks',
};

export function learnedLabel(label: string): string {
  return getLocale() === 'en' ? (LEARNED_EN[label] ?? referenceName(label)) : label;
}

export function referenceName(name: string): string {
  if (getLocale() !== 'en') return name;
  switch (name) {
    case '變數': return 'variable';
    case '引號': return 'quote';
    case '函式': return 'function';
    case '腳本': return 'script';
    case '陣列': return 'array';
    default: return name;
  }
}

export function localCommandDoc<T extends Pick<CommandDoc, 'name' | 'spell' | 'usage' | 'desc'>>(doc: T): T {
  if (getLocale() !== 'en') return doc;
  const name = referenceName(doc.name);
  return {
    ...doc,
    name,
    spell: undefined,
    usage: USAGE_EN[name] ?? doc.usage,
    desc: EXTRA_GIT_EN[name] ?? sandboxEnglishReference({ name }).desc ?? doc.desc,
  };
}

export function exampleLabel(desc: string, index: number): string {
  return bilingual(desc, `Example ${index + 1}`);
}
