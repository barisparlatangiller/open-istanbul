# Roadmap

**v0.1 (done):** open data pipeline, 3D Galata and Karaköy, walking, cycling, flying, information cards, tests, deployment.

**v0.2 (done):** weather, seasons, live weather, rooms behind windows, people and cars, contact shadows, façades that follow the slope, earthquake teaching model, city settings outside the code.

**v0.3 (done):** research mode. OpenQuake scenarios with uncertainty and run records, comparison, timeline, walking access, scientific tests.

**v0.4 (done):** 30 Days of Galata: scenes with share links, sun hours, rainwater, water level, film renderer (`scripts/render`).

## Resilience track

| Stage | Content | Gate |
|---|---|---|
| R2 | İBB neighbourhood estimates as an aggregated layer; soil classes; comparison with the Zhang et al. simulations | Portal access, data terms, a seismologist's review |
| R3 | Several closures at once, access to hospitals, slow walkers by time of day | Checked hospital list |
| R4 | Aggregated damage ranges per neighbourhood, never per building | Structure and age data; an earthquake engineer's review |
| R5 | Question assistant that only quotes stored results | A paid AI service and a server: needs the owner's approval |
| R6 | On-demand OpenQuake runs, API | A server with running costs: needs the owner's approval |

## Next: from city model to planning tool

| Module | Question it answers | Possible with today's data | Still needed |
|---|---|---|---|
| Rooftop solar | How much electricity could this roof or street produce? | Roof area, orientation of pitched roofs, shading by neighbours | Real heights, irradiation series (PVGIS), a check against published yields |
| Data centre siting | Which site meets power, cooling, flood, noise and access limits? | Slope, land use, distance to roads and water | Grid capacity, substations, flood and hazard maps; a wider area than Galata |
| Heat and shade | Which squares are in shade at 3 pm in August? | Sun position, building shadows | Surface materials, tree survey |

Each module follows one rule: published inputs, a tested model, and a plain statement of what it leaves out.
