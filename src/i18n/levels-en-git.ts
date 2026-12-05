/** English translations for all 16 Git route levels (White Tower Castle: Book of Time). */
import type { LevelEn } from './levels-en-types';

export const GIT_LEVELS_EN: Record<string, LevelEn> = {
  'git-1-1': {
    title: 'Sealing the First Moment',
    story: [
      'Welcome to White Tower Castle! I am Chief Chronicler Baldo. Look at the old drafts scattered across this desk — first version, final version, truly final version... one slip of the quill and the original is lost forever!',
      'That is why the White Tower needs the **Book of Time (Git)**! Cast the **Opening Spell `git init`** at the Chronicle Desk to awaken a living chronicle; anytime you want to see which scrolls are not tracked yet, cast the **Status Check `git status`**.',
      'Sealing a page of history takes two steps: first use **Pedestal Placement `git add <scroll>`** to place the scroll you want to keep onto the Sealing Pedestal, then cast **Time Seal `git commit -m "message"`** to stamp the wax seal with a clear note.',
      'Let us begin! Open the Book of Time at this Chronicle Desk, check its status, place the royal edict onto the Sealing Pedestal, and seal your very first page of history!',
    ],
    clues: [
      'Open a new Book of Time at the Chronicle Desk',
      'Check which scrolls on the desk are still untracked',
      'Place the royal edict scroll onto the Sealing Pedestal',
      'Stamp your very first wax Time Seal into history',
    ],
    outro:
      'Look at the timeline graph on the right! The very first star has lit up — that is your first `commit` (Time Seal). Never again will you need a pile of `final_v2_final` drafts!',
  },
  'git-1-2': {
    title: 'Amending the Edict and Comparing Changes',
    story: [
      'Baldo, apprentice — append a new article to the end of the royal edict for me: `第二條：每日黎明清掃晨露營地。` ("Article Two: Sweep Dawn Dew Camp every morning at sunrise.") — and do not overwrite the first article!',
      'To append to the end of an existing scroll, remember to use the double-arrow append redirect `>>`. Before sealing it, cast **Compare Changes `git diff`** to inspect the red-and-green lines and make sure there are no typos!',
      'Once everything looks right, place it on the Sealing Pedestal, stamp your second wax seal, and cast **Read Chronicle `git log --oneline`** to admire the two crisp pages of history you have inscribed!',
    ],
    clues: [
      'Append the new dawn sweeping article to the royal edict',
      'Inspect the newly added wording before sealing it',
      'Seal the updated royal edict into the chronicle',
      'Browse the compact chronicle of your sealed pages',
    ],
    outro:
      'That is the classic everyday rhythm: **edit → inspect with `git diff` → stage with `git add` → seal with `git commit`**! And look — a second luminous node has sprouted on the timeline graph.',
  },
  'git-1-3': {
    title: 'Choosing Which Scrolls to Seal',
    story: [
      'Apprentice, two fresh scrolls just appeared on the Chronicle Desk: one is the finalized Starlight Festival plan, and the other is my casual afternoon-tea snack doodle — I still cannot decide between honey waffles and apple pie.',
      'Many newcomers to the Book of Time wonder: why do we have to place scrolls on the Sealing Pedestal first instead of sealing everything in one sweep?',
      'Because the **Sealing Pedestal (staging area)** lets you pick with precision! Check the desk status to spot both untracked scrolls, place only the finalized Starlight Festival plan onto the pedestal to seal it, leave the tea doodle untouched on the desk, and check status once more afterward to confirm it is still resting safely there!',
    ],
    clues: [
      'Inspect the two untracked scrolls sitting on the desk',
      'Place only the festival plan onto the Sealing Pedestal',
      'Seal the finalized plan while leaving the snack doodle behind',
      'Confirm the snack doodle still rests safely on the desk',
    ],
    outro:
      'That is the elegance of the staging area! Sealing one cohesive change at a time keeps the chronicle clean and readable — your future self will thank you when tracking down clues or revisiting history!',
  },
  'git-1-4': {
    title: 'Royal Secrets Must Never Enter the Chronicle',
    story: [
      'Almost forgot to warn you! I tucked the royal vault passkey inside a hidden pouch on the Chronicle Desk — that must **never** be sealed into the Book of Time, or the whole continent will see it the moment the chronicle is published!',
      'First use True Sight with the show-hidden flag to uncover that dot-prefixed secret pouch! Then write a **Concealment List `.gitignore`** containing the pouch name, and the Book of Time will automatically look right past it!',
      'After writing the Concealment List, check the desk status to verify the secret pouch has vanished from the untracked list, then safely seal both the Concealment List and today’s guild proclamation!',
    ],
    clues: [
      'Uncover the hidden royal passkey pouch on the desk',
      'Write a Concealment List to hide the secret pouch',
      'Verify the secret pouch is no longer being tracked',
      'Safely seal the Concealment List and today’s proclamation',
    ],
    outro:
      '`.gitignore` is the essential Concealment List for every public chronicle: passkeys, passwords, and `node_modules` all belong inside it. Remember: once a secret is sealed into history, deleting the file later will not erase it — Chapter 3 will teach you how to rescue it!',
  },
  'git-2-1': {
    title: 'Opening a Parallel Timeline',
    story: [
      'The Star-Rune Academy wants to test a new "energy-saving dim glow after midnight" lantern policy in the royal edict, but we do not know yet if the mist will thicken — we must never edit the official `main` timeline directly!',
      'Time for the Book of Time’s greatest magic: **Parallel Timelines (Branches)**! Cast **`git branch`** to view all existing timelines, and cast **Timeline Split `git switch -c <branch>`** to spin off a brand-new timeline in an instant!',
      'First check the existing timelines, then open a Parallel Timeline named `feat-lantern`. On that branch, update the rampart lantern rule to include `午夜後改為節能微光` ("switch to energy-saving dim glow after midnight") and seal it. Finally, switch back to `main` and read the same scroll to witness firsthand that the main timeline remains untouched!',
    ],
    clues: [
      'Check which timelines currently exist in the Book of Time',
      'Open a new Parallel Timeline for the lantern experiment',
      'Update and seal the rampart lantern rule on the side timeline',
      'Return to the primary timeline and confirm the rule stays unchanged',
    ],
    outro:
      'Your experiment lives safely on `feat-lantern`, yet switching back to `main` restores everything in a blink — whenever you build a new feature or test an idea, always open a branch first!',
  },
  'git-2-2': {
    title: 'Merging Timelines',
    story: [
      'Reporting in, Chronicler! The guards tested the energy-saving lantern policy from `feat-lantern` last night — the mist stayed clear and we saved half our star-oil! King Arwen has approved merging it officially into `main`!',
      'To pull another timeline’s achievements into the line you are standing on, cast **Timeline Fusion `git merge <source-branch>`**! Remember the rule: **stand on the receiving timeline first, then speak the fusion incantation**.',
      'Confirm you are standing on `main`, fuse the lantern branch into it, and read the lantern rule to verify the update. Finally, cast **`git branch -d <branch>`** to tidy away the retired branch and keep the Chronicle Desk spotless!',
    ],
    clues: [
      'Confirm you are standing on the primary timeline',
      'Fuse the lantern experiment timeline into the primary line',
      'Read the rampart lantern rule to confirm the new policy',
      'Dismiss the retired side timeline to keep things tidy',
    ],
    outro:
      'Watch how smoothly the `main` pointer glided forward on the graph — that is called a Fast-Forward merge. But what if two timelines edit the exact same line? You will face that in the very next trial!',
  },
  'git-2-3': {
    title: 'Resolving a Timeline Conflict by Hand',
    story: [
      'Trouble! Both `main` and `feat-festival` **edited the exact same line of the Starlight Festival banner scroll** — one says opening at 19:00, and the other says 20:00 with fireworks!',
      'Casting merge here triggers a **`CONFLICT` (Timeline Conflict)**! Do not panic — a conflict does not mean anything is broken. The Book of Time is simply asking you politely to step in as judge and decide which wording stays!',
      'Try merging `feat-festival` into `main`, then read the banner scroll to inspect the three conflict markers. King Arwen has ruled on a compromise: `星光祭 19:30 開場（附煙火）` ("Starlight Festival opens at 19:30, with fireworks") — clear away all markers, write in that final decree, stage it, and seal the merge!',
    ],
    clues: [
      'Attempt to fuse the festival timeline and trigger the conflict',
      'Open the festival banner scroll to inspect the conflict markers',
      'Write the royal compromise and seal the unified chronicle',
    ],
    outro:
      'Steady hands! You just defused the dreaded Merge Conflict with ease — remember, a conflict only asks you to arbitrate: clear the marker lines, `add`, and `commit`, and the timelines fall back into harmony!',
  },
  'git-2-4': {
    title: 'Tucking Half-Finished Work into the Time Satchel',
    story: [
      'Urgent dispatch! You are halfway through sketching the new mine map on `feat-new-map` and not ready to seal it yet, but the city-gate notice on `main` misprinted closing time as 22:00 — we must switch back immediately and fix it to `06:00 - 23:00`!',
      'Switching timelines with unfinished work on the desk is asking for a collision! Cast **Time Satchel `git stash`** to tuck your half-finished draft safely away, leaving your workspace sparkling clean!',
      'Once it is stashed, switch back to `main`, fix and seal the gate notice, then hop back to your development timeline and cast **Unpack Satchel `git stash pop`** to bring your unfinished map right back onto the desk!',
    ],
    clues: [
      'Tuck your unfinished mine map draft into the Time Satchel',
      'Return to the primary line to fix and seal the gate notice',
      'Go back to the map timeline to recover your draft',
      'Unpack the Time Satchel to retrieve your original sketch',
    ],
    outro:
      'Stash the draft → put out the fire → unpack and pick up right where you left off! You have mastered Parallel Timelines and earned the title of White Tower **Branch Master**!',
  },
  'git-3-1': {
    title: 'Wiping Drafts and Clearing the Pedestal',
    story: [
      'Oh dear, the White Tower’s patrol cat just trotted right across the keyboard! The royal edict on the desk is garbled with gibberish, and you also accidentally placed a broken test note onto the Sealing Pedestal — thank goodness we have not stamped the wax seal yet!',
      'Unsealed mistakes are super easy to undo! Cast **Wipe Draft `git restore <scroll>`** to restore a mangled working scroll back to its last sealed state in an instant; to pull a misplaced scroll off the Sealing Pedestal without deleting the file itself, add `--staged`!',
      'First check status to see which scroll is mangled on the desk and which is sitting on the pedestal; restore the royal edict, unstage the stray test note, and finally read the edict to confirm every paw print is gone!',
    ],
    clues: [
      'Inspect the mess across the desk and Sealing Pedestal',
      'Rescue the paw-mangled royal edict back to its clean state',
      'Lift the misplaced test note off the Sealing Pedestal',
      'Read the rescued royal edict to verify it is spotless',
    ],
    outro:
      'Phew — every single paw print wiped clean in a heartbeat! Remember: `git restore` rescues mistakes that have not been sealed yet. Next, we will learn how to rewind history that has already been sealed!',
  },
  'git-3-2': {
    title: 'Gentle Time Rewind: reset --soft',
    story: [
      'This time you just stamped a fresh wax seal — thankfully before sharing it with the guild — only to realize the seal note was garbled nonsense and the herbal compendium is missing `月光露` ("Moonlight Dew")!',
      'For local mistakes that have not been shared yet, cast **Pointer Rewind `git reset`** back one step to `HEAD~1`! Choose the gentle **`--soft`** mode — it rolls the timeline pointer back one notch while keeping all your changes right on the Sealing Pedestal so you can finish them.',
      'By contrast, **`--hard`** is a destructive wipe that erases your desk changes too, so never mix them up! First inspect the compact chronicle to spot that sloppy entry, gently rewind one step, append `月光露` to the herbal compendium, reseal it with a proper message, and check the chronicle again to admire your clean record!',
    ],
    clues: [
      'Inspect the compact chronicle to spot the messy entry',
      'Gently rewind one step while keeping your changes intact',
      'Include the missing herb and reseal with a proper note',
      'Browse the chronicle again to confirm it looks clean',
    ],
    outro:
      'Gentle rewind complete! Live by this iron rule: `git reset` is only for **local history not yet pushed to teammates**; once history is shared on a public timeline, reach for `git revert` in the next trial!',
  },
  'git-3-3': {
    title: 'Safe Reversal for Allies: git revert',
    story: [
      'Disaster! In the public chronicle already distributed across the whole kingdom yesterday, the very latest page decrees "City Gate Tax raised to 999%" — furious citizens are already protesting beneath the White Tower!',
      'Once history is shared with teammates, you must never use `reset` to silently rewrite the past, or everyone’s timelines will collide and shatter! Instead, cast **Reversal Page `git revert <target-commit>`** (the latest moment is called `HEAD`)!',
      'First check the chronicle and read the tax scroll to verify the blunder, then cast a reversal page that automatically seals a new counter-entry returning the tax rate safely to `5%`. Finally, read the tax scroll and the chronicle once more to verify the fix!',
    ],
    clues: [
      'Verify the absurd tax decree inside the public chronicle',
      'Create a safe reversal page to cancel the mistake',
      'Confirm the public chronicle brings back the normal tax rate',
      'Inspect the corrected tax scroll and updated chronicle',
    ],
    outro:
      'The crowd has calmed at last! Remember the golden maxim: **use `reset` for private local drafts; once shared on a public branch, always use `revert`!**',
  },
  'git-3-4': {
    title: 'Fire in the White Tower! Rescuing a Leaked Royal Key',
    story: [
      'Alarm in the White Tower!! An intern forgot to create a Concealment List and sealed the king’s secret pouch right alongside the guild notes in the latest local entry — thank the stars it has not been pushed to the public tower yet!',
      'Never forget: **simply deleting the secret pouch and making a new commit will not save you** — the secret stays etched in the older page of history! And in the real world, if a key is ever pushed out, your very first move must be to revoke and rotate it immediately!',
      'While it is still local, quickly cast a gentle rewind back one step, pull the secret pouch off the Sealing Pedestal (keep the local file — do not delete it!), write a Concealment List to hide the pouch, and safely reseal both the Concealment List and the guild notes!',
    ],
    clues: [
      'Gently rewind past the entry that captured the secret',
      'Lift the secret pouch off the pedestal without deleting it',
      'Create a Concealment List and safely reseal the guild notes',
      'Ensure history stays clean while the local secret remains',
    ],
    outro:
      'Swift intervention — not a single secret leaked! You have earned the title of **Fire Chief**. Before every push to GitHub or GitLab, always run `git status` to make sure no secrets slipped aboard!',
  },
  'git-4-1': {
    title: 'Straight as a Star Trail: git rebase',
    story: [
      'While you were crafting the Astral Clock on `feat-star-clock`, the `main` timeline marched ahead by two more pages. To straighten your timeline like a star trail with no diamond-shaped forks, summon **Timeline Reweave `git rebase <target-branch>`**!',
      'Reweaving lifts your entire side timeline by its root and replants it cleanly right after the newest page of `main`! Just remember the same rule: only cast it on private branches you have not shared with teammates yet.',
      'First add `--all` when browsing the chronicle to inspect the fork, then reweave the Astral Clock branch onto the tip of `main`, and browse the chronicle once more to admire your razor-straight star trail!',
    ],
    clues: [
      'Inspect how the Astral Clock and primary timelines diverge',
      'Reweave the Astral Clock timeline onto the latest primary tip',
      'Confirm the timeline runs straight with the Astral Clock intact',
      'Browse the newly straightened chronicle to verify the result',
    ],
    outro:
      'Straight as if drawn with a ruler! Any perfectionist chronicler would weep tears of joy — using `rebase` to polish your own branch before opening a PR makes code review a breeze!',
  },
  'git-4-2': {
    title: 'Plucking a Single Star: git cherry-pick',
    story: [
      'Help! The experimental branch `exp-magic` holds three entries, and only the middle one actually fixes the moat leak (`fix: 修復護城河漏水`). The other two dye the moat purple and unleash rainbow fish — we absolutely cannot pull those onto `main`!',
      'Do not merge the whole branch — use **Star Plucking `git cherry-pick <commit-id>`** to lift out a single star with surgical precision! First browse the experimental branch’s compact chronicle to find the moat-fix entry’s ID (or refer to it relatively as `<branch>~1`).',
      'Stay on `main`, pluck only that single leak-fix page, and read the moat status scroll afterward to confirm the moat is sealed with zero bizarre experiments sneaking along!',
    ],
    clues: [
      'Locate the moat-repair page inside the experimental timeline',
      'Pluck only the leak-repair entry onto the primary timeline',
      'Verify the moat is sealed without dragging in odd experiments',
      'Read the moat condition scroll to confirm the seal holds',
    ],
    outro:
      'You plucked that single repair page cleanly without a drop of purple dye or a single rainbow fish touching `main`! `cherry-pick` is an absolute lifesaver during urgent production hotfixes!',
  },
  'git-4-3': {
    title: 'Binary Culprit Hunt: git bisect',
    story: [
      'The White Tower’s Guardian Ward stood at full power `100` on page 1 of the chronicle, yet by the latest page 8 it has plummeted to `0`! Checking page by page is far too slow — invoke computer science’s sharpest weapon, **Binary Hunt `git bisect`**!',
      'It works like a guessing game: begin with `start`, tell the Book of Time that the current page is broken (`bad`) and the earliest page 1 was healthy (`good`, using its chronicle hash or `main~7`), and it automatically leaps to the midpoint for you to test!',
      'Each time, read the Guardian Ward scroll to check its power: report `good` if it reads `100`, or `bad` if it reads `0`. In just three steps you will unmask the exact culprit commit — and once it is caught, do not forget to end the hunt with `reset` so you return safely to `main`!',
    ],
    clues: [
      'Mark the healthy and broken bounds to begin the binary hunt',
      'Check the ward power step by step until the culprit emerges',
      'Conclude the hunt and return safely to the primary timeline',
    ],
    outro:
      'Caught the culprit on page 5 in just three steps! Binary search meets version control — even across a thousand commits, ten steps are all it takes to track down an ancient bug!',
  },
  'git-4-4': {
    title: 'Time Afterimages: Recovering Lost Moments with git reflog',
    story: [
      'Th-the sky is falling!! While tidying up just now, I accidentally cast a hard rewind on `main` and wiped our freshly signed Royal Peace Treaty right off the surface chronicle!!',
      'Dry your eyes, Chronicler! Inside the Book of Time, any moment you have ever sealed — even after it vanishes from the main log — lingers inside the hidden **Time Afterimages `git reflog`**, which faithfully records every leap the timeline pointer has ever made!',
      'First glance at the compact chronicle to confirm the treaty is gone, then unfurl the Time Afterimages to spot the code for the peace treaty’s seal (`HEAD@{1}` or its short hash, labeled `封存王國和平條約`). Cast a hard rewind straight back to that afterimage, and read the recovered treaty with your own eyes!',
    ],
    clues: [
      'Confirm the Royal Peace Treaty has vanished from the surface chronicle',
      'Unfurl the Time Afterimages to trace the missing footprint',
      'Draw the lost peace treaty back from the rift in time',
      'Read the recovered peace treaty with your own eyes',
    ],
    outro:
      'The Royal Peace Treaty lives again! Carry this comforting truth with you forever: **once a moment has been committed, almost nothing is truly lost before `reflog`!** Congratulations on conquering all 16 trials of White Tower Castle — you have earned the title of **Git Grandmaster**!',
  },
};
