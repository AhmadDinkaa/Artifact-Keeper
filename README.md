# Artifact Keeper

Artifact Keeper is a responsive fantasy drag-and-drop game and HTML5 Playable Ad built with JavaScript, PixiJS, GSAP, Howler.js, and Vite. Return misplaced artifacts to their owners to reveal each character’s equipped form.

**[Play Full Game](https://ahmaddinkaa.github.io/Artifact-Keeper/)** · **[Play Playable Ad](https://ahmaddinkaa.github.io/Artifact-Keeper/playable.html)** · **[Interactive Analytics Demo](https://ahmaddinkaa.github.io/Artifact-Keeper/playable-demo.html)**

[![Artifact Keeper workshop gameplay](docs/media/gameplay-preview.webp)](docs/media/gameplay.webm)

## Three portfolio experiences

| Experience | GitHub Pages project path | What it demonstrates |
| --- | --- | --- |
| Original Game | `/Artifact-Keeper/` | A full ten-pair game and the original victory screen. |
| Playable Ad | `/Artifact-Keeper/playable.html` | A three-pair session, animated tutorial, End Card, and **PLAY NOW** CTA. |
| Interactive Analytics Demo | `/Artifact-Keeper/playable-demo.html` | The short game alongside a live event log, local session metrics, and JSON export. |

The full game retains its original soundtrack and character reveal sounds. Both shorter experiences use the CC0 Market Day loop and procedural game effects.

The workspace adapts to Portrait and Landscape. Pointer input supports mouse and touch, with alpha-aware character hit testing. GSAP drives equipment reveals, the victory transition, and in-game hints. The playable uses an animated End Card with a primary CTA and optional replay.

The playable has browser and MRAID 2/3 adapters. The MRAID lifecycle and CTA were tested with mocks. Event-based analytics runs locally in memory and never sends data to a server. The Analytics Debug Panel loads only in the separate demo.

## Standalone build

The default standalone artifact is `dist-playable/playable.html`, **2,776,127 bytes (2.776 MB)** with Opus. It embeds minified JavaScript, CSS, the selected WebP graphics, one CC0 Market Day loop, and license notices. At runtime it makes no external requests for game assets. The equivalent MP3 build is **3,014,627 bytes (3.015 MB)**. See the [playable build guide](docs/PLAYABLE.md) for configuration and size details.

The default Opus audio can be replaced at build time with the MP3 encode of the same loop. Each artifact embeds one format. The default production CTA opens the verified original game URL above. Override it with an absolute HTTP(S) URL in `VITE_PLAYABLE_CTA_URL`, or set the variable to an empty string to disable the action.

## Run and build

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open `/` for the original game, `/playable.html` for the short game, or `/playable-demo.html` for analytics. Press **F2** in the original dev game to open the layout editor.

| Task | Command | Output |
| --- | --- | --- |
| Build the regular game and playable pages | `npm run build` | `dist/` |
| Build the standalone ad | `npm run build:playable` | `dist-playable/playable.html` |
| Prepare the three-page GitHub Pages package | `npm run build:pages` | `dist-pages/` |
| Preview the Pages package | `npm run preview -- --outDir dist-pages --base /Artifact-Keeper/` | Open the project path at the printed local address |

To build with MP3 in PowerShell

```powershell
$env:VITE_PLAYABLE_AUDIO_FORMAT = 'mp3'
npm run build:playable
Remove-Item Env:VITE_PLAYABLE_AUDIO_FORMAT
```

## Verification and limits

The Playwright tests exercise the original game and playable profiles, mouse and touch input, replay, orientation changes, tutorial timing, audio lifecycle, CTA, mock MRAID, and analytics. The standalone test opens the built HTML over HTTP and offline from `file://`. The Pages smoke test serves the publication package under `/Artifact-Keeper/` and checks all three entries.

```sh
npm test
node tests/playable.mjs
node tests/analytics.mjs
npm run build:playable
node tests/single-playable.mjs
npm run build:pages
node tests/pages.mjs
```

Chrome and mocked MRAID coverage do not establish compatibility with any specific ad network. Real WebViews still need validation for host injection and viewability, media support and audio policies, CSP and sandbox configuration, and CTA handoff. The project contains no campaign or conversion data.

## Credits and licenses

Original project code uses the [MIT License](LICENSE). Market Day by RandomMind is CC0. The full game retains its existing Pixabay tracks, with the redistribution limitations recorded in the [asset and dependency licenses](ASSET_LICENSES.md). See also [asset credits](ASSET_CREDITS.md) and [historical technical results](TECHNICAL_RESULTS.md).
