# Aetherborn 2.0
This directory contains the Worker and browser source for [Aetherborn Duels](https://aetherborn-duels.cutebead8192.chatgpt.site). The previous standalone arena remains at the repository root.

Run `npm install`, `npm test` and `npm run build` inside duels. Serve worker/index.js as an ES module Worker with WebSocketPair and a D1 database binding named DB. The server creates its room table on demand. A static-only host cannot serve online battles.

WASD moves relative to your camera. Drag the field to orbit, or toggle Tracking to aim manually with the mouse. Use 1 to charge a heavy attack, hold 2 to stream, 3 to shoot, 4 to slash and Shift to dodge. Space toggles flight or dives inside a lagoon. Q and E change altitude. On mobile drag the flight button vertically or double tap the field to toggle. Both players must request a skip during the online intro.

Simulation advances at 30 Hz. Graphics presets target 20, 30 or 60 frames per second. A target is not a performance guarantee. Match state is authoritative on the Worker. Session reconnection uses sessionStorage, and cosmetic records are local to the browser.
