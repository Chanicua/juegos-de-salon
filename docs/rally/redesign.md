# The redesign: Derrape as a game for Juegos de Salón

> Agreed with the owner on 2026-11-28, after a deep review of the game as built (asked in Spanish:
> «haz un análisis profundo de derrape y propón cambios sustanciales … con el propósito de que sea un
> juego exitoso en el contexto de Juegos de Salón»). The owner answered eight questions and chose to
> build layers A and B in one go, one PR per phase. This page is the design and the plan;
> [PROGRESS.md](PROGRESS.md) keeps where it stands, and `docs/games/drift.md` what is built.

## Why: what the review found

1. **The road ahead could not be read.** In 2D the camera showed about 40 m ahead: 0.65 s at the
   top speed. In 3D the car took a third of the screen and hid the road. A first-time player drove
   from memory, which is why the novice needed twice the expert's time.
2. **The game was called Derrape and drifting gave nothing.** Only the time counted, and a slide only
   cost speed.
3. **Many mechanics, no centre**: ten lives with damage, −10/−5 tokens, boost pads, ramps, relief,
   forks, chicanes, rain, narrow stretches. Each had its reason; together they did not say what to master.
4. **Two analogue thumbs** were the only way to play: perfect for an expert, a wall for someone who
   picks up the phone at a party for the first time.
5. **No sound of its own** (no engine, no skid): half of how a racing game feels.
6. **No social layer yet** (ranking, Duels, La Copa, Uno al día), which is what makes this site work.
7. **Two renderers at the same level** doubled the cost of every change.

## The definitions (the owner's answers)

| # | Subject | Decision |
|---|---|---|
| 15 | The core | **The drift charges a turbo.** The time still ranks, but a long, clean slide through a bend charges a meter that fires a boost out of the bend: style is how time is won. |
| 16 | The view | **3D is the game.** The 2D view from above is its fallback for a phone without WebGL, frozen: it gets only what it needs to stay playable and fair. The lab's 🔧 panel still offers it to compare. |
| 17 | The controls | **Simple by default, Pro to choose.** Simple: one finger slides to steer and the car accelerates by itself; a second finger held brakes and drifts (so braking into a bend while turning works). Pro: the wheel and pedal. Picked on the cover; one ranking for both. |
| 18 | The race | **Three laps of about 30 s** (about 90 s in all, inside decision 3's 60 to 90 s): the player learns the circuit inside the run, and a best lap is something to show. |
| 19 | The mechanics | **Kept: ramps, relief and forks** (a fork without its token: the shortcut is its own reward). **Dropped: boost pads, lives, tokens and rain.** A crash costs the time it costs; the damage stays as a look. |
| 20 | The circuits | **One a week and one a day.** The week's circuit for the ranking and the ghosts; a circuit of the day, from a larger pool made by the same generator, for La Copa, Uno al día and Duels. |
| 21 | The car | **Colour and number**, chosen on the cover, worn by the player's car and their ghost. Only the look: it never changes how the car drives. |
| 22 | The site | **All four**: the weekly ranking with ghosts, Duels, La Copa and Uno al día. |

## The plan

Every phase is one PR, all in the lab (`public/labs/drift/`, D-395, D-617): nothing a player sees
changes until the owner launches the game. Layers A and B are built in one go (the owner's choice);
layer C waits for the lab verdict.

| Phase | What | Status |
|---|---|---|
| **A0 · Record and clean** | This page. Boost pads, lives (and the wreck), tokens and rain leave the engine, the generator, both scenes, the HUD and the texts; crashes only dent the car. 3D is the default view and the cover's 2D/3D choice moves into the 🔧 panel. The generator gains standard 12 (the pits reached after the finish). | built |
| **A1 · Read the road** | The 3D camera higher and further back, the car smaller on screen, the field of view opening with speed. **Pace notes**: the next bend's direction and grade (6 flat out … 1 a hairpin) in the HUD about 2.5 s before it, in both views; chevron boards on the outside of tight bends in 3D. The stage fills the screen, with ⏸ to pause and leave. | built |
| **A2 · The drift turbo** | The engine charges a meter while the car slides within a band of angle at speed on the road; leaving the slide on the throttle fires a turbo of three levels (blue, orange, purple sparks). A HUD gauge; the autopilot and the simulated drivers learn to use it, so par, the medals and the pace driver include it. | built: the drift is a state of its own (the wheel's path up to 1.25 × the grip, the nose 18° ahead), entered with one finger more (the handbrake); the expert drifts, so gold needs it |
| **A3 · Simple + Pro** | The Simple scheme (one finger steers, the car accelerates, a second finger brakes and drifts), the cover's choice, the hints and rules for each, and the calibration of the three simulated drivers on both. | built: a second finger held brakes and a tap of it drifts (with Simple a slide never drifts by itself); jumps need straight road over their flight, so 7 of the 12 circuits were drawn again; both controls calibrated and tested |
| **A4 · Laps and pools** | The generator draws laps of about 30 s raced three times: a weekly pool and a daily pool, loaded only when needed. The lap counter, the best lap and the splits against the ghost. | built: 12 weekly and 28 daily circuits, races of 78 to 90 s; a ramp or a fork each (in turns), one animal; calibrated on both controls |
| **A5 · Sound** | All synthesised: an engine whose pitch follows the speed through its gears, the skid, gravel under the tyres, the turbo, landings, the crowd. It follows the site's sound switch. | built: `audio.js`, six gears, its own AudioContext woken at the first touch; silent when muted, paused or off the stage |
| **A6 · Result and share** | The medals (already built) with the lap times and the best lap, a 0 to 100 score against par for La Copa later, and a share text with one square per sector (🟩 🟨 🟥 against the player's best), as a daily puzzle shares. | built: `result.js`; the laps under the time (the best in gold), the score under the medal, the squares one line a lap against the record (or the intermediate until there is one); a ghost now keeps its gate times |
| **B1 · Your car** | Colour and number on the cover, kept on the phone, on the car in both views and on its ghost. | built: `livery.js`; six colours and 1 to 99 under the rules on the cover, the car drawn as it races; the number on the roof in 2D and on the doors in 3D; the minimap's dot in the car's colour |
| — | **The lab verdict** | The owner plays layers A and B on the phone; decision 9 (the bar) is asked then. |
| **C1 · Ranking and uploaded ghosts** | The table `drift` by week; ghosts uploaded (Firebase rules and the privacy page: a 🔴 PR the owner approves); the next one up by default, the leader's record 1 % faster (decisions 13, 14). | after the verdict |
| **C2 · Duels** | Challenge a friend on the day's circuit: they race your ghost (D-603). | after the verdict |
| **C3 · Launch** | The `launch-game` playbook. | after the verdict |
| **C4 · La Copa and Uno al día** | A day of a cup, or of the daily deck, is Derrape: one try, scored 0 to 100 against par. Each its own PR. | after the launch |

## What stays out

The same as [README.md](README.md): no live multiplayer, no upgrades or currencies, no unlocks (the
livery is chosen, never earned), no track editor, nothing that costs per use.
