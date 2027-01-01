# Aetherborn 2.9.0

[Play Aetherborn Duels](https://vagmire.github.io/TanmaMalhotra/aetherborn/)

The duels directory contains the 3D game, its shared 30 Hz simulation and its authoritative two-player Worker. The standalone prototype at the repository root is a separate build.

[Invitation page source](https://github.com/vagmire/TanmaMalhotra/tree/main/aetherborn)

**Copy invite** uses the game's GitHub Pages address followed by the room code. The link shares no player token or spectator key. The page opens the live game in a full-window frame with its own social preview. The multiplayer service remains on its existing host. Previous visits to the direct address may have separate local records or saved rivals because browsers can partition embedded storage. Use the same address on subsequent visits.

## Choose your fighter and arena

Tap a portrait or nameplate. The move list changes with your pick. **Ember Ring** opens first and has two smaller pools near the edge of the basalt circle. Tap **Garden** for the forest, waterfall and two larger lagoons. Both buttons preview the actual arenas. The private host selects the map. In matchmaking or returning-rival games the first player in the queue sets the map. Rematches keep the layout.

| Fighter | Heavy · 1 | Hold · 2 | Shot · 3 | Melee · 4 | Mobility · Space |
| --- | --- | --- | --- | --- | --- |
| Vulkar · Fire | Volcanic Hit | Flamethrower | Ember | Fire Cut | Fly or land |
| Aquoro · Water | Tsunami | Hydro Cannon | Water Gun | Aqua Cut | Dive or surface |
| Voltra · Electric | Storm Cage | Arc Beam | Spark Bolt | Volt Claw | Blink |
| Briar · Grass | Thorn Surge | Vine Lash | Seed Shot | Leaf Blade | Vine Stride |

Voltra covers a short distance in three collision-checked steps. Aim the stick or use a movement key to choose a direction. Blink consumes 15 energy. Briar spends 12 energy on a one-second steering speed boost. Neither movement grants invulnerability. Use the separate directional dodge to avoid incoming damage. Voltra and Briar wade more slowly through pools. Both can use their attacks against an airborne target.

Single player rotates through the three other opponents across new matches. A rematch keeps the current pairing. Online, both seats can select any fighter including the same one. Older two-fighter rooms retain their original picks. For the full roster, both browsers need 2.9.0 and a new room.

The opening uses transparent Blender Cycles renders of the actual articulated meshes over the in-game arenas. In the lobby the fighters are live 3D. A hit adds welts and scratches below 100, 75, 46 and 24 HP. Returning to full health clears them. Each fighter projects a soft ground shadow from its animated joints, with no ground shadow while submerged.

Heavy grounded impacts can throw rock fragments. The browser loads an integrity-checked MIT Jolt Physics 1.1.2 module on demand and steps up to 12 rigid bodies in a worker. The server continues to decide player positions, collisions and damage. When the CDN, worker or WebAssembly is unavailable, the ordinary impact effect still plays.

## Reading attacks online

Projectiles and waves can continue between server updates for 7 to 11 ticks depending on measured round-trip time, at most 367 ms. The client stops before a predicted collision. Only confirmed hits change health. A shot that starts and ends entirely between updates may still have no visible travel. The targeting ring and mouth charge now use the same animation clock as the fighter.

A hit of at least 15 damage can break a heavy windup before the last three ticks. An **Interrupted** callout replaces the move label. The energy cost and cooldown still apply. A low projectile stopped by cover stays blocked if Tsunami destroys the pillar on that same tick. A follow-up shot can pass through the opening.

## Five-pulse bursts

Hold **2** or the left attack button to use Flamethrower, Hydro Cannon, Arc Beam or Vine Lash. Drag on the button to steer. Each of the five segments above the button pays for one pulse of damage. A full burst at normal energy lasts 25 ticks, about 0.83 seconds. Lift early to stop. Tapping shares the same five pulses, even across dodges and other attacks. A partial burst replenishes after 2.2 seconds of rest.

After the fifth pulse the move must cool for 2.2 seconds after its active frames. Lift and press again for a new burst. Holding through the timer leaves a **Release** prompt. While the move cools, use your projectile, close for a cut or change position. In clear conditions a full burst deals up to 20 direct damage and Vulkar can add 2 burn damage. Cover, water, aim, opposing jets and well-timed dodges affect the outcome.

Both clients predict their own attack pose. The server controls pulses, aim collisions, energy and damage. Movement expires after 500 ms of silence. Short network gaps can preserve a real press within a burst. A pause or stale network packet cannot count as lifting the button. Leaving the tab clears local inputs.

## Match results

After a knockout, the camera follows the winning creature. The crown, name and **You** or **Opponent** marker identify the winner even with identical fighters. The score and statistics are from your own perspective. A forfeit during combat adds one series win. A cancelled intro awards neither player a win. A draw has no crown. Tap **Rematch** to keep playing in the same room.

For iPhone, start in landscape with **Mid · 30**. The FPS counter shows local render submissions per second. **Dual** averages the last 90 eligible intervals when both fighters were attacking, starting after eight overlapping intervals. It resets between rounds and when the page is hidden. This measurement stays in your browser and does not require a GPU readback. The connection label shows network delay. The 30 Hz game clock is independent of both. A physical iPhone was unavailable for this release.

## Rematches and returning friends

- Choose **Private Battle** and create a room. Share the eight-character code or copy the invite once. Your friend can open the URL or paste it directly into the join box. Both players can choose the same fighter.
- Both players press **Ready**. At the results screen each can switch fighter before choosing **Rematch**. In the last 100 ms of a heavy attack, a nonlethal hit still deals damage but the charge completes. The series score stays in the room while both players are there. A rematch starts a clean match with the same two seats.
- After leaving, both players can choose **Play last rival** on the same browsers. This creates a fresh private room when both are online. The first returning player picks the match format. The other player joins automatically after choosing Play last rival. This feature does not notify an offline player. A random pairing key and the rival's display name are saved in local storage. Only the latest private pairing is retained. Forget, clearing site data, changing browser or playing a different friend can require a new invitation.
- **Online Multiplayer** matches two people seeking the same format. Once one person readies, the other has 30 seconds to respond. If the other player fails to ready, the waiting player searches again. There is no bot fallback.
- **UE view** is optional and available to private hosts in the lobby. It enables a read-only WebSocket at /watch. Copy the private key for the separate Unreal source project. Never share the key publicly. Revoke in the lobby or close the room to end access. Spectators cannot send gameplay inputs through this endpoint. Browser combat uses the authoritative simulation in arena.js.
- To test repeated matches run `npm run qa:host` and then `npm run test:rivals` in another terminal. A trusted deployed URL can be supplied as BENCH_URL for the private sequence including the spectator feed. The public matchmaking test only runs on an isolated local database.

## Garden

The arena now has tall firs, layered mountain ridges, a waterfall and two lagoons. Vulkar and Aquoro are about 15% smaller in the scene. Both use articulated bodies with separate animations for each attack, evasion, water entry and round outcomes. The camera keeps both fighters in the duel view and hides scenery that would block them.

Vulkar can fly over a pool or land on it. Use Space or the flight control to descend, paddle toward the bank or take off again. Entering the lagoon does no immediate damage. Vulkar paddles more slowly than on land. Only Aquoro can dive.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Left stick |
| Switch duel and map views | V | Full map or Duel view |
| Orbit and tilt | Drag the arena | Drag the arena |
| Zoom | Wheel | Pinch the arena |
| Switch tracking and free aim | C or the tracking button | Tap the tracking button |
| Reset view and zoom | R | Drag to change the angle and pinch outward to return to full scale |
| Heavy, burst, projectile, melee | 1, hold 2, 3, 4 | Top, hold left, right, bottom |
| Dodge | Shift plus movement | Dodge plus movement |
| Fighter mobility | Space | Use Fly, Dive, Blink or Vine Stride. In tracking mode you can also double tap the arena |
| Change flying altitude | Q down, E up | Drag vertically on the flight button |

Aquoro dives only in a lagoon and needs 15 energy to dive. Both players can see through an occupied lagoon. A hidden diver breaks tracking. Aquoro can counterattack from the water with any of its four moves. Attacking reveals Aquoro immediately and starts a forced return to the surface. Low shots stop at pillars. Fly to shoot over cover or use a heavy attack to break it.

The default camera frames both creatures from the side. Full map keeps the arena rim and both pools in view. Each browser can orbit independently while the player moves relative to the screen. The gold pointer identifies your fighter, including in same-element matches. Wheel and pinch adjust the distance within the full-map view.

Tracking aims attacks at the rival independently of the camera. Diving or steam temporarily breaks lock. In free aim, point or drag on the arena to set the attack direction. You can also drag the held stream button to steer. Both fighters retain a constant scale during combat. Free aim accepts repeated taps without toggling flight. Fighter contact distance is 4.7 arena units and slash reach is 6.15.

A round lasts up to 75 seconds. A knockout on the last tick counts before the clock decision. Otherwise the fighter with more health wins and equal health draws. Best of three ends after two wins or three rounds. The final score can be tied. Each new round resets transient combat state. Heavy attacks have a visible preparation window. Tsunami against a high flyer becomes a narrower, taller wave that does 24 damage instead of 30. Aim Volcanic Hit away from water to avoid extinguishing the eruption.

The graphics menu offers Low (20 FPS), Mid (30), High (60) and Fast 3D (30). Fast 3D draws the same articulated models with CPU depth testing and simpler shading. It is the automatic fallback when WebGL fails at startup or the browser reports a recognized software GPU driver. With the default graphics setting the game can switch to Fast 3D if WebGL repeatedly misses its frame budget. Choosing a graphics mode manually pins the renderer. Both adapt internal drawing resolution. Fast 3D uses more angular details on the claws and tail. The FPS readout measures rendered frames on this device. These rates are targets and depend on hardware.

## Development

Use Node 22.13 or later. Inside duels run `npm install`, `npm test` and `npm run build`. The build generates worker/index.js. Serve it as an ES module Worker with WebSocketPair and a D1 database binding named DB. The server creates its room table on demand. A static host alone cannot run online battles.

## Rendering new portraits

Generate the neutral poses with `node export-poses.mjs actors.json` in the duels directory. Use Blender with Cycles to render each transparent still and save the corresponding editable scene. The cover images are embedded in page.html as WebP data.

```sh
blender -b -t 5 -P portraits.py -- actors.json 0 /tmp/vulkar 1152
blender -b -t 5 -P portraits.py -- actors.json 1 /tmp/aquoro 900
```

## Reproducing the audit

Run these checks from the duels directory. Use `PICKS=2,3 MAP=1` with the stress scripts for Voltra and Briar on Ember Ring. The solo benchmark also accepts `MAP=0` for Garden. In the two-client test `PICKS` accepts any two IDs from 0 to 3 in table order and defaults to Vulkar and Aquoro. Use `WEBGL1=1 node batch-checks.mjs` to force the older graphics context. [Audit findings and results](AUDIT.md) describe the baseline, test environment and remaining limits.

- Use `npm run test:opening` for the built menu and `npm run test:jolt` for the real WebAssembly module and the offline fallback. Use `MAP=1 npm run test:duel-stress` with the QA server for the basalt circle.
- Run `npm test` for combat, room lifecycle and decision tests. Use `SOAK=1 node service-checks.cjs` for a ten-minute virtual room.
- Install Chromium with `npx playwright install chromium` or set `CHROMIUM` to an installed executable. Run `npm run test:browser` for cameras, controls, rig deformation, attack timing, aim and visible feedback. Probes are inserted into an in-memory build only.
- To run two browsers against the bundled Worker in memory, use `npm run test:worker` with Node 24. This covers the WebSocket listener, separate cameras, rematches, matching, one-way loss and reconnection. Browser routing replaces the network transport. Use the private live test below for actual network timing.
- Run `npm run build`, then `npm run qa:host`. In another terminal, run `npm run test:online`. The adapter uses an isolated in-memory database and the compiled Worker RPC. The suite matches two real browser contexts in an empty public queue and also plays a private match.
- Run `SECONDS_TEST=10 TIER=-1 node performance.mjs` to time the default renderer on virtual Chromium. Use `TIER=1` for WebGL Mid and `TIER=3` for Fast 3D. Set `WIDTH`, `HEIGHT` and `KIND` to change the viewport and fighter. Use NO_GPU=1 for CPU-only Chromium without a WebGL context. Run these benchmarks one at a time.

Run `WEBKIT=1 npm run test:online` to exercise Chromium against a WebKit guest using the local QA server. The default uses two Chromium sessions. The WebKit run needs Playwright’s WebKit browser and its Linux libraries.

`npm run test:invite:live` launches two independent browsers and creates one private room on the public deployment. It checks the copied address, the manual copy fallback, guest autofill, selection and held combat on both seats.

For combat parity use `node combat-parity.cjs /path/to/2.8.3/duels` with reference commit `c386c9c8a042027d79712bbf5957868714020f25`. The test excludes the new label and uses identical commands without pillars. Run `node cover-order-checks.cjs` separately for intentional cover and AI differences.

## Rendering checks

- Use `node packet-motion-checks.mjs` to reproduce the gap between display frames and new snapshots. It tests missed, duplicate and bunched updates, both heavy attacks, cover, opposing shots and repeated audio.
- Use `node tint-checks.mjs` and `node mist-checks.mjs` for direct WebGL and software pixel checks. The frame captures are confined to the test process.

For the 2.8.3 comparison, use a separate checkout of `fcac26a698b9dc13dc541fb6813a7d0ff2930de1` as the reference. Pass its `duels` directory to `node hud-cost.mjs /path/to/reference/duels`, `node pose-parity.cjs /path/to/reference/duels` and `node fx-parity.mjs /path/to/reference/duels`. Run `node mobile-fill-checks.mjs` and `node shadow-crop-checks.mjs` from the current directory to verify cropped footprints and grouped rock submissions.

`TRACE_FILE=/tmp/duel- npm run test:duel-stress` saves frame timings, callback times and main-thread tasks for each test seat. Keep these local. The stress runner disables hardware graphics so its render times describe Fast 3D only. Use the in-game Dual readout to check the player's selected renderer.


See the [release audit](AUDIT.md) for device and live match results. Run `node draw-cost.mjs /path/to/reference/duels` to compare CPU draw costs at a fixed resolution. The script alternates builds in one browser. Run `node overlap-replay.cjs` to reproduce the close heavy interrupt boundary.

- `node shoreline-checks.mjs` checks animated Aquoro eye vertices against the 3D terrain aperture. `node shore-pixels.mjs` counts pixels changed by drawing the fighter in both camera modes and both arenas. Use `QA_SHOTS` to save images in an existing test directory.
- `node cadence-checks.mjs` exercises simulated 30, 60 and 120 Hz callback schedules and checks for canvas clearing after a draw. `node meter-checks.cjs` tests the actual calculation used by the Dual counter. Both use synthetic timings.
- `node batch-checks.mjs` compares the original and grouped rig draws at two HP levels. `node clash-checks.mjs` and `node heavy-checks.mjs` check draw count and shader compilation during simultaneous attacks. Readbacks are confined to tests.

## Measuring simultaneous attacks

- Run `npm run test:stress` for a real-time local match with scripted inputs for both fighters. Use `DURATION=22` to repeat the sequence. This runs the production simulation and rendering loop with deterministic input. It measures completed canvas drawing or WebGL submissions, independent of the simulation tick count.
- To use the accelerated browser path set `GPU=1`. To force a tier set `TIER=1` for Mid or `TIER=3` for Fast 3D. Use `WEBKIT=1 TIER=3` for WebKit and optionally set `WEBKIT_BIN` to an executable. Headless software GPU results do not predict physical device performance.
- With the compiled Worker and isolated QA host running, run `npm run test:duel-stress` from duels. It uses two independent private browser sessions with WebGL disabled. The host holds 2 and the guest uses a touchscreen. Both perform multiple bursts, then fire projectiles and heavies. The first press lasts past recovery to check that it cannot restart. Each sampled active tick must match the server pulse schedule. Each cast requires a release, and taps cannot produce extra damage. Use `TOUCH=0` to run both from the keyboard. The overlap estimate uses active consecutive server snapshots no more than 500 ms apart. The separate latestBothJets field counts the last reported state until another snapshot or a connection warning. It does not establish continuous server overlap. The game URL can be set explicitly with `BENCH_URL` for an authorized private test. Use `REQUIRE_BUILD=1` to verify the version. The script creates a temporary private room and leaves at the end.

Both players must request an intro skip. Returning to the same tab uses sessionStorage to reconnect. The server checks two-way snapshot receipts and pauses on the first request after 1.8 seconds without confirmation during a duel and resolves timeouts after 30 seconds. Cosmetic records are stored locally.
