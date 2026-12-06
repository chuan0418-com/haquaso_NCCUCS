import type { CommandDoc } from '../engine/docs';
import type { BuiltinSandboxId, SandboxId } from '../game/sandbox';

const BUILTIN_SANDBOX_EN: Record<BuiltinSandboxId, { intro: string; goals?: string[] }> = {
  unix: {
    intro: 'Explore at your own pace. Try commands such as `ls`, `grep`, `sed`, `awk`, `jq`, `tar`, `ln -s`, `ps`, `kill`, `sudo`, and `vim`.',
  },
  bash: {
    intro: 'Watch values update in the Variables panel while you practice variable expansion, `$(())`, `if`/`for`/`while`, functions, and executable `.sh` scripts.',
  },
  git: {
    intro: 'A practice repository and branch graph are ready. Create branches, produce a merge conflict, or rewind with `reset` and recover the commit with `reflog`.',
  },
  webapp: {
    intro: 'You have taken over the reverse proxy and backend at `/srv/webapp`. Requests return 502, and two maintenance scripts lack execute permission. Inspect the configuration, fix the issues, and verify the service.',
    goals: [
      'Compare the proxy and backend settings. Correct the upstream port and the test environment flag.',
      'Make the startup and health-check scripts executable, run them in order, and check the logs for the cause of the 502 responses.',
      'Check /health and /metrics. Use verbose output to observe latency and test a timeout on /slow.',
      'Practice automatic retries against the intermittent failure at /unstable.',
    ],
  },
  'docker-deploy': {
    intro: 'The project at `/srv/docker-app` contains a Dockerfile and a Compose configuration for a web service and a cache. Practice building an image, running a container, inspecting logs, and starting or stopping both services together.',
    goals: [
      'Inspect the Dockerfile and Compose configuration. Identify the published port and service dependencies.',
      'Build the application image, run the container in the background with a published port, then check its status and logs.',
      'Start and stop the services together with Compose.',
      'Check /health and /metrics. Use verbose output to test a timeout on /slow and retries on /unstable.',
    ],
  },
  'shell-auto': {
    intro: 'The `/workspace/inbox` directory contains 24 unsorted logs, reports, notes, and temporary files. Write and run an automation script with `vim`, then check the results in the File Tree.',
    goals: [
      'Write a script that creates folders by file extension and moves matching files into them.',
      'Remove temporary files from the inbox automatically.',
      'Count errors across all log files and write the totals to a report.',
      'Create a compressed backup of the organized folders and verify it in the File Tree.',
    ],
  },
  incident: {
    intro: 'The production simulation has three alerts: high CPU usage, a broken configuration link, and overly broad permissions on a key file. Investigate and resolve each issue.',
    goals: [
      'Search logs in multiple directories to find the cause of high load and service failures.',
      'Identify and stop the runaway process.',
      'Find the broken symbolic link and point it at the correct configuration file.',
      'Restrict access to the key file.',
    ],
  },
  'git-team': {
    intro: 'Two team branches changed the same configuration file. The Branch Graph shows the starting state. Practice merging, resolving conflicts, and recovering commits.',
    goals: [
      'Inspect the branches and commit history to compare their changes.',
      'Merge both branches into main. Resolve any conflicts and commit the result.',
      'Revert a commit safely, or use the reflog to recover a commit after a reset.',
    ],
  },
  'log-forensics': {
    intro: 'Production left 40 realistic lines in `/var/log/prod/access.log` alongside `error.log`: an anomalous IP is hammering login endpoints while checkout throws 500/502 bursts. Use `grep`, `awk`, `sort`, `uniq -c`, and `head`/`tail` to investigate!',
    goals: [
      'Analyze access.log to identify the anomalous source IP triggering repeated 401 and 403 failures and count its hits.',
      'Filter all 5xx server errors and high-latency requests to pinpoint the most affected API endpoint.',
      'Cross-check error.log stack traces to find the root connection-pool bottleneck behind checkout failures.',
      'Summarize the anomalous IP, 5xx counts, and key error lines into a forensics report file.',
    ],
  },
  'yaml-repair': {
    intro: 'The deployment pipeline stalled due to three broken YAML files in `/srv/config` (`deploy.yml`, `ci-pipeline.yml`, `alert-rules.yml`). Fix each config with `vim` and verify them with `yamllint`.',
    goals: [
      'Inspect and repair the Tab indentation and missing space after colon in deploy.yml.',
      'Inspect and repair the unclosed quote and duplicate key at the same level in ci-pipeline.yml.',
      'Inspect and repair the misaligned indentation hierarchy in alert-rules.yml.',
      'Run the YAML linter on all three files to confirm every config passes cleanly.',
    ],
  },
};

export const SANDBOX_EN = BUILTIN_SANDBOX_EN as Record<SandboxId, { intro: string; goals?: string[] }>;

const REFERENCE_EN: Record<string, string> = {
  pwd: 'Print the current working directory.',
  ls: 'List directory entries. Use -a to include hidden entries or -l for details.',
  cd: 'Change the working directory.',
  cat: 'Print or concatenate files.',
  mkdir: 'Create directories. Use -p to create missing parent directories.',
  touch: 'Create an empty file or update its timestamp.',
  echo: 'Print text or an expanded variable.',
  cp: 'Copy files. Use -r to copy a directory recursively.',
  mv: 'Move or rename files and directories.',
  rm: 'Remove files. Use -r to remove directories recursively.',
  grep: 'Search input for lines matching a pattern.',
  '|': 'Send one command’s standard output to the next command’s standard input.',
  head: 'Print the first lines of the input.',
  tail: 'Print the last lines of the input.',
  wc: 'Count lines, words, or bytes.',
  sort: 'Sort input lines.',
  uniq: 'Filter or count adjacent duplicate lines.',
  tree: 'Show a directory and its descendants as a tree.',
  chmod: 'Change file or directory permissions.',
  whoami: 'Print the effective user name.',
  id: 'Show user and group identity.',
  sudo: 'Run a command with elevated privileges in the simulation.',
  su: 'Switch the simulated user.',
  chown: 'Change the owner of a file or directory.',
  alias: 'Define a shortcut for a command.',
  command: 'Run the real command, skipping aliases and functions with the same name; command -v shows what a name will run.',
  ps: 'Show a snapshot of simulated processes.',
  top: 'List simulated processes and resource usage.',
  kill: 'Send a signal to a simulated process by PID.',
  jobs: 'List jobs started by this shell.',
  apt: 'Update the simulated package index or install a package.',
  tar: 'Create or extract an archive.',
  ln: 'Create a symbolic link with -s.',
  df: 'Report filesystem capacity and available space.',
  du: 'Estimate space used by files or directories.',
  uname: 'Print system information.',
  history: 'List previous commands.',
  find: 'Search for files by criteria such as name.',
  xargs: 'Pass items from standard input as arguments to another command.',
  sed: 'Transform text with editing expressions.',
  awk: 'Process text records and fields.',
  curl: 'Make simulated HTTP requests. Use -v for timing details, -m for a timeout, and --retry for transient failures. Use practice hosts and sample credentials only.',
  jq: 'Query and transform JSON.',
  'ssh-keygen': 'Generate simulated SSH keys. Use sample data only.',
  ssh: 'Connect to a simulated host or run a remote command. Use practice hosts and sample credentials only.',
  scp: 'Copy files between simulated hosts. Use practice hosts and sample credentials only.',
  rsync: 'Synchronize files between simulated locations. Use practice hosts and sample credentials only.',
  check_yaml: 'Check a YAML file with the game’s validator.',
  yamllint: 'Lint YAML files offline for tabs, colon spacing, unclosed quotes, indentation issues, duplicate keys, and empty files.',
  variable: 'Assign values with NAME=value and expand them with $NAME.',
  array: 'Store several values in one variable: NAME=(A B), ${NAME[0]}, "${NAME[@]}" for every item, ${#NAME[@]} for the count; declare -A makes an associative array.',
  quote: 'Use single quotes for literal text and double quotes to allow variable expansion.',
  '$?': 'Read the exit status of the previous command.',
  '&&': 'Run the next command on success with &&, or on failure with ||.',
  '$( )': 'Substitute the output of a command.',
  '$(( ))': 'Evaluate an arithmetic expression.',
  if: 'Choose which commands to run based on a condition.',
  for: 'Repeat commands for each item in a list.',
  while: 'Repeat commands while a condition succeeds.',
  case: 'Choose a branch by matching a value against patterns.',
  function: 'Group reusable commands in a named function.',
  script: 'Save shell commands in a script and run them together.',
  export: 'Make a variable available to child processes.',
  read: 'Read input into shell variables.',
  printf: 'Print text using a format string.',
  source: 'Run a file in the current shell.',
  'git init': 'Initialize a Git repository.',
  'git status': 'Show the state of the working tree and staging area.',
  'git add': 'Stage changes for the next commit.',
  'git commit': 'Save the staged changes as a commit.',
  'git log': 'Show commit history.',
  'git diff': 'Compare changes in the working tree or staging area.',
  'git branch': 'List, create, or delete branches.',
  'git switch': 'Switch branches, or create and switch to one with -c.',
  'git checkout': 'Switch branches or restore files.',
  'git merge': 'Integrate changes from another branch.',
  'git rebase': 'Replay commits on a new base.',
  'git restore': 'Restore files in the working tree or remove changes from the staging area.',
  tldr: 'Show concise examples for a command.',
  vim: 'Open a file in the interactive terminal editor (Normal, Insert, Visual/V-Line modes, word motions, counts, redo, search highlight, and relative line numbers).',
  docker: 'Build images, run containers, inspect logs, and manage Compose services in the offline simulation.',
  edit: 'Open a file in the basic editor.',
  hint: 'Show a hint when you are playing a campaign level.',
  man: 'Show the manual for a command.',
  clear: 'Clear terminal output.',
};

export function sandboxEnglishReference(doc: Pick<CommandDoc, 'name' | 'aliases'>) {
  const name = /\p{Script=Han}/u.test(doc.name)
    ? (doc.aliases?.find((alias) => alias in REFERENCE_EN) ?? doc.name)
    : doc.name;
  return { name, desc: REFERENCE_EN[name] };
}
