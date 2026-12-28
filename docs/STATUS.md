# Status

Last updated 2026-12-28.

## Working (tested)
- Location by address search, map click or coordinates; roof outline with add, drag, remove and reset; geodesic area
- Open-Meteo rainfall, monthly and annual
- Harvest, tank and savings calculations, with missing inputs named rather than guessed
- Results page, per-browser history, PDF report
- Solar step in the assessment (can be skipped) and a solar page for the same roof: panel capacity, output, suggested size, savings and payback, also in the PDF
- Layout at phone, tablet and desktop widths

## Built but not tested
- PostgreSQL: development and tests use SQLite

## Not built
- Accounts: login, registration, user settings, account-based history (needs a Supabase project)
- PostGIS column and schema migrations
- Rate limiting and deployment configuration
- 3D view, AR sessions, vendors

## Known issues
- Solar output has not been compared with an independent tool (PVGIS was offline on 2026-12-28).
- Solar does not detect shade, roof slope or roof direction.
- Address search often finds the street or area rather than the exact house; click the map to mark the roof.
- Imagery is slightly blurred at the closest zoom, which limits how precisely corners can be placed.
- Esri imagery and OpenStreetMap search are used under light, private use. Check their terms before going public.
- The PDF cannot draw Malayalam or other non-Latin text; it says so in place of the text.
- Open-Meteo's free service is for non-commercial use. A commercial launch needs a paid plan.
