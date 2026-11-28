# 🏁 Derrape (Drift, lab, in Juegos en prueba)

A one-player rally time trial: the car drives down a dirt stage seen from above, through numbered
gates, against the clock. The player reads **Derrape** (es), **Drift** (en), **Derrapagem** (pt); the id
is `drift` (C-20, the owner, 2026-11-25). The original design is in [docs/rally/](../rally/README.md);
this file describes **what is built**, and the plan keeps **what is next** (D-213).

Since 2026-11-28 the game follows **the redesign** ([docs/rally/redesign.md](../rally/redesign.md)):
3D is the game and 2D its fallback, the drift will charge a turbo, Simple and Pro controls, three laps,
and no boost pads, lives, tokens or rain (phase A0, built).

## Resumen

- **Where:** `/labs/drift/`, behind the lab's door (D-281, D-395), `noindex`, its card in /labs/'s
  🎲 Juegos en prueba. Not in `games.js` while it is in the lab. Id `drift` in the usage signal and in
  `localStorage` (`juegos-de-salon:drift:session`, the run; `juegos-de-salon:drift:tuning`, the lab's
  tuning panel; `juegos-de-salon:drift:ghost:<circuit>`, the record run, `ghost.js`). Its facts are in `game.json`.
- **For whom:** one player, on a phone held upright, or a keyboard. In es, en and pt.
- **Hook:** `window.__drift` (`g`, the engine's state; `S`, the loop's; `autopilot(on)`, `pause()`,
  `unpause()`, `reset()`, `drive()` to finish the run at once).

## Reglas

- Pass every gate to the finish in the shortest time.
- **The controls** (the redesign A3, decision 17): the cover offers two, kept on the phone for both
  views (`#controls-pick`, `view.scheme` and `view.scheme3d`; a save from before takes Simple once,
  `VIEW_VERSION` 4). **Simple**, the default: one finger anywhere, held, drives the car on by itself and
  slides sideways to steer (its gauge above it); a second finger held brakes to the floor; a tap of it
  (lifted within 0.2 s) pulls the handbrake for 0.25 s after, so tapped while turning into a bend it
  starts a drift. With Simple a slide never becomes a drift by itself (`onPurpose`): only the tap starts
  one. **Pro** is the wheel and pedal below. The simulated drivers chose Simple's shape: when every brake
  (or the start of every brake) pulled the handbrake, or a slide drifted by itself, the novice braking in
  a bend was thrown into drifts and off the road in up to 8 laps of 39.
- **Wheel and pedal** («Pro»; the default from the owner's first drive, 2026-11-26, to the redesign A3): the left thumb lands
  anywhere on the left half and slides sideways to steer; the right thumb on the right half is the
  pedal: held, it accelerates; slid down from where it landed, it eases off and then brakes. Lifting
  lets the car roll. Held down with the car stopped, the brake is reverse (`reverseAccel`, `topReverse`, white lights). A gauge just above each thumb, where the thumb does not cover it, shows what it does: the wheel a bar with a knob, the pedal a bar green above and red below; the car shows it too, with its front wheels turned and its brake lights. Both are analogue, so braking into a bend while
  turning works. The lab's tuning panel also offers **one finger** (a stick: sideways steers, up
  accelerates, down brakes) and the 1.1 **self-accelerating** halves, to compare. On a keyboard: ←/→
  or A/D steer, ↑/W accelerates, ↓/S brakes, space is the handbrake.
- A missed gate (driven past by more than a car length without crossing it) adds 10 s; the ↺ button
  puts the car back on the road, stopped, for 5 s. ↺ lights up after 3 s off the road or the wrong way.
- Off the road the car is slower and slides more; there are no walls.
- Trees, rocks, stumps and bales are solid: the car bounces off them and loses most of its speed, and a
  hard hit dents it (only a look). There are no lives: a crash costs the time it costs.
- **The drift and its turbo** (`engine.js`, the redesign A2, decision 15): with Simple a tap of a
  second finger, and with the others one finger more than the controls use, held (a second with «Un
  dedo», a third with the wheel and pedal; space on a keyboard), is the handbrake. Pulled going into a bend at speed with the wheel turned (or a slide of 7° already), it
  starts a drift: the car follows the path the wheel asks for, up to 1.25 × the grip, with the nose
  leading it by up to 18°; the throttle carries it, braking slows it and keeps it. It ends when the wheel
  straightens or turns out of it for 0.25 s, both pedals are let go, the car leaves the road or slows;
  the nose then swings most of the way back to the travel. Drifting charges a gauge under the pace
  note through three levels (0.45, 1 and 1.7 s: blue, orange, purple, as the sparks from the rear
  wheels); out of the slide on the throttle the level reached fires the turbo (0.5, 0.85 or 1.25 s of a
  push to 1.25 × the top speed, its flame the level's colour); braking ends it. Off the throttle, off the
  road or in a crash the charge is lost. The 🔧 panel tunes `driftGrip`, `driftAngle`, `boostTop`, `boostAccel`.
- **Pace notes** (`notes.js`, the redesign A1): about 2.5 s before each bend (at least 60 m), a note
  under the clock reads its direction and grade, from 6 (nearly flat out, a radius of 150 m or more) to
  1 (a hairpin, under 24 m), with an arrow bent as far as the bend turns; «!» when it tightens, and the
  next one beside it when it follows within 45 m. Grades 2 and 1 are yellow, and in 3D red chevron
  boards stand on their outside. The note's `aria-label` says it in words («3 izquierda, y luego 4 derecha»).
- The clock starts with the first throttle after the 3, 2, 1 (the car waits on the line until then) and counts in engine steps, so a slow
  phone plays in slow motion and never gets a different time. The final time is the clock plus the
  penalties.

## Modos

One: alone (`solo`). `?test` plays the three-gate test stage instead of the real one.

## Flujo

Cover (resume panel, «🏁 Jugar», how to play, the footer) → the shared 3, 2, 1 → the stage, the whole
screen while racing, clear of the notch (the clock, the penalties, «Puerta n de N», the pace note, ⏸, ↺,
and 🔧 with a lab key; ⏸ pauses, and the pause's «‹ Volver» leads to the cover, which offers to continue; each half's hint, «👈 👉 Desliza para girar» and
«👆 Mantén: aceleras / 👇 Bájalo: frenas», until the first touch) → the result (the final time, the clock and penalties in one line, «Jugar otra
vez», Share through `compartir.js`, the exit to the lab from `fin.js`, C-19).

## The code

- `engine.js`: the pure engine (no DOM, clock or randomness): the car model, the track built from
  pieces, gates, penalties, reset, the autopilot, snapshot and restore. Axes: metres, seconds,
  radians; x east, y north, a heading counter-clockwise from +x. Every tuning value is in `TUNING`.
- `tracks.js`: the three-gate `test` stage as a piece list (about 13 s for the autopilot, `?test`), the generated circuits (`circuits.js`, below), `STAGES` and `circuitFor(ms)`. The hand-made stages `first`, `split` and `rain` were replaced by the circuits (2026-11-27); their ideas (an asphalt stretch on gravel, rain) live on as standards of the generator.
- Surfaces: each centreline point carries its surface (`sf`), a fork its own (`surface`: a gravel cut, an asphalt sweep) or the main road's;
  `gripOf(surface)` and `topOf(surface)` are the one place they are read. The scene draws each
  stretch in its surface's look (the setting's own road for its surface, the other's usual look
  where the stage changes, edge to edge). Rain left with the redesign (decision 19).
- `input.js`: the touch schemes (`simple`, `wheel`, `stick`, `auto`), relative to where each thumb lands and analogue, and the keyboard, into `{ steer, throttle, brake, handbrake }`; it draws the thumbs' gauges (`.dr-touch`) just above each thumb.
- The calibration (the owner, 2026-11-27: «Calibra los controles para que un usuario humano con alta sensibilidad pueda completarlo en un tiempo imperfecto pero razonable, que un usuario humano intermedio lo termine en 50 % más del tiempo sin chocar y que un humano novicio pueda lograr completar sin chocar pero en el doble de tiempo»). `tools/generators/drift-humans.mjs` drives the real engine with simulated people (a delay before the thumb answers, a hand speed, a thumb that wobbles a few px, how far ahead they look, how much of their delay they anticipate, and the pace they dare) through the real controls' arithmetic, on every circuit in both views, and solves the pace that gives the intermediate and the novice 1.5× and 2× the expert's time; `drift-humans.test.mjs` holds the game to it (the expert within 15 % of par and crashing in few laps; the intermediate and the novice with no crash and no missed gate). What it found and changed: the thumb's wobble turned into steering ran novices off the road, so the steering follows a curve (`curve` in `input.js`, `SOFT` 0.5: the first part of the travel turns half as much, full travel is still full lock); and ramps 30 m before a bend threw experts into hairpins, so a ramp now needs about 155 m of straight after it (generator standard 7). Still open: a very slow novice (0.45 s to react) crashes in 3D, from its acceleration of 18 (the owner's); in 2D it does not.
- `scene.js`: the top-down 2D scene, `escena(canvas) → { draw(g, alpha, view), resize, dispose }`: the road (ruts on gravel, lines on asphalt), the props as sprites drawn once, the car over them (a crown never hides it), tyre tracks while it slides, dust from a fixed pool, the light of the hour as one tint.
- Forks and ramps (core section 5), placed per stage in `tracks.js`; the scene draws the forks as roads and the ramps as wooden wedges (boost pads left with the redesign: the turbo will be earned by drifting, decision 15; `g.boost` stays in the engine for it). Speed (the owner asked for vertigo, then for more): top 62 m/s on asphalt and 53 on gravel, 15 % less, pulling as hard below that (the owner, 2026-11-28: «sigue estando demasiado lento en camino de tierra», then «disminuye la velocidad máxima solo en un 15 % … pero aumenta lo resbaloso»; before, `gravelAccel` 0.75 took 15 s to 58 m/s on gravel): the drag grows as the cube of the share of the top speed (`dragPower` 3), so the car pulls hard nearly to the top, 9 s to 58 m/s with accel 10 in 2D and 5 s with 18 in 3D; gravel also grips less (10 against 16 m/s²) and the car turns back into line slower on it (`gravelAlign` 0.6), so it slides sooner and longer; the steering's lock still narrows up to 42 m/s (`lockSpeed`), so it feels as before; the 🔧 panel goes up to 100 and 120; thin streaks down the sides from 30 m/s (none with reduced motion). No dust on asphalt itself, only at its edge and off it.
- Crashes (core section 5): solid trees, rocks, stumps and hay bales; a crash over 3 m/s dents the car where it struck (the last twelve dents are kept), «💥» rises, and the run goes on: no lives since the redesign (decision 19). `game.js` puts the solids of the setting being drawn on the track (`arm`), so the car hits what the player sees.
- `scene3d.js` and `gl3d.js` (path 2, brought forward by the owner on 2026-11-27): the same race seen from behind the car, the game's view since the redesign (decision 16): `view.scene` is `3d` by default, and a save from before takes it once (`VIEW_VERSION` 3); the 2D view is chosen only in the lab's 🔧 panel («Cómo ves la carrera»). `escena3d(canvas)` has the 2D scene's interface and returns null without WebGL, and then the race is drawn from above. `gl3d.js` is our own small WebGL 1 renderer (matrices, a flat-shaded mesh builder, one shader with one sun and fog; no library). The world is built once per stage and setting from the same data as the 2D scene (roads and forks, `scenery()`'s props, crowds and grandstands, ramps), so a tree is where the car hits it; it is cut into 120 m chunks, one buffer each, drawn only near the camera. The ground rises into hills only farther than 70 m from the road, where nothing is solid. The car leans (roll out of a turn, pitch under braking, a few degrees, eased), turns its front wheels, shows its brake and reverse lights, darkens with each crash and smokes from the seventh. The camera sits 11 m behind and 5.2 m above (since the redesign's A1: the car smaller, the road ahead seen sooner), follows the direction of travel eased over about half a second, and never rolls or shakes; its field of view opens from 58° to 70° with speed, eased over almost a second (half as far with reduced motion). Chevron boards (red, white arrows) stand outside every bend of grade 2 or 1, every 12 m along it, clear of props and grandstands (`chevronBoards`). In reverse the camera holds still. The wheels turn as the car runs (faster than it moves when it pulls away hard). Each view drives with its own values and controls (`tuning.js`: `SCENE_TUNING`, `view.scheme3d`; saved as `tuning` and `tuning3d`): 3D accelerates at 18; both views play with Simple by default (the redesign A3; one finger in 3D from the owner, 2026-11-27, until then), and the cover's rules describe the chosen controls. The panel's «Velocidad máxima» sets gravel's top speed (asphalt's follows in proportion), its default at a quarter of the bar. Not yet in 3D: the crash ring, the speed streaks. The crowd cheers in both views (`cheer.js`, the owner, 2026-11-27: «movimiento al público … serpentina … una sensación explosiva de alegría»): every fan jumps more the nearer the car is and throws its arms up when it is close, the grandstands' tiers rise to their feet in a wave (3D), and each crowd (a bend's fans or a grandstand) bursts once per pass when the car comes within 55 m at over 8 m/s, throwing up confetti that flutters down turning and streamers with long tails. In 3D the fans and tiers are drawn each frame (32 fan variants, calm and cheering) instead of baked into the chunks. With reduced motion nobody jumps and nothing is thrown. The car is a rally hatchback modelled like a real one (`car3d.js`, the owner, 2026-11-27: «una especie de auto de rally», then «más realista»): the body lofted through sixty cross-sections (a rounded plan, the bonnet falling to the nose, the arches cut into the sills), wide flares over the wheels, a cabin with tumblehome and its windscreen, side windows split by the B pillar and hatch glass; headlights, grille and intake, tail lights, plate and exhaust set into the surfaces; a pod of four spotlights, a roof wing with white end plates, mirrors, wipers, door lines, mud flaps, tow hooks, a roof vent and an aerial; two white stripes, a yellow door band, the number 17 on a white plate on each door (drawn the right way round from each side), the sills dark and the flanks dusty; rounded tyres on white five-spoke rims with a brake disc and a red caliper. Every face is turned outward from a reference point, so the flat shading lights it right. The 2D sprite (`car2d.js`) has its windscreen, roof, hatch, wing, mirrors and flares at the same lengths. What stands around the road is drawn by `props3d.js` (`addProp`, `addStand`, every height above the `z` it is given): fans with legs, a jacket, a head with hair or a cap, facing the road, in five poses (arms down, both up, a flag, a phone, hands on hips) and a little taller or shorter; trees with roots and four layers, bales with twine, rocks with pebbles, bushes with flowers, grandstands with seat rails, posts, a front rail and a banner. The 2D fans have the same poses, caps and hair and turn toward the road. Only the look: where things stand and which are solid stays in `scenery.js`, so no par moves. A small map (`minimap.js`, the owner, 2026-11-27: «simple, minimalista … cuánto va quedando») sits under the edge buttons in both views: the circuit's main road north up, the part still to drive faint, the part driven yellow, a white tick at the finish and the car as a dot; the driven share is the car's progress over the lap (0 before the first gate, so the start line is not read as the finish). The ghost (`ghost.js`, docs/rally/core.md §9): the circuit's record on this phone, recorded as poses every 100 ms, drawn see-through in both views and as a pale dot on the minimap, with the gap on the clock and the record on the result screen; the ranking's ghosts come later. Over a real player's ghost, their name (the owner, 2026-11-28: «un nombre arriba de él … si es que es una ruta real de un jugador real»): a run keeps its driver's profile name, a record from before names is this phone's player, and a simulated driver's ghost has none (`ghostName`, drawn by `ghost-label.js` as a small pill both scenes place each frame). In 3D the ghost is one clean see-through body (its depth laid first, then its colour, so only its nearest faces show; drawn in one see-through pass its far side and wheels showed through, like a second car) and it fades as it comes between the camera and the car. Until the circuit has a record, the ghost is the pace driver (`pacer.js`: the calibration's intermediate driver, driven when the run starts, marked `sim`, never kept; `pacer.test.mjs`), and the result says by how much the run beat it.
- Technical stretches (the owner, 2026-11-28: «sigue siendo un poco simplista la pista y no le da tanto desafío a un jugador que ya tiene cierto grado de expertise», option A): every circuit has a chicane (a left-right-left of 30 to 45 m), a second technical bend (another chicane or a bend tightening to 0.6 of its radius halfway round), a narrow stretch (`narrow`, `NARROW` 5.2 m, easing in and out over 14 m like a hairpin's widening) and a bend whose grip drops at its apex (asphalt into gravel). The calibration still holds (the simulated intermediate and novice lap them without a crash). Not built: a blind crest before a bend, since the relief's no-throw cap (CALM) keeps any rise short of a bend too low to hide its exit.
- Medals and who you race (the owner, 2026-11-28, options B and C): the cover's second picker (`#ghost-pick`, `view.ghost`: my record, the intermediate driver, the expert) chooses the ghost; the result shows a medal (gold at the simulated expert's lap, bronze at the intermediate's, silver halfway, `pacer.js`) and the time of the next one up. Both drivers are driven once per circuit, view and controls, and kept for the visit.
- Tokens: a «−10» on each fork's other road and a «−5» in the air past each ramp, until the redesign dropped them (decision 19: the fork is its own reward).
- Painted lines (the owner, 2026-11-28: «pareciera que las marcas del pavimento se movieran. Déjalas estáticas, más gruesas y con un patrón aleatorio de desgaste»): in 2D `paint()` draws them as pieces between the road's own points, so they no longer slide with the camera (a stroked dash restarted at the first point in view); 0.3 m edge lines, a 0.32 m centre dash 4 m in every 10 m, each piece's wear seeded by where it is (fainter, thinner, now and then gone).
- Junctions (`junctions.js`, the owner, 2026-11-28: «que las transiciones se vean naturales, por ejemplo marcas de tierra cuando tierra y asfalto se unen»): wherever gravel meets asphalt (a zone's ends, a fork of the other surface), the asphalt side gets loose dirt patches thinning over 25 m, dirty wheel tracks fading over 40 m and a ragged spill across the join; seeded by the circuit, drawn as ellipses in 2D and flat patches in 3D.
- The finish (`finale.js`, the owner, 2026-11-28: «una animación de fin de carrera … que cambie el ángulo de la cámara y haga que el auto pare junto a un grupo de gente técnica, como un hangar de pits»; «una persona moviendo una bandera y más bandejas de galería … alrededor de la línea de meta, tanto antes como después»): on a circuit `people()` adds grandstands 54 and 27 m before the line and 24 and 51 m after it on both sides where there is room, a flag marshal on a platform 14 m before the line (facing the cars, swinging the chequered flag from the last stretch on; still with reduced motion), and the pits about 125 m past the line on the side with room: an open-fronted hangar behind an apron with five crew in the team's pink (one holds out the lollipop board), no crowd near it, solid like a grandstand. Past the line `park()` drives (the engine obeys an input with `park: true` in its 'done' mode, and finds the car round the loop then): it eases to the pits' side and brakes into the box beside the crew, braking for the bends on the way, in 5–7 s. Both cameras turn over the last 75 m before the pits (and never faster than 2.6 s): 3D swings round the car from behind to across the road, lower, looking at the car with the crew behind it; 2D comes closer and, following the car, turns to put the pits above it. The crew hop with their arms up once the car is in. The result comes 1.3 s after the car stands still (at most 10 s after the line); a tap skips straight to it. `finale.test.mjs`.
- Animals (`animals.js`, the owner, 2026-11-28: «un par de obstáculos como animales cruzándose, pero que no sean un tremendo problema»): two per circuit, of the setting (sheep, deer, fox), on a fairly straight stretch clear of the start, gates, forks, ramps, pads, tokens and the narrow stretch. Each waits at the verge and starts across as the car comes within its `trigger`, timed to be mid-road for a car at 38 m/s; meeting one keeps 80 % of the speed, costs no life and sends it bolting off. `animals.test.mjs`.
- The definition pass (the owner, 2026-11-27: «Mejora notoriamente la calidad de todas las gráficas… tanto al entorno como al vehículo»). 2D: `textures.js` draws a seamless 512 px tile per setting (ground with its grass, ash or stalks; gravel with pebbles; asphalt with aggregate and cracks), repeated as a pattern sized in metres, so the ground, the shoulder and the road show grain at any zoom with nothing drawn per frame (no `DOMMatrix`: no grain); the road gets a verge rim and darker edge lines. `car2d.js` draws the car once per scale as a sprite (body with its volume, fenders, stripes, bonnet vents, windscreen with its reflection, roof scoop, windows, mirrors, spoiler, outline) and a soft shadow; the scene draws the wheels with tread, chrome headlights and glowing tail lights on top. The canvas goes up to 3× the CSS pixels (`MAX_DPR`). 3D: the shader adds a sky/ground ambient, a sun highlight and rim on the paint and glass (`shine`), and a procedural grain on the ground and the road (`grain`); the car is a loft through eight sections with a real cabin (windscreen, roof, rear window, side glass with its pillar), bumpers, grille, fender lips, mirrors, spoiler, exhaust, 16-sided wheels with tread and spokes, lit lamps and a layered shadow; tufts and pebbles line the road's edges (never on a road).
- Relief (the owner, 2026-11-27: «distintos tipos de relieves dentro de la misma pista … el auto puede saltar, subir y bajar»): `relief.js` gives every circuit its own hills, crests, dips and whoops from its seed, each a local bump back to 0, so a circuit closes on itself (`relief.test.mjs`). The jumps (crests, whoops) go first, where the road runs nearly straight from 20 m before to 90 m after, and truly straight (radius over 600 m) over the flight, to 40 m past the jump (the redesign A3: with the turbo a car hops whoops at 50 m/s and flies some 56 m, and a road bending gently under it landed it off its line), away from forks, ramps and pads; hills and dips fill the rest, never sharp enough to throw the car even boosted. The engine: a hill takes speed going up and gives it coming down (`slope`); over a crest taken fast the ground falls away faster than the car can fall and it flies (`car.air`, the ramp's flight, no harm on landing); `car.e` is the ground's height under the car. Only a real flight sounds (over 0.25 s). 2D: each stretch is lit or shaded by how its slope faces the sun, and the car grows as it flies. 3D: the road, its skirt, the ground near it, the props, the gates, the ramps and the car stand on the relief; the car pitches with the slope; the camera rises and falls with the road and never goes under the ground.
- The flow of the road (the owner, 2026-11-27: «La bifurcación no sirve de mucho porque es muy breve. Hay pedazos que no están orgánicamente conectados. Puede que falten más curvas suaves»): `buildTrack` eases every piece into the next (`ease`, `EASE` 6 points: the turn of each step averaged twice over 13 points, so a bend ramps in over about 25 m and still turns what it turned); the generator bends most long straights into wide sweepers (300 to 500 m, nearly flat out on gravel; at 160 to 300 m the simulated expert crashed on them) and makes each fork another road round a bend, 220 to 400 m: a gravel cut inside it or an asphalt sweep outside it. A gate that falls inside a fork stands on both roads (`gate.alt`, drawn in both views, counted on either). The calibration (`drift-humans.mjs`) still holds on the new circuits with the same paces.
- The road drawn in one piece (the owner, 2026-11-27: «que la pista tenga un trazado continuo»): in 2D a filled ribbon between its two edges point by point (no fixed-width strokes), a hairpin widening over 14 m either side (`WIDEN`, in the engine too, so the car is on the road where it looks it), surfaces meeting edge to edge, a circuit running on through its start line, and the lines hidden where they would cross another road (a fork's mouth).
- Circuits (core section 4): `tools/generators/drift-tracks.mjs` writes `circuits.js`, 12 closed circuits of about a minute that meet the written standards; `tracks.js` adds the three-gate test stage and `circuitFor(ms)`, one circuit a week for everyone (weeks start on Monday at midnight in the Rankings' zone). The lab's 🔧 panel offers «📅 El de la semana» (the default) or any circuit by number.
- Mercer Island (`mercer.js`, the owner, 2026-11-28: «haz un circuito simulando la isla de Mercer Island»): its shore traced by hand from the owner's map into points, smoothed, scaled to a lap of about a minute (2.1 km), cut into pieces (a run of gentle 20 m chunks becomes a straight with its turn kept in a short bend at its end, so the shape holds) and closed by `tools/generators/drift-mercer.mjs`, with the generated circuits' features and checks. It starts on the east shore heading north and runs anticlockwise, so it shows the right way up; offered in the 🔧 panel as «🏝️ Mercer Island», never in the weekly rotation (`ROTATION`, `tracks.js`).
- `scenery.js`: the three settings (`meadow`, `forest`, `plain`), each a palette and the props it grows, and the props of a stage from a seeded generator (the same for everyone, none on the road; `scenery.test.mjs`). The stage names its setting; the lab's 🔧 panel can show any of the three.
- People (the owner, 2026-11-27: «agregar gente y gradas»): `people(track)` puts a crowd on the outside of every bend tighter than 45 m, behind a row of straw bales, and a grandstand by the start and by the finish, from the stage's own seed, the same in every setting. The bales and the grandstands are solid (`solids`); the people are not, and stand behind the bales. The people jump as the car goes by (not with reduced motion).
  The fixed map is the default (the owner, 2026-11-27: «que la cámara esté con mapa fijo»; a save from
  before takes it once, `VIEW_VERSION`); the panel's «Gira con el auto» turns toward the direction of
  travel, eased over about half a second, never shakes, never zooms with speed; twice as damped with
  reduced motion (decision 4).
- `tuning.js`: the lab's tuning panel (only with a lab key): the controls and the thumb's travel, the car's values, the camera, the road in
  view, the frame time, «Copiar valores». It saves only on this phone.
- `game.js`: screens, the fixed-step loop, the countdown, the HUD, pause, memory, the result.

## The car model (what the feel round tunes)

A body that slides (core.md, section 3): the steering eases to the thumb; the yaw of a bicycle with
less lock at speed; sideways grip removes up to `grip × dt` of the sideways speed each step, which is
the drift. Two terms the plan did not have, found while building: the nose may turn in at most
`overSteer` (3.0) times what the grip holds, so a slide starts progressively and never spins, and
the rear pulls the nose back toward the travel at `align` (3.0 per second), which ends a slide within
about half a second once the thumb lets go.

## Protocolo de mensajes

None: one phone, no room, nothing sent but the usage signals (`trackStart`, `trackFinish`).

## Memoria (C-6)

The run is saved as it starts and at every gate (`snapshot`). The page hidden pauses it («En pausa ·
Toca para seguir», then the 3, 2, 1). A reload offers «⏯ Hay una partida a medias»: Continuar puts
the car back stopped where it was saved, with the clock as it was plus the 5 s reset penalty, so a
reload never undoes a bad corner.

## Rankings

None yet: whether the game records scores is the owner's decision 8 (docs/rally/PROGRESS.md,
before phase 1.5). The result calls `finDePartida` as a game played alone, which counts nothing.

## Archivos

- The simulated drivers (`pacer.js`) drift too: the expert flicks the handbrake into every bend under 60 m from a fair place on the road (`FLICK`) and dares a little more of the grip there, so gold needs the drift; the intermediate and the novice lap on the grip. The paces were solved again with the drift (`PACES`). Since the redesign A3 they drive Simple (`PACES`, which the pace ghosts use) and Pro (`PRO_PACES`), and `drift-humans.test.mjs` holds the game to both (`drift-humans.mjs --pro` for Pro's table). With Simple a person holds the second finger down to brake for at least as long as they take to react (and longer than a tap), brakes a little too fast where they would lift off (Simple has no lifting off), and taps it for the flick. Before a jump they count the flight as road they cannot brake on, and look past it.
- `public/labs/drift/`: the files above, `game.json`, `rules.js` (LOCALES), `engine.test.mjs`, `notes.js` and `notes.test.mjs` (the pace notes and the chevrons' places), `style.css`.
- `tools/e2e/drift/game.mjs`: the test stage driven to the result by the autopilot through the page's
  real loop, at 375 and 320 px; before it, real touch: the cover's controls (Simple chosen, Pro chosen and kept at 375), wheel and pedal at 375 (accelerate, steer, brake
  while turning), Simple at 320 (drive, steer, a second finger held brakes, a tap is the handbrake); then ⏸, the pause's way back to the cover, and resume; the stage filling the screen; the pace note on this week's circuit; at 375 the cover's 3D choice, a 3D run with a crash to
  the result, and back to 2D.
  `node tools/e2e/conformance.mjs labs/drift` checks the canons; `look.mjs drift intro|stage|result`.

## Excepciones a los cánones

None.
