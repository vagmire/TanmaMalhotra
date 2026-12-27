# Elemental Clash

A mobile-first, real-time 3D creature combat prototype.

## Play locally
Serve this directory over HTTP (ES modules do not work reliably from file://):
```bash
python3 -m http.server 8000
```
Then open http://localhost:8000.

## Controls
- Touch: drag the left joystick to move.
- Hold **Fire** for continuous flame breath.
- **Flame Wave** launches three fire bolts.
- **Magma** deals close-range area damage.
- **Fly** toggles flight; **Shield** blocks attacks from the front.
- Keyboard: WASD or arrow keys to move; J to breathe fire, K for Flame Wave, L for Magma.

## Deployment
GitHub Pages is configured to deploy from the Actions workflow in `.github/workflows/pages.yml`.
The repository owner must enable Pages once:
1. Open Settings → Pages in this repository.
2. Under Build and deployment, choose **GitHub Actions** as the source.
3. Save. The workflow will then deploy on the next push.

## Current prototype limitations
- Cindermaw and Tidemantle are procedural 3D placeholder meshes in this build, not the supplied GLB character models.
- No skeletal creature animation, multiplayer, sound, or persistent progression yet.
- Three.js loads from jsDelivr, so gameplay needs an internet connection.
- Test on the target iPhone/Safari device before treating this as release-ready.
