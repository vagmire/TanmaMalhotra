# Elemental Clash · Riftfall

A real-time WebGL arena game with two playable creatures, two solo difficulties and a local duel on one device. The original game is on the parent commit of this branch.

## Play
Serve this directory over HTTP with `python3 -m http.server 8000`, then visit http://localhost:8000. The repository version loads Three.js r160 from jsDelivr. It requires a network connection and a browser with WebGL. Turn the phone sideways for local two-player.

Choose a creature for P1 and a mode, then enter the arena. Automatic aiming lets you focus on positioning. Avoid incoming attacks by strafing. Keep moving to get inside burst range.

| Action | Solo or P2 | P1 in local duel |
| --- | --- | --- |
| Move | Arrows (WASD also works solo) | WASD |
| Hold breath attack | J | F |
| Three-shot wave | K | G |
| Area burst | L | H |
| Toggle flight | U | R |
| Toggle shield | I | T |
| Ultimate at 100% | O | Y |

Use Escape or the pause button to pause or exit to the menu. Touch players have a virtual stick and six buttons each. Shield reduces damage by 80% and prevents attacks. Both flight and shield drain gold stamina. Land and drop your shield to recharge. Damage taken and dealt charges the ultimate percentage. Cindermaw has higher close-range damage. Tidemantle has longer breath range and heals six health per burst. Solo wins are saved in local browser storage when available.

## Development
Run `node scripts/smoke-test.mjs` for source and syntax checks. Install Playwright and Chromium with `npm install --no-save playwright` and `npx playwright install --with-deps chromium`, then run `node scripts/browser-test.mjs`. The test starts a temporary HTTP server on port 4173.

The existing Pages workflow runs tests before deploying pushes to main. Pages must be enabled with GitHub Actions as the source. Feature branches do not publish automatically.

## Scope
Both models use original procedural meshes and articulated joints. Audio effects use Web Audio. There are no external character files, online matchmaking, network multiplayer or accounts. Real-device frame rate and Safari compatibility still need testing.
