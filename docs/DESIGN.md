# The design system

One visual language for every screen of Juegos de Salón: the colours, the distances, the corners,
the shadows, the titles and the components every game draws from. It lives in two places, and only
two: this document (the rules) and `public/assets/css/base.css` (the tokens and the shared classes),
with `public/assets/css/ranking.css` for rankings. Nothing visual is decided in a game's own CSS
that could be decided here (C-1, D-533).

**What it governs:** everything (the owner, 2026-11-05). Every element of design and every
experience of the site, La Copa and every game included (C-21): not only how a button looks, but how
a screen starts, passes the phone, confirms, shares and shows a result. Nothing is a game's own
without an escape in §4 with its reason. La Copa behaves today as a system apart (`cup/style.css`,
its own controls in `cup/game.js`); that is a defect the plan dissolves (phase 7, #1196), not a
boundary the system respects. The analysis: [design/cup-unification.md](design/cup-unification.md).

**Who keeps it:** the usability agent (`.claude/agents/usability.md`). It owns this document, the
design lint (`tools/agents/design-lint.mjs`, phase 2 of #1188), and the components page
(`/labs/design/`, phase 3, with the full-screen pieces in phase 3b, #1200). A change to a token or a shared class is reviewed by it. A game does
not get a visual rule of its own without an entry in the escapes section below.

**Why it exists:** by November 2026 the 26 game stylesheets held 325 hex colours written by hand
(148 distinct ones that were not a token), 338 hand-written radii against 11 with a token, and the
same row, toggle or link button copied into four to six games with different paddings (#1188).
The palette and the fonts were respected; distances, corners and second-level components were not,
because there was nothing to respect.

## 1. Tokens

Every value below is a CSS custom property on `:root` in `base.css`. A game uses the token, never
the value. Tokens are named by value where the value is the meaning (`--s-12` is 12 px) and by
role where the role is the meaning (`--edge-pink` is the shadow under a pink button).

### Colours

| Token | Value | Use |
|---|---|---|
| `--bg1`, `--bg2`, `--bg3` | dark purples and blue | the background gradient (`--fondo`), never as a surface colour |
| `--pink`, `--pink-deep` | `#ff2e88`, `#c2185b` | the brand accent: main buttons, highlights, danger that is still fun |
| `--yellow`, `--orange` | `#ffd23f`, `#ff7a1a` | the call to action (`.btn--yellow`), gold, the winner |
| `--cyan` | `#2ee6d6` | the secondary accent: info, selection, "your turn" |
| `--lime` | `#9dff3a` | success, correct, done |
| `--purple` | `#8a4dff` | tertiary accent, used sparingly: the hidden digit of the keyboard, the owner's panel; a game does not need it |
| `--red` | `#e0243c` | errors, collisions and losses; as a button only a destructive confirmation (`.btn--danger`, deleting a cup), never a game action |
| `--edge-red`, `--danger-soft` | `#8a1024`, `#ff8fbd` | the edge under `.btn--danger`; the soft pink text of a ghost danger button (`.btn--ghost.btn--danger`: silencing the notifications). From La Copa, phase 7 |
| `--ink` | white | text on the dark background |
| `--muted` | white at 72 % | secondary text on the dark background (`.muted`) |
| `--glass`, `--glass-border` | white at 8 % and 16 % | panels, chips, ghost buttons: surfaces on the dark background |
| `--card`, `--card-ink` | cream and near-black | a light card (a playing card, a note) and its text |
| `--ink-on-yellow`, `--ink-on-cyan` | dark brown, dark teal | text on a yellow or cyan surface |
| `--edge-pink`, `--edge-yellow`, `--edge-cyan` | darkened accents | the 3D edge under a button of that colour |
| `--well`, `--well-deep` | black at 25 % and 30 % | a sunken surface on the dark background: rows, segmented controls (`--well`), inputs (`--well-deep`) |
| `--placeholder` | white at 35 % | an input's placeholder |
| `--line-faint` | white at 35 % | a faint line drawn on the dark background: an empty step's ring (Rutas rotas' and Loteo's stage dots). Same value as `--placeholder`, other meaning: change one, not both |
| `--ink-bad`, `--snackbar-bg` | `#ffd0d6`, `#111111` | the pale pink text of `.notice--bad` on its red tint; the snackbar's near-black. From La Copa, phase 7 |

**A token colour at an alpha** (a glow, a tint, a shadow in the brand's colour) is written with the
token's channels, never as a new literal: `rgb(var(--cyan-rgb) / 0.6)`. Every colour token used this
way has a companion `--x-rgb` declared right next to it, its red, green and blue as three numbers
(`--cyan: #2ee6d6; --cyan-rgb: 46 230 214;`), in base.css and in each sheet that declares its own
(`--cp-*`, `--pm-*`…). A sheet or a rule that redeclares a token (Pintaminas' hard mode, a lab's own
`--bg1`…`--bg3` on `:root`) redeclares its `-rgb` on the same line, or the alpha keeps the old colour;
`tokens-rgb.test.mjs` fails on any `--x-rgb` that does not match its `--x` in the same block. The lint
names the idiom for every `rgba(46, 230, 214, 0.6)` it meets, and an alpha that moves is the same idiom:
`rgb(var(--cyan-rgb) / calc(0.2 * var(--k)))` (the lint flags `rgba(…, calc(…))` too). The
relative-colour form `rgb(from var(--cyan) r g b / 0.6)` is a lint hit: it needs Chrome 119, Safari
16.4 or Firefox 128, and an older browser drops the whole declaration, so the fill, border or shadow
does not draw; `rgb(var(--x-rgb) / a)` works since Chrome 65 and Safari 12.1. A white surface (`background: #fff`) is
not ink: it is `var(--card)` if it is a card, or an escape.

A game may have thematic colours (the sea in Batalla Naval, a painting's palette in Pintaminas)
for its board. They are declared once, at the top of its stylesheet, as that game's own tokens
(`--mar: …`), and listed in the escapes section. They never colour a button, a panel, a chip or a
title.

### Space

A 2 px grid up to 20 px, then steps of 4. Padding, gap and margin take one of these:

| Token | px | Typical use |
|---|---|---|
| `--s-2` | 2 | a hairline gap between cells |
| `--s-4` | 4 | tight gaps: inside chips, between a label and its value |
| `--s-6` | 6 | chip padding, gaps in dense boards |
| `--s-8` | 8 | the default gap between small things (chips, keys) |
| `--s-10` | 10 | the gap in a button row (`.btn-row`), small paddings |
| `--s-12` | 12 | the gap in a `.stack`, row padding |
| `--s-14` | 14 | horizontal padding of a row |
| `--s-16` | 16 | button padding, section gaps |
| `--s-18` | 18 | the panel's padding (`.panel`), the ghost button's sides |
| `--s-20` | 20 | breathing room between blocks |
| `--s-24` | 24 | between sections of a screen |
| `--s-28` | 28 | the board's air before its buttons (`--aire-tablero`, D-309) |
| `--s-32` | 32 | the largest step; above this, use `rem` with a reason |

`--aire-tablero`, `--gap-contenedor` and `--aire-ya` (D-309) stay as they are: they are a rule
about the board, not a size.

### Corners

| Token | px | Use |
|---|---|---|
| `--r-8` | 8 | chips that are not pills, cells, keys, small inputs |
| `--r-10` | 10 | small cards and inputs |
| `--r-12` | 12 | inputs, cards inside a panel |
| `--r-14` | 14 | rows (`.player-row` and its kin: the radius most games already use for a row) |
| `--r-16` | 16 | large cards, sheets, modals |
| `--r-22` | 22 | the panel (`.panel`); `--radius` is its alias and stays for what already uses it |
| `--r-pill` | 999 | buttons and chips |
| `50%` | | a circle (avatars, dots, round buttons): written as `50%`, it needs no token |

### Shadows

| Token | Use |
|---|---|
| `--shadow-panel` | the panel and anything that floats over the background |
| `--shadow-text` | the drop under a title; `.display` writes it with its glow on top |
| `--edge-*` | under a button, with its glow written in the button class |

A glow that signals a state (the selected card, the winning row) is written with the token colour
it glows in and is not a shadow token.

### Type

Two families, three roles (C-1): `--font-display` (Bangers) for titles, names, words and room
codes; `--font-body` (Nunito) for everything else; `--font-num` for every figure the player reads or
compares (D-30): the token is the family, and where it is used it is written at 900 with
`font-variant-numeric: tabular-nums`.

Titles take one of the four steps of `.display` (`--xl`, `--lg`, `--md`, `--sm`), never a size of
their own. Body text takes one of the steps, named in hundredths of a rem: `--fs-75`, `--fs-85`,
`--fs-90`, `--fs-100` (the body), `--fs-110`, `--fs-120`, `--fs-140`, `--fs-160`, `--fs-200`. A size
between two steps (0.95, 1.05, 1.3) is the wrong step, not a new one.

## 2. Components

What exists today in `base.css` and `ranking.css`, and what each is for. A game that needs one of
these uses the class; a game that needs something close to one asks for a variant here, not a copy.

| Component | Class | Notes |
|---|---|---|
| Title | `.display` + `--xl/--lg/--md/--sm`, `.rainbow` | the rainbow only on the game's own title |
| Text | `.muted`, `.lead`, `.center` | |
| Topbar | `.topbar`, `.back`, `.tools`, `.icon-btn`, `.sound-toggle`, `.lang-toggle` | `.back` is drawn 40 px tall; an invisible `::before` band makes its tap area 44 px (U-10) |
| Button | `.btn` (pink), `.btn--yellow` (the action), `.btn--cyan`, `.btn--ghost`, `.btn--sm`, `.btn--danger` (red: confirm a destructive step; with `--ghost`, the soft pink of turning something off), `.btn-row`, `.btn-row--wrap` (the buttons go down a line when they do not fit) | 60 px tall, 50 for `--ghost`, 44 for `--sm`; 44 is U-10's floor for anything tapped; the label fits in one line at 320 px (U-17) |
| Choice buttons | `.opciones.dos/.tres`, `.opcion` | two or three options side by side, one on; part of the game shell below (phase 4), from La Copa |
| Panel | `.panel`, `details.panel`, `.panel--danger` | the glass card; `details.panel`'s summary is drawn its text's height, an invisible `::before` band makes its tap area 44 px (U-10); `--danger` frames a destructive step in red. `details.panel` is also the one how-to-play block, "🧠 Cómo se juega": folded on a home game's cover, open on a Cup day's cover, folded under a Cup game's board (phase 7) |
| Chips | `.chip`, `.chip--hot`, `.chip--gold`, `.chip--cyan`, `.chips` | `--cyan` is the second meaning beside gold: La Copa's final ×2 (D-151) against the wildcard's gold |
| A chip to choose | `.chip-btn`, `.chip-btn.on` | a pill to tap, 44 px tall; on is yellow like `.opcion.on` (yellow is the choice). La Copa's names to sit as, its week styles and its length shortcuts (phase 7) |
| Stack | `.stack` | vertical rhythm of 12 px |
| Sheet | `.hoja*`, `.hoja-cabeza` | the bottom sheet (D-232); `.hoja-cabeza` its title with the ✕ |
| The cover's dialogs (lab: flag `cover-dialogs`) | `.portada-acciones`, `.portada-ventana`, `.portada-pasos`, `.portada-cuenta`, `body.portada-v2` | built only by `cover-dialogs.js`: the row of two `.opcion` buttons under Empezar (Entrar in `--cyan` until signed in); the sheet's pieces as a centred dialog; the steps numbered in pink 32 px circles; the ranking's sign-in block always open, without its card. `body.portada-v2` hides the top bar's game name chip and draws `.back` 44 px tall |
| The home page as carousels (lab: flag `home-carousels`) | `.shelf`, `.shelf-row`, `.shelf-tile` (`.emoji`, `.name`), `hr.shelves-rule`, in `home-carousels.css` | built only by `home-carousels.js`: a titled row, a grid of three tiles (icon, name; nothing slides), each game once on the page (its first row), with `hr.shelves-rule` between the two top cards and the rows; a tap opens the game's cover; with lab sub-flag `home-carousels-sheet` it opens the game's `.hoja` instead (the Sheet above), no new sheet, whose body also frames the game's cover animation in `.game-sheet-demo` (an `iframe` of `cup/cover/` that takes the room the details leave, up to ×3, never tapped; the game's line and chips sit centred under it, and a game with no animation shows its icon big in `.game-sheet-hero`); the sheet's title row has a share button beside ⭐ and ✕, whose link `/?game=<folder>` opens the home page with that sheet over it; Sudoku's framed animation hides its icon; a tile's icon has no well; the sheet is always as tall as ten ranking rows need and Ranking shows the first ten (`.rk-ten`); the body is a one-cell grid holding Detalles (`.game-sheet-details`) and Ranking, the hidden one inert, so the sheet keeps one height for both tabs. Loaded only with the flag on (C-17) |
| Chat | `.chat*` | the room's chat bubble |
| Random | `.azar*` | the random-game control (D-237) |
| Slot-machine roll | `.slot-spin`, `.slot-reel`, `.slot-land` | drawn by `slot-roll.js` (D-425): La Copa's week and the Duels' 🎲 Mix; a card's spinning parts carry `.slot-reel`; nothing moves with reduced motion |
| One a day | `.uad*` | |
| Ranking | `.rk-*` in `ranking.css` | tables, rows, medals (D-212); a ranking section under the stage (`.app > #ranking`) takes its 12 px from it (§3 rule 6), no game sets that space |
| Keyboard | `teclado.css` | |
| Topbar, footer | `.topbar`, footer | the `atardecer` footer also covers the room `<body>` keeps for a phone's gesture bar (`--safe-bottom`), and its last colour carries on to the bottom edge of the screen (`::after`, a shadow that does not lengthen the page), so no dark band shows under it on any page, also with the browser's bar hidden (D-599, checked on every page by `tools/e2e/footer-bottom.mjs`; a page without a footer is listed in `pages-footer-bottom.mjs` with why) |

**The game shell** (phase 4, #1192): what every game's screens are made of, once in `base.css`.
Until November 2026 each game copied these from the one before (eleven copies of `.screen`, eight
of `.field` and `.form-error`, seven of `.mode`, `.code-big`, `.qr`, `.or` and `.result-hero`, six of
`.switch`, five of `.player-row` and `.lobby-players`, three of `.toggle-row`).

| Component | Class | Notes |
|---|---|---|
| Screens | `.screen`, `.screen.active` | one visible, sliding up |
| The cover's hero | `.intro-hero`, `.icon`, `.icon--cyan`, `.icon.emoji-claro` | the emoji glowing above the title; a dark emoji (〰️) gets a light outline too |
| A mode to pick | `.modes`, `.mode`, `.mode .go`, `.mode .soon` | title, a line, the › |
| A form field | `.field`, `label`, `input`, `input.name`, `input.code`, `input.pin`, `input[type=date]`, `.sub`, `.sub.warn`, `.counter`, `.counter.full` | the input in a well; a PIN's digits spaced (`.pin-row` with its 👁 `.pin-show`), a date in the dark picker, "12 / 20" under a field with a maximum (D-119) |
| The form's error | `.form-error` | |
| Segmented control | `.seg`, `.seg button.on` | |
| Choice buttons | `.opciones.dos/.tres`, `.opcion`, `.opcion.on` | La Copa's, now everyone's |
| A player's row | `.player-row`, `.num`, `input`, `.del`, `.cpu .cpu-name` | |
| A row with a switch | `.toggle-row`, `.txt`, `.switch`, `.switch.on` | the switch is drawn 58 × 34 px; an invisible `::before` band makes its tap area 44 px tall (U-10); a `<button role="switch">` keeps `aria-checked` and `.on` in step (La Copa's 🏁 final) |
| A link that is a button | `.link-btn`, `.link-inline` | `.link-btn` the small way out under a form; `.link-inline` a cyan link inside a line of text |
| The room | `.code-big`, `.qr`, `.or`, `.lobby-players .p`, `.waiting`, `.waiting--screen`, `.waiting--center`, `.dots` | `--screen` gives a waiting line the room of a whole screen; `--center` fixes the spinner and its line in the middle of the screen over a page that shows only its title (La Copa's «…», the stall guard), taps pass through, and the fun line shows only after 2.5 s; `showWaiting()` in `assets/js/waiting.js` draws it, or the failure with Retry and a way home (from La Copa, phase 7) |
| A notice | `.notice`, `.notice--good`, `.notice--bad` | one line that tells the player something, in a glass box; lime when it went well, a red tint when not (from La Copa, phase 7) |
| A snackbar | `.snackbar` | a short message floating at the bottom for a moment ("Copiado"), `role="status"` |
| Whose turn | `.status`, `.who`, `.sub` | |
| The result's hero | `.result-hero`, `.trophy` | |

A game that still carries its own copy is a `copied` hit of the lint until it migrates (phase 5):
its copy wins the cascade meanwhile, so nothing changes for it. Ahorcado was the pilot.

## 3. Rules

1. **A value the player sees comes from a token.** A colour, a distance, a corner, a shadow or a
   text size written by hand in a game's CSS is a lint hit (`node tools/agents/design-lint.mjs`).
   The lint tells the file and the line; the fix is the token, or an escape with its reason. Since
   phase 6 it is a gate: a hit not allowlisted fails the `tests` check (§6).
2. **A component is used, not copied.** A class that exists in `base.css` or `ranking.css` is not
   redeclared in a game. A variant the game needs goes into `base.css`, with its place on the
   components page, in the same PR.
3. **Thematic colours are declared, not sprinkled.** A game's own palette sits at the top of its
   stylesheet as its own tokens, listed below, and colours only its board.
4. **The scales do not grow for one case.** A new step in a scale is a decision (D-n) reviewed by
   the usability agent, because the lint measures against it. The scales were first drawn from
   `base.css` and then widened once, with the games measured (D-533): 18 px joined the space scale
   because the panel itself uses it; 10 and 14 px joined the corners because 14 is the row radius
   most games use and 10 the small card's; 0.9, 1.1 and 1.4 rem joined the text steps because they
   are, after the steps, the sizes games write most. What is still off the scales (0.95 and 1.05
   rem, 18 px corners, 7 and 11 px paddings) moves to a step when its game is migrated, not by
   widening the scale again.
5. **Migration is per game, never two in one PR** (phase 5, #1193), with before and after
   screenshots at 390 and 320 px and the intended differences listed in the PR. A PR that touches a
   game's CSS for another reason migrates it in the same PR.
6. **A cover's blocks are 12 px apart, all of them** (the owner, 2026-11-10). The panels, the stage
   and the ranking of a game's first screen sit the same 12 px from the next, the gap of a `.stack`;
   a ranking that is its own section under the stage takes it from `ranking.css`. No game sets
   that space itself. The end-to-end `spacing` check (`tools/e2e/cover-gaps.mjs`, run by
   `conformance.mjs` for every game with a `game.json` and by ¡Al toque!'s script) measures it.
7. **The key margins are even** (the owner, 2026-11-11: "márgenes clave"). What the eye compares
   side against side is the same on both, measured on every screenshot of every end-to-end script
   (`tools/e2e/margins-common.mjs`, called by `b.shot()` in `cdp.mjs` and reported by `look.mjs`):
   - **M-1 Centered column:** the app's column (`.app`) is as far from the window's left as from its right.
   - **M-2 Even padding:** a card (`.panel`, `.notice`, `.mode`, `.hoja`, the splash window and its card)
     has the same padding on its left and its right.
   - **M-3 Even media:** a picture or clip that opens a card is flush with it on top and both sides, or
     keeps the same gap above as on each side (in a card laid out in a row: flush on top and left, or the same
     gap above as on the left); never flush on one side with gutters on the others. When
     a clip must be narrower than its window (a short screen, a square clip), the window narrows to it
     rather than leaving gaps: `evenHeroMargins` in `splash.js` (the owner found an equal gap above
     excessive), and `tools/e2e/splash/margins.mjs` measures every `hero` campaign on a phone, a short
     phone, a laptop and a big screen.
   - **M-4 Nothing covers the next block** (D-570): in a column, a picture, a demo, a panel, a title or
     a text never starts more than 4 px above the bottom of the block before it. A drawing on its title,
     a title on its text, a panel on the panel above: all fail. Side by side (a fan of cards, a row of
     chips) is not a column; what floats on purpose (absolute, fixed, sticky: a stamp, a badge) and
     inline text are outside the flow; two siblings set in the same grid cell (a card's pips and
     corners) are layers. A title rising under a hero's emoji or glyph (`.icon`, a crown, `*-icon`) is
     the shared design, the emoji bringing its own air; a demo, a picture or a box in its place does not,
     and gets its own margin. An overlap made on purpose elsewhere carries `data-margins-ok` with its
     reason (Babel's end rising over its tower on the tour).
   - With them: blocks 12 px apart (rule 6) and the board's 24 px of air before its buttons (U-11, D-309).
   A deliberate exception is marked `data-margins-ok` on the element, with its reason in a comment
   beside it. A new kind of card joins `CARDS` in `margins-common.mjs` in the PR that creates it.
8. **What a program can measure, a program checks** (D-520). The usability agent reviews what the
   lint cannot: whether a colour means what it should, whether a title took the right step,
   whether a new control should be a component.
9. **Game icons: the drawing on screen, the emoji in text** (the owner, 2026-11-12). A game can be
   drawn instead of having an emoji (`icon` in `games.js`, a path from the site's root: Sudoku's
   `cup/games/sudoku/icon.svg`; its emoji, #️⃣, is the stand-in). Every place that shows a game's
   icon **in the page** builds it with `gameIcon(game, { size, class })` or `withIcon(game, text)`
   from `public/assets/js/game-icon.js`: the `<img>` when the game has a drawing (width, height and
   an inline size in em, so it never shows at its natural size), else the emoji span with its light
   outline (`con`). It takes a `games.js` entry, a La Copa `J` (it carries its `id`) or an id. The
   places today: the home page's cards, the search suggestions, a game page's top-bar chip, its
   cover hero, its result heading and Play/Start/Resume buttons, La Copa's day screens, game picker,
   calendar (create and join) and day result, Rankings (`/records/`), Uno al día's page (`/today/`)
   the dice (its no-3D fallback, and the 3D die's face, drawn into its texture by `dado3d.js`) and the
   splash's name and Play button (taken from `games.js` by the item's `game`, never set per item), and the result image to share
   (`laminaResultado()` in `compartir.js` loads the drawing and draws it). **Text keeps the emoji**:
   share messages and invitations, `<title>`, notifications, the owner's panel, and a sentence
   formatted as text. A new game sets `icon` from the start (docs/ADD-GAME.md).
   `public/assets/js/game-icons.test.mjs` fails when a screen writes a game's `.emoji` into the page,
   or draws it on a canvas (`fillText`), without the helper; a text-only place joins its `ALLOWED` list with its reason.
   **One icon per game, never a mix** (the owner, 2026-11-19): a game is always shown by its own icon, the
   drawing in `games.js` (or its emoji when it has none), never by another emoji that looks close (a 🎲 for
   Dominorama's domino). A splash item about a game names it (`game`) and gets its emoji and drawing from
   `games.js`; a campaign head that shows a game's emoji shows its drawing too. `splash.test.mjs` fails otherwise.
10. **Every visual change is measured before it ships** (D-570, the owner, 2026-11-17: "una constante
   cada vez que hagamos tratamiento visual de elementos"). Whatever changes how something looks or
   where it sits, a new screen or a retouch of an old one, a game or the home page, flag on or off:
   - **Shot by its script.** Each screen it changes is photographed by its e2e script (`b.shot()`), in
     each state the change has (a flag on and off, a demo's frames). Every shot measures M-1…M-4,
     the board's air (U-11) and overlaps (U-12) by itself; a ✗ fails `end-to-end`.
   - **Measured by the session, not by the owner's eye.** Before the PR, `node tools/e2e/look.mjs
     <game> <screen>` at 390 and at 320 px (`--width 320`) for each changed screen: its "margins" line
     says `even`. Then read the gaps that no program judges: picture → title → text → first
     button even with the game's neighbours (the hero of Generala and Dudo is the reference), nothing
     floating alone at one side, the column's air even top and bottom.
   - **Said in the PR.** The PR lists the screens measured, at which widths, and any number that
     changed (as "lead → first mode: 44 → 32 px"). A visual PR without that line is not ready.
11. **Easy or hard is picked with the lever** (D-626, the owner, 2026-11-28). A game whose levels
   are an easier and a harder one (Pintaminas, Sudoku, Croc, Zip's Hard) picks between them in the
   waiting room with the lab's electric lever, never with buttons, a switch or a new control: the
   same plate, arc groove, arm and knob (down and green the easy one, up and red the hard one), the
   same flip animation (the arm swings, a ring of electricity, the plate jolts, sparks while hard),
   the full-view flash on the way to hard and the glow that flickers while hard, all still with
   reduced motion. Its texts say the level and a line under it. The game brings it as its
   `selector` (D-331); its colours are the lever's metal and knobs in its own tokens (§4). Today
   each game carries its own copy (`paint-mines`, `sudoku`, `croc`, `zip/lever.js`); per R-6 the
   next game with a lever moves it to one shared module instead of a fifth copy.


## 4. Escapes

A game's own visual rules, with their reason. The design lint (`node tools/agents/design-lint.mjs`,
D-533) reads `docs/design-allowlist.json`, one entry per exception with its reason; this list is the
human-readable side, kept in sync by the usability agent. A game's thematic colours declared as its
own tokens at the top of its stylesheet (`--mar`, `--casco`) are not hits and need no entry: the
lint never reads a `--token:` declaration. What the lint measures today is in the lint's header.

| Game | What | Why |
|---|---|---|
| Batalla Naval | the sea and the ships (`--mar`, `--casco-*`, and the fire's edges and flash: `--tocado-borde`, `--hundido-borde`, `--fogonazo`, `--brasa`, `--espuma-luz`); the cell's 4 px corner (2 px on the small board and the chip's ship squares); the small board's 0.55 rem glyphs and labels | thematic board colours (C-1); a cell is a tile of a 10×10 grid, not a card; the result's 220 px boards still show their 💥 and row numbers (allowlisted) |
| Pintaminas | each drawing's palette (`--p1`, `--p2`, set by `ui.js`); in `cup/games/paint-mines`, `--pm-tinta`, `--pm-error`, `--pm-alerta`, `--pm-sombra`, the lever's metal (`--pm-placa-*`, `--pm-eje-*`, `--pm-palanca-*`, `--pm-mango-sombra`) and `--pm-chispa` | the game is about those colours; the board's and the lever's own colours (C-1) |
| 🕵️ Agentes | the four clue colours | tested by `palette.test.mjs` |
| Board cells (`[data-cell]`, Reinas today) | under U-10's 44 px tap size | an 8×8 board fits about 35 px cells at 320 px, and a wider invisible band would only overlap the neighbour; the owner's exception (2026-11-06). `look.mjs` skips an element marked `data-cell` |
| Seasonal templates (`season.css`) | the Halloween and other palettes | a dated skin over the tokens (D-457) |
| Ahorcado | the word's letters at 2.5, 2.1, 1.8 and 1.9 rem | a board's own sizes, between the title steps and the text steps, so a long word fits at 320 px (C-8) |
| Línea de Tiempo | the deck card's emoji at 1.8 rem (`.theme-card .em`); the solo score at 3.2 rem (`.puntos b`) | the same deck card as Ahorcado's, a candidate shell component; the score is a figure read like a title, in `--font-num` (D-30) |
| Generala | the kept-die tag (`.dado-btn .tag`) at 0.62 rem | "Guardado" under each of five dice must fit under a 50 px die at 320 px (C-8); the smallest text step overflows it |
| Julepe (`labs/julep/style.css`) | the playing card's rank and suit at 1.35 and 1.15 rem (`.pcard .r`, `.pcard .s`), and the tiny card's at 0.8 and 0.7 rem (`.pcard--xs`) | a card's own sizes, scaled with the card (five fit in a row at 320 px, C-8): the card is `--card` on the dark table, no thematic token of its own |
| `base.css` (the chat bubble, the install bubble, the chat and support sheets) | the bubble's 4 px tail; the room the page and the text keep for the install bubble and its ✕ (170, 48 and 30 px); the chat button's, the chat sheets' and the support tab's and sheet's night written as the shell's `--bg2`/`--bg1` values, `rgba(42, 10, 74, …)` and `rgba(21, 7, 38, …)` | a tail is a shape, not a corner on the scale; the room is another element's size, not rhythm; the night is fixed on purpose: Pintaminas' hard mode in La Copa, Números explosivos and Dominorama redeclare `--bg1…3` on `body`, so a token would retint it on those pages: whether it should follow the page's night is the owner's call (allowlisted) |
| La Copa (`cup/style.css`) | its own colours at the top of the sheet (`--cp-*`): `--cp-negro` (black at an alpha: its wells a shade off `--well`, its drops, a mark on a coloured cell), `--cp-noche` (the shell's `--bg1` as a fixed value under ¿Dónde queda?'s floating widgets), the globe's sky, the 🎲 button's ink, light and edge, Línea de tiempo's year and card in play, Conexiones' chosen word, a lost day in the table, the city's line, the globe's notices, the compass's north, the inks on cyan and lime, Tango's sun and moon cells, Desenredo's rope; the podium's flat 4 px feet (`.escalon`); the day card's game emoji at 2.4 rem (`.dia-emoji`) | the cup's boards and its own controls (C-1), every value as it was; the night is fixed on purpose, since Pintaminas' hard mode redeclares `--bg1…3` on `body`; the feet are the same shape as `base.css`'s bubble tail; the emoji is the day's hero (allowlisted) |
| 🔍 El caso (`cup/games/case/style.css`) | its own colours at the top of the sheet (`--cs-*`): `--cs-rosa` (the criminal, #ff3d8b, a shade off `--pink`) and `--cs-rosa-claro` (the second group), the Inocente and Criminal buttons' light, ink and edge, a card's back (`--cs-dorso`), `--cs-negro` (black at an alpha for the drops); the speech bubble's 4 px tail (`.cs-globo`); the stamp at 2.6 rem; a suspect's trade at 0.64 rem | the board's own colours (C-1), every value as it was; the tail is `base.css`'s chat bubble's; the stamp is the board's message over a card; four cards of ~68 px fit a row at 320 px with the trade on one line (C-8) (allowlisted) |
| ⚔️ Duels' challenge screen (`assets/css/duel-challenge.css`) | its own colours at the top (`--dc-noche`, the shell's `--bg1` as a fixed value; `--dc-luz`, the cut's and the flash's white; `--dc-sombra`, the names' drop; `--dc-rayas`, the speed lines); the «VS» at clamp(110px, 36vw, 150px) the names at clamp(32px, 10vw, 42px) and the «¡TE RETARON!» title at clamp(30px, 9vw, 40px), in the home title's `.rainbow` | a full-screen fighting-game intro (the owner, 2026-11-25): its night must not retint on pages that redeclare `--bg1`; the «VS» is the screen's picture, not a title step |
| ⚔️ Duels' page and graphs (`assets/css/duels.css`) | its own win and loss colours at the top (`--dl-w`, `--dl-l`): the cards' `--cyan` and `--pink` mixed 65% and 60% into `--bg2`; the panels of `/duels/` take the tickets' cyan-to-pink wash, a gold rim and gold titles | wins and losses in the graphs, bars and chips are toned-down cyan and pink, not `--lime` (the owner, 2026-11-27, «Ticket wash»); a win's chip text is `--ink-on-cyan` |
| Toque y Fama | the hero's emoji at 3.2 rem: the cover's icon on a short phone (under 600 px tall) and the solo result's trophy | between the shell's 4.2 rem and the text steps, so the first mode stays above the fold at 320×568 (`landing-fold.mjs`) and the solo result fits without scrolling (C-8) |
| Memorice (`labs/memory/style.css`) | the tiles' purple and the miss's red (`--tile-top`, `--tile-bottom`, `--tile-face`, `--miss`, `--miss-text`, `--shade`); the 2 px corner of the diamond on a covered tile | thematic colours of the pixel-art tiles; a shape, not a corner on the scale (allowlisted) |
| Zip (`cup/games/zip/style.css`) | the Hard lever's metal and knobs (`--zl-plate-*`, `--zl-axle-*`, `--zl-arm-*`, `--zl-knob-*`): the lab's standard lever, green knob for Normal, red for Hard | the same lever as the other hard modes, by the owner's request; thematic colours of a physical object (C-1) |
| Sudoku (`labs/sudoku/style.css`) | the level lever's metal and knobs (`--sd-plate-*`, `--sd-axle-*`, `--sd-arm-*`, `--sd-knob-*`): Pintaminas' lever with a green knob for easy and a red one for hard | the same lever as Pintaminas' hard mode, by the owner's request (one way to pick easy or hard); thematic colours of a physical object (C-1) |
| 🗼 Babel (`cup/games/stack`) | `--sk-hundido` (the score's drop, black at 35 %), `--sk-tira` (the end's strip), `--sk-pestana` (the lab tab); the messages over the tower at 1.9, 2.2 and 2.6 rem; the end's strip rising 110 px with 44 px for its fade; the masks' opaque `#000` | the tower's own colours (C-1); the messages are the board's, read over the moving tower; the strip's offsets are the tower's and the fade's sizes; a mask reads only the alpha (allowlisted) |
| 🥷 Shinobi (`cup/games/stick`) | `--sn-hundido` (the score's drop, black at 35 %), `--sn-sombra` (the achievement banner's drop, black at 40 %); the pause's title at 2.6 rem; the masks' opaque `#000` | the night's own shadows (C-1); the pause's title is the board's message, as Babel's; a mask reads only the alpha (allowlisted) |
| 📐 Loteo (`cup/games/plots`) | `--lt-noche` (the board's night, #0a101c), `--lt-sombra` (the drops' black), `--lt-tinta` (#1b1530, ink on a lit plot and the size chip), `--lt-error` (#ff4d5e, an invalid rectangle), `--lt-alerta` (#ff8a8a); the demo's «¡Listo!» at 2.7 rem | the board's own colours (C-1); the plots' colours (Numbers and Utilities) come from `ui.js` as `--c`; «¡Listo!» is sized to the 180 px demo board (allowlisted) |
| 🚅 Tren en Vilo (`cup/games/bridges`) | `--tv-pesado`, `--tv-apurado`, `--tv-alerta` (the warnings), `--tv-medidor-fondo` and `--tv-medidor-borde` (the pixel meter), `--tv-madera*` and `--tv-acero*` (the planks and steel bars), `--tv-velo` (the summary's night), `--tv-neon-fondo` and `--tv-neon-borde` (the neon meter); a plank's 3 px corner | the board's own colours (C-1); a plank a few px wide would be a pill with an 8 px corner (allowlisted) |
| 🕵️ Agentes (`cup/games/agents`) | the four clue colours stay in `--g` (tested by `palette.test.mjs`); `--ag-rojo`, `--ag-alerta`, `--ag-asesino`, `--ag-asesino-borde`, `--ag-destello`, `--ag-carpeta`, `--ag-sombra`; the clue's word at 2.4 rem | the assassin, the stamps and the flash are the game's own colours (C-1); the clue's word is the one word the table reads (allowlisted) |
| 🎖️ The profile (`profile/profile.css` and `assets/css/player-peek.css`, the sheet a name in any ranking opens; lab) | the medals' metals at the top of `player-peek.css` (`--pf-oro-*`, `--pf-plata-*`, `--pf-bronce-*`, and `--pf-tinta-medalla`, the place's ink on a metal medal) and `--pf-tinta-lima` in `profile.css` (ink on the lime «¡Nueva!» tag) | gold, silver and bronze are what a badge is (C-1); custom properties, not hits |
| The recap window's table (`assets/css/recap.css`) | `--rc-sube` (#4ade80, a player who climbed), `--rc-sombra` (the shared image's drop) | the table's own colours (C-1) |
| Uno al día's month-end window (`assets/css/month-end.css`) | `--me-velo`, `--me-sombra`, `--me-tinta-suave`, `--me-tinta-enlace`, `--me-x-fondo` (the veil, the medal's drop and the inks on the white card; the medals' metals stay in `--m1…3`); the rays' and the medal's margins (−450, 90, −110, 64, −84 px); the kicker's room for the ✕ (34 px); the rays' mask black; the place at 4.2 rem | the window's own colours (C-1); the margins are the rays' and the medal's sizes, not rhythm; a mask reads only alpha; the place is a figure read like a title (D-30) (all allowlisted) |
| Línea de Tiempo and ⏳ Línea Relámpago (`assets/css/linea.css`) | `--ln-sombra*` (the verdict's, the verdict card's and the card in the air's drops), `--ln-error-1…3` (the red night of a wrong card), `--ln-vilo-1/2` (the night under the card in the air); the Colocar bar's fade into `rgba(21, 7, 38, …)`, the shell's `--bg1` as a fixed value | the hand's and the verdict's own colours (C-1); the fade is fixed on purpose: Pintaminas' hard mode in La Copa, Números explosivos and Dominorama redeclare `--bg1…3` on `body`, so a token would retint it on those pages: whether it should follow the page's night is the owner's call (allowlisted) |
| The keypad and the guess boards (`assets/css/teclado.css`) | `--tc-sombra` (the drop under a digit box and the big reply), `--tc-descartado` (a guess already ruled out), `--tc-tinta-lima` (#1d3a00, ink on a lime fama chip) | the boards' own colours (C-1), shared by Toque y Fama and La Copa's 🔢 and 🔤 |
| The splash (`assets/css/splash.css`) | `--sp-velo`, `--sp-sombra`, `--sp-pantalla`, `--sp-cartucho-1/2`, `--sp-pines-1/2`, `--sp-oro-hondo`, `--sp-lineas` (the veil, the drop, a clip's screen, the cartridges); the window's night as the shell's `--bg2`/`--bg1` values; the emoji at 3 and 2.2 rem; the room for the ✕ (34 and 50 px); the HUD's and «COMPATIBLE CON»'s Press Start 2P at 0.55 and 0.45 rem; the cartridge's 6 and 3 px corners | the window's own colours (C-1); the night is fixed on purpose: Pintaminas' hard mode in La Copa, Números explosivos and Dominorama redeclare `--bg1…3` on `body`, so a token would retint it on those pages: whether it should follow the page's night is the owner's call; the emoji is a hero; the room is another element's size; a pixel font keeps its own grid; the cartridge's corners are a shape (all allowlisted) |
| Dudo | the ace's gold (`--ace-light`, `--ace-deep`) and the shaking cloth's green (`--cloth`); the rivals' dice glyphs at 0.62 rem and the bid's quantity at 2.6 rem | thematic colours of the dice and the felt (D-447); a board's own sizes: five glyphs fit the rival card's 74 px, the figure is read across the table (both allowlisted) |
| El Camaleón (lab) | the chameleon's reveal at 5 rem (`.big-lizard`); the word grid's cells at `clamp(0.68rem, 3.4vw, 0.9rem)` | the one card without a word: the lizard is bigger than the cover's icon so whoever holds the phone knows at once; 16 words in four columns of ~68 px at 320 px, the board's own size by the width (the lint does not measure a `clamp`) |
| Cuarto Rey | the king's gold (`--king-light`, `--king-deep`) and the big card's drop (`--card-drop`); the countdown at 3.2 rem, the final crown at 3.6 rem and the handoff's glasses at 3.8 rem | thematic colours of the K card and the deck; the figure is read across the table (D-30), the crown and the glasses are heroes compacted so the buttons stay on screen with six players (C-8, C-9) (allowlisted) |
| La clave (`labs/code/style.css`) | the sky's tinted stars and the cards' sheen (`--cl-*` at the top of the sheet); the cover's 🔐 at 4 rem and the padlock beside the title at 2.6 rem; the result's trophy at 3.6 rem and the opened code at 2.4 rem | thematic board colours (C-1); heroes' emoji and a figure read at a glance (D-30), above the text steps (allowlisted) |
| Dominorama (`labs/dominorama/style.css`) | the dominoes' ivory, edge, middle line and dots (`--dm-*` at the top of the sheet); its own night (`--bg1…3`, `--fondo` redeclared on `body`) | thematic board colours (C-1); custom properties, not hits |
| Números explosivos (lab) | the title's bomb emoji at 2.3 rem (`.titulo-ne .bomba`); the demo's «¡Limpio!» at 2.4 rem (`.demo-rotulo`); the explosion's light `--ne-luz`, `--ne-halo`; `--ne-mal` (#ff8a8a, an error written on the page: the notice, Give up armed, a bad stamp) | the emoji sits with the title; «¡Limpio!» fills the space the demo board leaves (C-8); the flash's white core and warm halo colour only the board's effects; `--red` is about 3.5:1 on this night, the soft red (Loteo's and Rutas rotas' alert) is 7:1 |
| Aletazo (lab) | the cover's 🐤 and, on a short phone, the title at 2.2 rem; the stage's sky `--aletazo-cielo` and the hint's drop `--aletazo-sombra` | the card keeps 🐤 Jugar in view at 320×568 (U-39); the sky and the drop are the stage's, under the canvas |
| Stack (lab) | the cover's 🗼 at 2.2 rem (`.titulo-torre .logo`); the last word over the tower at 2.2 rem (`.aviso-torre.final`); the fade mask's opaque stop `--torre-opaco` | the emoji sits with the title; the end reads above the streak's 2 rem; a mask reads only alpha |
| The lab's experiments bar (`labs/experiments.css`) | its surface `--barra-fondo` (near-black at 90 %) | the bar floats over the splash demo and the real home page: darker than any page's night so it reads over all of them |
| Tren en Vilo's lab sheet (`labs/bridges/style.css`) | the planks' wood and steel and the strain gauge's plate (`--tv-*` at the top of the sheet); the cover's train at 2.3 rem; a plank's 3 px corner | thematic board colours (C-1); the train is drawn to the title's height; a plank is nearly square, the 8 px step makes it a pill (allowlisted) |
| 🚇 Rutas rotas (`cup/games/routes`) | `--rr-noche` (the board at night, #0b0f1d), `--rr-sombra` (its drop, black at 40 %), `--rr-alerta` (a soft red, #ff8a8a: the last minute, Give up armed, a bad stamp) | the subway map's own colours, declared at the top of its sheet (C-1) |
| The owner's panel (`panel/style.css`) | `--pn-fila` (a row's well, black at 22 %), `--pn-pestana` (the campaign kinds' tabs, black at 18 %), `--pn-marco` (the card preview's phone frame, `#000`); the sign-in 🔐 at 4 rem; the hour chart's 0.65 rem labels and its bars' 4 px top corners; the legend swatch's 3 px corner; the campaign strip's 30 px axis offset and the date's 40 px room for its ✕ | the owner's page, not a game: its wells sit a shade off `--well`; the hour chart has 24 columns of ~11 px at 320 px; the offsets are other elements' sizes (allowlisted) |

(The table grows as migrations meet a legitimate exception; the measure of phase 2 found none that
was a whole file. The rows above are the first entries of the allowlist, read from that measure:
every other hit is a migration, not an escape. A 4 px tail used by three bubbles and a podium is a
candidate scale step, `--r-4`: a decision, not an allowlist entry forever.)

## 5. Known debts of the system itself

Found while building the components page (phase 3). The 40 px `.back`, the 34 px `.switch` and the
folding panel's ~25 px summary left this list on 2026-11-05: the owner chose a 44 px tap area, grown by an invisible band, nothing moved.

- `base.css` wrote 5, 7 and 11 px paddings and gaps in the chat and a 20 px corner on the install
  bubble: migrated in phase 5 (6, 8 and 12 px; 22 px), with its 67 token colours written as tokens. Its
  rem sizes (0.95, 1.05, 1.15) are the shared components' own: the lint exempts the shared sheets.
- `base.css` writes 14 and 18 px corners, 7 and 11 px paddings and 0.95, 1.05 and 1.15 rem sizes in
  its own components (the chat sheet, the ghost button, the folding panel's summary): the measure of
  phase 2 counted them; they move to a step when base.css is migrated, in phase 5, with screenshots.

## 6. The gate and the migration recipe

**The gate (phase 6, #1188).** Every stylesheet under `public/` is on the tokens: the lint reports 0
hits not allowlisted. `design-lint.test.mjs`, which the `tests` check runs with every `*.test.mjs`,
fails on any hit not in `docs/design-allowlist.json` and on any stale entry;
`node tools/agents/design-lint.mjs --gate` is the same check locally (exit 1). A new hit takes the
token, a thematic `--token` of the game declared at the top of its sheet (§4), or an allowlist entry
with its reason, reviewed by the usability agent. There is no count to keep: zero is the rule.

The recipe below is how every game got there; it still serves a visual change to a game:

From the pilot, Ahorcado (phase 4, #1192; 276 lines, 101 hits before, 0 after). One game per PR.

1. **Measure first.** `node tools/agents/design-lint.mjs public/<game>/style.css` says every hit and
   its fix. Take the "before" with the computed-styles dump and screenshots of the game's screens at
   390 and 320 px (the usability agent's `look.mjs`, or a Playwright dump of `getComputedStyle` of
   every element of the active screen: it tells a 1 px shift apart from a real change).
2. **Delete the shell copies.** Every rule the sheet repeats from the game shell (§2) goes; what the
   game adds on top of a shell component stays as a modifier (`.field--name`, `.seg--src`). If the
   game's copy differed from the shell, the shell wins: list the difference as intended.
3. **Tokens, mechanically.** Colours → the token; a token at an alpha → `rgb(var(--x-rgb) / a)`;
   `rgba(0,0,0,.25/.3)` → `--well`/`--well-deep`; `#fff` as text → `--ink`, as a surface → `--card`
   or an escape; corners → `--r-*`; padding, gap, margin → `--s-*` (an odd value takes the nearer
   step; a negative margin is `calc(-1 * var(--s-18))`); rem sizes → `--fs-*` (the nearer step; a
   board's own letters, like the word of Ahorcado at 2.5 rem, are an escape with their reason).
4. **Run** the lint on the file (zero, or escapes with a reason), `design-lint.mjs --gate`,
   `design-lint.test.mjs`, the game's e2e scripts, and the "after" dump: diff it against the
   "before" and read every property that changed. The list of intended differences goes in the PR
   body with the two screenshots; anything not on the list is a bug.
5. **Write it down:** the game's doc notes the migration; the changelog entry says what moved.

What the pilot taught: the copies were not identical (two paddings for `.toggle-row`, two input
fonts for `.player-row`, `.seg` with and without a 44 px floor), so step 2 is where the eye is
needed; step 3 is mechanical and takes minutes; the dump in step 4 caught every 1 px shift. One
game of Ahorcado's size takes one session.
