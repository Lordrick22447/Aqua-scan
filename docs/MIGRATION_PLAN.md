# Migration plan

Next.js (`frontend/`) talks to FastAPI (`backend/`). All numbers are calculated in the backend, so the page and the PDF cannot disagree.

| Phase | Scope |
|---|---|
| 0 | Checkpoint and audit |
| 1 | Calculation engine: area, rainfall, harvest, tank, savings, with tests |
| 2 | API, storage, PDF report |
| 3 | Web workflow: location, roof, rainfall, details, results, history |
| 4 | Remove the old implementations |
| 5 | Supabase Auth; login, registration, account-based history, settings |
| 6 | PostgreSQL/PostGIS deployment and schema migrations |
| 7 | Mobile AR measurement sessions |

`STATUS.md` records what has actually been completed.

## What carries over
| Old | New |
|---|---|
| `calculateRainwaterPotential` | `backend/app/services/calculations.py`, with real inputs |
| Welcome to report step order | Assessment wizard |
| HTML report sections | PDF report |
| Pixel / typed measurement | Map polygon with geodesic area |
| Rainfall constants | Open-Meteo |
