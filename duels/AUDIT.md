# Aetherborn 2.9.0 • Build 31

[Play AETHERBORN](https://vagmire.github.io/TanmaMalhotra/aetherborn/) · [Benchmark data](benchmarks/duels-2.9.0.json) · [Controls and multiplayer](README.md)

**The update is live. Stable 30 FPS on iPhone remains unverified.** In the live two-browser stress test, overlapping attack intervals averaged 27.62 to 30.38 submitted frames per second across four seats. The longest gap during these intervals was 129.9 ms. The Garden keyboard seat improved over the prior run while the touch seat fell slightly. These samples do not demonstrate a consistent speedup.

## Choosing a fighter and map

Ember Ring now opens first. Tap Garden on the opening screen to switch the background and arena before playing. In private multiplayer, the host selects the map. Start a fresh room for the expanded roster. Two-fighter rooms created on older versions keep their original restrictions.

Voltra is an electric lynx with a short directional Blink. Briar is a forest pangolin whose Vine Stride boosts movement for one second. Both have four attacks and separate mobility. Both stay on the ground. Their articulated in-game models share the existing animation system. The opening portraits are Blender renders.

![The four selectable fighters and the two arena buttons in the game at landscape phone size](benchmarks/duels-2.9.0-opening.jpg)

## Diagnosed problems and checks

| What could go wrong | Change and evidence |
| --- | --- |
| The server could acknowledge a hold before the first damage pulse. That acknowledgement removed the local pose too early. | Keep the accepted windup visible until the first confirmed pulse, interruption or release. In 32 schedules, 23 had early acknowledgements and none lost the transition after the fix. Releasing still cancels. Health only changes on server confirmation. |
| Frequent receipts reset the visual clock even when the server tick stayed the same. Movement changes also waited behind busy sockets. | Preserve the clock across duplicate ticks. Give movement start and stop a rate-limited write path. Checked delayed packets, predicted cover collisions, underwater motion, 32 movement schedules and 12 busy-socket transitions. Steady inputs required no extra writes in that test. |
| Repeated HUD work and transient effects added work when the browser caught up after a stall. | Batch HUD changes and reuse effect objects. A 205 ms backlog advanced six simulation steps with one HUD refresh. The recycling test ran 20 cycles. |
| Trees, animated meshes and shadows did redundant GPU work. | Batch compatible forest geometry, upload fewer joint attributes and use single-channel shadow masks. See the rendering measurements below. Forest batches use extra startup memory. |
| Switching from Fast 3D to a WebGL preset after loading a new fighter could produce an invalid texture format. | Select the shadow mask format from the WebGL context. The repeated Fast 3D to Mid test exercised all eight new moves and both mobility actions over 210 scripted frames. Mid peaked at 37 draw calls and 37,076 triangles in this test. |
| Map selection was hard to find, and some opening controls conflicted on small screens. | The opening now has two visible arena buttons. Checked both previews, four selections, solo and private entry at 10 viewport sizes. The live guest deliberately chose the opposite map, then joined the host's arena. |

Held attacks still have a deliberate limit. Five pulses last about 0.83 seconds at full energy. After a full burst, lift and press again after the 2.2-second cooldown. This limit applies equally to both players.

## Live multiplayer measurements

Two independent Chromium sessions used a keyboard and emulated touch. Each run used a private room on the hosted service, four paired holds, projectiles and a paired heavy attack. FPS here counts render submissions. The overall cycle includes time between attacks. The overlap column uses only the short intervals with both streams active. Single intervals can fall well outside the average.

| Build and arena | Input | Cycle FPS | Overlap FPS | Overlap p95 gap | Worst overlap gap | Heavy FPS |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 2.8.4 Garden | Keyboard | 29.57 | 28.09 | 54.5 ms | 115.9 ms | 30.02 |
| 2.8.4 Garden | Touch | 29.52 | 28.29 | 49.5 ms | 125.9 ms | 29.84 |
| 2.9.0 Garden | Keyboard | 29.43 | 29.20 | 55.5 ms | 107.7 ms | 29.47 |
| 2.9.0 Garden | Touch | 29.63 | 27.88 | 73.3 ms | 129.9 ms | 29.59 |
| 2.9.0 Ember Ring | Keyboard | 29.43 | 27.62 | 63.6 ms | 84.6 ms | 30.05 |
| 2.9.0 Ember Ring | Touch | 29.10 | 30.38 | 41.2 ms | 53.7 ms | 29.94 |

Garden used Vulkar and Aquoro. Both clients agreed on 54 and 76 HP at the end of the 2.9.0 sample. Ember Ring used Voltra and Briar and both clients reported 60 and 59 HP. Neither live run recorded a socket closure, a pause or a missing interior burst update. A separate test through the public game link verified the copied address, manual copy fallback, guest join and held attacks. The desktop selection test initially tried a touchscreen tap on a mouse-only context. After fixing that test driver, both map runs completed.

The median gap between received snapshots was 222–227 ms. A player can feel delayed feedback despite regular rendering. Local prediction has a time limit and stops at cover. The server owns damage and results. Sparse snapshots cannot rule out a visual hitch between packets. A sustained device test and profiling server update delivery independently of input writes are the next priorities.

### Limits of the performance measurements

The browser ran on a shared Linux machine at 844 × 390 CSS pixels using the adaptive Fast 3D CPU canvas. Its internal resolution varied. Individual overlap samples totaled only 1.23–1.90 seconds per seat in the new live runs. The local Chromium overlap run measured 29.38 FPS. Two Linux WebKit runs measured 25.49 and 27.87 FPS in the corresponding scenario. The longer WebKit run had a 624 ms gap over the full test. Browser scheduling and host contention are possible factors. The measurements cannot isolate the cause of a particular iPhone stall.

No physical iPhone, native Safari, sustained thermal test or display presentation trace was available. On the phone, the in-game **Dual** meter isolates overlapping attacks. Compare that figure with **FPS** and the connection indicator on each map. The existing adaptive resolution behavior remains in place. Maximum resolution throughout a fight is unverified.

## WebGL rendering and model checks

Compared the same Mid frames with optimizations enabled and disabled using software WebGL in Chromium. These checks isolate rendering work. They do not measure mobile GPU performance.

| Garden overlap tick | Draw calls before → after | Triangles in both |
| --- | ---: | ---: |
| 2 | 47 → 36 | 43,048 |
| 11 | 46 → 37 | 41,698 |
| 20 | 47 → 36 | 43,246 |

For this pair, shadow uploads fell from 73,728 to 18,432 bytes and weighted joint uploads from 59,136 to 30,144 bytes. Across 12 matched frames on both maps fewer than 0.02% of pixels per frame differed by more than two RGB levels. Small differences remain possible. No new visual preset reduction was imposed for simultaneous attacks.

The following controlled WebGL captures use the game renderer without the control overlay. They show Arc Beam meeting Vine Lash on Ember Ring, the two new heavy attacks on Garden, and the original pair on Garden.

![Voltra and Briar on both maps and Vulkar versus Aquoro in Garden](benchmarks/duels-2.9.0-battle.jpg)

## Regression scope

- The latest runs of 44 distinct local suites completed successfully during development. These ran incrementally. The live subset above was repeated after publication.
- The roster suite checked eight new attacks in both seats, 32 clash cases, airborne counters, movement restrictions and 48 seeded AI battles. Four consecutive private matches with reselection and identical-character pairings reached matching final states. The separate balance suite ran 726 seeded matches covering 774 rounds.
- The local two-client suite checked independent view modes and aim, flight, Water Gun, swimming, diving, underwater dodge, a best-of-three finish, rematch, public matchmaking, reconnection after socket loss and recovery after one-way loss. The deployed tests used private rooms.
- Run the scripts from the duels directory. For the two stress cases use the local QA host and run `WIDTH=844 HEIGHT=390 MAP=0 PICKS=0,1 node duel-stress.cjs` and `WIDTH=844 HEIGHT=390 MAP=1 PICKS=2,3 node duel-stress.cjs`. Give BENCH_URL the deployed game origin to exercise the real private-room service.

---

# Aetherborn 2.8.4 • Build 30

[Play AETHERBORN](https://vagmire.github.io/TanmaMalhotra/aetherborn/) · [Game source](https://github.com/vagmire/TanmaMalhotra/tree/86c244d8006266e3708ba6f19830bd3cec91d21c/duels) · [Recorded results](benchmarks/duels-2.8.4.json)

**The multiplayer timing fixes are live. A stable 30 FPS on iPhone remains unverified.** The tests used independent browser sessions on a shared Linux machine. None ran on a physical iPhone, an Apple GPU or iOS Safari.

## What broke and what changed

| Problem in build 29 | Change in build 30 | Check |
| --- | --- | --- |
| A heavy tap waited behind an earlier database response. The rival could also advance the fight from an outdated copy of the command queue. | A busy socket now posts fresh, validated commands immediately. It invalidates stale copies for active rooms, limits early writes and recognizes repeat deliveries. The server still resolves combat once. | With one reply delayed by 150, 300 or 450 ms, the original 24 test cases produced zero simultaneous starts and only 15 pairs of releases. The same 24 cases now start on the same tick and release both moves. The test covers both seats, both writer orders and both cache states. |
| A wave could destroy a pillar before Ember checked it, depending on which player occupied the first seat. One player kept 100 HP in one order and 88 HP in the other. | All projectiles now check the same cover for a given tick. A destroyed pillar stops blocking on the following tick. | All 16 mirrored map, seat, direction and timing cases passed. |
| The bot spent dodges evading its own harmless lava. | The AI now considers only opposing eruptions hazardous. | Self and opposing eruptions tested on Easy, Normal and Hard. The larger simulation suite ran 726 seeded matches, 774 rounds and 185,597 ticks. |
| Projectiles froze after 0.94 tick, roughly 31 ms. The targeting ring and mouth charge also froze while the body kept winding up. | A visual copy of the server projectile sweep samples up to seven ticks of travel between packets. It stops before contact, cover, expiry or a predicted crossing. The warning now uses the fighter's clock. | Ember, Water Gun, Tsunami and both charges progressed across all six sampled intervals. Repeated packets did not reverse the shot or change health. A real counter now displays **Interrupted** in place of the windup label. |
| Several delayed pulses could play at once. | Each seat gets one stream sound per drawn frame. Damage, cost and the five-pulse limit stay unchanged. | A 12-tick delayed update previously started six noise layers, now two. Both attacks still consumed three pulses each. |
| Grouping materials dimmed attack colors. Steam behind an opaque surface could cover it in Fast 3D. | WebGL now respects each effect's fog setting and combines adjacent transparent pieces in depth order. Fast 3D checks the steam front against the depth buffer. | Across nine WebGL frames at most 2 of 329,160 pixels per frame differed from the individual draws by more than two channel levels. In the software test a puff behind a panel affected 0 pixels, down from 13,366. A puff in front still affected 125,029. |

The timing tests delay server responses after both commands have reached the service. If the two inputs reach the service at different times, their attacks can still start on different ticks. Damage of 15 or more can interrupt a heavy before its final three ticks. Neither energy costs nor the timing of that rule changed.

## Rendering and live tests

A moving Mid WebGL clash fell from 50 to 44–47 draw calls at the same 42,258 triangles, 550 points and 73 effects. In the measured first battle frame, four shader compilations and two program links moved to the title warmup. The menu now links 22 programs, previously 16. This trades some startup work for fewer stalls when entering battle. The measurements were taken on SwiftShader. Graphics presets, resolution limits, geometry budgets and attack counts are unchanged.

The following measurements count frame submissions on Fast 3D at 844 × 390 CSS pixels with the existing adaptive render size. The online test used a keyboard player and a touch-emulated player on the live service, on two shared CPU cores. Only intervals bounded by consecutive server snapshots showing both streams count as overlap. The heavy window starts with the press and includes recovery. The cycle average includes the time between bursts.

| Private match | Paired stream FPS | Heavy window FPS | Full burst cycle FPS |
| --- | --- | --- | --- |
| Alpine Grove, build 29 | 24.39 / 23.68 | 24.53 / 24.74 | 28.32 / 28.44 |
| Alpine Grove, build 30 | 28.19 / 30.64 | 29.18 / 29.84 | 28.19 / 25.90 |
| Ember Ring, build 30 | 30.38 / 30.48 | 29.60 / 29.59 | 29.67 / 29.63 |

The Alpine Grove retest had about one second of verified overlap per player. Its full-cycle averages fell, even as the shorter overlap windows improved. The two Ember Ring players recorded 46 and 90 overlapping intervals over six casts. One interval during overlap reached 86 ms and the longest interval anywhere in that cycle was 158.9 ms. Values a little above 30 reflect timing variation at the edges of short samples. The target is 33.3 ms per frame. Changing VM load and network delays limit comparisons. These measurements cannot isolate the effect of a particular optimization.

In both published tests the projectiles launched on the same server tick and both players started their heavies together. The heavy attacks released two ticks apart by design. Both screens agreed on remaining HP, 54 / 76 in Alpine Grove and 46 / 64 in Ember Ring. No sampled stream stopped and restarted inside its active interval. Neither private duel lost its WebSocket. The clients received roughly four authoritative snapshots per second, with 95th percentile receive gaps of 317–446 ms. A seven-tick preview covers about 233 ms. Longer gaps can still cause pauses, and an entire short-range projectile can start and finish between updates.

The local 22-second scripted test averaged 29.53 FPS in Chromium and 27.93 in Linux WebKit. Dual streams averaged 28.66 and 25.70 respectively. The WebKit moving clash sample reached 248 ms for one frame. Treat the physical-device target as open.

## Regression record

All 40 distinct suites listed in the test record exited successfully on their last runs during integration. Two earlier failures are retained. A projectile at short range displayed the same position twice. Its movement is now limited by time since the last visible pose. An offline cancellation test restored connectivity before Chromium had necessarily delivered the cancellation. The revised test requires a real pointer cancellation before reconnecting and checks input immediately afterward. It does not wait for the input to clear.

- The isolated two-browser test ran the compiled Worker with an in-memory SQLite database and Playwright routes. It verified independent cameras and aim, flight, reload, a two-round victory, rematch, public matching in an isolated queue, same-element selection, Water Gun, swimming, diving, underwater dodge, one-way loss, reconnection and damage afterward.
- The animation test recorded 316 samples across 24 scenarios. Camera checks covered both seats, 55 duel and 55 map layouts, 750 moving samples and 96 arena edge points. Input checks included eight viewport sizes. These are emulated touch checks.
- The branded invitation test on the live website checked copying, denied clipboard access, code autofill, private join and arena selection. The two clients received 40 and 38 combat snapshots. One extended press per player produced one burst each. Lifting cleared both release locks.
- A separate regression compared build 29 to build 30 tick by tick in 96 seeded fights across both maps and all four fighter pairings. With pillars removed and identical scripted inputs, combat state matched for all 40,725 ticks after excluding the new interruption label. This isolates the projectile refactor from the intentional cover and AI changes.
- In a separate live private series the browsers confirmed ready and unready status, the read-only match feed, both victory and defeat screens, winner names, creature changes and a second match in the same room. After closing and reloading both pages, **Play last rival** reunited the two players in a new room without another invite. The third fight started.

---

# Aetherborn 2.8.3 • Build 29

[Play AETHERBORN](https://vagmire.github.io/TanmaMalhotra/aetherborn/) · [Game source](https://github.com/vagmire/TanmaMalhotra/tree/a90cf5763e9cd9b5d7fa01474a092f992ffdbbbc/duels) · [Recorded test data](benchmarks/duels-2.8.3.json)

**Stable 30 FPS on iPhone remains unverified.** The in-game FPS and Dual counters measure local frame submissions. For a device check use the normal Mid preset and turn the phone sideways. Dual samples intervals during overlapping attacks. It can average near 30 while individual frames take longer than 33.3 ms.

## Where the delays came from

The original 16.75–25.46 FPS online sample used two browser sessions sharing one Linux host, with WebGL disabled. The first repeat on the same unmodified 2.8.2 service averaged 28.97 and 29.89 FPS during overlapping streams. Hardware, scheduling and load all affect the result. No physical iPhone or Apple graphics processor was available.

- The instrumented repeat recorded long main-thread tasks and gaps between browser animation callbacks. For one 370 ms interval the game spent about 18 ms inside its rendering callback. There were also expensive frames where the callback itself took close to 140 ms. Network latency alone cannot explain those costs.
- On the same automated movement and snapshot sequence, joystick input repeatedly asked for layout after changes to the health and cooldown HUD. There were 122 layout calculations in 120 updates. That cost applies when dragging. The earlier stationary release test did not include joystick movement.
- Each client polled every 16 ms even when the next packet was not due. During combat both fighters also drew individual parts of the mobile rigs and lit debris, uploaded damage meshes and blended shadows over transparent areas.
- The first Linux WebKit comparison was severely disrupted. One new-build interval took 809 ms with about 32 ms recorded in game preparation and drawing. During subsequent live and WebKit runs Linux reported over 50% virtual CPU steal time across the machine. This is time the virtual CPUs were forced to wait for the host. There are no corresponding counters from the original build 28 release run. The evidence cannot attribute every earlier dip to a single cause.

## Changes verified

| Workload | Observed result |
|---|---|
| 120 touch and server updates, 45 clashing ticks | Layout calculations fell from 122 to 3. Joystick bounds reads fell from 121 to 1 during the drag. Rotation and a new press both refreshed the cached bounds. |
| Packet scheduling | One scheduled wake per regular packet. With a 720 ms simulated reply delay the two clients used 36 and 37 timer wakes over three seconds. Immediate presses still went out at 50, 70 and 90 ms. |
| Collision and prediction | 10,000 pose pairs matched the old solver. Correction passes now stop when neither player needs adjustment. |
| Attack effects | Reused vectors, quaternions and reserved meshes. 7,308 effect transforms across 208 frames matched the previous build, covering four moves per fighter. |
| Mobile WebGL Mid, mixed stream clash | 57 → 50 draw calls at full HP and 72 → 50 at 19 HP. The full-HP frame retained 42,258 triangles, 550 points and 73 effects. |
| Two Volcanic Hits | At tick 24, grouping lit stones reduced 89 calls to 60 relative to drawing stones independently. All 49,452 triangles remained. |
| Shadow and image tests | Corrected a row-edge blur leak during flight. No shadow samples clipped across 180 grounded and flying poses. The shadow quads covered 25.3–34.6% of the original area across nine frames. In the same-frame render comparisons at most one pixel per 329,160 differed by more than two channel levels. |
| Frame scheduling | Requested the next refresh before draw work. Duplicate resize events no longer rebuild the scene settings. Synthetic callbacks at 30, 60 and 120 Hz each yielded 90 frames over three seconds, with no black frame on the forced resize. |

The rendering changes keep the existing graphics presets, dynamic resolution limits, attack counts, gameplay clock and combat rules. Mobile WebGL work counts and image comparisons use Chromium SwiftShader. They cannot measure Apple GPU speed. Two experimental CPU rasterizer changes showed inconsistent timing under load and were excluded.

## Frame timing

The 22-second tests ran the normal game loop with scripted inputs in an 844 × 390 viewport. Fast 3D was selected to compare with the previous tests. FPS is calculated from real completion intervals. Every run exercised 100 simultaneous stream ticks, paired projectiles and heavy attacks. Percentiles are frame intervals for overlapping streams.

| Environment | Version | Whole run FPS | Clashes FPS | Heavy window FPS | Clash p95 |
|---|---|---:|---:|---:|---:|
| Chromium | 2.8.2 | 27.62 | 25.59 | 30.04 | 65.7 ms |
| Chromium | 2.8.3 | 29.84 | 30.14 | 29.90 | 47.3 ms |
| Linux WebKit, initial | 2.8.2 | 16.68 | 16.02 | 16.51 | 148 ms |
| Linux WebKit, initial | 2.8.3 | 8.51 | 8.26 | 4.72 | 627 ms |
| Linux WebKit, CPU 0–1 | 2.8.2 | 24.01 | 21.64 | 18.87 | 59 ms |
| Linux WebKit, CPU 0–1 | 2.8.3 | 25.04 | 23.77 | 20.04 | 78 ms |

The repeated WebKit runs restricted the browser and its child processes to the same two less-contended CPUs with taskset. Both measured 2.7% steal time on the selected CPUs. The rest of the shared workload was uncontrolled. The real-time results are individual runs. Render quality was adaptive within the unchanged presets. The heavy window was slightly slower in the newer Chromium run.

## Private multiplayer verification

Each private match used a real server, two independent Chromium contexts, simultaneous keyboard and emulated touchscreen input, and both elements. Both deployed HTML responses matched the corresponding compiled checkout. The tests counted completed Fast 3D canvas submissions. They ran on one computer. The first and last runs allowed all nine CPUs. The three middle runs used CPU affinity 0–1.

| Run | Overlapping stream FPS, host / guest | Heavy window FPS, host / guest | Observed end HP on both clients | Outcome |
|---|---|---|---|---|
| 2.8.2 first repeat | 28.97 / 29.89 | 23.86 / 29.17 | 58 / 82 | Four paired bursts and both heavy releases |
| 2.8.2 with other tests active | 27.50 / 27.65 | 28.29 / 28.93 | 88 / 46 | Four paired bursts, one heavy interrupted |
| 2.8.3 with other tests active | 17.84 / 17.72 | 22.61 / 23.33 | 84 / 40 | Four paired bursts, one heavy interrupted |
| 2.8.3 after other tests stopped | 27.61 / 28.05 | 29.19 / 30.03 | 46 / 64 | Six paired bursts, paired projectiles and both heavy releases |
| 2.8.3 normal scheduling repeat | 29.03 / 30.00 | 20.46 / 26.01 | 54 / 48 | Four paired bursts, paired projectiles and both heavy releases |

All five tests saw matching health, zero socket closures and zero gaps in sampled attack sequences. The two interrupted tests failed the strict assertion requiring two heavy releases. Both clients recorded both starts seven ticks apart. Replaying each exchange with the observed initial HP, projectile ticks and heavy start ticks reproduced both outcomes in the [authoritative simulation test](overlap-replay.cjs). Volcanic Hit reached Aquoro before Tsunami entered the three-tick protected release period.

The first published build 29 run had 137 and 135 callback gaps over 40 ms during the stream cycles. During the isolated repeat the counts fell to 21 and 22 despite two extra burst pairs. The isolated strict overlap sample contained 62 and 66 intervals, with p95 times of 57.1 and 46.9 ms respectively. Both clients had a median input echo near 290 ms. This measures a particular network route, separate from rendering. The final all-CPU repeat recorded 36 and 43 strict overlap intervals with p95 times of 54.6 and 42.1 ms. Its heavy window was slower. These timings cannot establish an improvement in live FPS on an iPhone.

### Regression scope

All 18 existing CJS suites passed, including the virtual-latency input test and a six-match, 12-round simulation. Input layout across eight sizes, keyboard and touch holds, reconnection, collision prediction, paired dives, two arenas, moving cameras, impact effects, attack transitions, injury rendering and victory logic were exercised. The motion test initially timed out during navigation under load. An isolated rerun passed 24 scenarios with 316 animation samples. All 48 shoreline captures passed with no player-marker overlap and the previous minimum shoreline-to-center ratio of 84.2%.

The first GitHub Pages invite test joined successfully but failed its overlap assertion under load. It had started inputs as soon as controls appeared. The retry waited for two battle snapshots on each WebSocket before pressing. The original attack assertions stayed in place. Both players joined Ember Ring from the branded public page, recorded 38 and 37 snapshots respectively, and cast once apiece through the entire hold. The clipboard-denied path and release both passed. The retry confirms behavior once both connections are active. The precise cause of the first overlap failure is unresolved.

---

# Aetherborn 2.8.2 • Build 28

[Play AETHERBORN](https://vagmire.github.io/TanmaMalhotra/aetherborn/) · [Source under test](https://github.com/vagmire/TanmaMalhotra/tree/c3ef94f3b2c458db4296d7f279d644a25ea11017/duels) · [Measurements](benchmarks/duels-2.8.2.json)

**Aquoro passed the shoreline checks. Stable 30 FPS remains unverified on iPhone.** On the Linux test host the frame rate still dropped below 30 in several workloads. For a device check, start on **Mid · 30** in landscape. **Dual** beside the FPS reading reports the most recent 90 intervals bounded by simultaneous attack poses. It first appears after eight eligible intervals and resets between rounds or when the page is hidden. A short average can hide hitches. No readings leave the browser.

## Aquoro at the waterline

| Earlier build | Corrected pose |
|---|---|
| ![Only Aquoro's shell and tail remain visible at the near bank](benchmarks/shore-2.8.2-before.jpg) | ![Aquoro's head, eyes and shell now clear the same bank](benchmarks/shore-2.8.2-final.jpg) |

Alpine Grove, Mid, same scripted dive. These are stepped, paused test captures. The HUD in these images has no real-time benchmark value.

The animation lowered the torso by up to 0.98 units on top of simulation depth, then rotated the head into the bank. Aquoro now treads more upright in the shallows. The pose checks both eyes against the bank and lifts the torso as needed. The bottom of the pool sits below the diver, and the player tag clears the raised head. Match coordinates, damage, collision bounds and dive time are unchanged.

- The eye test covered both pools in both arenas, two camera modes and three stroke phases. Previously terrain blocked every sampled eye vertex in 95 of 216 views and some vertices in another 53. The new run had zero in either category. All 24 deep-center poses kept the eyes below the surface.
- In 3,168 additional heading, depth, dodge and attack samples, terrain obscured at most 6.09% of the tested eye vertices. This test measures terrain occlusion only.
- In 48 rendered comparisons between the arena with and without Aquoro, the worst shoreline footprint rose from 33.3% to 84.2% of its corresponding center-pool footprint. The marker covered zero significant swimmer pixels. In the view above, 5,499 affected pixels became 15,415 at the same 1,012 × 468 backing resolution.
- Both Aquoros were visible in the two-diver regression on Mid, Fast 3D and High.

## Rendering changes and regression checks

| Reproduction | Fix and observed result |
|---|---|
| Mixed stream clash, coarse touch, WebGL Mid | Grouping rigid parts by joint reduced calls from 102 to 57 with the same 42,258 triangles, 550 points and 73 effects. In eight full and low health comparisons across all fighter pairings, at most one of 329,160 pixels per frame differed by more than two intensity levels. |
| First paired heavy attacks | The development probe saw eight shader compilations and four program links on ticks 15 and 17. Warming variants behind the opening art and avoiding a redundant foam pass brought both counts to zero over 18 attack samples. Peak submissions fell from 85 to 71. |
| Abrupt load increase | Resizing the canvas after painting erased a frame. Applying the change before drawing removed the blank frame in the forced resize test. The adaptive budget can react early to sustained dual attacks. The minimum resolution is unchanged. |
| Slightly early refresh callbacks | The scheduling check counted 90, 90 and 90 renders on synthetic 30, 60 and 120 Hz schedules. These are scheduling checks only. |
| CPU rendering | A baseline profile ranked triangle filling first. The software renderer now clips ground and shadow scanlines, uses lookup tables for steam and reduces redundant transform and raster work. |
| Attack labels on WebKit | Cancelling an unrelated animation threw during a stress run. Each card now tracks its own animation and cancels only that handle. The final WebKit run had zero page errors. |
| Slow initial connection | Both build 27 clients closed the first handshake and reconnected. The initial wait increased from 4.5 to 10 seconds while the HTTP path remains available. The build 28 private tests connected without a socket restart. |

Verification during development included the 17 existing CJS checks, the new FPS meter, shoreline geometry and rendered pixel checks, cadence, rig batching, shader probes, independent cameras, touch and keyboard, held controls, motion, rig, water, injuries, pacing, victory and combat regressions. The camera sweep covered 55 duel and 55 full-map layouts and 750 moving samples. Input layouts ranged from 320 × 568 to 1,366 × 768. The motion test sampled 316 frames across 24 scenarios.

## Real-time rendering measurements

The 22-second local stress runs used an 844 × 390 touch viewport and the **Fast 3D** CPU renderer in Linux. Both players used ten attacks each. Each run covered 100 simultaneous burst ticks, including moving attacks, plus heavy and ranged attacks. Both finished without page errors. Rates measure submitted frames. The 30 Hz simulation continues independently.

| Browser | Whole run | Clashing bursts | Moving clashes | Paired heavy window | Clash p95 frame time |
|---|---:|---:|---:|---:|---:|
| Chromium | 28.25 FPS | 30.37 | 30.06 | 24.81 | 39.3 ms |
| Linux WebKit | 24.20 FPS | 23.84 | 23.12 | 17.09 | 70 ms |

The frame budget for 30 FPS is 33.3 ms. Earlier 12-second comparisons showed median Chromium clash draw time dropping from 13.4 to 7.5 ms, with similar average rates of 29.93 and 29.94 FPS. The corresponding short WebKit clash run dropped from 20.04 to 14.37 FPS. Shared machine load, browser scheduling and adaptive resolution varied. The runs do not establish a device speedup. WebGL counts used SwiftShader. These tests did not include iOS Safari, an Apple GPU or prolonged thermal load.

To isolate draw work, [draw-cost.mjs](draw-cost.mjs) alternated the reference and current build at 692 × 319 internal resolution after a warm-up. Over 150 clash frames per build, median CPU draw time went from 6.6 to 6.1 ms and p95 from 11.4 to 8.3 ms. Over 252 heavy frames per build, the median went from 10.1 to 7.8 ms and p95 from 12.0 to 9.4 ms. This comparison excludes network, refresh scheduling, UI updates and compositing.

## Published private matches

Two Chromium contexts ran on the same host, one with keyboard and one with emulated touch. Both loaded the deployed build and connected to the real private match service. The benchmark forces Fast 3D. The overlap column only includes intervals bounded by two valid snapshots showing both streams active. These can be short samples. The full cycle includes recovery.

| Version and paired bursts | Overlap FPS, host / guest | Full cycle FPS, host / guest | End HP seen by both | Observations |
|---|---:|---:|---:|---|
| 2.8.1 × 4 | 28.16 / 30.51 | 29.07 / 29.80 | 54 / 48 | First sockets closed. Reconnected and finished. The connection check failed. |
| 2.8.2 × 4 | 16.82 / 21.12 | 21.91 / 28.25 | 54 / 76 | Both projectiles and both heavy releases. |
| 2.8.2 × 6 | 25.46 / 24.36 | 26.92 / 27.67 | 80 / 34 | The two-heavy release assertion timed out. Aquoro was interrupted. |
| 2.8.2 × 6 repeat | 19.74 / 16.75 | 23.03 / 24.02 | 46 / 36 | Both projectiles and both heavy releases, with a 17-tick gap between windups. |

All three build 28 matches recorded zero gaps in the sampled bursts, no socket closures and matching final HP on both clients. Median input echo delays were about 299–335 ms. These measurements concern both rendering and a high-latency network. In this sample the new live rates were lower than the earlier live run. The first two new clients had only 16 and 23 strict overlap intervals. Averages are sensitive to individual delays.

The interrupted case recorded Volcanic Hit starting at tick 812, Tsunami at 818 and the impact at 828. Tsunami had four ticks of preparation left. Damage can cancel it until the last three ticks. A [timing replay](overlap-replay.cjs) using those inputs reproduced both health totals and the single release. Reducing the gap to five ticks allowed both releases. The online test still requires two actual releases to pass.

The separate branded invite test verified the title and version, room link, manual copy fallback, room autofill, real guest join, Ember Ring selection and both ready controls. The two views received 36 and 37 fight snapshots respectively. Holding through cooldown produced one burst each and releasing cleared both latches.

---

# Aetherborn 2.8.1 • Build 27

[Play AETHERBORN](https://vagmire.github.io/TanmaMalhotra/aetherborn/) · [Game code](https://github.com/vagmire/TanmaMalhotra/tree/ba0a77cea3e2d309e1d3cce6cfe8f3ce9807e630/duels)

## Combat audit

These are deterministic tests with scripted inputs. Each 60-match comparison uses the same 15 seeds per map and fighter, fighting the other creature. Easy is the lowest difficulty. The old measurements use the preceding production simulation. The 30 Hz simulation clock is independent of rendered frames.

| Script | Before | Build 27 |
| --- | ---: | ---: |
| Stay at spawn and hold the stream button against Easy | 59/60 wins | 0/60 |
| Stay at spawn and shoot Ember or Water Gun on every cooldown against Easy | 60/60 wins | 21/60 |
| Stay at spawn and tap only the stream when available every six ticks across all three difficulties | No baseline recorded | 0/144 |

- The energy loop previously kept attacking indefinitely. A single press now spends at most five pulses. At normal energy, pulses start on ticks 1, 6, 11, 16 and 21. After 25 active ticks the attack stops for 66 ticks. A fresh press can fire on tick 92. The shared meter also limits taps. The last five active ticks remain usable and the circular cooldown starts after them. Low energy can space pulses farther apart. Releasing early stops the stream.
- A pause used to send the same input as a real release. The server now separates a stale connection from an observed release and keeps rapid release and re-press events when packets merge. The input suite covered 40 combinations of simultaneous bursts and delays of 230–1,200 ms across both transports, both seats and both server processing orders.
- Windup could make a queued skill look unavailable without explaining whether the tap registered. The button now says **Queued**. Switching attacks or dodging never restores spent pulses.
- Easy now recognizes repeated quick shots fired from one position. Movement, an attack change, a break in firing, steam or the next round clears that pattern. Normal and Hard can retreat diagonally, sidestep a closing attacker and counter a missed cut. There are no bonus stats. One weakness remains. A script that charged straight in while combining ranged attacks and cuts still won 41/48 on Normal and 9/48 on Hard. These figures do not estimate human win rates.

## Match results

- A generic result and creature label made same-creature wins ambiguous. Both clients now identify the winning player and fighter using the winning seat, independent of rematch selections. Each shows the score from its own side. The winner gets a close-up and an individual victory pose. Draws and cancellations have no champion.
- The result model used to regain 100 HP visually and lose its damage marks. The browser checks verified the final 11 HP and all four damage stages on each winning rig. Ten result scenarios included both seats, long names, solo play, matching creatures, draws, cancellation and screen sizes from 320 × 568 to 1280 × 720.
- A live-round forfeit previously left the room series unchanged. It now awards exactly one win. Duplicate result snapshots, timeout of both players and pre-fight cancellation cannot create another win. Reloading the results screen also preserves the next selected creature.

## Regression checks

- 726 seeded matches, 774 rounds and 186,766 simulation ticks, plus four clock decisions and a final-tick knockout. A separate ten-minute virtual clock processed 12,000 commands with zero retries. The room tests completed six matches and 12 rounds in one session and a separate eight-rematch test with creature switches.
- Two independent Chromium contexts on the local test adapter verified private room entry, separate cameras and aiming, flight, reload, two knockouts, a rematch, isolated public pairing, mirrored Aquoro selection, Water Gun damage, swim, dive, underwater dodge, resurfacing and damage after two simulated network failures. The rematch test checked the winner on both screens twice and rejoined via saved rivals for a third fight. The adapter uses the production game and service logic with a local database.
- Touch and keyboard tests covered independent inputs, blur, pointer cancellation, disconnect, release while offline and a 360-tick held input. The charge meter and remaining time matched the simulation. Control fit was checked at eight sizes.

## Published checks and limitations

The public invitation launched the correct game in two independent Chromium contexts. The guest opened the copied GitHub Pages URL and joined the host's map. The clipboard-denied fallback, room autofill, ready buttons, held attack limit and release were exercised through the actual private service. The invitation test saw 35 and 37 combat snapshots. The first attempt at the separate live rematch test hit the test machine's proxy certificate error before loading the game. The rerun bypassed certificate verification only for the two test contexts. The deployed game code was unchanged.

Both live clients showed Vega and Vulkar as the winner in two matches. The first paired Vulkar against Aquoro. The second paired two Vulkars after a same-room rematch. The public read-only feed also worked. Both test clients then left, reloaded and paired through saved rivals for a third match without an invitation.

### Rendering and network

The FPS samples below count canvas submissions in Fast 3D on one virtual CPU host with WebGL disabled. Both clients share its resources. Simultaneous attack samples include only intervals between consecutive server snapshots where both jets were active. The new bursts are short and network sampling is sparse. The old 12-second holds and the new four bursts give different sample sizes, so a difference between the runs does not establish a rendering improvement.

| Arena and run | Screen | Simultaneous bursts, keyboard / touch | Heavy attacks, keyboard / touch |
| --- | --- | ---: | ---: |
| Alpine Grove, old deployed build 26 | 844 × 390 | 20.14 / 16.57 FPS | 22.18 / 27.94 FPS |
| Ember Ring, local build 27 | 810 × 395 | 14.50 / 12.91 FPS | 24.92 / 13.75 FPS |
| Alpine Grove, first live build 27 run | 810 × 395 | 25.16 / 23.22 FPS | 25.37 / 26.23 FPS |
| Alpine Grove, repeat build 27 | 844 × 390 | 11.68 / 23.76 FPS | 18.92 / 16.26 FPS |

The first deployed stress run flagged a socket closing before the initial connection finished. The client recovered. Both seats had four bursts, a projectile and a heavy attack apiece. They agreed on 54 and 78 HP. The sampled bursts had no interior gaps. Across the first live run the first shared active snapshot arrived approximately 0.51 to 1.14 seconds after the local press. This includes the other seat's input and server confirmation. It does not measure time to the locally predicted animation.

The repeated run passed the full socket and combat checks, including four paired bursts followed by paired projectiles and heavy attacks. Both screens ended on 54 and 78 HP.

A physical iPhone was unavailable. These measurements cannot establish stable 30 FPS on Safari. Another open issue is Aquoro's face near a lagoon bank. In a pre-release geometry probe, shoreline terrain could obscure the eyes during a dive. The whole model remained partially visible in the 104 sampled software-rendered views. This release leaves that camera issue open.

[Raw measurements](benchmarks/duels-2.8.1.json)

---

# Aetherborn 2.8.0 • Build 26

[Play AETHERBORN](https://vagmire.github.io/TanmaMalhotra/aetherborn/) · [Game code](https://github.com/vagmire/TanmaMalhotra/tree/b11b1d545c7759c5f23baa320d3385be88efcc16/duels) · [Invitation page](https://github.com/vagmire/TanmaMalhotra/tree/d9683772ee4a770888de27baa97da9ecef0d74a6/aetherborn)

## Changes and checks

| Finding | Change | Evidence |
| --- | --- | --- |
| The old selection screen stretched a low-resolution canvas over the viewport. On the 844 × 390 CPU test it was 402 × 185. | The opening uses full-resolution WebP art generated from the game meshes in Blender, with a separate backdrop and touch targets. The game warms its shaders once while the menu is open. | The three pictures decoded at 527 × 561, 898 × 814 and 1913 × 822. Ten layouts passed control hit tests, from 320 × 568 through 1366 × 1024. |
| The old battle resolution floor was low for both creatures. There was also a thick reflective layer near the pool and a heavy tint over a submerged fighter. | Mid raises the mobile resolution floor, keeps facial surfaces intact, and no longer automatically switches native touch WebGL2 devices to the CPU renderer. Water reflections use the map's actual pool locations and a tighter depth test. | Two Aquoros submerged together and remained present through both maps and a return to the forest. At 844 × 390 and emulated pixel ratio 3 the initial Mid buffer measured 1012 × 468, Fast 3D 692 × 319 and High 1308 × 604. Rendering can still scale down under load. |
| A static contact patch and small marks were easy to miss. | Animated body, limb and wing joints project into per-fighter soft shadow masks. HP drives surface stains and scratch meshes on the appropriate joint. | At 100, 92, 70, 38 and 11 HP both fighters progressed through clean and four wear stages. Full health cleared the marks. The mirror isolation, deformation and moving-shadow checks passed. |
| A delayed frame could skip ahead of the next projectile snapshot, then move backward. | Estimate travel at the start of each frame with a ceiling of 0.94 simulation ticks. Keep the first release on the jaw. | After reproducing a reversal in the cancel test, all 24 motion scenarios passed using 316 samples. |
| The former stone map was missing. | One optional arena identifier determines pool and cover locations, foreground visibility, the floor atlas and water reflections. The first player fixes the layout through a series. | SQLite tests passed both arena selections, mismatched guest settings, invalid input, round resets, reconnects, rematches, public pairing and returning rivals. |
| Impact debris lacked physical collisions. | The optional Jolt WASM worker uses fixed 1/60 second steps, floor and cover colliders and a pool of 12 dynamic fragments. Match physics, hits and damage stay server-side. | The actual module passed bounce, water, cap, expiry and reset tests. A separate blocked-CDN test kept the fight functional. |

The camera suite passed 110 layouts and 750 moving samples. Control tests passed eight sizes including joystick, camera, hold, dodge, flight, diving and release checks. The WebGL clash checked 102 calls, 42,258 triangles, 550 points and zero new shader compilations during the two-beam sequence. This is a workload count. It cannot establish real-device frame pacing.

The simulation suite completed 726 seeded games, 774 rounds and 171,976 ticks. The separate ten-minute virtual clock test processed 12,000 commands with zero retries. Local browser sessions covered private and public rooms, a same-creature duel, independent cameras and aim, Water Gun, diving, an underwater dodge, socket closure, one-way loss and recovery, rematching and joining a saved rival after reload. The invite regression also checked the copied GitHub Pages URL.

## Timing limits

Two separate Chromium sessions shared one virtual host in Fast 3D at an 810 × 395 viewport. The private Ember Ring test held Flamethrower on the keyboard and Hydro Cannon by touch for 12 seconds. There were zero missing dual-channel snapshots after onset. Local dual-beam averages were 13.89 and 12.91 FPS. The local test used the pinned module file because a proxy interfered with localhost. In another run the browser control suite needed its normal navigation deadline to load the game, with the original four-second deadline unchanged for individual control interactions.

The following measurements came from the [published build](https://vagmire.github.io/TanmaMalhotra/aetherborn/). Both clients matched the compiled bundle. See the [raw local and published measurements](benchmarks/duels-2.8.0.json).

| Seat | Paired updates | Dropouts after onset | Both beams FPS | p95 frame time | Heavy phase FPS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Keyboard | 46 | 0 | 29.37 | 45.3 ms | 30.09 |
| Touch | 45 | 0 | 29.29 | 44.6 ms | 29.33 |

These are browser canvas submissions on a virtual CPU. Stable 30 FPS was not established. No physical iPhone, mobile GPU, Safari, mobile network or thermal soak was available for this release.

## Live invite verification

The existing GitHub Pages root remains intact. The new path and preview JPEG returned HTTP 200 and matched their committed file hashes. The public private-room test opened the actual copied URL in another browser context, verified the room code and host map, exercised a blocked clipboard fallback and checked both holds and releases. No interior gaps appeared in that run. Individual messaging apps can cache or suppress preview images. Keep using the same address for returning rivals, as local browser storage can be partitioned between embedded and direct pages.

---

# Aetherborn 2.7.3 • Held attacks and simultaneous casting

[Play build 24](https://aetherborn-duels.cutebead8192.chatgpt.site/?v=2.7.3&build=24) · [Game source](https://github.com/vagmire/TanmaMalhotra/tree/cf55cd0cb932e5f5f6bbc8cdeaf174676fc79649/duels)

## What stopped the streams

| Reproduction on 2.7.1 | Fix and regression result |
| --- | --- |
| Hold both streams without network loss. After about 4.7 seconds the next energy payment can fail. In a 12-second duel the jet disappeared for 134 of 360 ticks. | Keep the channel open while energy recovers. A recharging stream cannot block a paid pulse or deal extra damage. In both seat orders all 360 ticks showed both beams, with 46 paid pulses per fighter and one cast each. Release and dodge cancelled the channel. |
| Delay one active connection by 795 ms while the rival advances the room. Movement and beam input were cleared together. | Keep the original movement timeout. The server gives an established hold up to 1.25 seconds of grace without extending movement. All 40 delayed-input cases passed at 230, 500, 795, 1000 and 1200 ms with both seat orders and both server RPC paths. Stale sequences, silence, pause and recovery were tested separately. |
| New movement messages could replace a button release behind a database write. | Preserve the original server receipt time of a coalesced release. A test with 180 ms of intervening movement retained separate release and movement times. Client timestamps cannot advance either action. Already simulated ticks are never rewritten. |
| The browser cleared the physical hold during network recovery. Touch lift could also generate a second activation from a zero-detail click. | Keep pointer capture or the keyboard hold through temporary transport loss. Reset on actual release, cancellation, focus loss and round changes. Eleven Chromium input tests passed with injected socket and HTTP failures. |
| First use of the two beams triggered shader compilation during the fight. | Prepare the programs on the menu. In 12 full-scene Chromium SwiftShader WebGL frames at 844×390, including five moving frames, the scene used 102 draw calls compared with 109 before. All 37,450 triangles, 550 dust points and 73 stamped effects remained. The first clash went from six shader compile calls and three program links to zero. These counters measure work submitted to WebGL. |

The local player sees a predicted beam pose while a fresh input is awaiting acknowledgement. The authoritative server decides energy, damage, collision, attack interruption and match results. Release time below measures the delay until the browser received a snapshot showing both streams off. It does not measure the exact final damage tick.

## Follow-up on hosted response time

On the published 2.7.2 server, both clients first showed both streams off about 0.9 seconds after release. An outstanding database response was delaying the next input. Build 24 admits the hold change to the authenticated seat inbox while the earlier query is pending. The room still commits one ordered simulation state at a time. A regression using the Worker socket listener and a deliberately delayed SQLite response failed on 2.7.2 and passed on 2.7.3 for both seats. It checks that the other seat can see the press and release before the delayed response returns, repeated input is coalesced, and damage attempts do not duplicate.

## Regression coverage

All 14 Node suites and eight browser suites in the package scripts passed. They include 726 seeded matches covering 774 rounds, 32 simultaneous heavy attack races, six consecutive matches in one room, a ten-minute virtual-clock test, 316 animation samples, simultaneous touch controls, arena camera checks and adaptive rendering. Tests used real browser processes with emulated touch and synthetic network faults where specified.

The eight browser suites ran against build 23. Build 24 has identical game and rendering code in the browser, with only the displayed version changed. All 14 Node suites ran against build 24.

Two independent Chromium sessions passed the local multiplayer suite on build 24. The build 23 local multiplayer run used a Chromium host and a Linux WebKit guest connected by WebSockets to the compiled game's RPC with isolated SQLite storage. It passed independent camera and aim, flight, rejoin, continuous attack and release, two rounds, a rematch, public matching, two Aquoro selections, Water Gun, swimming, diving, underwater dodge, resurfacing, socket closure, one-way loss and recovery.

The first live returning-rival check timed out entering combat during a rapid ready, cancel and ready sequence. The test had waited for the guest to see Ready, and could accept a stale Selecting status on the host as cancellation confirmation. This does not establish that the host saw both changes. The revised test waits for both browsers to acknowledge each transition. It passed on build 24, including both match outcomes, switching to another fighter in the same room, reloading both browsers and starting a third battle using the saved rival. Rapid repeated ready toggles remain unverified. No lobby behavior was changed to produce this result.

## Performance and live hold test

Two private Chromium sessions at 810×395 used Fast 3D software rendering with adaptive resolution. Build 22 used keyboard holds in both windows. In builds 23 and 24 the guest pressed the actual Hydro Cannon button through the emulated touch screen while the host held 2 for Flamethrower. In each case the automated players held for 12 seconds. The published HTML was checked against the compiled game. The table measures completed canvas submissions. The simultaneous interval includes only pairs of active server snapshots no more than 500 ms and 15 simulation ticks apart.

| Server and seat | Both active / hold snapshots | Full hold FPS | Both active FPS | Both active p95 frame ms | Worst frame ms during both |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.7.1 public host | 20 / 47 | 28.38 | 25.93 | 63.6 | 136.6 |
| 2.7.1 public guest | 19 / 46 | 28.87 | 30.16 | 46.5 | 73.7 |
| 2.7.2 local host | 139 / 140 | 28.99 | 29.11 | 42.9 | 151.2 |
| 2.7.2 local guest | 140 / 141 | 28.8 | 28.95 | 38.8 | 207.1 |
| 2.7.2 public host | 47 / 49 | 29.84 | 29.86 | 42.4 | 94.6 |
| 2.7.2 public guest | 44 / 46 | 29.28 | 29.37 | 44.7 | 107.8 |
| 2.7.3 public host | 48 / 50 | 30.03 | 30.04 | 37.6 | 49 |
| 2.7.3 public guest | 43 / 45 | 30.03 | 30.04 | 39.7 | 50 |

Snapshots before the server first observed both streams are included in the denominator. After both began, the final 2.7.3 checks found the following.

| Seat | Gaps | Time to first paired snapshot | Time from lift to both off | Updates per second | Hold uses for each player |
| --- | ---: | ---: | ---: | ---: | --- |
| keyboard | 0 | 772.21 ms | 732.11 ms | 4.16 | [1, 1] |
| touch | 0 | 964.92 ms | 766 ms | 3.74 | [1, 1] |

A second live run at 844×390 used a 15-second hold with keyboard and emulated touch on build 24. During simultaneous streaming, the clients averaged 29.98 and 29.96 FPS. Their p95 frame times were 39.9 and 39.2 ms. Once both streams began, every subsequent snapshot in both sessions showed them active. The release confirmations took 748.22 and 719.59 ms.

In the 12-second test, the two clients also averaged 29.97 and 29.83 FPS through the paired heavy attacks. During the projectile test, one frame took 117.5 ms. The software renderer used an adaptive internal canvas ranging from 356×173 to 534×260 across the two sessions. One interval of 513.9 ms between updates on the guest was excluded from its strict simultaneous timing measurement and remains in the full hold result. The one-off timing differences between versions include server and test host variability.

[Per-client benchmark reports](benchmarks/holds-2.7.3.json) include timing percentiles, the network cadence, hold counts, action ticks and health. These test results include no player credentials.

Both players then fired projectiles and heavy attacks. Intermittent delays remain in the hosted round trip. The shared clock runs at 30 Hz, but network updates arrive less frequently. Two active streams can exchange damage when only one has a charged pulse.

In separate 22-second scripted fights at 844×390, one Linux Chromium process averaged 29.79 FPS overall, 29.57 during beam clashes and 29.62 during paired heavy attacks. Linux WebKit averaged 21.71, 23.62 and 17.05 FPS respectively. Both tests used Fast 3D in a software-rendering environment. They measure one local renderer with two fighters. They do not establish hardware-accelerated Safari performance.

**Stable 30 FPS remains unverified on iPhone.** No physical iPhone was attached. At a steady 30 FPS each frame would take about 33.3 ms. Slow frames exceeded that budget. WebKit on Linux and a simulated touch viewport differ from iOS Safari and the iPhone GPU.

---

# Aetherborn 2.7 • Returning rivals

31 December 2026 · [Play build 21](https://aetherborn-duels.cutebead8192.chatgpt.site/?v=2.7&build=21) · [Source revision](https://github.com/vagmire/TanmaMalhotra/tree/11451b0862f914f280173d070fa0a732eb2672a4/duels)

## What changed and what was tested

- In the 2.6.2 baseline, simultaneous heavy inputs at a 235 ms update cadence produced attack windups on ticks 6 and 13. Whoever wrote first could interrupt the other player. The Worker now timestamps each distinct press at ingress and schedules already received commands before catch-up, bounded to 350 ms and never before committed simulation time. The first version of the fix missed a delayed database response. Bounding the simulation horizon fixed that second case. All 32 combinations of writer order, input cadence, spoofed times and simulated database delay passed. Real differences in packet arrival can still alter outcomes.
- A connected opponent could leave a ready player stuck in public matchmaking indefinitely. The 30-second ready check now ends that pairing, allowing the ready player to search again. A private guest leaving before a battle no longer destroys the host's invitation. The room tests verified old-seat rejection, eight consecutive matches with fresh fighters and a new private pairing after a simulated day.
- The lobby now accepts full invite links and shows both names, creatures and ready states. A browser test caught a room exit erasing the player cards before public search. The correction clears the text fields without removing the card nodes. Six viewport layouts passed control hit tests.
- In the isolated two-browser suite, a private pair used independent cameras and aim, flew, reloaded, finished two rounds and rematched. The same clients then matched publicly with two Aquoros. Both observed Water Gun, swimming, diving, dodging, resurfacing, a socket closure, one-way packet loss, pause, automatic recovery and further damage. The separate mocked transport test confirmed a failed handshake can return from HTTP polling to WebSocket.
- A published two-browser run finished two private matches, selected another fighter for match two, left and reloaded both browsers, and started a third fight using Play last rival alone. The first live observer assertion was corrected to expect an absent player count during the lobby. It then passed for both lobby and live combat. The in-memory observer test verified revocation after 29 messages. Only private hosts can grant viewing access. No Unreal executable ran here.
- Blender 4.3.2 produced both rendered lobby portraits. The .blend reopened with two armatures, 91 and 51 bones, and 24 animation actions. Browser physics uses the shared server simulation. Projectile recoil now follows shot travel, eruptions push outward and fighter contact resolves inward velocity while preserving tangential motion. Glancing impact and sliding tests passed. The separate UE 5.6 source project uses Chaos for cosmetic reactions and debris in a read-only viewer. Engine compilation, asset import and visual results still require validation.
- Combat and balance tests ran 726 seeded matches and 774 rounds. Service, result, 720 ms snapshot delay, input logic and cinematic checks passed. All six browser regression suites passed, including 110 camera layouts, 750 moving samples and eight control viewports.

## Published performance

Two independent Chromium contexts at 810×395 loaded the exact 2.7.1 production client. Both used Fast 3D software rendering with adaptive resolution. The public service hosted a private room. The figures measure canvas submissions on virtual hardware. They do not measure a physical iPhone.

| Sample window | Desktop input | Emulated touch |
| --- | ---: | ---: |
| Full 12-second hold | 29.59 FPS | 29.63 FPS |
| Overlapping beam clash | 28.88 FPS | 29.60 FPS |
| Projectiles | 30.00 FPS | 30.00 FPS |
| Heavy attacks | 29.94 FPS | 29.37 FPS |
| Slowest frame during hold | 156.7 ms | 140.1 ms |
| Server updates per second during hold | 3.58 | 3.75 |

Both clients logged projectiles on ticks 492 and 499, windups on ticks 549 and 554 and heavy launches at 563 and 570. They agreed on 22 and 52 HP at the end of the sample. Tsunami began first, so the separate deterministic tests establish the last-100-ms behavior. The live game is still sensitive to latency and jitter. The displayed network times were 301 and 267 ms, and the longest snapshot gap reached 795 ms. One continuous hold was counted as four uses on one seat and one on the other. The server stops inferring held input on extended gaps, so the move can restart on receipt of the next valid packet. These measurements do not demonstrate stable 30 FPS or equal latency.


---

# Aetherborn 2.6 • Forest arena

30 December 2026 · [Play build 18](https://aetherborn-duels.cutebead8192.chatgpt.site/?v=2.6&build=18) · [Game sources tested](https://github.com/vagmire/TanmaMalhotra/tree/af6b7d7a2cf4a0fa37a02573376d345328460de8/duels)

## Changes

- Reworked Vulkar's face, crest, wing membranes, claws and tail. Aquoro has a new silhouette, plated shell, fin details and water locomotion. Both fighters have updated movement, attack and round-end poses.
- The tall conifers and waterfall establish scale. The fighter scale changed from 1.21 to 1.03. Terrain near the camera can hide to keep a clear sightline to either player.
- Grounded Vulkar now paddles at 5.8 units per second in a lagoon, versus 7.5 walking, 9 flying and 9.7 for Aquoro swimming. The authoritative simulation resolves water entry, exit, takeoff and landing. Corrected dry-land projectile height during the landing work. The free aim direction survives changes of view.
- The browser game retains both online and solo play. The separate Godot 4.8 desktop project uses the same arena.js via a local Node.js process. It is keyboard-only, silent and single-player.

## Executed checks

- Combat, balance, service, result and latency suites passed. These included firing while afloat, landing from altitude in either seat, 726 seeded matches, six consecutive room matches and 720 ms synthetic snapshot delay. Simulated matches do not establish human competitive balance.
- Rig, motion, regression, input, camera and pacing suites passed. Fast 3D uses 4,754 triangles for Vulkar and 4,820 for Aquoro. The rig probes tested 768 poses. Motion probes sampled 24 scenarios 316 times. Eight viewport sizes, 110 camera layouts and 750 moving camera samples passed.
- Two isolated browser contexts on the local Worker adapter passed selection, private and public pairing, independent views and aim, flight, held stream and release, rounds, rematch, double Aquoro, Water Gun, dive dodge, resurfacing, reconnection, one-way loss recovery and damage afterward.
- A clean extraction of the Godot project loaded 12 clips per creature. A headless run completed three seeded matches covering all eight moves, 68 hits and 932 camera projections with both fighter centers in view. The fixed test clock does not establish rendering speed. The 2 skeletal meshes and 24 animation FBX files were reimported into Blender. Unreal Editor was unavailable. Unreal import, native video output, device input and GPU performance remain unverified.

## Frame time and multiplayer

The Chromium Fast 3D test measures completed canvas submissions on a virtual CPU machine, with adaptive drawing resolution. The 30 Hz simulation clock is separate. The following are measured averages in FPS. Both streams means the windows when both beams were actively clashing.

| Run | Overall or 12 s hold | Both streams | Heavy window |
| --- | ---: | ---: | ---: |
| Local 844×390, 22.5 s | 27.99 | 25.88 | 29.73 |
| Local 844×390, 32.5 s | 29.70 | 29.83 | 29.94 |
| Published private room A, desktop | 29.29 | 29.79 | 29.29 |
| Published private room A, emulated touch | 29.38 | 29.77 | 27.91 |
| Published private room B, desktop | 29.92 | 29.83 | 30.00 |
| Published private room B, emulated touch | 29.86 | 30.10 | 29.66 |

The first local run included a 644 ms interval while other work was in progress. The second peaked at 122 ms with 20 intervals over 50 ms. The cause of the outlier is unconfirmed. There is no locked 30 FPS guarantee. Both online runs used independent Chromium sessions at 810×395 with WebGL disabled. Physical phones and sustained thermal behavior were not tested.

Both pairs loaded the exact published client and connected by WebSocket. In room A the test that expects two heavy releases timed out. Both clients recorded the same events. Volcanic Hit began at tick 564 and released at 580. Tsunami began at 571 and would have released at 585, but the earlier impact interrupted its windup. A separate local replay with a seven-tick offset reproduced that cancellation. Both clients saw 52 and 12 HP at the end of the sample.

An unchanged repeat in room B passed. Both clients saw projectiles at ticks 502 and 510 and both heavy releases at 573 and 583. The two clients agreed on 66 and 100 HP when the test ended. The network delay was substantial. The displayed values ranged from 268 to 379 ms across the two tests. Input timing can change which attack wins an exchange. Neither run establishes latency parity.

---

# Aetherborn 2.5 performance report

29 December 2026. Baseline [published 2.4 source](https://github.com/vagmire/TanmaMalhotra/tree/a8293fca11735fe08db31dc2d4def9cffad5ccc2/duels). The 30 Hz combat tick is independent of the frame rate. A 30 FPS target allows 33.3 ms per frame.

## Diagnosis and changes

- In one 2.4 Chromium CPU trace triangle drawing accounted for 1,283 samples out of 2,774 non-idle samples. The software renderer redrew stationary scenery and projected small faces with no covered pixels. The new path reuses the terrain colour and depth buffers when view, visible sectors and open lagoons match. It rejects subpixel faces with no sample row or column. Moving water, hazards, attacks and fighters redraw every frame.
- Standard CPU models used 18,796 combined triangles. Fast 3D now draws 4,597 for Vulkar and 4,970 for Aquoro, retaining joint motion and eye contours. This trades some detail in claws, tails and trim for drawing time. The full meshes remain available on WebGL. The rig checks sampled 768 poses and compared compact deformed vertices with the original geometry.
- Small attack meshes used separate GPU submissions. In the controlled clash test WebGL grouped 47 pieces into five instanced draws. Twenty-five other effect pieces retained separate handling. The test checked that meshes were restored at the end of the pass. Transparent effects retain their ordering.
- The game resized its drawing buffers up to six times within an 11-second baseline test. It now reduces resolution after repeated misses in 24-frame windows and waits five comfortable windows before raising resolution. Slow default WebGL can switch to Fast 3D after two severely overloaded windows, deferring until camera gestures end. A manual graphics choice prevents the automatic switch. Synthetic clock tests checked a single slow frame, the minimum resolution, recovery delay, a held gesture and manual overrides.
- Repeated HUD writes and full-screen compositing increased browser work. In an isolated 30-update moving HUD fixture the revised display logic reduced DOM mutations from 331 to 31. A diagnostic Chromium run hiding the HUD improved throughput, but removing the controls is unacceptable. The shipped version retains the DOM controls, changes labels and bars only when needed, and separates small HUD elements from the Fast 3D surface. A separate prototype that drew the controls into the scene slowed CPU-only play and was discarded.
- The 2.4 emulation test recorded 17.06 FPS overall, 19.75 during simultaneous stream clashes and 14.58 in heavy windows. CPU-only 2.4 measured 29.87 overall, 29.26 in clashes and 29.94 in heavy windows. Absolute timings vary substantially on the shared test host. Timing changes across separate runs cannot all be attributed to the code changes.

## Local release tests

`stress.mjs` drives both combatants through the real combat engine with scripted input. The camera moves during part of the stream, then both attempt the heavy, projectile and dodge actions. The test measures completed render intervals in real time at 844×390. A clash sample requires both active jets and the simulation clash flag. The heavy window includes preparation and travel. It is possible for the two effects to finish at different times. A frame is attributed to its ending sample. No slow frames are discarded from the whole-run number.


| Browser and build | Whole run | Both streams clashing | Heavy window | Median draw | 95th interval | Worst interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium CPU, 2.4, 11.1 s | 27.65 | 28.72 | 24.61 | 11.5 ms | 57.8 ms | 195.9 ms |
| Chromium CPU, 2.5, 11.1 s | 27.94 | 29.1 | 27.85 | 7.3 ms | 53.5 ms | 201.1 ms |
| Chromium CPU, 2.5, 22.5 s | 27.24 | 27.54 | 24.73 | 8.3 ms | 67.9 ms | 185.9 ms |
| Chromium Fast 3D, SwiftShader enabled, 2.5, 11 s | 19.09 | 17.16 | 15.64 | 19.8 ms | 130.2 ms | 293.3 ms |
| Linux WebKit Fast 3D, 2.5, 10 s | 9.56 | 11.09 | 5.7 | 14 ms | 218 ms | 406 ms |

The first two runs used the same script, viewport, duration and CPU configuration back to back. FPS includes scheduling overhead. Draw time is measured inside the renderer and excludes HUD changes and browser presentation. Median drawing time decreased about 37%, but whole-run FPS rose by only 0.29. Heavy windows showed a larger improvement of 3.24 FPS. The duplicate CPU test was longer, with two sequences. The fastest run cannot be used as a floor. None of these tests verifies sustained 30 FPS. Linux WebKit is a different environment from Safari on an iPhone. Neither physical phone hardware nor hardware GPU performance was measured.

## Regression checks

- Input tests covered eight viewport sizes, three concurrent touches, beam release, cooldowns, flight, landing, dive, submerged dodge, Water Gun and paused camera controls. All passed.
- The camera suite passed 55 duel and 55 map layouts and 750 moving projection samples. The motion suite passed 24 scenarios with 316 sampled poses. Tests also covered aim at three target altitudes, prediction clearance, intro and KO, extinguished lava and visible steam.
- The first 2.5 build passed the seeded 726-match balance suite, timeout decisions, six consecutive matches in one room, 720 ms virtual snapshot delay and result reload checks. These scripted tests are separate from online measurements.
- Two independent Chromium sessions using the local WebSocket adapter completed a private match, a rematch and public pairing in an isolated queue. Different views, two Aquoros, swimming, diving, attack release, a socket close, stalled inbound snapshots and synchronized damage after recovery all passed.


## Published game investigation

The first 2.5 build deployed the rendering changes above. One of two sessions still returned 2.4 during rollout, so the test stopped before opening a room. With both clients on 2.5, the private room test recorded 27.55 and 28.72 FPS during a 12-second hold but only 21 snapshots per seat. Both players observed the correct HP changes. The host missed one projectile launch event. There were no intervals satisfying the strict overlap check. In a second private room both clients sent 132 held inputs each and received 22 and 20 snapshots. The 95th percentile gap between server ticks was 28 ticks, or 933 ms. That run also failed the strict overlap check and a heavy attack was interrupted before both releases could be verified.

An early published solo test measured 13.88 FPS over 5.48 seconds. The harness timed out trying to leave when the result screen had taken over. After waiting explicitly for the result screen, a repeat loaded the expected build, completed two quick solo games, rematched and returned to the menu. Samples from those games measured 28.02 and 29.71 FPS over about 5.5 seconds each. No run here establishes device-specific performance.

## Follow-up changes

- While a WebSocket was busy, two database requests and an additional read on a conflicting write delayed the next state update. Busy sockets combined waiting input packets. During steady play the revised service sends a seat’s inbox update and a conditional revision write in one transaction. The room stays authoritative in shared storage. The server always returns a committed state and checks the token. A stale writer may receive the previous tick before the other player commits. The fast path consumes the previous transaction's inbox, which can add a packet interval. First reads, new button presses and releases, control actions, stale caches and paused rooms take the full route. Network transit and database cost cannot be separated from the browser trace.
- A 500 ms cutoff could cancel a stream even when the next input confirmed the same hold. The server now bridges up to 900 ms only with a newer matching held command in the same match and round. Movement still stops at the original timeout. If the other player's packet already advanced the game through a silent interval, the server never retroactively changes hits.
- The renderer froze its animation clock 130 ms after a snapshot. The new clock runs independently with bounded correction through up to 900 ms of delay, including during sustained attacks and wing motion. It does not calculate authoritative movement, spawn attacks, advance cooldowns or assign damage. Movement prediction is still capped at 230 ms and projectile extrapolation at 80 ms. Slow connections can still show jumps in player positions or miss the path of a short-lived projectile.
- The 600 ms event window dropped discrete attack notifications. A launch or windup cue now survives up to 1.5 seconds within the existing bounded event archive. Older cues may show a move label only. They never respawn expired attacks or apply damage.
- An intermediate build used 46 queries for 46 streamed requests after setup with competing revisions. It also delayed new presses. In two separate local rooms, the same simultaneous heavy input gave Vulkar a three-tick lead. Volcanic Hit interrupted Tsunami one tick before its release. Both strict checks failed. The final patch immediately submits new commands through the full database path and keeps one query per steady input. A new test verifies the query counts, both heavy windups on the same tick and both releases. They checked event retention and expiry, retries, no duplicate casts, bad tokens, leaving the room, confirmed holds, disconnection and timeouts. Browser tests also exercised the clock with a simulated 660 ms gap, packet jitter, a pause and a new round. All listed gameplay, layout, rig and online suites passed again after these changes.

## Final performance checks

A frame here is a completed renderer call or a visible Fast 3D canvas submission. The two-browser benchmark measures each client independently at 810×395. For a strict overlap sample, neighbouring fight snapshots must both show active streams and be at most 500 ms and 15 ticks apart. Stream energy can run out before the 12-second hold ends. The latest-snapshot metric is less strict and may include a lingering pose between packets. It is reported separately when relevant. Whole-hold rates include all stalls during that period.


The final client completed 492 measured intervals over a 16.9-second stress test. Results were 29.25 FPS overall, 29.50 during simultaneous clashing streams (180 intervals) and 29.11 in heavy windows (81 intervals). The 95th percentile frame interval was 43.6 ms overall. The worst frame interval was 153.9 ms.

The final local two-client test passed without hiding slow frames or changing the timing assertions. The two projectiles launched at tick 452, windups began at 483, and both clients observed Tsunami at 497 and Volcanic Hit at 499. Both reported the same remaining health of 70 and 100. During the complete 12-second hold, host and guest measured 27.96 and 27.78 FPS. Strict overlap covered 5.35 and 5.53 seconds at 28.95 and 29.10 FPS. The heavy windows measured 25.93 and 28.72 FPS.

## Verification on the public server

[Play build 17](https://aetherborn-duels.cutebead8192.chatgpt.site/?v=2.5&build=17) · [Game code](https://github.com/vagmire/TanmaMalhotra/tree/0f294dfe466f5c19e6b31ba2ab65df4c1700d9aa/duels)

Publication succeeded. Two new Chromium contexts, one desktop and one emulating mobile input, loaded the current compiled page. They joined a real private room through the deployed WebSocket service. No public players or bots took part. Both sockets stayed connected throughout. These browsers ran on the same shared host with WebGL disabled and used the CPU renderer. The route included the test environment's network proxy.

| Measurement | Host | Guest |
| --- | ---: | ---: |
| Whole hold | 27.24 FPS | 26.78 FPS |
| Simultaneous beam clash | 27.81 FPS | 28.15 FPS |
| Strict clash sample | 4.13 s | 4.19 s |
| Clash frame time, 95th percentile | 46.4 ms | 44.8 ms |
| Worst interval during clash | 275.9 ms | 264.4 ms |
| Paired projectile window | 30.00 FPS | 29.89 FPS |
| Paired heavy window | 27.23 FPS | 22.70 FPS |
| Heavy frame time, 95th percentile | 69.2 ms | 95.1 ms |
| Received updates in 12 s | 47 | 45 |
| Median echoed packet time | 306.73 ms | 325.70 ms |

Both clients saw 18 simultaneous clash snapshots and the same six discrete events. Projectile launches were at ticks 493 and 501. Windups began at 550 and 558 and released at 564 and 574. Both saw 52/48 HP after the held attacks and 22/48 HP at the end of the sample. The pressure test ends by leaving the private room. The match and rematch regression tests ran separately on the isolated service. No unexpected browser, socket or service errors were reported. The overlap criterion passed. The performance target did not.

Updates more than doubled compared with the earlier 21 per client, but 3.91 and 3.74 received updates per second are still slow for precise online play. Packet timing still separated nearly simultaneous inputs by eight ticks in this test. The server simulation continues at 30 ticks per simulated second, independently of how often snapshots arrive. The test cannot guarantee equal latency on different devices.

The final live single-player check used an 844×390 touch viewport with Aquoro against Easy AI. It verified the compiled game, two full quick matches including the result screen, an instant rematch and a return to the menu. The character was stationary during this lifecycle check. Two 5.5-second gameplay samples yielded 22.86 and 29.24 FPS, with 95th percentile intervals of 86.5 and 50.4 ms.

In the earlier 22.5-second local CPU trace, 57 of 611 intervals exceeded 50 ms. In 42 of those 57 intervals the measured frame work itself took more than 33.3 ms. Fifteen slow intervals occurred despite finishing the frame work inside that budget. Timing includes preemption on the shared machine. Reducing geometry alone cannot eliminate all these stalls.

## Longer repeated-load check

A 45-second Fast 3D run on the final client completed 1,352 game ticks with 19 uses per creature, five buffer size changes and no page errors. There were 1,281 measured intervals. Whole-run FPS was 28.70, simultaneous beam clashes averaged 28.94 FPS and heavy windows averaged 27.82 FPS. The 95th percentile interval was 53.5 ms and the worst was 141.9 ms. Across four successive 330-tick blocks, the averages were 29.63, 28.66, 29.91 and 26.55 FPS. In the fourth block the heavy window dropped to 23.72 FPS. There is no consistent downward trend across the first three blocks, but repeated play still has stalls.

**The release is playable and does not sustain a locked 30 FPS in these tests.** The remaining gaps are render and scheduling spikes, infrequent online updates and unverified hardware performance. A physical iPhone and accelerated device profiling are necessary to establish the mobile bottleneck. The next online improvement to evaluate is a dedicated per-room server loop that can push snapshots independently of shared storage latency.

---

# Aetherborn 2.4 release checks

29 December 2026 · Rechecked the 2.3 duels build and changed the same game and room service. The original audit is preserved below.

## What changed and how it was checked

| Problem and cause | Fix | Test result |
| --- | --- | --- |
| A sustained attack could be delayed by a previous round trip. Quick taps could replace one another in transit. | Send ordered input independently of replies. Retain the last three unconfirmed actions and suppress repeats on the server. Store the movement vector with dodge. | With delayed responses of 720 ms in a virtual transport the three keys left at 50, 70 and 90 ms. The server accepted three commands, including one projectile. Browser tests covered a quick sequence and releasing direction before the dodge resolves. |
| Outgoing messages could keep an unresponsive player marked online. A former public opponent could occupy a slot. | Check receipts from both clients, pause after the grace period and requeue abandoned public seats. | Two browser contexts recovered from a socket close, a reload and a simulated loss of inbound snapshots. Both reported 90 HP on both fighters after recovery. SQLite checks covered a stale queue and simultaneous departure. |
| Reloading the results could award a win again. Cancelling an intro could count as a fight. | Identify each match, persist the last recorded result locally and distinguish cancellations. | Applying the completed game across three client reloads awarded one win. A cancelled intro awarded zero. |
| Timing and positioning were easy to exploit. A hidden diver had unusable attacks, high flight avoided Tsunami and circling could defeat Hard. | Attacks reveal and resurface a diver. Tsunami can form a narrower, less damaging high crest. Hard leads moving targets. The round clock resolves stalled fights after 75 seconds. | 726 seeded matches over 774 rounds and 172,039 simulation ticks. Hard beat the circling script in 24/24 trials per creature. A second run covered four clock draws followed by a knockout in 9,058 ticks. Easy remains vulnerable to repeated attacks. These are scripted opponents, not estimates of human win rates. |
| Fast movement could make the predicted bodies overlap, whip the camera around and misdirect free aim at flying targets. | Separate predicted fighters, smooth the duel axis and aim at projected bodies. Suppress double-tap flight during manual aim. | A 680 ms simulated delay left 4.7 units between the predicted bodies. The crossing test peaked at 7 degrees per sampled frame. Five Water Gun aim probes at three altitudes each removed 10 HP. 55 duel and 55 map layouts plus 750 moving samples passed. Camera sweeps check projected landmarks, with selected rendered frames. |
| The wings, forelimbs and fins looked rigid. Aquoro's jaw barely opened and Vulkar's swipe moved the wrong way. | Use original procedural meshes, weighted deformation in both detail levels, linked joints, foot placement and attack recovery. Consolidate geometry and keep compact meshes for software rendering. | 384 sampled poses per character. All 14 monitored vertex buffers deformed, with no invalid transforms. The new meshes are built in code. |
| Attack animation and combat could disagree on cancellation, steam or an extinguished eruption. | Tie attacks to simulation events. Redraw the wave, flame and water streams, projectile trails, charge, cut arcs and impacts. Apply steam and ground shadows in software. | 24 motion scenarios, 316 animation samples. Both elements passed release, cut, interruption, projectile path, heavy and beam collision checks. Rendered steam changed the pixel buffer and the quenched heavy produced zero eruption effects and zero damage. |
| Held input or a short tap could behave incorrectly with concurrent actions. | Capture input per pointer, clear stale actions at round changes and separate camera gestures from attack input. | Three touches, release, blur, double-tap flight, landing, submerged dodge and Water Gun passed. Checked combat control bounds from 320×568 and 568×320 to 1366×768 at eight viewport sizes. |

## Network scope

The isolated browser suite used the compiled server RPC, an in-memory SQLite database and a WebSocket adapter using the ws server bundled with Playwright. Two independent sessions tested a private match, independent cameras, a two-round win, a rematch, public pairing in an empty test queue, two Aquoros, diving and interruptions. No human was pulled into the public queue. Six matches in one room completed twelve simulated rounds. A separate ten-minute virtual-clock run processed 12,000 commands across 18,001 ticks with two restarts. This measures correctness under controlled timing. It cannot establish Internet latency, service capacity or long-term storage reliability. Damage remains possible before the disconnect grace window expires.

## Frame pacing

The simulation runs at 30 Hz independently of drawing. These are completed render-call intervals in virtual Chromium during solo combat, after a 1.6 second warmup. Mid records WebGL submissions on an emulated GPU. Resolution scales dynamically below the CSS viewport. CPU-only uses the NO_GPU switch. The default emulated driver also selects Fast 3D but leaves the graphics compositor enabled.

| Viewport and renderer | Fighter | Seconds | Mean FPS | 95th percentile interval | Longest interval |
| --- | --- | ---: | ---: | ---: | ---: |
| 844×390 Fast 3D CPU only | Vulkar | 12.0 | 29.96 | 47.0 ms | 82.7 ms |
| 844×390 Fast 3D CPU only | Aquoro | 12.0 | 29.12 | 53.8 ms | 163.1 ms |
| 1366×768 Fast 3D CPU only | Aquoro | 10.0 | 30.00 | 42.3 ms | 69.5 ms |
| 844×390 Fast 3D with emulation | Vulkar | 11.9 | 21.07 | 87.1 ms | 155.9 ms |
| 844×390 Fast 3D with emulation | Aquoro | 10.0 | 19.15 | 101.7 ms | 169.1 ms |
| 844×390 Mid with SwiftShader | Vulkar | 6.9 | 8.16 | 454.9 ms | 516.0 ms |

**A consistent 33.3 ms frame budget is still unverified.** CPU-only averages approached 30, with slower individual frames. The shared host and graphics emulation produce large variations. The 10-second emulated Aquoro sample also overlapped other browser checks. These timings cannot be extrapolated to physical phones, tablets, hardware WebGL or a crowded server. No physical second device was available. Results and controls are documented in README.md.

## Live release and follow-up

The first public 2.4 build matched the compiled HTML in the live response. A solo Aquoro game at 844×390 reached results after Water Gun dealt 10 damage. The rematch rendered 141 sampled frames in 5.994 seconds between the first and last samples, averaging 23.36 FPS with a 64.5 ms 95th percentile and 91 ms maximum interval in Fast 3D with graphics emulation.

One live test missed a keyboard view switch at fight entry. I could reproduce a specific cause in a controlled pause. The desktop listener required combat to be enabled while the HUD buttons were local. The original live trace lacked the pause flag, so the cause of that first missed key is uncertain. A follow-up patch routes V, C and R locally whenever the HUD is visible. The added test failed before the patch and passed afterward, including the check that firing remained locked. Input, camera and rendering regressions passed again.

Two fresh live browser contexts in a private room on the first release verified separate views, independent aim, flight, Ember and Water Gun. Both saw Aquoro at 88 HP and Vulkar at 90 HP, agreed on the second round and recorded a 2–0 win with 200 damage for the winner. Both reached the rematch at 100 HP. The two displayed WebSocket round trips at the first hit were 534 and 557 ms. This path has significant latency. The server accepts input independently of snapshots, but distant players can still experience delayed hit confirmation.

### Final published build

Both fresh browser sessions verified the exact compiled game in the production response. The camera shortcut switched the host to full map during the introduction and the guest remained in the default duel view. The host switched to free aim while the guest kept tracking. Vulkar took off. Both clients recorded the same health after Ember (88) and Water Gun (90). The two displayed network round trips on the Ember hit were 525 and 584 ms. The guest reset to 100 HP in round two. Both reported the same finish on tick 646 with a 2–0 outcome and the correct victory and defeat screens. The two browsers then agreed to a rematch and entered a fresh round with both fighters at 100 HP. These are independent browser contexts on one computer, controlled through the normal game inputs. They used the live private service, with no AI in the room.

The final solo run on the public game matched the compiled client. Aquoro hit with Water Gun, trying to dive on land showed the lagoon hint, the results screen appeared and rematch returned to play. In an 844×390 touch viewport, Fast 3D with SwiftShader enabled in the browser rendered 124 frames over 5.957 seconds between first and last samples, averaging 20.65 FPS. The 95th percentile interval was 96.2 ms with a 231.7 ms worst interval. This is below the 30 FPS goal. Render timestamps came from the visible canvas, not the fixed simulation clock.

A ten-second CPU-only run averaged 28.43 FPS, including the knockout and results. The harness then timed out during cleanup because it tried to use the hidden battle exit on the results screen. This timing includes transition frames and is separate from the shorter in-fight measurements.

An additional CPU-only run on the same public version sampled 171 frames over 6.106 seconds of active combat. It averaged 27.84 FPS with a 62.8 ms 95th percentile and 140.8 ms longest interval. An optional screenshot after exit failed because the shorter test omitted its screenshot helper. The timing completed before that error.

The corrected final CPU-only test again matched the compiled HTML, stayed in combat for all 177 sampled frames over 5.988 seconds, then exited to the visible home screen. It averaged 29.39 FPS with a 40.6 ms 95th percentile interval and a 131.9 ms longest frame. All these live figures are virtual Chromium runs. The renderer, CPU contention, random starting positions and opponent decisions vary. They do not establish steady 30 FPS on a real handset.

# Aetherborn 2.3 technical and gameplay audit

29 December 2026 · Baseline [47126f9](https://github.com/vagmire/TanmaMalhotra/tree/47126f9cddff31d007cc8d08b0df0d83e825e24c/duels) · tests run from the duels directory

I compared the 2.2 source with the previous Sites release and played the published game from two isolated Chromium sessions. The existing service created a private room, started a WebSocket match and agreed on an Ember hit at 88 HP. This established a working multiplayer baseline. The audit concerns the deployed duels app. The older root prototype is separate.

## Reproduced faults and fixes

| Reproduction and cause | Change | Regression result |
| --- | --- | --- |
| Press Shift then 2, or release 2 with Shift down. The character used as a key changed to @. The beam either never started or stayed on. | Bind the physical Digit1 through Digit4 keys consistently on press and release. | Both failed in 2.2 and passed in input-checks. |
| Lose focus during a touch attack. The pointer owner survived even though movement reset. A held attack also fired unprompted in the next round. | Reset pointer capture, key and stick state on blur, visibility loss and round boundaries. Only accept combat input during active play. | Blur, canceled touches, two-round carryover and three simultaneous touches passed. Hold again to start the next round. |
| A diver disappeared from the opposing client's scene. Only the local lagoon could open. | Keep both models in the scene. Open the occupied basins separately while retaining the tracking break. | Opposing dive visibility failed before, passed after. Same-element and dual-dive camera cases passed. |
| A front-to-back alignment could make the old wide shot hide one creature. Close-range enlarged muzzles also intersected. | Frame the midpoint perpendicular to the duel axis, fit the head and feet and reduce scale at contact. Check sightlines against trees and the falls. Keep V for full map. | Projected positions checked in both modes, plus a moving camera sweep. These checks cannot rule out every momentary overlap between wings, tails and effects. |
| The new view switch overlapped tracking at 320 by 568. Switching from automatic CPU rendering to WebGL then dragging could leave the original canvas without handlers. | Separate portrait controls. Bind gestures once to each renderer's canvas. | Touch target bounds and spacing checked at eight sizes. Gesture tests passed across renderer switches. |
| During a lost connection, the server could award a KO after 4.2 seconds, well before the eight-second pause. An intro could keep counting down while paused. | Check the last shared heartbeat after 1.8 seconds, hold the countdown clock and clear old movement. Resume when both seats have returned. | A nine-second interruption froze the defender at 60 HP. Delayed votes, reconnect, expiry and simultaneous disconnect passed. Damage during detection is still possible. |
| The server kept sending events older than the visual replay window. | Trim the response to 18 ticks while preserving event IDs and simulation history. | In one 120-snapshot workload JSON size fell from 332,130 to 225,168 bytes. This excludes transport overhead. |
| A low Water Gun and high Ember could cancel despite more than two units of vertical clearance. The old check only used horizontal distance. | Sweep relative motion in 3D. A real collision still creates temporary steam. | High crossing and direct steam collision both passed. |
| Landing near a pillar and the boundary could leave fighters 3.18 units apart when 4.7 were required. Straight pushes canceled one another. | Search for a short lateral escape only when ordinary contact resolution cannot separate the pair. | Landing regression, wall slide, cover, swimming and melee range passed. |
| A dodge or heavy interruption canceled the simulation's cut while the full slash kept rendering. The model could turn away from a committed strike. | Require the actual contact event, cancel the pose with the windup and face the locked attack direction. | Canceled and interrupted cuts produced no extra slash. Both valid cuts dealt their expected damage. |
| Water Gun could appear behind the jaw and stall. A following dodge moved the apparent origin. Opposing beams could end at different points. | Cache the mouth at release by shot ID, suppress first-tick extrapolation and share the beam collision point. | Both kinds tested at 4.7 and 13.6 units, with follow-up dodge, two shots in flight, releases and clashes. Water Gun still deals 10 damage per clean hit. |
| The old AI approached only to seven units and waited for a cut inside 5.75. It also aimed fire heavies at deep water and held still beneath flying opponents. | Route decisions through a testable input function. Approach when melee is ready, flank cover, check terrain and altitude and react to incoming shots on a timer. | Across 90 idle-opponent trials, 0 cut attempts became 235. In 45 lake cases, 208 wasted heavy requests fell to 0. Normal won 11 of 15 against stationary Water Gun spam and 15 of 15 against stationary maximum-altitude Ember spam. |
| Gold horn tips intersected the base, chest plates showed through the skin and the software pupils had jagged edges. | Revise the original surface profiles, eye rings, shell plates, wings, fins and articulation. Merge rigid sections per joint and use reduced meshes in Fast 3D. | WebGL and CPU views inspected. Isolated full-detail models fell from 157 to 138 draw calls and 39,072 to 36,696 rendered triangles for the pair. 840 sampled poses had finite transforms. |

## Coverage and limits

- Combat and AI tests executed 678 seeded matches across 726 rounds and 167,725 ticks. A separate 9,074-tick test exercised five simulated minutes of movement before a KO. Both bots used all four moves, mobility and dodge. Easy still loses to a held stream in these scenarios. No human playtest established enjoyment, competitive fairness or repeat-play preference.
- The SQLite service played six consecutive matches in one room, including 12 rounds. A separate ten-minute virtual soak sent 12,000 commands, checked equality 60 times and again at the end, and recorded zero retries. Virtual clocks do not measure frame rate, network capacity or ten minutes of real waiting.
- Independent mobile-emulated and desktop Chromium contexts used WebSockets and the compiled room RPC against a local test database. The private mixed-element test covered both seats, separate camera modes and aim, flight, reload, stream release, victory, defeat and rematch. Public matching then paired two Aquoros. Both saw 90 HP after one Water Gun, swimming, diving, directional evasion, surfacing and later 90 HP apiece after a connection interruption and return shot.
- Input tests passed at 568×320, 640×360, 844×390, 932×430, 390×844, 320×568, 1024×768 and 1366×768. Motion checks used 24 scenarios and 316 sampled frames, with selected frames drawn. No actual phone or tablet was connected.
- The two original creatures still use code-built surfaces on articulated joint hierarchies. They have no external hand-skinned asset pipeline or motion capture. Software shading simplifies fine details. A dive evades attacks, and Aquoro must resurface before attacking.
- The service advances a shared 30 Hz clock as requests arrive. Each seat has one persisted inbox. Concurrent writes can defer commands to a subsequent snapshot. Ping compensation is bounded and cannot make high latency equivalent to low latency. No high-concurrency or geographic load test was performed.
- Keeping page markup, the client, simulation and service in one Worker is convenient for deployment. The client still embeds sound and portraits and mixes presentation, networking and input. This increases transfer and review costs. The tests build temporary instrumented copies in memory and leave production controls private.

## Rendering measurements

The instrumented Chromium test timed completed render calls in real time over approximately ten seconds per run after a 1.6-second warmup. It started an Easy solo match, allowed the opponent to attack and included between-round rendering. Width and height are CSS pixels. Dynamic resolution lowers the internal render size. The machine had no physical phone or hardware GPU for comparison. WebGL timing includes submissions to SwiftShader and the browser's scheduling delays. It is not a direct scanout measurement.

| Build and renderer | Viewport | Fighter | Mean FPS | 95th percentile frame interval |
| --- | --- | --- | ---: | ---: |
| 2.2 Fast 3D | 760×390 | Vulkar | 29.6 | 43.9 ms |
| 2.3 Fast 3D | 760×390 | Vulkar | 27.2 | 58.9 ms |
| 2.3 Fast 3D, repeat | 760×390 | Vulkar | 22.5 | 89.4 ms |
| 2.3 Fast 3D | 760×390 | Aquoro | 25.1 | 64.4 ms |
| 2.3 Fast 3D | 1366×768 | Aquoro | 14.3 | 159.4 ms |
| 2.3 Fast 3D, repeat | 1366×768 | Aquoro | 20.3 | 98.7 ms |
| 2.3 Mid WebGL, SwiftShader | 760×390 | Vulkar | 8.7 | 323.2 ms |

**Stable 30 FPS remains unresolved.** The old full-map build ran faster in the comparison above. Shared CPU load, combat events and the AI's path varied between runs. The new closer framing increases pixel coverage and the natural environment adds geometry. The CPU profile showed a large share of active samples in triangle rasterization and vertex processing. Fast 3D now culls offscreen groves, caches static colours, uses reduced surface meshes, clips large scanlines and applies a pixel budget to the minimum resolution. Recognized software WebGL drivers start in Fast 3D. Hardware-accelerated devices retain the existing quality choices. The simulation clock is separate from rendering.

Camera checks passed 55 duel and 55 full-map cases, 750 motion samples and the Fast 3D to WebGL gesture handoff. The motion sweep checks projected landmarks without rasterizing every position. The two-client network harness uses a local WebSocket adapter and the compiled authoritative RPC. The run used the WebSocket server bundled with Playwright via an import substitution in the local test adapter. The repository test adapter declares ws directly. Neither the QA host nor the test instrumentation is included in the deployed Worker.

## Public release verification

The first response during rollout was still 2.2. After propagation, the public 2.3 game included the complete compiled client, followed by a script added by the hosting platform. Two independent Chromium contexts loaded 2.3 and used the published private-room service over WebSockets. Changing the host's camera and aim mode left the guest in duel view with tracking enabled. Vulkar took off. Both clients agreed on Aquoro at 88 HP after Ember and Vulkar at 90 HP after the returning Water Gun. The connection indicator showed 532–826 ms round trips over the test proxy. That latency is high for competitive combat. The broader matchmaking, disconnect and rematch suite ran against the isolated local service.
