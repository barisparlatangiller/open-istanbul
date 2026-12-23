# Performance, v0.2, 2026-12-23

Reference machine: MacBook Pro, Apple M4 Pro, Claude desktop app's built-in browser (Chromium, Metal), live site.
Method: the game is stepped and each frame waits for the GPU (`readPixels`), 40 frames per scene. 16.7 ms or less allows 60 FPS.

| Quality | Scene | Median ms | 95% ms | Triangles | Resolution |
|---|---|---|---|---|---|
| Medium | Karaköy, rain | 3.9 | 5.3 | 2.0 M | 1024 x 768 |
| Medium | from the air, snow | 6.0 | 8.7 | 1.8 M | 1024 x 768 |
| High | Karaköy, rain | 8.5 | 10.3 | 4.2 M | 1536 x 1152 |
| High | from the air, snow | 8.1 | 9.1 | 4.0 M | 1536 x 1152 |
| Ultra | Karaköy, rain | 11.9 | 13.5 | 5.5 M | 2048 x 1536 |
| Ultra | from the air, snow | 11.6 | 13.8 | 5.3 M | 2048 x 1536 |

v0.1 took 3.6 to 6.9 ms on High. The difference pays for people, cars, contact shadows, rooms behind windows and weather.
Menu ready after 3.9 s (first visit in v0.1: 5.8 s).

Not measured: live FPS (the pane was in the background), mid-range laptops, phones, Safari, Firefox, long sessions.

## v0.3, research mode, same machine and method, High, above the tower, clear sky

| State | Median ms | 95% ms |
|---|---|---|
| Panel closed, two runs of 90 frames | 15.6, 15.7 | 17.5, 17.2 |
| Shaking layer on, two runs | 16.5, 16.1 | 17.7, 17.3 |
| Same scene earlier in the session: shaking layer, animation, walking layer | 11.2, 10.8, 12.2 | 14.1, 14.2, 15.6 |

The layer itself costs under 1 ms. The same scene varied between 11 and 16 ms within one session, so High is close to the 60 FPS limit here; "Auto" steps down when frames are late. The scene differs from the v0.2 table, so the two are not comparable.
Opening the panel with its first scenario: 349 ms. Walking times for the whole network: 7 ms. Building response for a scenario: 4 ms.
