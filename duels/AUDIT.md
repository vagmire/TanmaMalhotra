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
