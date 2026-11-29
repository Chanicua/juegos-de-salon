level: patch

- **Canica, the lab's tilt maze, is now just «Canica»** in Spanish, English and Portuguese (it was Canica Cósmica / Cosmic Marble / Bolinha Cósmica); its folder, id, keys and tests are `marble` (C-20), and a phone's best mark and saved run move over on their own.
- **Canica's course fills the whole screen**, as Derrape's does: the top bar waits under it, ⏸ pauses, and the pause card's «‹ Volver» leads back to the cover with the run kept.
- **No banner over the course when a stage starts**: the world's name and tip and the opening control hint are gone; the HUD keeps the stage and world.
- Derrape's full-screen stage now paints the page's background instead of an undefined colour.
- The end-to-end scripts run in a cloud session with no setup: `cdp.mjs` finds the pre-installed Chromium and starts it with `--no-sandbox` as root (it used to exit at once, reported as a busy profile).
- **Canica's ball rolls 20 % slower** (top speed 4 cells/s, acceleration 15), and each stage's par follows it (2 cells/s).
- **Canica's circuit board no longer flickers on phones**: it holds still (its light no longer follows the tilt; `?pcb=lit` brings it back to compare), and the lightning calms down: its shapes change six times a second instead of twenty, and the warning light blinks three times a second instead of seven. `?debug=1` shows frames per second and board rebuilds.
- **Canica's electric world is now a jungle**: wooden walls wound with vines, mossy stones, wasps, brambles that sprout between two stumps, red mushrooms that bounce you and a mossy marble. Everything in it is drawn once or moves smoothly, so nothing flickers.
- **Canica is played only by tilting the phone**: no keys and no drag; a computer, or a phone that refuses motion access, gets a notice. Lifting the phone past 45° pauses the run with a spirit level, and laying it flat brings it back after a 3, 2, 1 with ticks and vibration.
- **Canica no longer shows half-drawn frames on phones**: its canvas stopped using the low-latency mode that let a phone show a frame before it was finished.
