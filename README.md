# Artifact Keeper

**HTML5 Playable Ad & Fantasy Drag-and-Drop Game**

A responsive fantasy game and standalone interactive advertising experience built with JavaScript, PixiJS, GSAP, Howler.js, and Vite.

Match magical artifacts with their owners, reveal their equipped forms, and complete the collection.

**[Play Full Game](https://ahmaddinkaa.github.io/Artifact-Keeper/) · [Try Playable Ad](https://ahmaddinkaa.github.io/Artifact-Keeper/playable.html) · [Explore Analytics Demo](https://ahmaddinkaa.github.io/Artifact-Keeper/playable-demo.html)**

[![Artifact Keeper gameplay](docs/media/gameplay-preview.webp)](docs/media/gameplay.webm)

## Project Highlights

| Feature | Implementation |
| --- | --- |
| Standalone playable | 2.78 MB single HTML file |
| Advertising integration | Browser and MRAID 2/3 adapters |
| Interactive tutorial | Animated drag-and-drop guidance |
| End Card | Animated CTA with glow and lighting effects |
| Analytics | Local event tracking and session metrics |
| Responsive design | Portrait and landscape layouts |
| Input | Mouse and touch support |
| Audio | Seamless background music and interactive sound effects |
| Testing | Automated browser and integration tests |
| Deployment | GitHub Actions and GitHub Pages |

## Live Experiences

### Original Game

[Play the full game](https://ahmaddinkaa.github.io/Artifact-Keeper/)

- Ten unique character-artifact pairs.
- Animated character transformations.
- Alpha-aware hit detection.
- Original soundtrack and character reveal effects.
- Animated victory sequence and replay.

### Playable Ad

[Launch the playable ad](https://ahmaddinkaa.github.io/Artifact-Keeper/playable.html)

A shortened, advertising-oriented experience designed for quick interaction and a clear conversion flow.

- Three character-artifact pairs.
- Fast interactive onboarding.
- Responsive gameplay.
- Animated End Card with a prominent PLAY NOW CTA.
- Configurable replay and destination URL.
- MRAID lifecycle handling.
- Standalone, optimized HTML delivery.

The CTA leads to the full version of Artifact Keeper.

### Interactive Analytics Demo

[Explore live analytics](https://ahmaddinkaa.github.io/Artifact-Keeper/playable-demo.html)

An interactive demonstration of the playable advertising event pipeline.

The analytics panel displays:

- Session and round information.
- Time to first interaction.
- Active gameplay duration.
- Successful and incorrect matches.
- Game completion status.
- CTA interactions.
- Live event history.
- JSON export.

All analytics data is processed locally. No external tracking service is required.

## Playable Advertising Flow

```text
Playable Ready
      |
Interactive Tutorial
      |
First Interaction
      |
Drag-and-Drop Gameplay
      |
Game Completed
      |
Victory Transition
      |
Animated End Card
      |
CTA - Full Game
```

The advertising infrastructure is separated from the core gameplay, enabling reuse across other interactive advertising projects.

## Technical Architecture

| Module | Responsibility |
| --- | --- |
| GameManager | Gameplay state and interaction flow |
| ResourceLibrary | Asset loading and resource management |
| SceneLayout | Responsive scene positioning |
| SoundManager | Music, sound effects and audio lifecycle |
| PlayableConfig | Advertising profiles and configuration |
| PlayableManager | Advertising lifecycle management |
| PlayableTutorial | Interactive onboarding |
| EndCard | Final advertising screen and CTA |
| AdAdapters | Browser and MRAID integration |
| Analytics | Event tracking and session history |
| Metrics | Session and aggregate metric calculations |

## Technology Stack

- **JavaScript (ES6+)** — application and gameplay logic.
- **PixiJS** — rendering and interactive game objects.
- **GSAP** — character animations, transitions and effects.
- **Howler.js** — music and sound management.
- **HTML5 & CSS3** — responsive interface and advertising screens.
- **Vite** — development and production builds.
- **Playwright** — automated browser testing.
- **GitHub Actions** — deployment automation.

## Standalone Build & Optimization

The playable is distributed as a self-contained HTML file with embedded JavaScript, CSS, WebP graphics, audio and license notices.

| Build | Size |
| --- | ---: |
| Default Opus build | 2.78 MB |
| Alternative MP3 build | 3.01 MB |

Optimization techniques:

- Profile-based asset selection.
- Removal of unused character resources.
- WebP image assets.
- Compressed audio.
- JavaScript tree shaking and minification.
- Embedded runtime assets.
- Exclusion of editor and analytics debug interface from the advertising artifact.

The standalone artifact requires no external requests for game resources and can run offline in tested browser environments.

## Advertising Lifecycle

The playable handles:

- Container readiness.
- Visibility changes.
- Input suspension and restoration.
- Active drag cancellation.
- Animation and audio suspension.
- User mute preferences.
- CTA activation and duplicate-click prevention.
- Resource and event listener cleanup.

Browser behavior and MRAID 2/3 integration have been tested using automated browser scenarios and mock advertising APIs.

## Getting Started

Requirements: Node.js 22.12+ and npm.

```bash
git clone https://github.com/AhmadDinkaa/Artifact-Keeper.git
cd Artifact-Keeper
npm ci
npm run dev
```

| Local path | Experience |
| --- | --- |
| `/` | Original Game |
| `/playable.html` | Playable Ad |
| `/playable-demo.html` | Analytics Demo |

Press F2 in the original development build to open the custom layout editor.

## Build Commands

```bash
npm run build
npm run build:playable
npm run build:pages
```

| Command | Output |
| --- | --- |
| `npm run build` | `dist/` |
| `npm run build:playable` | `dist-playable/playable.html` |
| `npm run build:pages` | `dist-pages/` |

### Configuration

- `VITE_PLAYABLE_CTA_URL` — destination URL for the advertising CTA.
- `VITE_PLAYABLE_AUDIO_FORMAT` — select Opus or MP3 audio.

For detailed build instructions, see the [Playable Build Guide](docs/PLAYABLE.md).

## Testing

```bash
npm test
node tests/playable.mjs
node tests/analytics.mjs
npm run build:playable
node tests/single-playable.mjs
npm run build:pages
node tests/pages.mjs
```

Test coverage includes gameplay, responsive orientation changes, mouse and touch interaction, tutorial timing, audio lifecycle, replay, CTA, analytics, mock MRAID integration and standalone HTML execution.

## Known Limitations

- Integration with real advertising SDKs and mobile WebViews requires additional validation.
- Individual ad networks may impose different packaging, size and runtime requirements.
- Analytics demonstrates local event collection and metrics, not real advertising campaign performance.

## Credits & License

Project source code is licensed under the [MIT License](LICENSE).

Playable background music: **Medieval: Market Day — RandomMind (CC0)**.

See [Asset Credits](ASSET_CREDITS.md), [Asset Licenses](ASSET_LICENSES.md) and [Technical Results](TECHNICAL_RESULTS.md) for additional details, including the documented redistribution limitations of the original game's audio assets.

## Author

**Akhmad Ennanov**

HTML5 Game Development · Playable Ads · Frontend Development

[GitHub Profile](https://github.com/AhmadDinkaa)