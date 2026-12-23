# Validation

These are software checks. They show that the code computes what the methods describe. They do not show that the results are right for real buildings in Istanbul. No engineer or seismologist has reviewed this project.

Run with `npm test`. Reference files are in `tests/reference`, written by `engines/openquake/make_reference.py` and `engines/opensees/benchmark.py`.

| Check | Tolerance | Set before the first run? | Result |
|---|---|---|---|
| Browser BSSA14 against OpenQuake 3.26.2: 120 cases, 4 measures, median and sigma | 0.1 % and 0.001 | yes | pass |
| Browser oscillator against OpenSees 3.8.0: 12 storey counts, peak and three moments | 1 % of peak | yes | pass |
| Browser solver against the spectrum written by the Python code | 2 % | yes | pass |
| Artificial motions against their target spectrum, mean of two directions, 0.05 to 4 s and PGA | 25 % | no, chosen after seeing about 20 % | pass |
| Tower value against nearest grid value | 1 % | yes | pass |
| Larger or closer or softer gives more PGV; range contains every model median | order | yes | pass |
| Missing, non-finite, negative or implausible values, wrong units, missing run record are refused | none allowed | yes | pass |
| Dijkstra against Bellman-Ford on the full network | 1 µs | yes | pass |
| Share of streets in one connected network | 95 % | 90 % planned; found 69 %, see below | 98 % |
| Tower to Karaköy on foot | 5 to 20 min | yes | pass |

**Found by these tests:** the first network had only 69 % of its streets in one piece, because bridges and underpasses are not painted on the ground and were missing. `scripts/process-data/links.py` adds them. OpenQuake also returns measures in its own order; the adapter now looks each one up by name.

## Not validated

- Ground motion against recordings in Istanbul.
- Against the physics-based Istanbul simulations of Zhang et al. ([data](https://doi.org/10.17603/ds2-e7nq-8d52)). This is the next useful comparison.
- Walking times against real walks.
