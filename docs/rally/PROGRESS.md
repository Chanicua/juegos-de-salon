# Rally: where it stands

The one page a session reads to know what to do next, and the one it updates in every PR: tick the
phase, answer the decisions that were answered, add a line to the log. Keep it short; the design is
in the other files.

## Now

- **The redesign** ([redesign.md](redesign.md), the owner, 2026-11-28): the review, decisions 15 to 22 and the plan in phases A0 to C4. Layers A and B are built one PR per phase, in one go.
- **Next phase**: layers A and B are built (B1 · Your car the last); the owner plays them on the lab before the next round.
- **Code**: `public/labs/drift/` (spec: [docs/games/drift.md](../games/drift.md)), from [#1928](https://github.com/ellokojavi/juegos-de-salon/pull/1928).
- **Name**: Derrape / Drift / Derrapagem 🏁, id `drift` (decision 1)

## Phases

| Phase | What | Status | PR |
|---|---|---|---|
| 1.0 | Concept sign-off | done | [#1926](https://github.com/ellokojavi/juegos-de-salon/pull/1926) |
| 1.1 | Grey-box drive in the lab | done (the owner drove it, 2026-11-26) | [#1928](https://github.com/ellokojavi/juegos-de-salon/pull/1928) |
| 1.2 | The feel round | done (the owner, 2026-11-26: «Me gusta») | [#1940](https://github.com/ellokojavi/juegos-de-salon/pull/1940) |
| 1.3 | Stages | in progress: closed circuits of about a minute, their standards, the generator and the weekly rotation | |
| 1.4 | The look and the sound | in progress, before 1.3 (the owner's order): the look, crashes and lives in [#1941](https://github.com/ellokojavi/juegos-de-salon/pull/1941); forks, ramps, pads | [#1946](https://github.com/ellokojavi/juegos-de-salon/pull/1946) |
| 1.5 | Ghost, ranking, share, memory | not started | |
| 1.6 | The lab verdict | not started | |
| 2.0 | Renderer spike and decision | in progress: renderer A built (the recommended); its measurements on the owner's phone owed | |
| 2.1 | The second scene, grey | done, already dressed: a 2D/3D choice on the cover (the owner, 2026-11-27) | |
| 2.2 | The camera round | | |
| 2.3 | The world | in progress: road, forks, props, crowds, grandstands, hills, fog, baked shadows, the three settings; no elevation on the road yet | |
| 2.4 | Effects and the safety net | | |
| 2.5 | The verdict | | |
| 3.x | Increments, one at a time ([path-3-full.md](path-3-full.md)) | waits for 2.5 and the owner's pick | |
| A0–C4 | The redesign ([redesign.md](redesign.md)): its phases and their status are kept there | A0, A1, A2 built | |

Status is one of: not started, in progress, done, dropped (with the reason in the log).

## The owner's decisions

Ask only the ones the next phase needs, as one-tap choices, recommended option first. Write the
answer and its date here; a decision that sets a policy someone could undo also gets its D-n.

| # | Decision | Needed | Recommended | Answer |
|---|---|---|---|---|
| 1 | The name the player reads, in es, en and pt, and its emoji. The folder and id follow it (C-20). | before 1.1 | «Rally» in all three (then it joins `SAME_NAME`), 🏁. A name of our own, like Aletazo, is more in the site's voice if the owner has one. | **Derrape** (es), **Drift** (en), **Derrapagem** (pt), 🏁; id `drift`. 2026-11-25 |
| 2 | Where the clip came from, so the cover can credit the game that inspired it. | before 1.1 | Ask for the link. Unknown is an acceptable answer: then no credit. | Unknown: the cover credits nothing. 2026-11-25 |
| 3 | Stage length. | before 1.1 | 8 to 10 gates, 60 to 90 seconds. The clip's is 20 gates and about three and a half minutes. | The recommended: 8 to 10 gates, 60 to 90 seconds. 2026-11-25 |
| 4 | The view: the world turns so the car points up, or the map stays fixed. | in 1.2, by playing both | The world turns, damped. | **The world turns** (the follow view): the fixed map «no anda bien», the owner, 2026-11-26. **Then the fixed map** by default: «que la cámara esté con mapa fijo», the owner, 2026-11-27 |
| 5 | Controls: two halves with auto-throttle, or something else. | in 1.2, by playing | Two halves, auto-throttle. | Not auto-throttle (the owner, 2026-11-26: it pulls all the time and braking into a bend is impossible). **Wheel and pedal** (default), with one finger in 🔧; the brake held when stopped reverses. «Me gusta», 2026-11-26 |
| 6 | Penalties: a missed gate and a reset. | in 1.3 | +10 s and +5 s. | The recommended: +10 s and +5 s. 2026-11-26 |
| 7 | How often the stage changes. | before 1.3 | One stage a week, the same for everyone. | **One circuit a week**, the same for everyone. 2026-11-27 |
| 8 | Does the game record scores in Rankings? | before 1.5 | Yes: the table `drift`, score 0 to 100 against par, then time. | **Yes, by time** (the week's circuit). 2026-11-27 |
| 9 | The bar for the lab verdict. | before 1.6 | Half or more of the testers who finish a run start a second one in the same visit, over at least 10 testers. | |
| 10 | After 1.6: launch, iterate, park, or path 2. | at 1.6 | Depends on the number. | |
| 11 | The renderer for path 2: our own small WebGL renderer, or Three.js vendored. | at 2.0, with measurements | Our own. | |
| 12 | After 2.5: is 3D the default, an option, or parked. | at 2.5 | Depends on the number. | |
| 13 | The ghost raced by default. | before 1.5 | The next one up the ranking. | **The next one up the ranking**; the leader races their own record made faster. 2026-11-27 |
| 14 | How much faster the leader's ghost is than their record. | before 1.5 | 2 %. | **1 %**. 2026-11-27 |
| 15 | What the game rewards (the redesign). | at the review | The drift charges a turbo. | **The drift charges a turbo**, the time still ranks. 2026-11-28 |
| 16 | The main view. | at the review | 3D; 2D frozen as the fallback. | **3D**; 2D the fallback, in 🔧 to compare. 2026-11-28 |
| 17 | The controls for a first-time player. | at the review | Simple (one finger steers, auto-throttle, a second finger brakes and drifts) + Pro (wheel and pedal). | **Simple + Pro**, picked on the cover, one ranking. 2026-11-28 |
| 18 | The race's shape. | at the review | 3 laps of about 20 s. | **3 laps of about 30 s**. 2026-11-28 |
| 19 | Which mechanics stay. | at the review | Ramps, relief, forks without tokens. | **Ramps, relief and forks**; pads, lives, tokens and rain dropped. 2026-11-28 |
| 20 | How often the circuit changes. | at the review | Weekly for the ranking + a circuit of the day for La Copa, Uno al día and Duels. | **The recommended**. 2026-11-28 |
| 21 | The player's car. | at the review | Colour and number. | **Colour and number**. 2026-11-28 |
| 22 | Where it lives on the site. | at the review | Ranking with ghosts, Duels, La Copa, Uno al día. | **All four**. 2026-11-28 |

## Later (ideas that came up and are not in the current phase)

A feature that tempts a phase beyond its exit list is written here instead of built.

- Tilt steering (the phone as the wheel): needs a motion permission on iPhone; try only if the thumb schemes fail.
- The shared 3, 2, 1 before a run: off in the lab since the owner asked (2026-11-27, `COUNTDOWN` in game.js); decide before a launch whether it comes back.
- A handbrake on touch (today only the keyboard's space): if the feel round shows slides need it.
- From the owner's track ideas (2026-11-27), not built: shortcuts as risk and reward (the forks are a first step), climbs and descents (elevation: path 2 or 3), tyre wear and pit stops (a stage is 60 to 90 s), weather that changes during a stage.

## Log

Newest first. One or two lines: the date (Pacific), what happened, what changed in the design.

- **2026-11-28** · A4 · Laps and pools: every circuit raced three times, about 30 s a lap (races of 78 to 90 s, 4 or 5 gates a lap); a weekly pool of 12 and a daily pool of 28, the day's loaded only when needed; the HUD counts the laps, shows each lap's time (the best in gold) and the split against the ghost at every gate. A short lap has room for a ramp or a fork, so the pool takes turns; a ramp's room is its flight at the speed the car really takes it.
- **2026-11-28** · A5 · Sound: `audio.js` synthesises the race with Web Audio, no file to load: an engine through six gears whose pitch drops at each change, the skid as the tyres slide (louder drifting), gravel under the tyres, a crowd swelling past the stands and fans, and a whoosh for the turbo, a blip per drift level, a thump on landing and a crunch on a crash. It follows the site's sound switch and is silent while paused or off the stage.
- **2026-11-28** · A6 · Result and share: the result lists the three laps (the best in gold) and a score from 0 to 100 against par (100 at gold, 70 at bronze), and shows one square per stretch, a line a lap: 🟩 as fast as the record or faster, 🟨 under 0.3 s slower, 🟥 slower or a gate missed (against the intermediate until there is a record). The share carries the score and the squares. A ghost now keeps the race clock at each gate.
- **2026-11-28** · B1 · Your car: a panel on the cover, under the rules, picks the car's colour (pink, red, orange, green, blue or black) and its number (1 to 99, typed or with − and +), kept on this phone and drawn as the car races. Both views paint it: the number on a white roundel on the roof in 2D, on the doors in 3D; the record's ghost is the same car; the minimap's dot takes the colour.
- **2026-11-28** · Reverse on Pro (the owner: «el modo avanzado de control no permite reversa»): the pedal reached full brake only 75 px down, so a short slide backed the car up too slowly to feel; it now reaches full brake, and stopped full reverse, 45 px down (`PEDAL_TRAVEL`), and its gauge shows «R» while backing up.
- **2026-11-28** · A3 · Simple + Pro: the cover offers Simple (the default: a finger held drives and steers, a second finger held brakes, a tap of it drifts; no drift starts by itself) and Pro (the wheel and pedal), kept for both views. The simulated drivers on Simple found the shape (a brake that drifted threw novices off the road) and a jump thrown into a gentle bend at turbo speed; jumps now need straight road over their flight (7 circuits drawn again). Both controls calibrated and tested.
- **2026-11-28** · A2 · The drift turbo: one finger more is the handbrake; pulled into a bend it starts a drift the car holds (the wheel's path up to 1.25 × the grip, its nose 18° ahead); drifting charges three levels and straightening on the throttle fires a turbo of that level (gauge, sparks, flame in its colour). The expert driver drifts (gold needs it); paces solved again.
- **2026-11-28** · A1 · Read the road: the 3D camera higher and further back, its view opening with speed; pace notes (direction and grade 6 to 1) about 2.5 s before each bend in both views; chevron boards outside the tight bends in 3D; the stage fills the screen, with ⏸ to pause and leave.
- **2026-11-28** · The redesign ([redesign.md](redesign.md)): a review of the game for the site, decisions 15 to 22, the plan A0 to C4. A0 built: boost pads, lives, tokens and rain gone (a crash only dents the car), 3D the default view with 2D in 🔧, the circuits regenerated (and checked to reach the pits).

- **2026-11-28** · The finish: past the line the car drives itself into the pits (a hangar with its crew) while the camera swings round to look at it; a flag marshal waves the chequered flag before the line, and grandstands line both sides before and after it. The result follows once the car stands still; a tap skips.
- **2026-11-28** · Dirt, paint and animals (the owner's list): the asphalt's lines stay put and look worn; gravel tops out 15 % under asphalt and slides more (grip 10, slower to straighten); smaller time tokens; dirt patches and tracks wherever gravel meets asphalt; two animals per circuit cross the road, a meeting costs a fifth of the speed and no life. Circuits regenerated, paces recalibrated.
- **2026-11-28** · The ghost's name and one ghost car (the owner: «un nombre arriba de él … si es que es una ruta real de un jugador real»; «me parece ver dos»): a real player's ghost shows their name in a pill over it, a simulated driver's none; in 3D the ghost was drawn see-through in one pass, so its far side and wheels showed through it like a second car, and it filled the screen when just behind the car: now one clean body, fading between the camera and the car.
- **2026-11-28** · Options B and C: medals per circuit (gold at the simulated expert's lap, bronze at the intermediate's, silver halfway) and a picker on the cover for who you race (my record, the intermediate driver, the expert).

- **2026-11-28** · The owner picked option A for more challenge: technical stretches. Every circuit now has chicanes, bends that tighten halfway round, a narrow stretch (5.2 m) and a bend whose grip drops at its apex; the pool was regenerated and recalibrated.

- **2026-11-28** · Gravel faster (the owner: «sigue estando demasiado lento en camino de tierra»): gravel pulls as hard as asphalt (`gravelAccel` 1), the drag only bites near the top speed (`dragPower` 3: 9 s to 58 m/s instead of 15), and its bends hold more (`gripGravel` 14); the autopilot's gravel speed is about 10 % higher on average and 13 % at the top. The circuits regenerated (still about a minute), the simulated drivers' paces solved again, and the air token raised to 4.2 m (a car at the top speed flew over it).

- **2026-11-27** · The owner: reward the player who takes a fork (a spinning «−10» that bursts and takes 10 s off), other such paths, and a ghost of an intermediate run to follow. Tokens on every fork (−10) and in the air past every ramp (−5, only flown fast); the pace driver's ghost until the player has a record. More challenge for skilled players: options proposed to the owner.

- **2026-11-27** · The car modelled like a real one (the owner: «Pule más el diseño del jeep: más realista»): `car3d.js` lofts the body through sixty sections with the arches cut in, a cabin with tumblehome and real glass areas, lamps, grille, exhaust, mirrors, wipers, a roof wing, a livery with the number 17 readable from both sides and rounded tyres with five-spoke rims and brakes; the 2D sprite follows its layout. Only the look.
- **2026-11-27** · The ghost, first part (the owner: «seguir la mejor versión de uno mismo»): your record on each circuit races you, see-through, with the gap on the clock and a dot on the minimap (`ghost.js`). Uploading, the ranking's next one up and the leader's 1 % faster ghost come next.
- **2026-11-27** · The owner: the forks were too short, pieces were not organically joined, and gentler bends were missing. The road now eases from piece to piece (`EASE`), most long straights bend into wide sweepers, and each fork is a second road of 220 to 400 m round a bend (a gravel cut or an asphalt sweep), its gates standing on both roads. Pool regenerated; the calibration holds.

- **2026-11-27** · The calibration (the owner: an expert in a reasonable time, an intermediate in 1.5× with no crash, a novice in 2× with no crash): simulated people on every circuit (`drift-humans.mjs`, held by its test). The steering got a curve (half as much turn for small thumb movements), ramps need about 155 m of straight after them, and crests 90 m.
- **2026-11-27** · The owner: relief on the road (hills, crests that throw the car, dips, whoops: `relief.js`), gravel as fast as asphalt but slower to get there, the fixed map by default, and the road drawn in one piece (2D ribbons, hairpins widening smoothly, no seams at forks or the start line).
- **2026-11-27** · The owner: circuits of about a minute, closed; the generation and rotation with written standards; then a ghost to beat (the next one up the ranking, or the leader's record made 1 % faster). Decisions 7 (one circuit a week), 8 (a ranking by time), 13 and 14 answered. Built: 12 generated circuits replace the three hand-made stages (core section 4 holds the standards).

- **2026-11-27** · The crowd comes alive (the owner: «movimiento al público … serpentina»): fans jump and throw their arms up as the car nears, grandstands rise in a wave, and each crowd bursts into confetti and streamers once per pass (`cheer.js`, both views; none with reduced motion).
- **2026-11-27** · A small map in the race's corner (the owner: «cuánto va quedando para terminar el circuito»): the circuit, what is driven in yellow, the car as a dot; 2D and 3D.
- **2026-11-27** · The car becomes a rally car (the owner: «una especie de auto de rally», before the track gets relief): `car3d.js` and the 2D sprite; the fans, trees, bales, rocks, bushes and grandstands get more detail (`props3d.js`, heights above a `z` for the relief). Positions and solids unchanged.
- **2026-11-27** · The owner: circuits of about a minute, closed; the generation and rotation with written standards; then a ghost to beat (the next one up the ranking, or the leader's record made 1 % faster). Decisions 7 (one circuit a week), 8 (a ranking by time), 13 and 14 answered. Built: 12 generated circuits replace the three hand-made stages (core section 4 holds the standards).
- **2026-11-27** · More definition everywhere (the owner: «Mejora notoriamente la calidad de todas las gráficas»): textured ground, shoulder and road and a detailed car sprite in 2D; lighting with highlights, grain, a modelled car and roadside tufts in 3D.
- **2026-11-27** · The owner on the 3D view: the camera no longer turns in reverse; one finger by default and acceleration 18 (3D only: each view now has its own values and controls, as path 2 allows); a top-speed control whose default sits at a quarter of its bar; the wheels turn as the car runs.

- **2026-11-27** · The owner asked for a higher top speed: 42/50 → 52/62 m/s (gravel/asphalt), accel kept at 10 (at 12 the car reached a bend faster and braking in it straightened the nose, which the e2e check caught). The lock now narrows up to a fixed `lockSpeed` (42 m/s) instead of the top speed, so the steering feels as before; the `split` stage's first straight grew 80 m to stay over 60 s.

- **2026-11-27** · The owner brought path 2 forward: «Hagamos esta versión 3D simplemente una variante del juego en la portada», to feel both. The cover offers «🗺️ Vista 2D» / «🚗 Vista 3D»; `scene3d.js` on our own WebGL renderer (`gl3d.js`, option A) draws the same stage from behind the car, and a phone without WebGL plays 2D. The owner is still not at ease with how the car accelerates, brakes, slides and turns: polished as we go.

- **2026-11-27** · The owner sent track ideas (layout archetypes, surface changes, rain, shortcuts) and said «Probemos en el juego», adding people and grandstands. Built in the lab, ahead of 1.3: a surface per stretch of road (`zones`), wet stages (`weather`), two stages to compare with the first (`split`, fast asphalt then technical gravel; `rain`, technical on wet asphalt), picked in 🔧, and crowds behind straw bales at tight bends plus grandstands at the start and finish. For 1.3: the generator can draw stages by archetype and with zones.

- **2026-11-27** · The owner removed the countdown for testing (three seconds on every change): `COUNTDOWN = false` in game.js; the clock already waits for the first throttle, and a resumed run now does too.

- **2026-11-27** · The owner: boosted, the car could not be steered, and a pad must be followed by a long straight. The grip now grows with the speed past the top, so a boosted car turns as at its top speed; a test holds every pad to 130 m of straight; the first stage's straights after its pads grew (S80 → S150, S100 → S170) and the hairpin fork lost its pad.

- **2026-11-27** · The owner's settings became the defaults (follow view, thumb travel 75 px, 40 m in view). For vertigo: top 42/50 m/s (was 30/36), accel 10, brake 20, side streaks. No dust on asphalt itself. New on the stages: forks (two on the first stage), ramps (fly, land unharmed) and boost pads. Design in core section 5.

- **2026-11-27** · The owner asked to turn harder: lock 32°/9° → 40°/14°, `overSteer` 2.2 → 3.0, grip gravel 9 → 11 and asphalt 14 → 16, `align` 2.5 → 3.0 (so a slide still ends in half a second). At 25 m/s the car now turns about two thirds faster.

- **2026-11-26** · The owner asked for faster reverse (now 14 m/s) and crashes: solid trees and rocks, 10 lives, an impact animation and progressive damage (dents, cracked glass, a dead headlight, a hanging bumper, smoke, a flame, a scorched shell). Design in core section 5; in 1.3 the stage generator must commit the solids with each stage.

- **2026-11-26** · Asked decision 7 (how often the stage changes), the owner answered «Mejoremos las gráficas primero»: 1.4's look goes before 1.3, decision 7 waits for 1.3. Penalties kept (+10 s, +5 s). The look: three settings with seeded scenery, a car with stripes and lights, tyre tracks, dust; the car is drawn over the props so a crown never hides it.

- **2026-11-26** · 1.2 done: the owner drove round 1 with the gauges, reverse and the closer camera and said «Me gusta. Continuemos con el desarrollo». The values in the code are the defaults.

- **2026-11-26** · Round 1, second change: the pressed thumb hid its own control (the owner). Each
  thumb's gauge is now drawn just above it, and the car shows the input (front wheels, brake lights).
  Then the owner asked for reverse (the brake held with the car stopped) and more zoom (50 m in view, was 70).

- **2026-11-26** · The owner drove 1.1 (exit met): the fixed map does not work, and auto-throttle is too
  restrictive (no braking while turning). Feel round 1: two new analogue schemes, wheel and pedal
  (default) and one finger; auto-throttle kept only to compare. Design changed in core.md section 6.

- **2026-11-25** · Phase 1.1 built: the grey-box drive in `/labs/drift/` (engine with 17 node tests,
  scheme A and keys, the 2D scene, the tuning panel, e2e). Design changed in core.md section 3: the
  plain grip model spun the car at full lock; the fix is described there and in `docs/games/drift.md`. The 1.0 PR had left this file's "Now" stale; fixed.

- **2026-11-25** · Phase 1.0 done: the owner named the game Derrape / Drift / Derrapagem 🏁 (id
  `drift`, so every code path in these docs now says `drift`), declared the clip's source unknown
  (no credit) and took the 8 to 10 gate stage. The plan folder stays `docs/rally/`.

- **2026-11-25** · The concept: the owner sent a clip of a low-poly 3D rally game and asked how hard
  it would be. Three paths written, path 1 recommended. No code.
