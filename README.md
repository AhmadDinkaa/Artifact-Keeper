# Artifact Keeper

A responsive fantasy drag-and-drop browser game built with PixiJS. Return ten misplaced artifacts to their owners using a mouse or touch, and reveal each character’s equipped form.

![PixiJS 7.4.3](https://img.shields.io/badge/PixiJS-7.4.3-D7276C)
![GSAP 3.15.0](https://img.shields.io/badge/GSAP-3.15.0-467800)
![Howler 2.2.4](https://img.shields.io/badge/Howler-2.2.4-28627A)
![Vite 7.3.1](https://img.shields.io/badge/Vite-7.3.1-646CFF)

**[Play Artifact Keeper — Live Demo](https://ahmaddinkaa.github.io/Artifact-Keeper/)** · [Watch gameplay](docs/media/gameplay.webm)
| Production build | Size reduction | Idle gameplay¹ | Stress test |
| :---: | :---: | :---: | :---: |
| **4.21 MB** | **72.7%** | **~60 FPS** | **50 rounds** |

¹ Measured in headless Chrome. See [Performance & Optimization](#performance--optimization) for test conditions and limitations.

[![Gameplay preview showing the Artifact Keeper workshop](docs/media/gameplay-preview.webp)](docs/media/gameplay.webm)

[Watch the gameplay recording (WebM, silent)](docs/media/gameplay.webm)

## Overview

Drag artifacts from the shelf to their owners. Alpha-based hit testing checks the visible character at the drop point. Correct matches trigger equipment reveals, animations, and character-specific sounds; incorrect matches provide feedback and return the artifact to the shelf. Match all ten pairs to unlock the victory scene and **Play Again** option.

## Gameplay & Responsive Design

Each orientation has its own workshop layout, with character placement and shelving adapted to the available space.

| Workshop · Landscape | Workshop · Portrait |
| :---: | :---: |
| <img src="docs/media/gameplay-landscape.webp" alt="Landscape workshop with characters beside the artifact shelf" width="540"> | <img src="docs/media/gameplay-portrait.webp" alt="Portrait workshop with characters above the artifact shelf" width="230"> |

| Victory · Landscape | Victory · Portrait |
| :---: | :---: |
| <img src="docs/media/victory-landscape.webp" alt="Victory screen in landscape orientation" width="540"> | <img src="docs/media/victory-portrait.webp" alt="Victory screen in portrait orientation" width="230"> |

## Key Features

- Pointer-based drag and drop for mouse and touch, with alpha-based hit testing for overlapping sprites.
- Ten character–artifact pairs with individual equipment reveals, GSAP animations, and sound effects.
- Drag-time dimming and golden silhouette highlights, plus an animated tutorial.
- Orientation-aware layouts, a victory transition, and replay without reloading the page.
- Staged asset loading and retry paths for failed workshop or victory-scene requests.

## Built-in Layout Editor

[![Layout editor preview showing the F2 controls over the workshop](docs/media/editor-demo-preview.webp)](docs/media/editor-demo.webm)

[Watch the F2 editor recording (WebM, silent)](docs/media/editor-demo.webm)

Press **F2** in development to open or close the editor. Select characters and items on the stage or in the panel. Drag them directly, enter coordinates, or nudge them with the arrow keys. **Shift** increases the nudge distance.

- Edit portrait and landscape placements independently. Adjust item rotation, character and item scale, and idle brightness.
- Show foot pivots and switch between idle and equipped appearances to inspect alignment.
- Move or collapse the panel, undo and redo edits, or reset the current orientation to its defaults.
- Save validated settings to `src/layout.json` through local Vite middleware, which backs up the previous file, or export the layout as JSON.

Vite enables the editor in development and excludes it from the production bundle.

## Architecture

| Component | Responsibility |
| --- | --- |
| [Application entry point](src/main.js) | Mounts PixiJS, coordinates startup and orientation-aware loading, and owns teardown. |
| [GameManager](src/GameManager.js) | Runs the session, routes drag interactions and match outcomes, and coordinates victory and replay. |
| [SceneLayout](src/SceneLayout.js) and [Actors](src/Actors.js) | Map orientation-specific coordinates to the stage. Actors provide the sprites, reveals, contours, and cached alpha hit testing. |
| [Participant catalog](src/participants.js) and [asset manifest](src/assets/manifest.js) | Define character–item pairings, shelf order, and stable asset IDs. |
| [ResourceLibrary](src/ResourceLibrary.js) | Deduplicates in-flight image loads, caches textures, and disposes owned resources on teardown. |
| [Interface](src/Interface.js), [VictoryTransition](src/VictoryTransition.js), and [SoundManager](src/SoundManager.js) | Handle the HUD, tutorial, final screen, transition timeline, and Howler/Web Audio playback. |

## Performance & Optimization

- **15.42 MB → 4.21 MB production output**, a **72.7% reduction**. All 30 character and artifact sprites use lossless WebP. Backgrounds, shelving, and UI use lossy WebP with the original alpha channels preserved.
- Direct **ImageBitmap** decoding, cached textures and alpha masks, and shared in-flight image requests reduce repeated work. The stage waits for critical visuals, while audio and later scenes load independently.
- Median cold-start readiness was **4.21 s in portrait** and **4.23 s in landscape** in the final regression check.
- The idle workshop ran at **about 60 FPS** in both orientations in a separate headless Chrome check using a three-second requestAnimationFrame sample per orientation, with the same throttling settings after loading.
- A **50-round browser stress test** completed 500 matches without a page reload. After forced garbage collection, JS heap measured 7.50 MB after round 1 and 8.59 MB after round 50. Heap snapshots at rounds 5 and 50 showed no accumulation of old scene actors or managers in that run.

The cold-start test used five runs per version and orientation in headless Chrome at DPR 1, with a disabled HTTP cache, 10 Mbit/s throughput, 40 ms added latency, and 4× CPU slowdown. The stress test accelerated GSAP timelines and the heap figures exclude GPU memory. See [Technical Results](TECHNICAL_RESULTS.md) for the benchmark history and limitations.

## Getting Started

Use **Node.js 22.12+** and npm.

| Task | Command |
| --- | --- |
| Install locked dependencies | `npm ci` |
| Run the development server | `npm run dev` |
| Build to `dist/` | `npm run build` |
| Preview the production build | `npm run preview` |
| Run automated tests | `npm test` |

Open the URL printed by Vite. Press **F2** on the development page to edit the layout. The production build uses relative asset URLs for subdirectory hosting.

## Automated Testing

The [Playwright browser suite](tests/game.mjs) checks startup recovery, repeated failures while loading victory assets, wrong drops, orientation changes, a complete round, replay, remounting, and Vite reload. It also validates the layout schema against the participant catalog. Install Chrome locally or set `CHROME_PATH` to your Chrome executable before running the suite.

## Credits & Licenses

- [MIT License](LICENSE) applies to the original project code; third-party assets and dependencies retain their respective license terms.
- [Asset Credits](ASSET_CREDITS.md) records audio sources and edits.
- [Asset & Dependency Licenses](ASSET_LICENSES.md) records license terms and open redistribution questions. Permission to redistribute the standalone MP3s is unconfirmed.
