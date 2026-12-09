# Artifact Keeper — verified technical results

- Production output shrank from **15,420,379 to 4,207,246 bytes** (72.7%). Four backgrounds, shelves and UI use WebP Q82. All 30 character and item sprites use lossless WebP. The 42 image alpha channels matched the PNG originals byte for byte, with exact RGBA matches for those 30 sprites.
- Staged loading opens the workshop after critical visual assets are ready. Audio and later scenes load independently. In the staged-loading benchmark, readiness on the throttled portrait profile improved from 7.10 to 3.92 seconds, and landscape from 6.94 to 3.87 seconds.
- The final regression check alternated five cold launches per version and orientation. Against the pre-review baseline, median readiness was 4.32 to 4.21 seconds in portrait and 4.24 to 4.23 seconds in landscape. Direct ImageBitmap decoding replaced the extra HTML Image path for Pixi textures.
- A 50-round browser stress run completed 500 matches without reloading. After forced GC the JS heap ranged from 7.50 MB after round 1 to 8.59 MB after round 50. DOM nodes, listeners, texture count and blob URL count were stable. Snapshots at rounds 5 and 50 showed no accumulation of old scene actors or managers.
- PixiJS renders the scene with cached alpha hit testing. GSAP drives reveals and transitions. Howler plus Web Audio provide music and effects. The development-only layout editor is excluded from the release bundle. The application owns its loading, session and teardown lifecycle.
- npm test exercises loading and retry, wrong drops, complete rounds, orientation changes, replay and remounting. It needs a local Chrome installation. PLAY AGAIN reuses loaded assets.

Measurements used Chrome headless with DPR 1. Throttled tests used 10 Mbit/s, 40 ms added latency, CPU slowdown ×4 and no HTTP cache. The stress test accelerated GSAP in the test browser. Heap counters exclude GPU memory. These results do not establish representative performance on every phone or browser.
