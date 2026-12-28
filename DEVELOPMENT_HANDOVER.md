# Elemental Clash: Riftfall — V9 handover
Baseline commit b3ac80dd472de6d672d141faf0ceff9575696bfc. Main entry index.html, Three.js 0.160 CDN, GitHub Pages https://vagmire.github.io/TanmaMalhotra/.
## Immediate objective
Ship a tested playable mobile 3D battle today. Do not remove existing features. Preserve baseline in git. Do not claim tests passed without running them.
## Existing mechanics
Cindermaw fire dragon vs Tidemantle water squirrel; joystick, keyboard movement, hold fire, flame wave, magma, flight, shield, meteor storm, claw, dive, reset, four difficulty levels, energy, AI, audio, adaptive resolution.
## Work order
1. Open live page and browser console. Check module import, initialization, all buttons and WebGL errors. Run JS syntax check. Fix fatal issues first.
2. Test portrait and landscape, simultaneous joystick and fire, pointer cancellation, app background/resume, reset and win/loss. Check iOS Safari if available; report actual tested environments.
3. Verify altitude-aware projectiles, shield depletion, meteor impact timing, dive landing, cooldowns, AI difficulty, health and energy. In particular inspect dive early return freezing projectile updates, reset state, camera framing and collision boundaries.
4. Improve procedural visuals and animation only after tests pass. Keep original creature identities: serpentine winged dragon and cute upright water squirrel. No new game modes until core stable.
5. Profile repeated battles, memory, FPS and mobile layout; check adaptive pixel ratio. Commit fixes in small reversible commits. Verify Pages deployment and give user playable URL.
## Release criteria
No console errors, every existing ability works, no stuck controls, both creatures visible, reset works repeatedly, no unintended invulnerability, reasonable mobile FPS measured on available device. Report limitations honestly.
## Longer-term
Professional rigged assets, animation blending, modular engine, local dependencies, stronger AI and audio. Do not block today's release on these.
## Status
V9 code committed, live gameplay and deployment not verified. All prior ratings subjective. No 10/10 certification.
