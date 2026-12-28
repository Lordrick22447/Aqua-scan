# AQUA-SCAN

Estimates how much rainwater a roof can collect: pick a property, outline the roof on satellite imagery, and get
harvestable water, an indicative tank size, potential savings and a PDF report.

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

## Google Maps key
Copy `frontend/.env.example` to `frontend/.env.local` and add a key with the Maps JavaScript API and Geocoding API
enabled. Restrict it by HTTP referrer. Without a key, development shows a watermarked map without address search, and a
production build shows no map.

## Checks

    cd backend;  .venv\Scripts\python -m pytest
    cd frontend; npm run lint; npm run build
