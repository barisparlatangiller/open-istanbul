# Working on this repository with AI agents

Read ARCHITECTURE.md and TASKS.md first. One agent owns a folder at a time; the lead agent merges and runs all tests.

| Role | Owns | Done when |
|---|---|---|
| Data | `scripts`, `cities`, `public/data`, `DATA_SOURCES.md` | `validate.py` passes |
| World | `src/buildings`, `src/terrain`, `src/world`, `src/environment`, `src/water`, `src/lighting` | screenshots checked by day and night |
| Movement | `src/physics`, `src/player`, `src/vehicles` | unit tests and robot cyclist pass |
| Interface | `src/ui`, `src/map`, `src/audio` | browser tests pass on desktop and phone |
| Quality | `tests`, `docs/reports`, `.github` | reports hold measured values only |

Rules: at most three agents at once and only on separate folders. Never mark a test as passed without running it. Ask the owner before anything paid or irreversible.
