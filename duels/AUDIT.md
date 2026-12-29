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
