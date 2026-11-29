# Juegos de Salón — context for Claude

Static web app (HTML, CSS and JavaScript with ES modules, no build and no npm) with party games,
published on GitHub Pages: https://juegosdesalon.cl/

This file is the index and the rules every session needs; the detail lives in one place each
(D-213) and is read on demand (D-497). **A rule added later goes to the doc it belongs to**, not here,
unless every session needs it.

## Language (D-316, D-497)

Everything in the repo is English (docs, decisions, comments, commits, PRs, issues), even when the
owner writes in Spanish. Exceptions: what the player reads (three languages, Spanish by default, C-3),
text by outsiders (player feedback) and persisted keys (game ids like `'ahorcado'`, Firebase paths,
`localStorage` keys). Old Spanish text is history and is not translated; a pending Spanish name in
`docs/english-renames.json` is renamed only when a PR touches its file anyway
(`node tools/agents/english.mjs touched`). A new Spanish file name fails `english.test.mjs` (D-354).

## Where everything is (D-192)

- **`public/` is the site** as served: folder = URL, in English. Serve it with `python3 -m http.server 87xx -d public`.
- **One name inside and out** (C-20, D-535, the owner's tenet): a game's folder, id, keys, hooks, tests
  and docs are the English version of the name the player reads (Artefactos is `artifacts`), and a
  rename renames them all, carrying over what was kept. Older games keep the ids they have until a PR
  renames one with its migration: `'ahorcado'` lives in `/hangman/`. The old
  Spanish paths (`public/ahorcado/`, `public/copa/`, `public/minijuegos/…`, `public/minigames/…`) are
  generated bridge pages: do not edit them.
- **The workshop**: `docs/`, `firebase/`, `marketing/`, `tools/` by function (`release/`, `firebase/`, `generators/`, `agents/`, `e2e/<game>/`).
- Everything visible in a URL is English, parameters and values too, read with
  `public/assets/js/parametros.js` (old names kept as aliases, C-18, D-266).

## Where each rule is (D-213)

| What | Where | When to read it |
|---|---|---|
| How a rule is made: its form (🤖 check, 📈 ratchet, 👁 judged) | [docs/RULES.md](docs/RULES.md) (D-541) | Before adding or changing any rule, canon or check |
| How a game is built (C-n) | [docs/CANONS.md](docs/CANONS.md), the index (one line per canon, then the checklist), and `docs/canons/C-<n>.md` for each one; the `game-change` skill says which to read | Before building or changing a game or the home page (C-17), and when done |
| The design system: tokens, scales, components (D-533) | [docs/DESIGN.md](docs/DESIGN.md), the tokens in `public/assets/css/base.css`; the `css-change` skill routes it | Before writing any CSS, or adding a control a game does not have; and after, its rule 10: measure every changed screen (D-570) |
| Texts, buttons, sharing (U-n) | [docs/USABILIDAD.md](docs/USABILIDAD.md), routed by the `player-text` skill: U-1, U-8 and **U-18** before writing instructions; **U-41** visual proposals as images | Before writing anything the player reads, or proposing a design |
| Why it is this way (D-n) | [docs/DECISIONS.md](docs/DECISIONS.md), the index (by topic, then one row each), and `docs/decisions/D-<n>.md` for each one (D-394): read the index, open only the ones you need | Before changing something that looks odd |
| A new game, step by step | [docs/ADD-GAME.md](docs/ADD-GAME.md) | When starting one |
| Launching a game to everyone (prepare, splash, schedule, check live, clean up) | [docs/LAUNCH.md](docs/LAUNCH.md), the playbook with every past miss; the `launch-game` skill walks it, `tools/agents/launch-check.mjs <id> [--screens] [--live]` checks every place a launched game shows | Before preparing or scheduling any launch, and after the hour |
| Each game | `docs/games/<folder>.md`, with its exceptions to the canons | Before touching it |
| What was requested (RP-n…) | [docs/REQUERIMIENTOS.md](docs/REQUERIMIENTOS.md) | When closing one |
| The player profile, another player's sheet, settings, duel badges | [docs/PROFILE.md](docs/PROFILE.md) | Before touching `public/profile/` or `player-peek.js` |
| Owner panel | [docs/PANEL.md](docs/PANEL.md) | When touching signals or the panel |
| README, screenshots, link cards | the `readme-and-cards` skill (`.claude/skills/readme-and-cards/`) | Before touching them, and on "Actualiza el README" |
| Panel, Cup reports, rankings code | the `owner-tools` skill (`.claude/skills/owner-tools/`) | Before touching them |
| End-to-end tests | [tools/e2e/README.md](tools/e2e/README.md) | When running or writing a script |
| Which tests a change runs | [docs/TEST-SCOPE.md](docs/TEST-SCOPE.md), the design (D-391, D-392): a push tests only what changed since the PR last passed | Before touching `tools/e2e/affected.mjs` or when a PR runs more than it should |
| Firebase | [firebase/README.md](firebase/README.md) | When touching the rules |
| Seasonal templates (Halloween…) | [docs/SEASONS.md](docs/SEASONS.md): every page dresses up for a date (D-457, D-622) | Before adding a date or touching `season.js` |
| What players are told we keep | `public/privacy/texts.js`, the `/privacy/` page in three languages (D-463, C-17) | When a change stores something new about players, or keeps it for a different time: edit the page in the same PR |
| Big files (videos, recordings) | [docs/REPO-WEIGHT.md](docs/REPO-WEIGHT.md): nothing over 5 MB enters git, `repo-weight.test.mjs` (D-494) | Before committing media |
| PR previews | [docs/PREVIEWS.md](docs/PREVIEWS.md): each PR on GitHub Pages (D-429) | When the owner reviews a change, or a preview fails |
| The learning programme (AI in the game, the owner's learning) | [docs/LEARNING.md](docs/LEARNING.md) and `docs/learning/<piece>.md` (D-532): no variable cost, the owner's plan never serves players, three free places for a model | Before any work that puts a model in a game or measures the factory; read only the index and the piece |
| Parallel sessions, worktrees, forks, tests side by side | [docs/SESSIONS.md](docs/SESSIONS.md) (D-135, D-189, D-252, D-301, D-303, D-428) | At the start of any work that will commit |
| Before merging, auto-merge, waiting, version, publishing, Firebase rules | [docs/MERGING.md](docs/MERGING.md) (D-143, D-216, D-300, D-302, D-400, D-419) | Before proposing a merge |
| Every job and where it runs (GitHub, Claude cloud tasks, the Mac mini), with what cloud tasks can and cannot do | [tools/jobs/README.md](tools/jobs/README.md), the list in `tools/jobs/jobs.json` (D-365, D-568, D-569, D-577) | Before adding or moving a job, or touching a scheduled task |
| Every agent and owner tool, with its commands | [docs/AGENTS.md](docs/AGENTS.md) (processes, documentation, usability, support, marketing, ideas, lab keys, splash, jobs) | Before using or changing one |

**A rule that changes is changed in its place, in the same PR:** the PR edits the canon or doc and
marks the old decision (`amended by` / `replaced by`). A canon that contradicts a decision in force is a bug.

## Rules every session follows

- **A mistake found is fixed at its root, unasked** (D-627): fix it and ship a scalable mechanism (a tool default,
  a check, a test, a guard) so it cannot recur, then report both in a few lines. A slow, repeated or surprising step is
  questioned before it is taken (the tool's header and flags, what the guards ask for), never waited out in the background.
- **Every game is one more game** (C-21, D-542): "mini" only means short, never a kind. A change for
  the games reaches all of them, through `ALL_GAMES` in `games.js`, never only `GAMES` or only La Copa's.
- **Own worktree, topic branch** (D-135): never work in the main folder. Delete a worktree you know
  will not produce a PR (D-252). Details and cleanup: [docs/SESSIONS.md](docs/SESSIONS.md).
- **Ask before touching another session's PR branch** (ListAgents / SendMessage).
- **Changelog entry without a number** in `changelog/<branch>.md` (`node tools/release/changelog.mjs new [patch|minor]`, D-300);
  never edit `CHANGELOG.md`, which keeps only the current month (older ones in `changelog/archive/`, D-497).
- **A D-n only for a real policy change** (D-497): a new rule, a changed or dropped rule, or a choice
  someone would otherwise undo. Small adjustments go only in the changelog entry. Reserve the number
  first: `node tools/agents/decision.mjs reserve` (D-301); one file each in `docs/decisions/`, the index
  `docs/DECISIONS.md` is generated (`decision.mjs index`), never hand-edited (D-394).
- **Always open the PR and drive it to merge** without asking the owner first (D-522): right after opening it,
  run the "Before proposing a merge" steps below (lane, its agents, auto-merge), and in a cloud session
  subscribe to the PR's activity (`subscribe_pr_activity`) so a red check is fixed without the owner asking.
- **A single push at the end** (D-303), with the agents' fixes included.
- **Everything in development sits behind the lab** (D-395, D-409, D-498): lab games under `/labs/`, anything
  new on a player page behind its runtime flag `flag('<id>')` (`public/assets/js/flags.js`, with its own switch in the «T» tester tab, D-567, D-592) and listed in
  `/labs/`; the owner publishes it by flipping `flags/<id>` to *all* on its `/labs/` card (the one place, D-498),
  no PR; its card moves to La Bodega on its own, keeping its switch (D-510, D-534), and a later PR removes the gate. **Until it is on for all, a lab game or feature changes nothing a player sees** (D-617):
  no mention in texts, privacy, menus, Rankings or shares; only the tester toggles show it. Details: [docs/AGENTS.md](docs/AGENTS.md).
- **Tests**: run every `*.test.mjs` / `*.test.py` before the PR (commands in [docs/SESSIONS.md](docs/SESSIONS.md));
  for end-to-end, run only the script of the screen you changed, never the whole `ci.mjs` (D-428):
  the `end-to-end` check on GitHub is the gate.
- **Every visual change is measured** (D-570): each screen whose look changes is shot by its e2e script and checked
  with `look.mjs` at 390 and 320 px (margins, nothing covering the next block, gaps even with the neighbours), and the PR
  says what was measured; the owner should never have to ask ([docs/DESIGN.md](docs/DESIGN.md) rule 10).
- **Big files**: nothing over 5 MB enters git (D-494).
- **A preview link only when it is live**: run `node tools/agents/preview-ready.mjs` and give the owner the
  link only after it says `ready` ([docs/PREVIEWS.md](docs/PREVIEWS.md)); the PR's comment does the same.

## Before proposing a merge (detail in [docs/MERGING.md](docs/MERGING.md))

1. The lane (D-519): `node tools/agents/lanes.mjs check` says 🟢/🟡/🔴 and what it requires
   (agents, auto-merge or not): [docs/LANES.md](docs/LANES.md).
2. `node tools/firebase/in-progress.mjs` (is anyone playing?).
3. No merge without ✅ `tests` and `end-to-end` on GitHub (D-143, D-216).
4. Ready → `gh pr merge <n> --auto --merge` (D-216), unless the PR is 🔴 (the owner's Yes approves and merges it, D-519; the session ticks it itself with `node tools/agents/lanes.mjs tick <n>` when the owner asked for the work in its dialogue, D-540, D-575), the owner said not to (D-419) or is
   reviewing round by round on the preview (D-429).
5. Then `node tools/agents/wait-pr.mjs <n>` in the background (D-400); on `merged`, check GitHub and go on.

## Languages (C-3, D-514)

Spanish by default; English and Portuguese are chosen by hand. German left in D-514. A new text for the player
goes in all three: the parity test requires it. A new language comes in through the lab
(`EN_LABS` in `i18n.js`, empty today; D-191).
