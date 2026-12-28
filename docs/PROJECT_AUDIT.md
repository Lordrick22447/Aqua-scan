# Project audit

Audited 2026-12-28 against commit `e19f08c` (tag `prototype-checkpoint`). All paths refer to that commit.

## Structure
| Part | What it is |
|---|---|
| `App.tsx`, `src/` | React Native 0.72 app: 5 screens, navigation types, constants, one calculation module |
| `public/*.html` | Independent static demo: 9 pages with inline CSS/JS, data passed through localStorage |
| `webpack.config.js`, `metro.config.js` | Build config for web and native |
| `aqua-scan/` | Empty directory |

The two implementations shared no code. There were no tests, README or Git history.

## Build state: broken
Running the webpack build fails: `index.web.js` does not exist. Also:
- Missing: `index.js`, `app.json`, `babel.config.js`, `tsconfig.json`, `android/`, `ios/`.
- webpack's Babel config has no TypeScript preset, so it could not parse `.tsx`.
- `react` 18.2.0 is installed with `react-dom` 19.2.0, which requires React 19.
- Metro was not run, because there is no native entry file or project.

## UTF-16 files
`App.tsx`, `src/constants/index.ts`, `src/types/navigation.ts`, `src/utils/calculations.ts`, and the Address, Camera, Results and Welcome screens. Only `ReportScreen.tsx` was ASCII. Icons and symbols (such as ² and ₹) are missing from the text in these files.

## Calculations
| Location | Finding |
|---|---|
| `calculations.ts` | area x rainfall x 0.8 is dimensionally right (1 mm on 1 m2 = 1 L). Inputs were hardcoded. |
| `constants/index.ts` | Annual rainfall 3000 mm, but the monthly values add up to 3650 mm |
| `constants/index.ts` | Water price fixed at 0.5 INR/L (500 INR/kL), no source |
| `calculations.ts` | Tank size from roof-area bands only; ignores demand and rainfall timing |
| `CameraScreen.tsx` | Area from screen pixels x 0.1, unrelated to any real roof |
| `ResultsScreen.tsx` | "Homes supplied" = annual litres / 150, mixing annual and daily units |
| `ResultsScreen.tsx` | "Litres saved" applies 0.8 a second time; "CO2 saved" = litres / 1000, no source |
| `results.html`, `report.html` | "Efficiency" = 70 + area x 5, clamped to 60-95 |
| `camera.html` | Length x width x depth; no rainfall involved |

## Defects
- `CameraScreen.tsx`: `handleCornerResize` is never called, so the handles do nothing. Dragging adds the cumulative offset on every move, so the box accelerates.
- `ReportScreen.tsx` ignores the assessment passed to it.
- `report.html` inserts localStorage values into `innerHTML` unescaped (script injection risk).

## Duplicates
Welcome, address, camera, results and report each exist twice. `app.html` and `welcome.html` are near-duplicates. The monthly rainfall array is repeated in `ResultsScreen.tsx`.

## Unused
- Never imported: `react-native-animatable`, `-reanimated`, `-svg`, `-vector-icons`, `-vision-camera`. (`-screens` and `-safe-area-context` are peer dependencies of navigation.)
- Unused symbols: `COLORS` imports, `Alert` in CameraScreen, `handleCornerResize`; `monthlyBreakdown` is computed but never read.
- Test pages: `simple.html`, `test.html`. There were no image assets.

## Reusable
The harvest formula, the Kerala district list, the step order (location, measure, results, report), and the report's section layout.
