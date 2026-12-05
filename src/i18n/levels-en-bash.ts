/** English translations for all 15 Bash levels (Star Academy). */
import type { LevelEn } from './levels-en-types';

export const BASH_LEVELS_EN: Record<string, LevelEn> = {
  'bash-1-1': {
    title: 'The First Rune Box',
    story: [
      "Welcome to Star Academy! I am Archmage Elin. Retyping the exact same spell ingredients every time you open a gate—doesn't your hand ache?",
      'That is where a **variable (Rune Box)** shines! Type `POTION=星露水`, and the rune tablet conjures a magic box labeled `POTION` with "星露水" (starlight dew) tucked inside.',
      'Whenever you want to use it, place the mana sigil `$` before the label—like `$POTION`. Remember: **never put spaces around the equals sign**, or the tablet will mistake it for another spell!',
      "Your first assignment: craft two Rune Boxes—store your apprentice title in `HERO` and today's spell `火球術` (Fireball) in `SPELL`, then summon both boxes aloud in a single sentence with an echo spell!",
    ],
    clues: [
      'Store your apprentice title in a Rune Box',
      'Store the fireball spell in another Rune Box',
      'Summon both Rune Boxes into one spoken line',
    ],
    outro:
      "Well done! See those Rune Boxes glowing on the right? Whatever you seal inside can be reused a hundred times—swap an ingredient once in the box, and you'll never have to rewrite the whole scroll!",
  },
  'bash-1-2': {
    title: 'Frozen Quotes and Living Quotes',
    story: [
      'Just now a novice tried packing `星露草 3 束` (3 bundles of stardew) into a Rune Box without quotes—the tablet mistook `3` for an unknown incantation and froze solid!',
      "Whenever text contains spaces, wrap it in quotes to bind it together! Just beware—**single quotes `'...'`** and **double quotes `\"...\"`** have completely different temperaments.",
      'Single quotes are **Frozen Quotes**: any `$` inside freezes solid and prints literally. Double quotes are **Living Quotes**: any `$rune` inside still expands into its value!',
      'The apothecary is putting `月光藥水` (Moonlight Potion) on sale at `50` stardust coins a bottle: store the item name in `ITEM` and the price in `PRICE`. Then craft two labels—a customer sign `shop_sign.txt` showing the real name and price, and a novice study note `note.txt` showing `$PRICE` literally untouched. Inspect both afterward to compare!',
    ],
    clues: [
      'Store the potion name and price in Rune Boxes',
      'Craft the shop sign showing the real price',
      'Write the study note keeping the rune literal',
      'Compare both labels to spot the difference',
    ],
    outro:
      'You can spot the difference at a glance, right? Remember the rule of thumb: **double quotes expand `$`, while single quotes freeze everything into plain text**. Nine times out of ten, a baffling scroll result comes down to picking the wrong quotes!',
  },
  'bash-1-3': {
    title: 'The Secret Signal of Success and Failure',
    story: [
      "The academy's auto-brewer blew up yesterday—the first step failed to find an herb, yet it blindly lit the cauldron anyway!",
      'After every incantation, the tablet records a status signal in **`$?`**: `0` means success, and **anything other than `0`** means failure! Speak it aloud with echo to inspect it.',
      'Run a quick test first: read the magic crystal ledger that truly exists in the pantry and check `$?` right away; then try reading a nonexistent phoenix ash ledger and check `$?` right away too.',
      'Link those signals with two spell chains: the **Success Chain `&&`** (cast the next step only if the first succeeds) and the **Fallback Chain `||`** (step in only if the first fails). Use `&&` to announce the door open only if you truly enter the pantry, then use `||` to append `鳳凰灰` (phoenix ash) into `missing.txt` whenever it cannot be found!',
    ],
    clues: [
      'Check the status signal after a successful spell',
      'Check the status signal after a failed spell',
      'Announce entry only after stepping inside the pantry',
      'Automatically log missing phoenix ash upon failure',
    ],
    outro:
      'Clean and sharp! `0` for success, non-`0` for failure—that is the universal signal across the entire UNIX and Bash realm. When you learn `if` wards in the next chapter, this very mechanism powers them underneath!',
  },
  'bash-1-4': {
    title: 'Star Arithmetic: Tallying the Potion Orders',
    story: [
      "Tonight is the Starlight Festival, and the pantry's order scroll lists one reserved potion per line. Counting them by eye would take until dawn!",
      'Unleash **Result Capture `$(command)`**! It runs the spell inside the parentheses first and pours its output straight into a variable—like `FILES=$(ls)`. To count how many lines contain a word, pipe a search into a line counter: `grep keyword file | wc -l`.',
      'Pair that with **Star Arithmetic `$((expression))`** to calculate integers on the spot, such as `$((3 + 4))`—inside double parentheses, you can even omit the `$` before variable names!',
      'Inspect the order scroll first, store the number of `月光藥水` (Moonlight Potion) bottles into the Rune Box `COUNT`, calculate the total cost in stardust coins (`50` coins per bottle), and record both the bottle count and total cost into `daily_report.txt`!',
    ],
    clues: [
      'Inspect the Starlight Festival potion order scroll',
      'Store the Moonlight Potion count in a box',
      'Calculate the total stardust coins required',
      'Record the bottle count and total in the report',
    ],
    outro:
      "Three hundred stardust coins, exact to the last coin! Capturing a spell's output into a variable, crunching the numbers yourself, and writing the report—congratulations on taking your very first step into automation!",
  },
  'bash-2-1': {
    title: 'Your First Conditional Ward',
    story: [
      'Apprentice, `&&` and `||` only handle quick reactions; for richer decision logic, you must raise a true **Conditional Ward**: `if condition; then spell; else spell; fi`!',
      'Square brackets `[ -f filename ]` (actually shorthand for the `test` command) check whether a scroll exists! Leave **a space inside both sides** of the brackets, and seal the ward at the end with **`fi`**—`if` spelled backwards.',
      'The courtyard gate needs pass checks: first test with brackets alone whether the pass exists (and announce it on success), then raise a full ward that prints `歡迎入場` (Welcome in) when the pass exists, or `請先補辦` (Please apply for a pass) otherwise.',
      'There is also the VIP zone! Check `vip_pass.txt` with a ward too: write `貴賓入場` (VIP entry) into `check_result.txt` when present, or `無貴賓證` (No VIP pass) when missing.',
    ],
    clues: [
      'Verify on its own whether the pass exists',
      'Raise a full ward checking the courtyard pass',
      'Check the VIP pass and record the outcome',
    ],
    outro:
      'Solid as stone! Remember the two things novices forget most: spaces inside `[ ]` on both sides, and closing the gate with `fi`—then your conditional wards will never leak!',
  },
  'bash-2-2': {
    title: 'Multi-Branch Wards and Mana Grading',
    story: [
      "The courtyard's mana crystal has three tiers: mana greater than or equal to 80 is `充沛` (Abundant), 50 to 79 is `普通` (Normal), and anything below 50 triggers `警報` (Alert)!",
      'When there are more than two cases, insert **`elif`** (short for else if) between `if` and `else` to branch as many ways as you need!',
      'Watch out for a classic trap: inside `[ ]`, **never compare numbers with `>` or `<`** (those redirect output to files!). Use letter flags instead: `-ge` for greater-or-equal, `-gt` for greater-than, `-lt` for less-than, and `-eq` for equal.',
      'The crystal is down to 35 mana right now: store it in the Rune Box `MANA`, grade it with a multi-branch ward, and write the tier into `mana_status.txt`. Then recharge `MANA` to 90 and run the ward again so the status scroll ends up reading `充沛`!',
    ],
    clues: [
      'Record the crystal current mana level',
      'Build a multi-branch ward to grade mana',
      'Recharge the crystal mana up to ninety',
      'Update the status scroll to show abundant',
    ],
    outro:
      "Flawless grading! From now on, whenever you see `-gt` (greater than), `-ge` (greater or equal), or `-lt` (less than), you'll instantly know numbers are being compared!",
  },
  'bash-2-3': {
    title: 'The Loop Chant: Batch-Stamping Essays',
    story: [
      "Five arcane essays (all ending in `.scroll`) are stacked on the courtyard table, and each one needs a stamp line containing `已通過星符檢核` (Passed Star-Rune Review) appended to its end—don't tell me you plan to append it by hand five times!",
      'Time for the **Loop Chant `for`**! Its form is `for var in list; do spell; done`—each item in the list steps into the variable one by one and runs the spell, and the wildcard rune `*` grabs every matching filename at once.',
      "First inspect the table to confirm all five essays are there, then stamp them all in one sweep with a loop (be sure to append to the end so you don't overwrite the essays!), and finally spot-check to verify every scroll carries its seal.",
    ],
    clues: [
      'Check that all five essays sit on the table',
      'Stamp every essay at once using a loop',
      'Verify the approval seal on the stamped essays',
    ],
    outro:
      'Swish, swish, swish—all five stamped in a blink! That is why an Archmage never works overtime: every repetitive chore belongs to a `for` loop!',
  },
  'bash-2-4': {
    title: 'Countdown Ignition and Line-by-Line Roll Call',
    story: [
      '`for` shines when you already know the list of items; when you only know "keep going while a condition still holds," summon the **Sentinel Chant `while`**: `while [ condition ]; do spell; done`!',
      'Igniting the Starlight Tower takes a countdown from 3 to 1: set counter `N` to 3, write the condition "`$N` greater than 0" (`-gt`), append the number to `countdown.txt` each lap, and subtract one with `N=$((N - 1))`—forget to decrement and you will conjure an endless infinite loop!',
      "Once the countdown finishes, append `點火成功！` (Ignition successful!) to the scroll. Then use `while read var; do spell; done < file` to read the courtyard's mage roster line by line and call roll for every mage!",
    ],
    clues: [
      'Count down from three to one in the scroll',
      'Append the ignition success line at the end',
      'Scan the roster and call roll line by line',
    ],
    outro:
      '3, 2, 1, ignition! You have now mastered all four pillars of flow control: `if`, `elif`, `for`, and `while`. In the next chapter, we will seal scattered spells into your very own **magic scrolls (`.sh`)**!',
  },
  'bash-3-1': {
    title: 'Inventing Your First Custom Incantation',
    story: [
      'When the same spell sequence gets invoked in many places with only the herb names changing, bundle it into a **Custom Incantation (Function)**!',
      'Write it as `name() { spell; }`—keep spaces inside the curly braces and a semicolon after the last command. Inside, **`$1`** holds the first ingredient passed in, **`$2`** holds the second, and **`$#`** tells you how many arrived! There is also a sample guide sitting in the room.',
      'Design a potion-making spell named `brew` for the academy: the first argument is the potion name and the second is the quantity, printing `正在調配 $2 瓶 $1` (Brewing `$2` bottles of `$1`). Test it once with any potion, then craft 5 bottles of `星露草茶` (Stardew Tea) and save the output into `brew_log.txt`!',
    ],
    clues: [
      'Define a custom incantation to mix potions',
      'Invoke your new spell with two ingredients',
      'Craft stardew tea and save the output log',
    ],
    outro:
      'Crisp and clean! From now on, break any long script into well-named functions and it will read as effortlessly as a potion recipe!',
  },
  'bash-3-2': {
    title: 'Sealing Your First .sh Magic Scroll',
    story: [
      'Functions typed straight into the terminal scatter the moment you close the window. To preserve a spell permanently and cast it on demand, inscribe it into a **`.sh` magic scroll**!',
      "Every proper scroll begins on line one with the activation seal **`#!/bin/bash`** (called a Shebang), telling Shellandia \"chant this with Bash!\" For multi-line scrolls, open the built-in editor with `edit filename`, or write several lines at once with `cat << 'EOF' > filename` (ending with `EOF` on its own line).",
      'A freshly written scroll cannot run yet: first break its seal with `chmod` to grant execute permission `x`, then invoke it with `./scrollname`; add arguments after a space, and catch the first one inside with `$1`.',
      'Assignment: write a summoning scroll `summon.sh` that prints `歡迎 $1 踏入星符學院！` (Welcome `$1` to Star Academy!). Unseal it, run a quick test summon, then summon `冒險者` (Adventurer) and save the greeting into `welcome.txt`!',
    ],
    clues: [
      'Inscribe the summoning scroll with its seal',
      'Unseal the scroll so it becomes runnable',
      'Summon the adventurer and save the greeting',
    ],
    outro:
      'Congratulations on crafting your very first executable Bash script! From this moment on, you are no longer just a spell caster—you are a true **Scrollsmith** who forges tools!',
  },
  'bash-3-3': {
    title: 'Polite Error Reporting: Input Guards and exit',
    story: [
      'Just now a novice called the summoning scroll without passing a name, and it cheerfully printed a blank gap in the greeting—how awkward!',
      'Well-crafted scrolls guard their doorway: check for a missing argument with `[ -z "$1" ]` (`-z` means the string is empty), print a helpful usage message, and bow out early with **`exit 1`** to signal failure!',
      'When everything finishes cleanly, end with **`exit 0`**. That way, any other scroll calling yours with `&&` or `||` knows for certain whether it succeeded!',
      'Write a guarded scroll `safe_summon.sh`: if the name is missing, show usage and exit with failure; if given, print `召喚成功：$1` (Summon succeeded) and exit cleanly. Unseal it, then test both without a name and with `艾琳` (Elin), checking `$?` right after each run!',
    ],
    clues: [
      'Craft a guarded summoning scroll and unseal it',
      'Run without a name and inspect the signal',
      'Run with a name and inspect the signal',
    ],
    outro:
      'A polite usage hint plus `exit 1` when input is missing, and a smooth `0` when all goes right—your scrolls already feel like professional tools!',
  },
  'bash-4-1': {
    title: 'Safety Shield and One-Click Backup Scroll',
    story: [
      'The scariest flaw in a real automation scroll is when one step fails halfway through, yet the rest charges blindly ahead and wrecks the whole folder!',
      'That is why production scrolls raise the safety shield **`set -e`** at the top (the instant any line fails, the whole scroll halts!), paired with a default fallback **`${1:-backup}`** (if no argument is passed, it defaults to `backup`)!',
      'Write a backup scroll `backup_scrolls.sh` for the Automation Spire: take the destination folder from the first argument (defaulting to `backup`), create it with `mkdir -p`, and use a `for` loop to copy every `.conf` configuration file in the spire into it.',
      'Unseal it and run it once with no arguments to back up into `backup`, then run it again passing `safe_copy` to verify custom destinations work too!',
    ],
    clues: [
      'Write the shielded backup scroll and unseal it',
      'Run a default backup without passing arguments',
      'Run a second backup to a custom folder',
    ],
    outro:
      '`set -e` paired with `${1:-backup}`—that is the opening stance of seasoned engineers writing daily maintenance scripts. Safe, concise, and never reckless!',
  },
  'bash-4-2': {
    title: 'Fixing a Crooked Magic Circle: YAML Indentation',
    story: [
      "The Automation Spire's scheduled ritual failed to ignite! The **YAML configuration scroll** describing the magic circle was written crooked—the exact same `.yml` format used by GitHub Actions and Docker Compose!",
      'YAML obeys three iron laws: **1. Indent strictly with spaces (2 per level)—never Tabs! 2. Always leave a space after every colon (`key: value`)! 3. Align list items `- ` cleanly at the same level!**',
      'Read the ritual scroll first, then summon the **circle validator `check_yaml`** to pinpoint the broken lines. Fix the formatting (you can open the built-in editor with `edit`) and validate again—only a clean bill of health can start the ritual!',
    ],
    clues: [
      'Inspect the crooked ritual configuration scroll',
      'Fix the indentation and spacing errors',
      'Pass the magic circle validator check',
    ],
    outro:
      'The magic circle lit up on the first try! Whenever a CI/CD, Docker Compose, or `.yml` file throws an error, check three things first: stray Tabs, missing spaces after colons, and misaligned indentation—nine out of ten bugs vanish on the spot!',
  },
  'bash-4-3': {
    title: 'Automated Outpost Patrol Scroll',
    story: [
      'Every morning I have to inspect three outpost logs—North Gate, Mistwood, and the Mines—hunting for any `FAIL` entries. Checking them one by one takes forever!',
      'This is your Star Academy graduation exam! Fuse everything you have learned—**variables, `for` loops, `if` checks, and `grep -c` (counting matching lines)**—into one automated patrol scroll, `patrol_check.sh`!',
      'Here is the spec: count how many times `FAIL` appears in each `.log` file. If greater than 0, write `[警報] filename：N 筆異常` (Alert: N anomalies) into `alert_summary.txt`; if 0, write `[正常] filename` (Normal). Pro tip: `grep -c` returns a non-zero exit code when it finds 0 matches, so with `set -e` always tack on `|| true`!',
      'Once the scroll finishes running, read the patrol summary aloud so I can see with my own eyes which outposts are in trouble!',
    ],
    clues: [
      'Craft the automated outpost patrol scroll',
      'Run the patrol to generate the alert summary',
      'Present the finished patrol report to Captain Bran',
    ],
    outro:
      'All three outposts swept in a single second, every anomaly tallied crystal clear! Even if Shellandia builds a hundred watchtowers, one tap of `./patrol_check.sh` has them all covered!',
  },
  'bash-4-4': {
    title: 'Robes on the Road: One-Click Dotfiles Restore',
    story: [
      'One final lesson before graduation, and a favorite secret weapon of veteran engineers: **Dotfiles management**! When you switch to a brand-new rune tablet, why rewrite your carefully tuned `.bashrc` and `.gitconfig` from scratch?',
      'No need! Create a `dotfiles` folder in your home directory, copy both config files inside, and seal them into a **Git Chronicle**: `git init` to open the book, `git add` to place them on the staging altar, and `git commit -m "message"` to seal the snapshot.',
      'Then write a restore scroll `install.sh` and commit it too: use `ln -sf target link` to symlink each config file from `dotfiles` into the destination home directory, defaulting to `$HOME` if no target path is passed.',
      'Today we will simulate receiving a gleaming blank tablet at `/home/new_tablet`: restore your whole setup there in one shot with your scroll, then inspect the new tablet with hidden files and full details to confirm both portals point straight back to `dotfiles`!',
    ],
    clues: [
      'Back up your personal configs in a chronicle',
      'Write the restore scroll and seal it too',
      'Restore your setup onto the new blank tablet',
      'Inspect both portals on the new tablet',
    ],
    outro:
      'Your entire personal workshop teleported onto a brand-new tablet in one second! Congratulations on graduating Star Academy with top honors and earning the title of **Automation Master**—no matter how many machines you move to, one `git clone` and `./install.sh` brings your home right with you!',
  },
};
