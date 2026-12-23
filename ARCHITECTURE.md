# Architecture

```
Overture + Copernicus -> scripts/download-data -> scripts/process-data -> public/data/<city> -> scripts/validate-data
                                                                              |
            CollisionWorld + controllers (no graphics)  <---------------------+----->  City streaming -> Three.js scene
                    |                                                                         |
          game loop, unit tests, robot cyclist                                    UI, sound, MapLibre mini-map
```

Coordinates: metres around the city origin, x east, y north, z up. Three.js uses (x, z, -y).

| Folder | Role |
|---|---|
| `src/core` | types, coordinates, loading |
| `src/terrain` | height field, ground shader |
| `src/physics` | walls, shoreline, bridge decks, surface types |
| `src/player` | walking, cycling, flying |
| `src/buildings` | mesh generator (Web Worker), painted textures, materials |
| `src/environment` | trees, lamps, benches, signs, stairs, crossings |
| `src/world` | tile streaming, bridges, quays, skyline |
| `src/weather` | weather presets, live weather, shared rain and snow surface code, particles |
| `src/sim` | simulations as pure maths with unit tests (earthquake) |
| `src/water`, `src/lighting`, `src/audio`, `src/vehicles`, `src/map`, `src/ui`, `src/performance` | as named |

## Decisions

1. **One 3D world.** Three.js draws every mode. MapLibre is only the mini-map and loads after the city. Two synchronised 3D engines would double data and memory.
2. **Own collision code instead of Rapier.** The city is walls, height and decks, so 2.5D circle-against-segment tests are enough. It adds no download, takes about 5 µs per step and runs identically in tests. Revisit if vehicles need rigid bodies.
3. **Roads are painted, not modelled.** Signed distance maps on the terrain keep roads on every slope and make junctions exact.
4. **Procedural materials.** Façades live in one texture array, so a tile is one draw call. The repository holds no image assets with unclear rights.
5. **200 m tiles.** Far tiles have plain walls and roofs; near tiles add cornices, bays, balconies and street furniture. Tiles beyond the view distance are released.

## Adding a city

1. Copy `cities/galata.json`: origin, bounding boxes, grid, DEM tiles, spot heights, starting points. Copy `cities/galata.pois.json` for the cards.
2. Run the three scripts with the new id.
3. Open the app with `?city=<id>`. Bridges, landmarks, starting points and cards all come from the city files; hand-built models are registered in `src/buildings/worker.ts`.

## Research mode

```
engines/openquake/scenarios.json -> run_scenarios.py (offline, Python) -> public/data/galata/scenarios/*.json
                                                                              |
src/sim/scenario.ts  checks and samples them     src/sim/gmm.ts      one ground motion model + intensity
src/sim/quake.ts     building oscillators        src/sim/network.ts  walking times
src/ui/lab.ts        panel                       src/world/overlay.ts  one texture over ground and buildings
```

- **Computation is offline.** OpenQuake and OpenSees cannot run on GitHub Pages. Computing on demand needs a separate server.
- **A file that fails `checkScenario` is not shown.** The schema is `galata-scenario/1`; every file holds its run record.
- **One overlay texture.** A new layer draws into it; no new shader is needed.
- **Add a scenario:** add an entry to `scenarios.json`, run the script, run `npm test`.

## 30-day scenes

`scripts/days.py` holds texts and scenes and writes `days.json` and the share pages. `src/tour/tour.ts` plays them on the site and for the films in `scripts/render`. `src/sim/land.ts` computes sun, rainwater and water level. `scripts/day-facts.ts` prints every number used in the texts; tests compare them with the data.

## Adding a simulation

Put the maths in `src/sim/<name>.ts` with no graphics imports, test it against a known result in `tests/unit`, then feed its output to a shader uniform or an overlay. State in the interface what the model leaves out. `quake.ts` is the example.
