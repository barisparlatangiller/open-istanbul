# Roadmap

**v0.1 (done):** open data pipeline, 3D Galata and Karaköy, walking, cycling, flying, information cards, tests, deployment.

**v0.2 (done):** weather, seasons, live weather, rooms behind windows, people and cars, contact shadows, façades that follow the slope, earthquake teaching model, city settings outside the code.

## Next: from city model to planning tool

| Module | Question it answers | Possible with today's data | Still needed |
|---|---|---|---|
| Rooftop solar | How much electricity could this roof or street produce? | Roof area, orientation of pitched roofs, shading by neighbours | Real heights, irradiation series (PVGIS), a check against published yields |
| Earthquake, stage 2 | Where does shaking grow, which streets could be blocked? | Street widths, building heights as geometry | Soil classes, building age and structure, official scenario results; review by an engineer |
| Data centre siting | Which site meets power, cooling, flood, noise and access limits? | Slope, land use, distance to roads and water | Grid capacity, substations, flood and hazard maps; a wider area than Galata |
| Heat and shade | Which squares are in shade at 3 pm in August? | Sun position, building shadows | Surface materials, tree survey |

Each module follows one rule: published inputs, a tested model, and a plain statement of what it leaves out.
