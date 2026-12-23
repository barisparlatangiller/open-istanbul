# Performance, 2026-12-23

Reference machine: MacBook Pro, Apple M4 Pro, Claude desktop app's built-in browser (Chromium, Metal), live site on GitHub Pages.

## Time to draw one frame

Measured by stepping the game and waiting for the GPU (`readPixels`), 50 frames per scene. 16.7 ms or less allows 60 FPS.

| Quality | Scene | Median ms | 95% ms | Draw calls | Triangles | Resolution |
|---|---|---|---|---|---|---|
| High | street at the tower | 3.6 | 11.1 | 204 | 1.40 M | 1536 x 1152 |
| High | Galata Bridge, bicycle | 5.4 | 7.6 | 475 | 2.46 M | 1536 x 1152 |
| High | from the air | 6.9 | 9.4 | 579 | 2.20 M | 1536 x 1152 |
| Ultra | street at the tower | 5.4 | 10.8 | 219 | 1.52 M | 2048 x 1536 |
| Ultra | Galata Bridge, bicycle | 7.4 | 8.3 | 576 | 2.85 M | 2048 x 1536 |
| Ultra | from the air | 7.4 | 8.4 | 699 | 2.40 M | 2048 x 1536 |

The live FPS counter could not be read: the browser pane was in the background and was throttled to 1 frame per second. Turn on "Show FPS" in Settings to see it.

## Loading

First visit 5.8 s until the menu, second visit 1.6 s. JavaScript heap 195 MB after all scenes.

## Not measured yet

Mid-range laptops, phones, Safari and Firefox, long sessions, slow connections. The 30 FPS goal for mid-range devices is therefore open.
