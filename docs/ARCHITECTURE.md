# Architecture

    Browser -> Next.js (frontend/) -> /api rewrite -> FastAPI (backend/) -> database
                    |                                      |
      Esri imagery, OpenStreetMap search              Open-Meteo

## Decisions
- **Leaflet with Esri imagery and OpenStreetMap search** replaced Google Maps, so the private demo needs no key or billing.
  Imagery is loaded up to zoom 18 and enlarged beyond that, because parts of Kerala have nothing closer.
- **Every number is calculated in the backend** and stored with the assessment. The page and the PDF read the same record.
- **Roof area** is geodesic (WGS84) from the corner coordinates. It is the horizontal footprint, which is the right
  catchment for vertical rain at any roof pitch.
- **Rainfall** uses the last 10 complete calendar years. Monthly and annual averages use the same years, so they add up.
  Years with more than 18 missing days are left out and reported. Coordinates are rounded to 3 decimals before being sent.
- **Tank size** comes from a daily storage simulation: the smallest standard size supplying at least 90% of what the
  largest fitting tank would. The 90% threshold and the size list are design choices in `services/tank.py`.
- **Runoff coefficients** are in `backend/app/data/roof_materials.json`. They are typical textbook values entered from
  general knowledge. **Check them against a cited standard (such as IS 15797) before public use.** The same applies to the
  45 and 135 litres per person per day suggestions in the wizard.
- **Solar** (`services/solar.py`) is a separate assessment with its own table, endpoints (`/api/solar-assessments`)
  and PDF. It shares only the map steps, roof measurement and weather client with rainwater, and uses Open-Meteo's
  `shortwave_radiation_sum`.
  Output = usable area x panel efficiency x horizontal sunlight x performance ratio. The starting values (60% usable, 20%
  efficiency, 0.75 ratio) are typical figures from general knowledge that the user can change. Prices always come from the
  user. Development databases may still hold an unused `solar_analyses` table from before the split.
- **No list endpoint.** Without accounts, an assessment's random id is what grants access to it.
- **PDFs are generated on request**, so there is no Reports table or stored file to go out of date.
- **Polygons are JSON**, which works on SQLite and PostgreSQL. A PostGIS geometry column belongs to phase 6.

## Planned: mobile AR measurement (not built)
| Endpoint | Purpose |
|---|---|
| `POST /api/measurement-sessions` | Create a session with a single-use token that expires; the website shows it as a QR code |
| `GET /api/measurement-sessions/{id}` | Website polls the status: pending, completed or expired |
| `PUT /api/measurement-sessions/{id}/result` | Mobile app submits its measurement using the token |

Only a hash of the token would be stored. `roof_measurements.measurement_method` already separates `map_polygon` from
later methods.
