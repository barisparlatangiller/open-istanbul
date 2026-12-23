# Tasks

## Known issues
- Robot cyclist: a few routes fail at one tight corner on Galip Dede Caddesi (28.97493, 41.02591) and one on Sarıkçı Sokağı (28.96956, 41.02614). See `docs/reports/robot-cyclist.json`.
- About 2% of the mapped street length runs through buildings or over water (covered passages, piers, data mismatches) and cannot be entered.
- Street surfaces are flush: kerbs are drawn but have no height.
- No collision with lamps, trees, benches, trams, moving cars or people. Parked cars are solid.
- Shop signs and balcony shadows do not sway in the shaking animation.
- Bridge decks and flat props are tinted by the research layers together with the ground.
- People and cars are simple figures; cars ignore traffic lights.
- On very steep streets the cyclist pushes the bike at walking pace.
- Safari and Firefox have not been tested yet.

## Decisions taken during the build
- Two spot heights were enough to pull the ground at the tower from 54 m (raw surface model) to the published 35 m.
- Own collision code instead of Rapier, one Three.js scene instead of MapLibre plus Three.js (ARCHITECTURE.md).
- `isWater` starts one metre from the shoreline: the 1 m map marked dry quay edges as water.

## Next
- Measure on a mid-range laptop and a phone.
- Replace estimated heights, starting with the streets around the tower.

## Resilience work

Done in v0.3 by one agent, without sub-agents. No paid service was used.

| ID | Role | Input | Output (owned files) | Needs | Accepted when | Check |
|---|---|---|---|---|---|---|
| SCI-01 done | Hazard | Published fault table | `engines/openquake/*`, `public/data/galata/scenarios/*` | | Files pass `checkScenario` | `npm test` |
| SCI-02 done | Structures | Scenario motion | `engines/opensees/*`, `src/sim/quake.ts` | SCI-01 | Within 1 % of OpenSees | `npm test` |
| NET-01 done | Mobility | Overture segments | `scripts/process-data/links.py`, `src/sim/network.ts` | | 95 % connected; equals Bellman-Ford | `npm test` |
| UI-01 done | Interface | SCI-01, NET-01 | `src/ui/lab.ts`, `src/world/overlay.ts` | SCI-01, NET-01 | Three research tests pass | `npm run test:e2e` |

Open. Each can be done on its own; none needs a paid service unless stated.

| ID | Role | Input | Output (owned files) | Needs | Accepted when | Risk |
|---|---|---|---|---|---|---|
| SCI-03 | Hazard | Zhang et al. simulations (DesignSafe) | `docs/reports/comparison-zhang.md` | SCI-01 | Differences reported per measure, good or bad | Large files, data terms |
| DAT-01 | Data | İBB open data, downloaded by hand | `public/data/galata/official.json`, new layer | Portal access | Totals equal the source; shown only per neighbourhood | Misreading as building risk |
| DAT-02 | Data | Soil class or Vs30 with an open licence | Site grid in `scenarios.json` | | Source and resolution shown | No open file found yet |
| NET-02 | Mobility | Checked hospital list | `src/sim/network.ts`, access tab | NET-01 | Times to nearest site; wording avoids "safe" | Outdated locations |
| QA-01 | Test | Phone, Safari, Firefox, mid-range laptop | `docs/reports/performance.md` | | Real numbers recorded | Needs devices |
| REV-01 | Review | SCIENTIFIC_METHODS, MODEL_LIMITATIONS | Signed review notes | SCI-01 | Expert named, findings handled | Needs a volunteer or budget |
| AI-01 | Assistant | Stored results | Separate service | Owner's approval (paid) | Refuses to state any value not in the files | Invented numbers, cost |
