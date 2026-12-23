# Tasks

## Known issues
- Robot cyclist: a few routes fail at one tight corner on Galip Dede Caddesi (28.97493, 41.02591) and one on Sarıkçı Sokağı (28.96956, 41.02614). See `docs/reports/robot-cyclist.json`.
- About 2% of the mapped street length runs through buildings or over water (covered passages, piers, data mismatches) and cannot be entered.
- Street surfaces are flush: kerbs are drawn but have no height.
- No collision with lamps, trees, benches, trams, moving cars or people. Parked cars are solid.
- Shop signs and balcony shadows do not sway in the earthquake simulation.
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
