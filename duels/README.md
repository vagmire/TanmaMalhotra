# Aetherborn 2.2

[Play Aetherborn Duels](https://aetherborn-duels.cutebead8192.chatgpt.site)

The duels directory contains the 3D game, its shared 30 Hz simulation and its authoritative two-player Worker. The standalone prototype at the repository root is a separate build.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Left stick |
| Orbit and tilt | Drag the arena | Drag the arena |
| Zoom | Wheel | Pinch the arena |
| Switch tracking and free aim | C or the tracking button | Tap the tracking button |
| Reset view and zoom | R | Drag to change the angle and pinch outward to return to full scale |
| Heavy, continuous, projectile, melee | 1, hold 2, 3, 4 | Top, hold left, right, bottom |
| Dodge | Shift plus movement | Dodge plus movement |
| Take off, land, dive or surface | Space | Tap the movement button or double tap the arena |
| Change flying altitude | Q down, E up | Drag vertically on the flight button |

Aquoro dives only in a lagoon and needs 15 energy to dive. Its own player sees through the water. A submerged opponent breaks tracking. Low shots stop at pillars. Fly to shoot over cover or use a heavy attack to break it.

The battle camera frames the full arena, including both pools. Each browser can orbit independently while the player moves relative to the screen. The gold pointer identifies your fighter, including in same-element matches. Wheel and pinch adjust the distance within the full-map view.

Tracking aims attacks at the rival while the view stays centred on the arena. In free aim, point or drag on the arena to set the attack direction. You can also drag the held stream button to steer. Enlarged character models taper in size at close range. Fighter contact distance is 4.7 arena units and slash reach is 6.15. Damage and cooldowns are unchanged.

The graphics menu offers Low (20 FPS), Mid (30), High (60) and Fast 3D (30). Fast 3D draws the same articulated models with CPU depth testing and simpler shading. It is also the fallback if WebGL fails at startup. The FPS readout measures rendered frames on this device. These rates are targets and depend on hardware.

## Development

Use Node 22.13 or later. Inside duels run `npm install`, `npm test` and `npm run build`. The build generates worker/index.js. Serve it as an ES module Worker with WebSocketPair and a D1 database binding named DB. The server creates its room table on demand. A static host alone cannot run online battles.

For browser tests install Playwright with `npm install --no-save playwright` and Chromium with `npx playwright install chromium`. Run `npm run test:camera`. Set CHROMIUM to an installed Chromium executable if needed. The camera suite attaches its own test controls during bundling. The published game does not expose them.

Both players must request an intro skip. Returning to the same tab uses sessionStorage to reconnect. The server pauses after eight seconds of inactivity during a duel and resolves timeouts after 30 seconds. Cosmetic records are stored locally.
