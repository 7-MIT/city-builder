# citybuild.7mit

Browser 3D city builder (TypeScript + Vite + Three.js). Original code and assets only.

## Status
- Step 2: grid, orbit camera, tile terrain, trees, roads (street / avenue / highway, auto corners and junctions, bulldoze, ghost preview).
- Step 4: services (school, hospital, police, fire, park) with coverage radius and map layers, power plant / water pump (city-wide supply, free base supply from the outside grid), approval (happiness) per building and for the city, taxes per zone, monthly budget with loans and a history chart, unlocks by population, city levels, issue report, building inspector with demolish, toasts for rejected actions. `?mode=sandbox` = unlimited money and everything unlocked.
- Step 3: zones (housing / shops / industry / offices, 3 densities), buildings that grow on their own next to roads, demand meters, population and jobs, time controls. The simulation runs in a Web Worker at a fixed 10 ticks/s and is deterministic (seeded RNG).
Recon notes live in `recon/` (screenshots there are local-only and git-ignored).

## Run
```bash
npm install
npm run dev        # http://localhost:5173  (?size=128&seed=7)
npm run build      # typecheck + production build into dist/
npm test           # headless simulation checks (growth, integrity, determinism, economy, services)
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
| Z | Zone tool (1-4 = housing / shops / industry / offices, Tab = density) |
| P / - / = | Pause / slower / faster (also the buttons on top) |
| Esc | Cancel drawing, back to Pan, or pause when already in Pan |
| Click (Pan tool) | Inspect a building |
| U | City budget |
| R | Rotate the service being placed |
| Two fingers (touch) | Pinch zoom + rotate |

## Layout
```
src/core      pure data model (no three.js): World, buildings, noise
src/sim       authoritative simulation (Sim), archetypes, worker + message protocol, selftest
src/game      SimClient: worker bridge + read-only mirror of the world
src/render    stage/lighting, terrain, trees, roads, zones overlay, instanced buildings (window shader), ghost preview, camera rig
src/input     tools and pointer/keyboard handling
src/ui        HUD overlay + CSS
src/i18n      JSON dictionaries (en, id for now)
recon/        FEATURES.md, CATALOG.md (reference notes)
```
