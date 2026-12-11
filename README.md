# citybuild.7mit

Browser 3D city builder (TypeScript + Vite + Three.js). Original code and assets only.

## Status
Step 2 of the plan is done: grid, orbit camera, tile terrain, trees, roads (street / avenue / highway, auto corners and junctions, bulldoze, ghost preview).
Recon notes live in `recon/` (screenshots there are local-only and git-ignored).

## Run
```bash
npm install
npm run dev        # http://localhost:5173  (?size=128&seed=7)
npm run build      # typecheck + production build into dist/
```

## Controls
| Input | Action |
|---|---|
| Right-drag | Rotate / tilt camera |
| Q / E | Rotate |
| Wheel | Zoom |
| W A S D / arrows (Shift = fast) | Move |
| Middle-drag or Space + drag | Pan |
| Left-drag (Pan tool) | Pan |
| T / B / V | Roads / Bulldoze / Pan tool |
| 1 / 2 / 3 | Street / Avenue / Highway |
| Left-drag (Road tool) | Draw road (L-shaped path, Alt flips the corner) |
| Esc | Cancel drawing / back to Pan |
| Two fingers (touch) | Pinch zoom + rotate |

## Layout
```
src/core      pure data model (no three.js): World, noise  -> moves into the sim worker in step 3
src/render    stage/lighting, terrain, trees, roads, ghost preview, camera rig
src/input     tools and pointer/keyboard handling
src/ui        HUD overlay + CSS
src/i18n      JSON dictionaries (en, id for now)
recon/        FEATURES.md, CATALOG.md (reference notes)
```
