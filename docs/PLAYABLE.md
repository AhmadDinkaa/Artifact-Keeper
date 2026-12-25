# Artifact Keeper playable build

## Local development

Run `npm run dev`. Open `/playable.html` for the short game, `/playable-demo.html` for the game with local analytics, or `/` for the original ten-pair game. Press F2 in the original game to open the development editor. The analytics panel also has a dedicated portfolio build.

## Build and serve

```powershell
npm run build:playable
npm run preview -- --outDir dist-playable --host 127.0.0.1 --port 4173 --strictPort
```

Open `http://127.0.0.1:4173/playable.html`. The release artifact is `dist-playable/playable.html`. Open the file directly in Chrome to preview it without a local server. `npm run build` still creates the regular build in `dist`.

The default profile is `witch,knight,king`. The build accepts three or four unique participant IDs from the game catalog. Set `VITE_PLAYABLE_PARTICIPANTS` as a comma-separated list. For example

```powershell
$env:VITE_PLAYABLE_PARTICIPANTS = 'witch,knight,king,wizard'
npm run build:playable
Remove-Item Env:VITE_PLAYABLE_PARTICIPANTS
```

The default standalone CTA opens the [original GitHub Pages game](https://ahmaddinkaa.github.io/Artifact-Keeper/). Set `VITE_PLAYABLE_CTA_URL` to another approved absolute HTTP(S) destination, or explicitly set it to an empty value in an environment file to disable the production action. The destination is public and embedded in the HTML. The local test destination is available only in the dev app.

`VITE_PLAYABLE_AUDIO_FORMAT=mp3` selects the alternate Market Day encode. The default is `opus`. Both encodes are made from the same CC0 source loop with the same level and seam processing. The standalone inventory validates that the selected encode is the only game audio embedded.

## Runtime and resources

The creative contains minified JavaScript, CSS, profile-specific WebP graphics and the CC0 Market Day Opus loop. The default inventory is 19 game images. The shared workshop and finale artwork includes both orientations. Runtime license notices are available in the `runtime-notices` HTML template and the bundle headers.

A host-provided `window.mraid` selects the native adapter. The creative waits for MRAID readiness and listens to viewability via `viewableChange` on MRAID 2 or `exposureChange` on MRAID 3. A normal browser uses `window.open` for CTA navigation. The creative ships neither `mraid.js` nor a mock bridge. Analytics runs locally in memory and emits no network requests. The developer panel uses the same analytics API and is served from its own page.

The three-pair portfolio build is **2,776,127 bytes** with the default Opus track and **3,014,627 bytes** with MP3. Both measurements use the same destination and artwork. The raw audio assets are 340,510 and 519,405 bytes respectively. The default Opus artifact includes 1,660,428 Base64 bytes for game images, 454,016 for music, 688 for runtime capability probes, 632,673 bytes of minified JS excluding those payloads, 6,519 bytes of CSS, and 20,806 bytes of license notices. Build output prints the actual inventory and sizes for each profile.

The ordinary multi-entry build occupied 4,565,637 bytes across 61 files. Embedding every ordinary-bundle image would add 1,336,984 Base64 bytes to the playable, and embedding its 11 legacy MP3 files would add another 1,771,220 bytes. Those figures are estimates of an unfiltered embed, calculated from the measured files. The standalone default includes 19 of the 42 WebP files and only the CC0 music track.

## Verification and network integration

```powershell
npm test
node tests/playable.mjs
node tests/analytics.mjs
npm run build
npm run build:playable
node tests/single-playable.mjs
```

Run the standalone test against a fresh default Opus build with its default CTA. It builds temporary override, disabled CTA and four-pair MP3 variants, checks the embedded assets, and restores the original artifact. Tests use Chrome, actual HTML over local HTTP, an offline file URL, mouse and touch input, and mocked MRAID 2 and 3.

## GitHub Pages package

Run `npm run build:pages` and then `node tests/pages.mjs` to verify the package under `/Artifact-Keeper/`. Upload `dist-pages` when publication is approved. It contains the Original Game at `index.html`, the standalone ad at `playable.html`, the analytics demo at `playable-demo.html`, shared assets for the first and third pages, and `THIRD_PARTY_NOTICES.txt`.

The Pages build preserves the existing full-game soundtrack and individual reveal sounds unchanged. The build checks the hashes of the emitted MP3s against the original game assets. The ad and analytics demo use the CC0 Market Day loop and procedural effects. The standalone ad excludes the legacy audio module entirely. Existing redistribution limitations are documented in [ASSET_LICENSES.md](../ASSET_LICENSES.md).

Before submitting, check the chosen network's file-size limit, packaging format, sandbox/CSP rules for inline script and data/blob URLs, MRAID injection timing, SDK viewability events and store navigation on real devices. Also verify WebGL, Web Audio and Opus availability in the target WebViews. Local Chrome and mock MRAID coverage do not establish compatibility with a particular network.
