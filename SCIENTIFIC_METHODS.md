# Scientific methods

Research mode answers three questions: how strongly could the ground shake in a chosen scenario, how uncertain is that, and how far can people walk. It does not estimate damage.

## 1. Scenario ground motion (OpenQuake, offline)

`engines/openquake/run_scenarios.py` with the inputs in `scenarios.json`.

- **Fault:** segment end points from Pulido et al. (2004), Table 1. The published strikes were checked against the end points (81.7° and 109.8° computed, 81.5° and 110° published). Simplified to vertical planes with right-lateral slip.
- **Rupture size:** Mw 7.0 and 6.5 lengths from Wells and Coppersmith (1994), 59 km and 29 km. Mw 7.5 uses both segments.
- **Ground motion models, equal weights:** Boore et al. 2014, Campbell and Bozorgnia 2014, Chiou and Youngs 2014, Abrahamson et al. 2014, Akkar et al. 2014.
- **Ground:** one uniform Vs30 per run, 360, 500 or 760 m/s. This is an assumption the user picks, not a measurement. Basin depths follow each Vs30 with the model authors' California relations.
- **Samples:** 1,000 per scenario, seed 1999, models drawn equally. Within-event residuals are spatially correlated (Jayaram and Baker 2009). All measures share random numbers, which overstates the correlation between measures.
- **Middle value:** geometric mean of the five model medians. **Range:** 16th to 84th percentile of the samples, so it holds model, between-event and within-event variation.
- **Grid:** 100 m, 19 × 17 points.

| Scenario (Vs30 500 m/s, at the tower) | Distance | PGA, g | PGV, cm/s |
|---|---|---|---|
| Mw 7.5, two segments | 21 km | 0.21 (0.11 to 0.39) | 22 |
| Mw 7.0, Central Marmara, east | 23 km | 0.17 (0.09 to 0.31) | 15 |
| Mw 6.5, Princes' Islands segment, west | 22 km | 0.14 (0.08 to 0.27) | 11 |

For context only: Pulido et al. simulated 0.09 to 0.33 g at three Istanbul stations for their own scenarios. Different method, sites and ruptures, so this is not a validation.

## 2. Build your own (browser)

Boore et al. (2014), one model, strike-slip, uniform over the area. Range is the published standard deviation.

## 3. Felt intensity

Worden et al. (2012): the average of the PGA and PGV relations, without distance and magnitude terms. Based on California reports. Shown as a range of Roman numerals.

## 4. Shaking animation

- An **artificial accelerogram** per scenario and ground class: 260 sine waves with random phase in an envelope whose length follows the predicted 5 to 95 % duration (Afshari and Stewart 2016), iterated until the 5 % damped spectrum follows the median scenario spectrum. It is not a recording.
- Low and high results scale the same motion by PGA. "Build your own" and the teaching option use a Kanai-Tajimi type synthetic motion.
- Each building is one elastic mass: period 0.1 s per storey, 5 % damping, Newmark average acceleration. No structure, soil interaction, yielding or damage. Towers, mosques and churches are excluded.
- Sway is exaggerated 10 times by default and the factor is always on screen. Camera shake is off by default.

## 5. Walking access (browser)

- Mapped streets plus bridges and underpasses, split every 20 m, heights from the terrain model.
- Speed: Tobler's hiking function; stairs 0.5 m/s (assumption). "Slow" is 60 % of that.
- Shortest times by Dijkstra. Options: no stairs; no stairs and at most 8 % slope.
- Closures are an exercise: every street narrower than the chosen width is treated as closed. Of 1,533 street widths, 20 are mapped, 533 come from the gap between buildings, 980 are defaults for the road type.
- Streets cut at the edge of the area have no detour outside it.

## References

Abrahamson, Silva, Kamai (2014) Earthquake Spectra 30(3). Afshari, Stewart (2016) Earthquake Spectra 32(4). Akkar, Sandıkkaya, Bommer (2014) Bull. Earthquake Eng. 12. Boore, Stewart, Seyhan, Atkinson (2014) Earthquake Spectra 30(3). Campbell, Bozorgnia (2014) Earthquake Spectra 30(3). Chiou, Youngs (2014) Earthquake Spectra 30(3). Jayaram, Baker (2009) Earthquake Eng. Struct. Dyn. 38. [Pulido, Ojeda, Atakan, Kubo (2004)](https://web.itu.edu.tr/~taymaz/docs/NPulido-etal.pdf) Tectonophysics 391. Tobler (1993) NCGIA 93-1. Wells, Coppersmith (1994) BSSA 84(4). [Worden, Gerstenberger, Rhoades, Wald (2012)](https://doi.org/10.1785/0120110156) BSSA 102(1).
