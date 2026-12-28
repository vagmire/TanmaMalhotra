# AETHERBORN — owner requirements and release gate
Updated 2026-12-28. Target: finish today if verified; do not declare completion merely to meet deadline.

## Owner vision
A playable, immersive real-time 3D fire-versus-water creature fighting game, not a collection of primitive shapes. Both creatures selectable, fighting against intelligent AI. Large arena with enough room relative to creature size. Owner preferred the morning GPT-6.3 build visually; later character changes were judged poor. Compare actual historical builds before changing art; do not assume latest is best.

## Ten acceptance categories
1. Character realism: Vulkar is a serpentine fire dragon with continuous anatomy, natural wings, expressive face, scales and coherent silhouette. Aquoro is a turtle-like water guardian (owner corrected earlier squirrel wording), with convincing shell, limbs and face. Prefer cohesive textured assets with appropriate licensing; avoid piling on cones and spheres. Compare screenshots from identical camera angles and obtain owner approval.
2. Skeletal animation: convincing full-body idle, locomotion, turning, attacks, flight where appropriate, recoil, fatigue and defeat. No detached parts or obvious clipping.
3. Attack quality: four distinct offensive attacks per creature, including a special/ultimate. Suggested mapping (verify existing controls before changing): breath/jet, magma/water burst, claw/melee, elemental ultimate. Each has distinct range, timing, damage, effects, cooldown and counterplay. Test every button including held attacks and special moves; no dead buttons. Defensive/mobility controls are separate.
4. Opponent intelligence: telegraph attacks, approach and retreat, defend, exploit openings without relentless unavoidable damage. Difficulty settings should be meaningful.
5. Combat realism: readable hit reactions, impact, health, stamina/fatigue if present, dodging, defence, balanced damage and reliable reset. Test wins and losses with both characters.
6. Cinematics: dramatic creature introductions and special attacks, readable camera, skippable sequences, no loss of controls.
7. Battlefield: expansive 3D arena, realistic terrain and atmosphere, adequate separation, unobstructed camera and readable effects.
8. Audio: distinct elemental attacks, creature sounds, impacts and ambience; avoid clipping, respect mute and browser audio unlock.
9. Mobile performance: test touch joystick, simultaneous input, hold/release, orientation changes, small screen readability, frame pacing and responsiveness; record device/browser and measured FPS, no invented numbers.
10. Polish: cohesive UI, clear feedback/cooldowns, stable loading, restart, selection and difficulty; no console errors during tested flows.

## Execution protocol
- Inspect latest default branch, current blob SHA and prior commits. Latest known character patch 7672c33f9b66b8c5f1ee55fa62bc278b67e27ba5; Pages workflow run 49 succeeded. This is not proof of gameplay quality.
- Find morning candidate commits by timestamps (IST), run historical and current builds in browser, capture comparable screenshots, preserve better character assets and subsequent working combat changes. Avoid conflicts with concurrent artwork work; never blindly revert entire game.
- Audit → reproduce → implement → test → fix. Use browser gameplay tests and source checks. Verify all eight attacks with both characters, AI, mobile controls, camera, audio and reset. Record exact evidence and failures. Do not equate syntax checks or deployment with gameplay tests.
- Make meaningful changes with fresh SHA, verify commit and Pages workflow, then verify live build. Keep artwork changes isolated where feasible.
- If browser/rendering unavailable, report blocker; avoid repeated blind cosmetic edits. No inflated scores or invented progress.
- Completion requires documented evidence for all ten categories and owner visual approval. Report commit links, tests, unresolved blockers and recommend stopping recurring task only after criteria met.
- Today's deadline is an owner goal, not permission to skip quality gates.

Live URL: https://vagmire.github.io/TanmaMalhotra/
