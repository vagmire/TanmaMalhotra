# Aetherborn 2.3

[Play Aetherborn Duels](https://aetherborn-duels.cutebead8192.chatgpt.site/?v=2.3)

The duels directory contains the 3D game, its shared 30 Hz simulation and its authoritative two-player Worker. The standalone prototype at the repository root is a separate build.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Left stick |
| Switch duel and map views | V | Full map or Duel view |
| Orbit and tilt | Drag the arena | Drag the arena |
| Zoom | Wheel | Pinch the arena |
| Switch tracking and free aim | C or the tracking button | Tap the tracking button |
| Reset view and zoom | R | Drag to change the angle and pinch outward to return to full scale |
| Heavy, continuous, projectile, melee | 1, hold 2, 3, 4 | Top, hold left, right, bottom |
| Dodge | Shift plus movement | Dodge plus movement |
| Take off, land, dive or surface | Space | Tap the movement button or double tap the arena |
| Change flying altitude | Q down, E up | Drag vertically on the flight button |

Aquoro dives only in a lagoon and needs 15 energy to dive. Both players can see through an occupied lagoon. A submerged opponent breaks tracking. Low shots stop at pillars. Fly to shoot over cover or use a heavy attack to break it.

The default camera frames both creatures from the side. Full map keeps the arena rim and both pools in view. Each browser can orbit independently while the player moves relative to the screen. The gold pointer identifies your fighter, including in same-element matches. Wheel and pinch adjust the distance within the full-map view.

Tracking aims attacks at the rival independently of the camera. Diving or steam temporarily breaks lock. In free aim, point or drag on the arena to set the attack direction. You can also drag the held stream button to steer. Enlarged character models taper in size at close range. Fighter contact distance is 4.7 arena units and slash reach is 6.15. Damage and cooldowns are unchanged.

The graphics menu offers Low (20 FPS), Mid (30), High (60) and Fast 3D (30). Fast 3D draws the same articulated models with CPU depth testing and simpler shading. It is the automatic fallback when WebGL fails at startup or the browser reports a recognized software GPU driver. The FPS readout measures rendered frames on this device. These rates are targets and depend on hardware.

## Development

Use Node 22.13 or later. Inside duels run `npm install`, `npm test` and `npm run build`. The build generates worker/index.js. Serve it as an ES module Worker with WebSocketPair and a D1 database binding named DB. The server creates its room table on demand. A static host alone cannot run online battles.

## Reproducing the audit

Run these checks from the duels directory. [Audit findings and results](AUDIT.md) describe the baseline, test environment and remaining limits.

- Run `npm test` for combat, room lifecycle and decision tests. Use `SOAK=1 node service-checks.cjs` for a ten-minute virtual room.
- Install Chromium with `npx playwright install chromium` or set `CHROMIUM` to an installed executable. Run `npm run test:browser` for camera, motion and controls. Probes are inserted into an in-memory build only.
- Run `npm run build`, then `npm run qa:host`. In another terminal, run `npm run test:online`. The adapter uses an isolated in-memory database and the compiled Worker RPC. The suite matches two real browser contexts in an empty public queue and also plays a private match.
- Run `SECONDS_TEST=10 TIER=-1 node performance.mjs` to time the default renderer on virtual Chromium. Use `TIER=1` for WebGL Mid and `TIER=3` for Fast 3D. Set `WIDTH`, `HEIGHT` and `KIND` to change the viewport and fighter. Run these benchmarks one at a time.

Both players must request an intro skip. Returning to the same tab uses sessionStorage to reconnect. The server pauses on the first request after 1.8 seconds of inactivity during a duel and resolves timeouts after 30 seconds. Cosmetic records are stored locally.
