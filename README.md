# AQUA-SCAN

Two separate assessments for a roof outlined on satellite imagery, each with its own PDF report:

- **Rainwater**: harvestable water, an indicative tank size and potential savings
- **Solar**: possible electricity output, a suggested system size, savings and payback

See [docs/STATUS.md](docs/STATUS.md) for what works and what does not yet.

## Run it (Windows PowerShell)

Backend, first time:

    cd backend
    python -m venv .venv
    .venv\Scripts\python -m pip install -r requirements-dev.txt

Backend, every time (from `backend`):

    .venv\Scripts\python -m uvicorn app.main:app --port 8000

Frontend (in a second terminal):

    cd frontend
    npm install
    npm run dev

Open http://localhost:3000.

## Map services
No API key or payment is needed. Imagery comes from Esri World Imagery, and address search from OpenStreetMap's public
Nominatim service. Both are fine for a small private demo. Before a public launch, check their usage terms or switch to a
paid provider: the map is in `frontend/src/components/property-map.tsx` and the search in `frontend/src/lib/geocode.ts`.

## Checks

    cd backend;  .venv\Scripts\python -m pytest
    cd frontend; npm run lint; npm run build
