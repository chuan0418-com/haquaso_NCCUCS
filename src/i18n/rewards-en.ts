import { getLocale } from './locale';

const REWARDS_EN: Record<string, readonly [string, string]> = {
  badge_unix_1: ['Mistwood Initiate', 'Complete UNIX Chapter 1: First Spells of Mistwood.'],
  badge_unix_2: ['Watchtower Tracker', 'Complete UNIX Chapter 2: Text Detectives of the Watchtower.'],
  badge_unix_3: ['World Tree Compass', 'Complete UNIX Chapter 3: The Linux Filesystem.'],
  badge_unix_4: ['Royal Seal', 'Complete UNIX Chapter 4: Permissions and Dotfiles.'],
  badge_unix_5: ['Process Warden', 'Complete UNIX Chapter 5: Process Management.'],
  badge_unix_6: ['Artisan’s Toolkit', 'Complete UNIX Chapter 6: The Artisan’s Toolkit.'],
  badge_unix_7: ['Archmage’s Star', 'Complete UNIX Chapter 7: Expert Trials.'],
  badge_bash_1: ['Bronze Rune Box', 'Complete Bash Chapter 1: Variables and Quoting.'],
  badge_bash_2: ['Wheel of Loops', 'Complete Bash Chapter 2: Conditions and Loops.'],
  badge_bash_3: ['Wax-Sealed Scroll', 'Complete Bash Chapter 3: Functions and Shell Scripts.'],
  badge_bash_4: ['Automation Tower', 'Complete Bash Chapter 4: Expert Automation.'],
  badge_git_1: ['First Page of Time', 'Complete Git Chapter 1: Opening the Book of Time.'],
  badge_git_2: ['Converging Timelines', 'Complete Git Chapter 2: Branches and Conflicts.'],
  badge_git_3: ['Reverse Hourglass', 'Complete Git Chapter 3: Repairing History.'],
  badge_git_4: ['Archivist’s Golden Seal', 'Complete Git Chapter 4: Expert Git.'],
  badge_tldr_fan: ['Pocket Reference', 'Use tldr in the terminal for the first time.'],
  badge_secret_guard: ['Keeper of Secrets', 'Complete Git 1-4 without committing .env.'],
  badge_four_relics: ['Four Text Relics', 'Clear the grep, sed, awk, and curl | jq levels.'],
  badge_yaml_perfection: ['Two-Space Purist', 'Pass the YAML configuration validation.'],
  badge_dotfiles_nomad: ['Dotfile Nomad', 'Back up and restore your personal dotfiles.'],
  badge_star_bridge: ['Starbridge Builder', 'Connect to the remote castle with SSH keys and no password.'],
  badge_clean_hands: ['Flawless Chapter', 'Earn three stars on every level in a chapter without using any hints.'],
  badge_reflog_hero: ['Reflog Rescuer', 'Recover a lost commit using git reflog.'],
  badge_grand_sage: ['Grand Sage of Shellandia', 'Clear all 61 levels across the three tracks.'],
  potion_clarity: ['Clarity Potion', 'Read the next full hint in this level without losing a star.'],
  potion_grace: ['Breeze Potion', 'Raise the three-star command limit by three for this level.'],
  potion_hourglass: ['Hourglass Elixir', 'Restore this level to its starting state and begin again.'],
  potion_cheat_sheet: ['Cursor’s Reference Tea', 'Print a command reference for the current track in the terminal.'],
  flame_emerald: ['Mistwood Emerald Flame', 'A soft green flame with a little leaf on top.'],
  flame_astral: ['Astral Violet Flame', 'A violet Star Academy flame that glitters like the night sky.'],
  flame_royal: ['White Tower Gold Flame', 'A royal golden flame with a tiny crown.'],
  flame_aurora: ['Aurora Flame', 'A blue and violet flame that shimmers as you type.'],
  theme_mistwood: ['Mistwood Slate', 'Glowing mint text on a deep moss-green background.'],
  theme_academy: ['Star Academy Slate', 'Midnight blue with starlight gold and lavender accents.'],
  theme_parchment: ['White Tower Parchment', 'Warm parchment with dark ink and wax-red text.'],
  theme_echomine: ['Echo Mine Obsidian', 'Amber and copper text on a black background.'],
};

export function localReward<T extends { id: string; name: string; desc: string }>(reward: T): T {
  const english = getLocale() === 'en' ? REWARDS_EN[reward.id] : undefined;
  return english ? { ...reward, name: english[0], desc: english[1] } : reward;
}
