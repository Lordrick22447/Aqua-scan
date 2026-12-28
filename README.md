# AQUA-SCAN

**Find out how much rainwater your roof could collect, and how much solar electricity it could make.**

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)

![AQUA-SCAN home page with separate rainwater and solar assessments](docs/images/home.png)

## Contents

- [About](#about)
- [Features](#features)
- [Screenshots](#screenshots)
- [Technology](#technology)
- [Install and run](#install-and-run)
- [How to use it](#how-to-use-it)
- [How the numbers are calculated](#how-the-numbers-are-calculated)
- [Tests](#tests)
- [Limitations](#limitations)
- [Future plans](#future-plans)
- [Contributing](#contributing)
- [Credits](#credits)
- [License](#license)

## About

A roof can collect rain and hold solar panels, but it is hard to know how much either would give you without measuring
the roof and finding local weather records.

AQUA-SCAN does both from a web page. You outline a roof on a satellite map, and it combines the measured area with ten
years of weather data for that location. It is designed first for homes in Kerala, India.

It avoids guessing. Every result is labelled as measured, external data or a calculated estimate. When something needed
for a result is missing, the page names it instead of filling in a made-up number.

## Features

**Rainwater assessment**
- Harvestable water per year and per month
- Indicative tank size, from a daily simulation of ten years of rain
- Potential savings at your own water tariff

**Solar assessment**
- Yearly and monthly electricity the roof could produce
- Suggested system size for your electricity use
- Savings, cost and simple payback, using your own prices

**Both**
- Search for an address, click the map or enter coordinates
- Outline the roof by its corners, with drag, add and remove
- PDF report
- History of the assessments made in your browser
- Works on phones, tablets and desktops
- No API key, account or payment needed

## Screenshots

These use a sample house with example prices.

| Rainwater results | Solar results |
|---|---|
| ![Rainwater results: harvestable water, tank size, savings and monthly charts](docs/images/rainwater-results.png) | ![Solar results: yearly output, system size, savings, payback and monthly chart](docs/images/solar-results.png) |

## Technology

| Part | Used | Why |
|---|---|---|
| Website | Next.js, React, TypeScript, Tailwind CSS | Typed, component-based pages that work on any device |
| Map | Leaflet, Esri World Imagery, OpenStreetMap search | Satellite view and address search without a key or billing |
| Charts | Recharts | Monthly charts |
| Backend | Python, FastAPI | Input checking, and one place for every calculation |
| Geometry | pyproj, Shapely | True ground area from map coordinates |
| Weather | Open-Meteo | Free historical rainfall and sunlight |
| Database | SQLAlchemy with SQLite | No setup for local use; PostgreSQL can be configured but is untested |
| PDF | ReportLab | Reports built from the same saved results as the page |

    aqua-scan/
    ├── backend/      FastAPI app, calculations, PDF reports and tests
    ├── frontend/     Next.js website
    └── docs/         Architecture, status and project history

The design decisions are explained in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Install and run

You need [Git](https://git-scm.com/), [Python 3.11](https://www.python.org/) and
[Node.js 20.9 or newer](https://nodejs.org/). The commands are for Windows PowerShell. On macOS or Linux, use
`.venv/bin/python` in place of `.venv\Scripts\python`.

**1. Get the code**

```powershell
git clone https://github.com/Lordrick22447/Aqua-scan.git
cd Aqua-scan
```

**2. Start the backend**

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

**3. Start the website** in a second terminal, from the `Aqua-scan` folder

```powershell
cd frontend
npm install
npm run dev
```

**4. Open** http://localhost:3000

Next time, only the last command of steps 2 and 3 is needed. An internet connection is required for the map, address
search and weather data.

### Settings (optional)

The defaults work without any setup. To change them, copy `backend/.env.example` to `backend/.env`, or
`frontend/.env.example` to `frontend/.env.local`.

| Setting | File | Purpose | Default |
|---|---|---|---|
| `DATABASE_URL` | backend | Database to use | SQLite file in `backend/` |
| `CORS_ORIGINS` | backend | Websites allowed to call the backend directly | `["http://localhost:3000"]` |
| `RAINFALL_YEARS` | backend | Years of rainfall and sunlight data to use | `10` |
| `BACKEND_URL` | frontend | Address of the backend | `http://127.0.0.1:8000` |

## How to use it

1. Choose **Rainwater** or **Solar**.
2. **Location:** search for the address, then click the map on the exact building.
3. **Roof:** click each corner in order. Drag a corner to adjust it.
4. **Rainfall** or **Sunlight:** check the weather data for the location.
5. **Details:** choose the roof material and fill in what you know. Optional fields unlock more results:
   - *Rainwater:* people, water use and tank space give a tank size. Your tariff and the share of water you buy give savings.
   - *Solar:* monthly units give a system size. Your tariff and an installer's price give savings and payback.
6. Click **Calculate results**, then **Download PDF report**.

There is no login. Anyone with the link to an assessment on your server can open it.

## How the numbers are calculated

| Result | Formula |
|---|---|
| Harvestable water (L) | roof area (m²) × yearly rainfall (mm) × runoff coefficient |
| Panel capacity (kWp) | roof area × usable share × panel efficiency |
| Solar output (kWh) | capacity × sunlight (kWh/m²) × performance ratio |
| Simple payback (years) | system cost ÷ yearly savings |

The tank size is the smallest standard size that supplies at least 90% of what the largest tank fitting your space
would.

## Tests

The backend tests cover the calculations, weather handling, API and PDF reports. They use fake weather data, so they
run offline.

```powershell
cd backend
.venv\Scripts\python -m pytest
```

Check the website code and its production build:

```powershell
cd frontend
npm run lint
npm run build
```

## Limitations

- Results are **estimates, not an engineering design**. Have a professional inspect the site before spending money.
- Shade, roof slope and roof direction are not detected.
- Solar results have not yet been compared with an independent tool.
- Runoff coefficients, water use suggestions and the solar starting values are typical figures that still need checking
  against published standards. You can change them.
- Weather data covers an area several kilometres wide, so conditions at one house can differ.
- PDF reports cannot show Malayalam or other non-Latin text.
- The map, search and weather services have usage limits. Check their terms before any public or commercial launch.

See [docs/STATUS.md](docs/STATUS.md) for the full list.

## Future plans

- User accounts, so history follows you between devices
- PostgreSQL with PostGIS for a hosted version
- Roof measurement with a phone camera (AR)
- 3D roof view

## Contributing

Suggestions and fixes are welcome. For a larger change, please
[open an issue](https://github.com/Lordrick22447/Aqua-scan/issues) first.

1. Fork the repository and create a branch.
2. Make your change, and add a test if it affects a calculation.
3. Run the [tests](#tests).
4. Open a pull request saying what changed and why.

## Credits

Created by [Lordrick22447](https://github.com/Lordrick22447).

- Weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Satellite imagery by Esri, Maxar and Earthstar Geographics
- Address search by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors

## License

Released under the [MIT License](LICENSE). You can use, change and share the code, as long as you keep the copyright
notice.
