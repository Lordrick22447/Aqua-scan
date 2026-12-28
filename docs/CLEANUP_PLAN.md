# Cleanup plan and removal record

Everything removed can be restored, for example: `git checkout prototype-checkpoint -- src public App.tsx`.

| Removed | Why | Replacement |
|---|---|---|
| `src/screens/*`, `App.tsx`, `src/types` | Cannot build; duplicated the demo | `frontend/` |
| Camera measurement, random edge dots | Simulated | Map polygon |
| `src/constants` rainfall | Hardcoded and inconsistent | Open-Meteo |
| `src/constants` water price, tank bands | Unsourced | User tariff; daily storage simulation |
| `src/utils/calculations.ts` | Fixed inputs | `backend/app/services/` |
| Efficiency, homes supplied, CO2 | Invalid calculations | None, deliberately |
| `public/*.html` | Duplicated, misleading claims, no rainfall maths | `frontend/` |
| Root `package.json`, lockfile, `node_modules`, webpack and Metro config | Old toolchain only | `frontend/package.json` |
| `aqua-scan/` | Empty directory | None |

The UTF-16 files are removed rather than converted, since none are kept.
Removal happens only after the replacement workflow has been tested.
