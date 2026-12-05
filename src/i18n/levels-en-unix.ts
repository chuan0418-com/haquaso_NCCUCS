import type { LevelEn } from './levels-en-types';

export const UNIX_LEVELS_EN: Record<string, LevelEn> = {
  'unix-1-1': {
    title: 'Lighting the Rune Tablet',
    story: [
      'Hey there, new apprentice! I am **Cursor**, the little flame sprite living in the corner of your tablet. Welcome to the command kingdom of Shellandia!',
      'This dark rune tablet is called a "terminal." There is no mouse to click here—just type a command spell, press Enter, and the kingdom will obey your word.',
      'The prompt `apprentice@shellandia:~$` means you are an apprentice currently standing inside your own cottage `~`. Whenever you forget how a spell works, type `tldr <command>` to open your pocket spell cheat sheet!',
      'Here are four starter spells for you: **Location Spell `pwd`** asks the tablet "where am I?", **Survey Spell `ls`** reveals what is around you, **Step Spell `cd`** walks into another place, and **Read Spell `cat`** opens a scroll to read its contents.',
      'Captain Bran posted the first royal notice in Mistwood Village square. First check where you stand, survey the paths outside your cottage, then step into the village and read the notice aloud!',
    ],
    clues: [
      'Ask the tablet where you stand',
      'Look around your cottage for nearby paths',
      'Step into Mistwood Village square',
      'Read the royal notice in the square',
    ],
    outro: 'Splendid! You just lit up four essential starter spells: `pwd` (Location Spell), `ls` (Survey Spell), `cd` (Step Spell), and `cat` (Read Spell). Whenever you forget how one works, call `tldr ls` for a quick cheat sheet!',
  },
  'unix-1-2': {
    title: 'Secret Door Through Mistwood Forest',
    story: [
      'So you are the new apprentice? Perfect timing! I accidentally dropped my ranger **Moon Seal** deep inside Mistwood Forest—right in the Whispering Hollow at the end of Lantern Path.',
      'The forest is layered one path inside another! You can cast the Step Spell one layer at a time, or chain several layers with `/` to walk straight there in a single stride. `..` means one level up, and `~` means your cottage—pair them with the Step Spell to step back or teleport straight home.',
      'Some hidden treasures start with a tiny dot `.` in their name. An ordinary Survey Spell cannot see them—you must cast the **True Sight Spell `ls -a`** to make them appear!',
      'Once you find the Moon Seal, read the serial number printed on it to be sure, then return to your cottage so you do not get lost in the woods!',
    ],
    clues: [
      'Venture deep into the Whispering Hollow',
      'Reveal hidden treasures inside the hollow',
      'Read the serial on the Moon Seal',
      'Return safely to your apprentice cottage',
    ],
    outro: 'Quick work! Chaining places with `/` takes you straight to your target, and with the True Sight Spell `ls -a`, no hidden file in the kingdom (like `.env` or `.gitignore`) will ever escape your eyes.',
  },
  'unix-1-3': {
    title: 'Building the Apprentice Potion Shed',
    story: [
      'Now that you hold the Moon Seal, Mistwood Village has granted you an empty lot! Let us build your very own apprentice potion shed named `potion_shed`.',
      'To build a new room, cast the **Build Spell `mkdir`**. To conjure blank parchment, cast the **Touch Spell `touch`**. To write text into a file, pair the **Echo Spell `echo`** with the **Write Spell `>`** like this: `echo "content" > filename`.',
      'Once the shed is built, place a blank ledger `ledger.txt` inside, record your first herb entry `"星露草 3 束"` (3 bundles of Star Dew) into the supply list `supply.txt`, and read it back to make sure it was written right.',
    ],
    clues: [
      'Build your potion shed on the empty lot',
      'Place a blank ledger inside the shed',
      'Record the Star Dew herbs in your supply list',
      'Read back the supply list to verify',
    ],
    outro: 'Nicely done! Feels great conjuring rooms and parchment out of thin air, right? Whether creating project folders or config scrolls, `mkdir` (Build Spell), `touch` (Touch Spell), and `echo >` (Write Spell) will always have your back!',
  },
  'unix-1-4': {
    title: 'Tidying the Runaway Warehouse',
    story: [
      'Trouble! A gust of mist-wind just swept through the supply warehouse—the kingdom map nearly blew away, and a lump of moldy rotten wood is blocking the doorway!',
      'This is the perfect chance to practice three tidying spells: **Imprint Spell `cp`** makes a copy, **Move Spell `mv`** relocates or renames, and **Vanish Spell `rm`** makes things disappear. Both `cp` and `mv` follow the pattern "spell source destination."',
      'Keep the original kingdom map where it is and imprint a copy into the backup chest; move the herb draft onto the shelf while renaming it to `herb_list.txt`; and clear away that rotten wood.',
      'One warning: anything banished by `rm` does not go to a recycle bin—always check the filename carefully before casting!',
    ],
    clues: [
      'Imprint a backup copy of the kingdom map',
      'Move and rename the herb draft onto the shelf',
      'Clear away the moldy rotten wood',
    ],
    outro: 'The warehouse is spotless in an instant! You have mastered every basic spell in the starter village: `cp` (Imprint Spell), `mv` (Move/Rename Spell), and `rm` (Vanish Spell). Next up, onward to the Watchtower!',
  },
  'unix-2-1': {
    title: 'Hunting Red Mist Across a Hundred Log Lines',
    story: [
      'Apprentice, just in time! A strange "red mist" crept past the city walls last night, but the Watchtower patrol log runs dozens of lines long—my eyes are going blurry trying to spot them all!',
      'The guards logged the red mist in English as `redmist`, except their uppercase and lowercase spelling is all over the place.',
      'Stop scanning line by line with your bare eyes! Cast the **Trace Spell `grep`** using the pattern `grep keyword filename`—it hunts like a hound and fetches every matching line!',
      'First run a plain Trace Spell to see how many entries slip past; next add `-i` (ignore case) to catch all red mist sightings; finally combine `-i` and `-n` (show line numbers) behind a single `-` so Captain Bran knows which line each sighting is on!',
    ],
    clues: [
      'Run a plain search for the red mist',
      'Uncover all three mist entries ignoring letter case',
      'Display line numbers beside every mist entry',
    ],
    outro: 'All three red mist line numbers, crystal clear! Next time you face tens of thousands of system log lines, `grep -in` saves you from ever needing a magnifying glass!',
  },
  'unix-2-2': {
    title: 'Peeking at the Scroll Head and Tail',
    story: [
      'Every day the Watchtower receives a visitor ledger thick as a brick. King Arwen only wants three facts: the 3 earliest arrivals, the 3 latest arrivals, and the total number of visitors today.',
      'Three nimble spells solve all three in a heartbeat: **Peek-Head Spell `head`** reads the top lines, **Peek-Tail Spell `tail`** reads the bottom lines, and **Tally Spell `wc`** with `-l` counts the total number of lines!',
      'By default, both Peek-Head and Peek-Tail show 10 lines—just add `-n <count>` after the spell to pick how many lines to view.',
    ],
    clues: [
      'Check the first three visitors of the day',
      'Check the last three visitors who entered',
      'Count how many visitors appear in the ledger',
    ],
    outro: 'Look at those final three lines—a mysterious cloaked traveler slipped through right before the gates closed! When chasing fresh system errors, `tail` is a detective’s best friend.',
  },
  'unix-2-3': {
    title: 'Chaining Spells to Catch the Impostor',
    story: [
      'That cloaked traveler impersonated a guard and scanned the gate rune stone multiple times! The gate scan log is packed with names, completely jumbled and full of duplicates.',
      'Help me unravel this in three steps: first sort the roster neatly for me, then list every distinct person who scanned in (each listed once), and finally count how many times each person scanned the gate.',
      'When one spell is not enough, link spells together with a **Spell Chain `|` (pipe)**! The output of the first spell flows straight through a mana conduit into the next.',
      'Pro tip: the **Dedupe Spell `uniq`** only merges *adjacent* duplicate lines, so cast the **Sort Spell `sort`** first to group matching names together before passing them along—and add `-c` to count occurrences at the same time!',
    ],
    clues: [
      'Arrange the gate scan roster in order',
      'List each distinct gate scanner only once',
      'Tally how many times each person scanned',
    ],
    outro: 'Caught red-handed! `shadow_cloak` alone scanned the gate 5 times! With just a handful of characters, `sort | uniq -c` wrings every last secret out of a messy roster.',
  },
  'unix-2-4': {
    title: 'Forging the Detective Field Report',
    story: [
      'Hurry and compile the clues you just uncovered into an official field report named `report.txt` for King Arwen at White Tower Castle!',
      'Start the report with every `ALERT` line from the patrol log, then append one closing line naming `shadow_cloak` as the gate-scan suspect. Read the finished report back to me so we know both parts are intact!',
      'To save a spell’s output straight into a file, use the **Write Spell `>`**; to add onto the end of a file without wiping what is already there, you must use the **Append Spell `>>`**!',
      'Remember carefully: a single arrow `>` wipes the old content and rewrites from scratch, while a double arrow `>>` politely lines up at the bottom.',
    ],
    clues: [
      'Write every alert entry into a fresh report',
      'Append the suspect conclusion without erasing alerts',
      'Read the finished report to verify both parts',
    ],
    outro: 'A watertight field report! You have officially earned the title of Kingdom "Text Detective." Next, step beyond Mistwood Village and learn the true map of Shellandia!',
  },
  'unix-3-1': {
    title: 'Root Sanctum, Codex Hall & Spell Library',
    story: [
      'Welcome to `/`, the root of the World Tree—the **Root Sanctum**! Every single place across Shellandia branches downward from this one slash `/`. Look around first and see which realms grow beneath the Sanctum.',
      'In real Linux systems, every top-level directory has a fixed role: `/etc` holds kingdom laws and system configs, `/bin` holds core spell tools, and `/home` is where everyone lives. Any path starting with `/` is an "absolute path"—it works no matter where you stand!',
      'Next, inspect the two scrolls inside Codex Hall `/etc`—the daily kingdom message and the core kingdom config—then peek inside the `/bin` Spell Library to see which starter spells are shelved there.',
    ],
    clues: [
      'Survey the whole realm beneath the Root Sanctum',
      'Read the daily kingdom message in the Codex',
      'Read the core kingdom configuration parchment',
      'Browse the basic spells in the Spell Library',
    ],
    outro: 'Makes sense now, right? On any Linux server you ever visit, head to `/etc` when hunting for config files, and look in `/bin` for core utilities!',
  },
  'unix-3-2': {
    title: 'Into the Watchtower Log Vault: /var/log',
    story: [
      'Every ever-changing chronicle in the kingdom is stored in `/var/log`—the **Watchtower Log Vault**!',
      '`var` stands for variable data that constantly grows and shifts. Whenever a gate opens, a golem throws an error, or a stranger knocks, the system automatically writes it to a `.log` scroll inside `/var/log`.',
      'The south gate barrier just flickered! Step into the Log Vault, list the logs inside, check the last 5 lines of the gate log for the latest commotion, and pull out every line marked `ERROR`!',
    ],
    clues: [
      'Enter the Watchtower Log Vault and inspect it',
      'Check the latest events in the gate log',
      'Pinpoint the error entry in the gate log',
    ],
    outro: 'Found the culprit—Golem #4 overloaded the south gate! Remember: whenever a Linux service acts up, `/var/log` is always your first stop.',
  },
  'unix-3-3': {
    title: 'Rescuing Blueprints from Morning Dew Camp /tmp',
    story: [
      'Oi, apprentice! Did you leave your freshly drawn mine blueprint lying in **Morning Dew Camp `/tmp`**?',
      'Uh-oh! `/tmp` (temporary) is a temporary clearing—the moment dawn breaks and the kingdom reboots, the morning breeze sweeps everything in `/tmp` clean away!',
      'Daybreak is almost here! Check what is still sitting in the camp, move the blueprint safely back into the satchel in your home directory, and clear out that dew-soaked scrap note.',
      'Once you move it, peek inside your satchel to make sure the blueprint made it home safe and sound!',
    ],
    clues: [
      'Check what remains in the Morning Dew Camp',
      'Rescue the mine blueprint into your satchel',
      'Clear away the soggy scrap from camp',
      'Inspect your satchel to confirm the blueprint arrived',
    ],
    outro: 'Phew, that was a close call! Remember: only disposable files belong in `/tmp`—keep all your precious work safely inside your home directory under `/home`!',
  },
  'unix-4-1': {
    title: 'Breaking the Permission Denied Seal',
    story: [
      'Why won’t this sealed map open?! The moment I cast Read Spell on it, the tablet flashes red with `Permission denied`!',
      'Cast the **Inspect Spell `ls -l`** to read that cryptic rune string on the left: `r` for read, `w` for write, `x` for execute! The three triads govern the **owner (u)**, the **guild group (g)**, and **others (o)**.',
      'See it? All three permission triads on the map are locked shut, and the gate orb next to it (a `.sh` scroll) is missing execute permission `x`. Use the **Unseal Spell `chmod`** with `+` to add permissions or `-` to remove them, followed by the filename!',
      'First unseal read access on the map and read the secret passage clue aloud; then grant execute permission to the gate orb—the outer vault door depends on it!',
    ],
    clues: [
      'Inspect the permission seals on the vault scrolls',
      'Unseal the map and read the hidden clue',
      'Grant execution power to the gate orb',
    ],
    outro: 'Sealed no more! Whenever `Permission denied` blocks your way, cast `ls -l` to spot whether `r`, `w`, or `x` is missing, then unseal it cleanly with `chmod`!',
  },
  'unix-4-2': {
    title: 'Borrowing King Arwen’s Royal Seal: sudo & su',
    story: [
      'Apprentice, my royal edict is locked inside the Royal Vault `/root`. Only the supreme steward **`root`** may touch it—an ordinary apprentice barging in will be turned away at the gate.',
      'First verify your current identity with the **True Name Spell `whoami`** and **Seal Check Spell `id`**. To run a single spell with royal authority, prepend the **Royal Seal Spell `sudo`** to the very front of the command!',
      'After reading the edict, try the **Mask Spell `su`**: follow it with another member’s name to step into their shoes. Step into the watch guard role `guard`, confirm your identity changed, then cast `exit` to return safely to apprentice—never wander around wearing someone else’s identity for long!',
    ],
    clues: [
      'Verify your current apprentice identity and groups',
      'Borrow the Royal Seal to read the edict',
      'Assume the guard disguise then safely return',
    ],
    outro: 'With great power comes great responsibility! Live by the Linux golden rule: walk as a regular user by default, borrow the Royal Seal with `sudo` only when system changes demand it, and hand it right back!',
  },
  'unix-4-3': {
    title: 'Handing Over Keys & Sealing the Pouch: chown & .env',
    story: [
      'Two urgent tasks! First, the Watchtower key is still registered to `root`—please transfer its ownership back to yourself (`apprentice`).',
      'That calls for the **Transfer Spell `chown`**, written as `chown new_owner filename`. Changing ownership is royal-level business, so remember to borrow the Royal Seal first!',
      'Second, there is a confidential secret pouch `.env` here that anyone can currently peek into. Lock it down so only the owner can read and write while everyone else gets nothing, then inscribe the kingdom runtime environment `KINGDOM_ENV` recorded inside it using `export`, and echo it back to verify it took effect!',
      'Numeric permission chant: read is `4`, write is `2`, execute is `1`—add them up for each triad in order (owner, group, others). Prefix a variable name with `$` to summon its value, and pair it with Echo Spell to speak it aloud!',
    ],
    clues: [
      'Transfer the watchtower key back to yourself',
      'Lock the secret pouch for owner access only',
      'Inscribe the runtime aura and verify its value',
    ],
    outro: 'Flawless! File ownership, private `600` permissions, and `export` environment variables all in one sweep—this exact trio shows up constantly when deploying real servers!',
  },
  'unix-4-4': {
    title: 'Tailoring Your Robe Lining: .bashrc, PATH & alias',
    story: [
      'Annoying how all your custom shortcuts vanish every time you reopen the rune tablet, isn’t it? That is why seasoned mages stitch their personal habits into **`~/.bashrc`** (their robe lining), a hidden file in their home directory!',
      'The **Spell Path `PATH`** is the colon-separated (`:`) list of folders your tablet searches when looking up commands. To add a folder at the front, write `export PATH="<new_dir>:$PATH"`.',
      'A **Spell Shortcut `alias`** gives a long-winded spell a snappy nickname using the pattern `alias <name>=\'<original_command>\'`.',
      'Your custom artifact rests inside the tools folder in your home directory. Append two lines to the bottom of your robe lining: add that tools folder (written starting with `$HOME`) to your Spell Path, and nickname `ls -la` as `ll`. You can append with `>>` or open the built-in editor with `edit`.',
      'Once saved, reload your robe lining with `source` so the new settings kick in immediately, then invoke `ll` and your artifact’s name directly—both must work!',
    ],
    clues: [
      'Stitch the spell path and shortcut into your lining',
      'Reload your robe lining to activate new settings',
      'Test both your new shortcut and custom artifact',
    ],
    outro: 'One `greet` fires your custom artifact, one `ll` unfolds every hidden file and permission—this rune tablet is now truly tailored to your hand!',
  },
  'unix-5-1': {
    title: 'Spirit Sight for Runaway Golems: ps & top',
    story: [
      'Alarm! The golems in the foundry are billowing smoke—kingdom mana load just spiked to 99%, and the tablet is starting to lag!',
      'Every running program is called a "Process," and each one bears a unique number called a **`PID`**!',
      'Cast **Spirit Sight `ps`** (with `aux` to reveal everyone’s golems too), then open **Overview Sight `top`** to see which one is devouring all the mana (CPU).',
      'Once you spot the runaway golem pushing past 90% CPU, write its PID number into the alert slip `target_pid.txt` so I can dispatch a crew!',
    ],
    clues: [
      'List every active golem in the foundry',
      'Check the mana drain rankings to spot the culprit',
      'Record the runaway golem number on the report',
    ],
    outro: 'Locked onto runaway golem #418! Now that we have the target’s PID, next round we bring out the Halt Seal!',
  },
  'unix-5-2': {
    title: 'Halt Seal & Force Seal: kill & kill -9',
    story: [
      'Two rogue golems are loose in the foundry at once: the mildly malfunctioning `runaway_golem`, and the completely frozen `stubborn_golem` that ignores every order! Their PIDs are listed on the alert slip, or you can check with Spirit Sight.',
      'First, politely cast the **Halt Seal `kill`** followed by the PID—this sends `SIGTERM`, asking the golem to wrap up its data and power down cleanly.',
      'Only when a golem is so frozen it will not listen do you add `-9` to unleash the ultimate **Force Seal** (`SIGKILL`), yanking its mana core right out!',
      'After both golems stop, run Spirit Sight once more to confirm the foundry is truly at peace!',
    ],
    clues: [
      'Gently halt the mildly malfunctioning runaway golem',
      'Forcefully seal the frozen stubborn golem',
      'Recheck the foundry roster to confirm peace',
    ],
    outro: 'Mana load plunged straight back to 3%! Remember the rule—courtesy before force: always try `kill` first so a program can exit gracefully, and save `kill -9` for truly stuck processes!',
  },
  'unix-5-3': {
    title: 'Shadow Clone Casting: Background & & jobs',
    story: [
      'Sometimes a spell takes dozens of seconds to finish—like `mist_scan`, which sweeps all of Mistwood Forest. If you just sit there waiting, you cannot get anything else done!',
      'Simply tack **`&`** (**Shadow Clone**) onto the end of a command, and the tablet dispatches a clone to run quietly in the background while handing your prompt right back!',
      'Send the mist scan into the background with a shadow clone, then check your **Clone Roster `jobs`** to peek at what your clones are doing.',
      'While the clone stays busy behind the scenes, jot down a patrol memo `memo.txt` in the foreground—any quick status line like "Background scan in progress" will do.',
    ],
    clues: [
      'Send a shadow clone to scan the mist',
      'Inspect your clone roster for background tasks',
      'Jot down a patrol memo in the foreground',
    ],
    outro: 'Scanning the forest with a clone while writing memos in front—twice the speed! That is the beauty of multitasking!',
  },
  'unix-6-1': {
    title: 'Workshop Summon: Installing Artifacts with apt',
    story: [
      'Apprentice, fixing the rune steles inside Echo Mine takes more than built-in spells—you are still missing a leyline scanner called `rune-radar`!',
      'In Ubuntu and Debian realms of Linux, you never have to hunt across random websites for tools. Just call the official **Workshop Summon `apt`**: `update` refreshes the workshop catalog, and `install <package>` summons the artifact right to your bench.',
      'Summoning from the workshop takes royal authority, so borrow the Royal Seal! Refresh the catalog first, summon the scanner, then invoke the artifact by name to test if it works!',
    ],
    clues: [
      'Refresh the official kingdom workshop catalog',
      'Summon the leyline radar into your toolkit',
      'Test the newly summoned artifact right away',
    ],
    outro: 'Smooth as silk! Two lines of spells and a brand-new tool is ready—whether installing Python, Git, Node, or anything else on real Linux, package management follows this exact rhythm!',
  },
  'unix-6-2': {
    title: 'Satchel Packing Art: tar & gzip',
    story: [
      'The Echo Mine supply crew urgently needs the three scrolls in the supply crate, but carrying loose sheets risks losing them. Cast the **Pack Spell `tar`** to compress the entire crate folder into a single `.tar.gz` magic capsule—name it whatever you like!',
      'Easy `tar` flag chant: `-c` create archive, `-x` extract archive, `-z` compress with gzip, `-f` specify filename. Packing is `tar -czf <capsule> <dir>`, and unpacking is `tar -xzf <capsule>`!',
      'Once packed, move the capsule into the shipping bay, unpack it to verify, and inspect the unpacked crate to confirm none of the three supply scrolls went missing!',
    ],
    clues: [
      'Pack and compress the supply crate into a capsule',
      'Deliver and unpack the capsule in the shipping bay',
      'Verify all three unpacked supply scrolls are intact',
    ],
    outro: 'Compact and tidy! Across the Linux world, `.tar.gz` is the go-to capsule format for backing up sites and shipping piles of files!',
  },
  'unix-6-3': {
    title: 'Opening a Portal in Echo Mine: ln -s',
    story: [
      'Every time I check the configuration scroll deep inside Echo Mine, I have to type an endless path—my fingers are cramping up! I wrote the full address on the workshop signboard.',
      'Do not duplicate the file (copies drift out of sync!). Instead, cast the **Portal Spell `ln -s`** (Symbolic Link) using the pattern `ln -s <target_full_path> <portal_name>`.',
      'Open a portal named `quick_ore.txt` right at the workshop gate pointing to the deep original, inspect that portal with the Inspect Spell (look for the leading `l` and the `->` arrow), then read the mine settings straight through it!',
    ],
    clues: [
      'Open a portal linking the workshop to the mine',
      'Inspect the portal details to see its destination',
      'Read the deep mine configuration through the portal',
    ],
    outro: 'Whoosh—straight down three hundred meters in one step! Symbolic links are also a favorite trick for managing dotfiles and switching tool versions!',
  },
  'unix-6-4': {
    title: 'Kingdom Checkup & Grand Codex: df, du, uname, history, man',
    story: [
      'Apprentice, the royal storerooms seem nearly full! Run a full health check for me: find out how much space remains across the realm, which room in this workshop weighs the most, and what kernel version powers the kingdom.',
      'Three everyday lifesavers: **Vault Gauge `df`** (add `-h` for readable MB/GB), **Weight Scale `du`** (add `-sh` to total each room, paired with `*` to weigh everything at once), and **Kingdom Plaque `uname`** (add `-a` for full details)!',
      'Two final habits: replay your past spells with **Memory Replay `history`**, and open the **Grand Codex `man`** on a spell you use often (or call `tldr` for a three-second example sheet)—once you can look spells up yourself, you will never feel lost even when Cursor is not around!',
    ],
    clues: [
      'Measure remaining storage space across the kingdom',
      'Weigh every chamber to spot the heaviest one',
      'Inspect the kingdom core system plaque',
      'Replay your spell memory and consult the Codex',
    ],
    outro: 'Aha—`logs_archive` was hogging all the space! Knowing how to consult `man`, `tldr`, and `history` makes you truly self-reliant. Ready for the final Archmage Trials?',
  },
  'unix-6-5': {
    title: 'First Carving at the Rune Table: vim Modes & Save-Quit',
    story: [
      'Apprentice, reading and moving scrolls is not enough—on windowless servers, artificers edit files on the **Rune Carving Table `vim`**! This workshop seal stele `seal.txt` is still missing the line `第二句：迷霧退散` (Line 2: Begone, Mist).',
      'Beginners always joke about "getting trapped inside Vim," yet it only takes three modes! A file opens in **NORMAL mode**, where keys are commands, not typing. Press `i` (or `o` for a new line) to enter **INSERT mode** and type, press `Esc` to return to Normal mode, then type `:wq` and press Enter to save and quit!',
      'Open the stele with `vim seal.txt`, carve in the missing seal line, save and quit, then verify the finished inscription with `cat`!',
    ],
    clues: [
      'Carve the missing seal verse and save cleanly',
      'Read back the stele to verify your carving',
    ],
    outro: 'Bravo! You broke the classic "trapped in Vim" curse—remember the chant: **`i` to type, `Esc` to return, `:wq` to save and quit**, and you can edit configs calmly on any remote Linux server!',
  },
  'unix-6-6': {
    title: 'Clean Retreat & Line Deletion: dd, u & :q!',
    story: [
      'Every carver slips now and then! If you accidentally nudge a sacred scroll like `royal_oath.txt`, do not panic—press `Esc` to return to Normal mode and type **`:q!`** to discard every change and retreat without a trace!',
      'If you made edits and only type `:q`, Vim flashes `E37` to warn you about unsaved changes! Also, in Normal mode, move around with `h`/`j`/`k`/`l` (or arrow keys), tap **`dd`** twice to delete an entire line, and hit **`u`** right away to undo a slip!',
      'Two artificer drills: first open `royal_oath.txt` and retreat unsaved with `:q!` (leaving it untouched); second open `draft_spell.txt`, delete the stray noise line (`雜訊`) with `dd`, and save with `:wq`!',
    ],
    clues: [
      'Retreat from the royal oath without saving changes',
      'Delete the stray noise line and save the draft',
    ],
    outro: 'Steady as bedrock! With `:q!` you never have to fear breaking a vital config file, and pairing `dd` with `u` undo makes cleaning drafts faster than dragging a mouse!',
  },
  'unix-6-7': {
    title: 'Long Scroll Search & Patching: /search, o & yy/p',
    story: [
      'Final carving lesson! Deep inside the long beacon scroll `beacon.conf` hides a faulty setting `BEACON_POWER=broken`—scrolling line by line is way too slow!',
      'In Normal mode, type **`/<keyword>`** and press Enter to jump straight to a match (press `n` for the next one)! Press **`o`** to open a new line below directly in Insert mode, **`yy`** to yank (copy) a whole line, and **`p`** to paste it right underneath!',
      'Open `vim beacon.conf`, search for `BEACON_POWER=broken` and repair it to `BEACON_POWER=active`, add a new line `SHIELD_STATUS=enabled`, save and quit, and your carving apprenticeship is complete!',
    ],
    clues: [
      'Locate and repair the broken beacon power line',
      'Add the shield status line and save cleanly',
    ],
    outro: 'Masterful finish! From typing and `:q!` retreats to `dd`/`u` edits and `/search`, `o`, `yy`/`p` patching on long configs, you now wield the core Vim skills real engineers rely on daily. Ready for Chapter 7’s Archmage Trials?',
  },
  'unix-7-1': {
    title: 'Far-Sight Search & Chain Delivery: find & xargs',
    story: [
      'After the cave-in at Echo Mine, three priceless star-crystal scrolls (all ending in `.rune`) tumbled down tangled side shafts! Each one holds a fragment of the activation password.',
      'Stepping down shaft by shaft with `cd` would take until next year! Cast **Far-Sight Search `find`** using `find <start> -name "<pattern>"`—`*` matches any text (keep it wrapped in quotes!), and `.` means "start right here."',
      'Once you have the list, chain it into **Chain Delivery `xargs`**, which feeds every filename on the list into the next spell—like Read Spell to read them all in one breath (`find`’s own `-exec` works too!).',
      'Gather all three password fragments and save them into `all_keys.txt` at the mine entrance so I can assemble the full activation code!',
    ],
    clues: [
      'Locate all scattered rune scrolls across the shafts',
      'Read all three password fragments in one batch',
      'Gather all three fragments into a single scroll',
    ],
    outro: 'All three fragments united: `STAR-FORGE-2026`! Pairing `find` with `xargs` is the ultimate superpower when wrangling thousands of files!',
  },
  'unix-7-2': {
    title: 'Stream Rewrite & Star-Pattern Matching: sed & Regex',
    story: [
      'The ancient rune tablet mistakenly carved `shadow` as `shade` and mixed in junk lines too! We need **Star-Pattern Matching (Regex)** to pick out only genuine spells starting with `SPELL-` followed by three digits!',
      'Instead of fixing dozens of spots by hand, hand it to **Stream Rewrite `sed`**! `sed \'s/old/new/g\'` swaps every occurrence of the old text with the new in a flash.',
      'In regular expressions, `^` anchors the start of a line and `[0-9]{3}` matches exactly three digits. Pair them with `grep -E` to filter by star-pattern, then pipe the result into `sed` to fix every `shade` into `shadow`!',
      'First verify your pattern matches only the 3 genuine spells, preview the rewrite, then save the filtered and corrected spells into a clean tablet named `clean_spells.txt`.',
    ],
    clues: [
      'Filter out only the three genuine spell lines',
      'Rewrite every shade typo into shadow',
      'Save the cleaned spells to a new tablet',
    ],
    outro: 'Noise stripped and typos fixed across the entire scroll in one second! Next time you spot cryptic `^...$` patterns or `sed \'s/.../.../g\'`, you can read them with a confident smile!',
  },
  'unix-7-3': {
    title: 'Column Alchemy: Tallying the Ore Ledger with awk',
    story: [
      'The mine output ledger is arranged in neat columns: column 1 is the ore name, column 2 is the shaft, and column 3 is the weight in kilograms.',
      'I need three things: a list showing only ore name and weight, the heavy ores weighing at least 100 kg, and the grand total weight of all ore—save that total into `total_ore.txt` so I can file the accounts!',
      'When text looks like a spreadsheet, summon **Column Alchemy `awk`**! `$1` is column 1, `$2` is column 2, and rules go inside single quotes—for example, `awk \'{print $2}\' <file>` prints column 2.',
      'You can place a condition before the braces too, like `$2 == "shaft_a"` to process only Shaft A; to add values as you go, write `{sum += $<col>}` and follow with `END {print sum}` to emit the grand total at the end!',
    ],
    clues: [
      'Display only ore names and their weights',
      'Filter for heavy ores weighing at least a hundred',
      'Tally the total ore weight and save it',
    ],
    outro: 'Five hundred kilograms flat, calculated in a blink! Without ever opening a spreadsheet app, one line of `awk` slices columns, filters rows, and sums totals effortlessly!',
  },
  'unix-7-4': {
    title: 'Carrier Pigeon & Crystal Parser: curl + jq',
    story: [
      'Reports from distant outposts will not walk to your desk on their own—cast **Carrier Pigeon `curl`** (add `-s` to silence progress noise) to fetch the latest **JSON** report from the kingdom’s offline beacon tower at `http://beacon.shellandia/api/status`!',
      'Never hack at JSON with raw `grep`—pipe it straight to the fourth titan of the text quartet, **Crystal Parser `jq`**! Start with `jq \'.\'` to pretty-print the JSON and inspect its structure.',
      'Handy `jq` tricks: `.<field>` grabs a field, `.<array>[]` unpacks each item in an array, `select(.<field> == "<value>")` keeps only matching items—chain them with `|`, and add `-r` to strip quotes from raw strings.',
      'Extract the names of every beacon whose status is `warning`, one per line with no quotes, and save them into the repair list `alert_beacons.txt`!',
    ],
    clues: [
      'Fetch the latest status from the beacon tower',
      'Format the raw crystal report for clear reading',
      'Save warning beacon names cleanly without quotes',
    ],
    outro: '`curl` pulls live data straight into the four text titans—`grep`, `sed`, `awk`, and `jq`—the classic combo modern engineers use to test APIs and debug systems! Two warning beacons locked in; next we cross the Starbridge to repair them!',
  },
  'unix-7-5': {
    title: 'Starbridge Link: SSH Twin Keys & Cross-Realm Courier',
    story: [
      'Your final trial! `jq` just revealed that the distant **Astral Observatory** is running low on mana. You must cross an encrypted Starbridge to deliver the repair scroll from your cottage into `/srv/beacon/` on the observatory. Its address is `10.0.7.42`, and your account name there is `apprentice`.',
      'First cast **Twin-Key Forge `ssh-keygen`** with `-t ed25519` for the modern forging method to craft a key pair: a public key (`.pub`, safe to place on remote castles or paste into GitHub) and a private key (never shared!). Once forged, read your public key to see what it looks like!',
      'Next register the observatory in your **Starbridge Roster `~/.ssh/config`** under the alias `star`—one directive per line: `Host <alias>`, `HostName <address>`, `User <account>`, and `IdentityFile <key_path>`. Opening it with `edit` in the built-in editor makes this a breeze.',
      'With the roster ready, send the scroll over with **Starbridge Courier `scp`** (or incremental sync `rsync`) using `scp <file> <alias>:<remote_path>`, then connect via **Starbridge Link `ssh`** to verify with your own eyes that the scroll arrived safely!',
    ],
    clues: [
      'Forge your twin starbridge keys and inspect the public one',
      'Register the astral observatory in your starbridge roster',
      'Send the repair patch across to the observatory',
      'Connect to the observatory to verify delivery',
    ],
    outro: 'The observatory’s beacon blazes bright once more! You have traversed every corner of Shellandia, conquered the four text titans, and mastered encrypted Starbridges to remote castles—I hereby crown you a "**UNIX Grandmaster**"!',
  },
};
