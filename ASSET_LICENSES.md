# Artifact Keeper — resource and dependency licensing

## Playable background music

**Medieval: Market Day** by **Random Mind (RandomMind)** is published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The source is the author's [OpenGameArt release](https://opengameart.org/content/medieval-market-day), which provides a dedicated loop, and the corresponding [author preview](https://www.youtube.com/watch?v=Sd20YEhu81Y).

The local `Loop_Market_Day.wav` source is stereo 32-bit floating-point PCM at 44.1 kHz, 64.865 seconds, 2,822.4 kb/s, and 22,884,474 bytes. It was left intact. The playable asset `src/assets/audio/market-day-loop.opus` uses Ogg Opus, stereo 48 kHz, a 41 kb/s constrained-VBR encoder target, and 340,510 bytes. The conversion lowered level by 2 dB for headroom and applied a 5 ms taper at each loop boundary to reduce the original seam discontinuity. It preserves the full loop duration and all musical phrases.

The optional `src/assets/audio/market-day-loop.mp3` uses the same CC0 WAV, level adjustment and tapers. It is stereo MP3 at 48 kHz and 64 kb/s CBR, 519,405 bytes. Gapless decoding of both encodes yields 3,113,515 stereo frames at 48 kHz. The playable uses the same sound mix for either encode and includes only the selected file.

## Audio redistribution status

The eleven legacy files below are tracked in the repository and listed under the [Pixabay Content License](https://pixabay.com/service/license-summary/). Its [terms](https://pixabay.com/service/terms/) permit integration into a new creative work subject to their restrictions and prohibit standalone distribution. The regular build and the full game in the Pages build emit the existing files separately. Clearance for that distribution is unconfirmed. The short playable and analytics demo use Market Day and procedural effects.

| File | Source | Author or uploader | License | In-game integration | Standalone in a public repository | Current browser output | Attribution | Open issue |
|---|---|---|---|---|---|---|---|---|
| `src/assets/audio/reveal/witch.mp3` | Pixabay · [Glass Breaking](https://pixabay.com/sound-effects/film-special-effects-glass-breaking-386153/) | DRAGON-STUDIO | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the separate MP3. |
| `src/assets/audio/reveal/knight.mp3` | Pixabay · [Sword Clash/Hit](https://pixabay.com/sound-effects/film-special-effects-sword-clashhit-393837/) | DRAGON-STUDIO | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the separate MP3. |
| `src/assets/audio/reveal/vampire.mp3` | Pixabay · [Slurping sound](https://pixabay.com/sound-effects/people-slurping-sound-335897/) | ZoEdit | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the edited MP3. A short edit does not establish a separate permission. |
| `src/assets/audio/reveal/bard.mp3` | Pixabay · [Guitar strum](https://pixabay.com/sound-effects/guitar-strum-36237/) | freesound_community | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the separate MP3. Original author unconfirmed. |
| `src/assets/audio/reveal/blacksmith.mp3` | Pixabay · [Hammer Steel Impact](https://pixabay.com/sound-effects/hammer-steel-impact-454390/) | Universfield | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the edited MP3. A short edit does not establish a separate permission. |
| `src/assets/audio/reveal/ranger.mp3` | Pixabay · [Bow sound](https://pixabay.com/sound-effects/film-special-effects-bow-sound-596323/) | u_2c8g87fmmx | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the edited MP3. A short edit does not establish a separate permission. |
| `src/assets/audio/reveal/pirate.mp3` | Pixabay · [Clock_01](https://pixabay.com/sound-effects/clock-01-25293/) | freesound_community | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the edited MP3. A short edit does not establish a separate permission. Original author unconfirmed. |
| `src/assets/audio/reveal/wizard.mp3` | Pixabay · [Sacred Rune Lock – Holy Magic Seal Activation](https://pixabay.com/sound-effects/film-special-effects-sacred-rune-lock-holy-magic-seal-activation-533277/) | TommasoMotteran | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the separate MP3. |
| `src/assets/audio/reveal/king.mp3` | Pixabay · [Tada Fanfare A](https://pixabay.com/sound-effects/musical-tada-fanfare-a-6313/) | freesound_community | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the separate MP3. Original author unconfirmed. |
| `src/assets/audio/reveal/rogue.mp3` | Pixabay · [Simple Whoosh](https://pixabay.com/sound-effects/film-special-effects-simple-whoosh-382724/) | DRAGON-STUDIO | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the separate MP3. |
| `src/assets/audio/music.mp3` | Pixabay · [Embers on the Flagstone (30 sec edit) Medieval Tavern RPG Game Music](https://pixabay.com/sound-effects/musical-embers-on-the-flagstone-30-sec-edit-medieval-tavern-rpg-game-music-616108/) | kaazoom | Pixabay Content License | Permitted as part of a new work, subject to terms | No standalone clearance | Pending for separately emitted MP3 | Optional under Pixabay terms. Credit retained | Confirm redistribution of the separate MP3. |

## Artwork

The 42 WebP files are the production graphics. Project records describe independently generated Artifact Keeper artwork. The WebP conversion retained the image dimensions and alpha channels. Raw sheets and PNG backups are local. The original corporate project assets are not part of the release tree. Keep evidence of artwork provenance and applicable usage terms for release.

## Dependencies

| Package | License | Distribution handling |
|---|---|---|
| PixiJS 7.4.3 | [MIT](https://github.com/pixijs/pixijs/blob/v7.4.3/LICENSE) | Runtime. Preserve the copyright and license notice in distributed copies |
| GSAP 3.15.0 | [Standard No Charge](https://gsap.com/community/standard-license/) | Runtime. Browser game use fits the permitted use described in the terms. Preserve proprietary notices. Do not relicense GSAP as project code |
| Howler 2.2.4 | [MIT](https://github.com/goldfire/howler.js/blob/v2.2.4/LICENSE.md) | Runtime. Preserve the copyright and license notice in distributed copies |
| Vite 7.3.1 | [MIT and bundled dependency notices](https://github.com/vitejs/vite/blob/v7.3.1/LICENSE) | Build-time tool. Distinguish tool binaries from any helper code included in the output |
| Playwright Core 1.65.2 | [Apache-2.0](https://github.com/microsoft/playwright/blob/main/LICENSE) | Test-only. If redistributed, include the license and applicable notices. Browser executables are not included in the game |

The lockfile also declares MIT, ISC and BSD-3-Clause for transitive packages, including ISC for earcut and picocolors and BSD-3-Clause for qs and source-map-js. Verify the production notice set against the final bundle. The lockfile records declared licenses and does not replace the packaged notices.

## Release gates

- Redistribution clearance for the eleven legacy MP3 files remains open. The full game preserves those files, and this release does not change their documented licensing status.
- The Pages package includes `THIRD_PARTY_NOTICES.txt`. Standalone HTML also includes runtime notices in its `runtime-notices` template.
- The project-owned code uses the [MIT License](LICENSE).
