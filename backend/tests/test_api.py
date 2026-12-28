import uuid
from datetime import date, datetime, timedelta
from io import BytesIO

import httpx
import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import models
from app.db import Base, get_session
from app.main import app, get_rainfall_client
from app.services.rainfall import OpenMeteoClient
from app.services.report import indian

BODY = {
    "property_name": "Test <b>house</b> & co", "address": "Fort Kochi, Kerala",
    "latitude": 9.93, "longitude": 76.26,
    "polygon": [{"lat": 9.93, "lng": 76.26}, {"lat": 9.93, "lng": 76.2601},
                {"lat": 9.9301, "lng": 76.2601}, {"lat": 9.9301, "lng": 76.26}],
    "roof_material": "concrete", "runoff_coefficient": 0.7,
}
TANK = {"household_size": 4, "daily_demand_litres": 180, "intended_usage": "toilet_flushing",
        "tank_floor_area_m2": 4, "tank_max_height_m": 2}
SAVINGS = {"tariff_per_kl": 20, "purchased_share_pct": 50}


def fake_weather(request):
    start = date.fromisoformat(request.url.params["start_date"])
    end = date.fromisoformat(request.url.params["end_date"])
    days = [start + timedelta(days=n) for n in range((end - start).days + 1)]
    return httpx.Response(200, json={"daily": {
        "time": [d.isoformat() for d in days],
        "precipitation_sum": [15.0 if 6 <= d.month <= 9 else 1.0 for d in days],
        "shortwave_radiation_sum": [18.0] * len(days)}})


@pytest.fixture
def engine():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    return engine


@pytest.fixture
def client(engine):
    def session():
        with Session(engine) as s:
            yield s
    app.dependency_overrides[get_session] = session
    app.dependency_overrides[get_rainfall_client] = lambda: OpenMeteoClient(
        "https://weather.test", transport=httpx.MockTransport(fake_weather))
    yield TestClient(app)  # no "with": startup would create the real database
    app.dependency_overrides.clear()


def test_full_assessment_is_consistent_and_stored(client, engine):
    response = client.post("/api/assessments", json=BODY | TANK | SAVINGS)
    assert response.status_code == 201, response.text
    a = response.json()
    assert a["harvestable_litres"] == pytest.approx(a["roof_area_m2"] * a["rainfall"]["annual_mm"] * 0.7)
    assert sum(a["monthly_harvest_litres"]) == pytest.approx(a["harvestable_litres"])
    assert datetime.fromisoformat(a["created_at"]).tzinfo is not None
    supply = a["tank"]["recommended"]["annual_supply_litres"]
    assert supply <= min(a["harvestable_litres"], 180 * 366)
    assert a["annual_savings"] == pytest.approx(supply / 1000 * 0.5 * 20)
    assert client.get(f"/api/assessments/{a['id']}").json() == a
    with Session(engine) as s:
        assert s.query(models.RoofMeasurement).one().polygon_coordinates[0] == [9.93, 76.26]


def test_missing_inputs_are_reported_not_invented(client):
    a = client.post("/api/assessments", json=BODY).json()
    assert a["tank"] is None and a["annual_savings"] is None
    assert "household size" in a["tank_missing_inputs"] and "water tariff" in a["savings_missing_inputs"]


@pytest.mark.parametrize("extra", [{}, TANK | SAVINGS])
def test_pdf_contains_the_assessment(client, extra):
    a = client.post("/api/assessments", json=BODY | extra).json()
    response = client.get(f"/api/assessments/{a['id']}/report.pdf")
    assert response.headers["content-type"] == "application/pdf"
    text = "\n".join(p.extract_text() for p in PdfReader(BytesIO(response.content)).pages)
    assert a["id"] in text and "Test <b>house</b> & co" in text
    assert f"{indian(a['harvestable_litres'])} litres" in text


def test_pdf_with_unsupported_script(client):
    a = client.post("/api/assessments", json=BODY | {"address": "കൊച്ചി"}).json()
    assert client.get(f"/api/assessments/{a['id']}/report.pdf").status_code == 200


@pytest.mark.parametrize("change", [
    {"latitude": 91}, {"runoff_coefficient": 0}, {"runoff_coefficient": 1.2}, {"roof_material": "cheese"},
    {"polygon": BODY["polygon"][:2]}, {"polygon": [BODY["polygon"][i] for i in (0, 2, 1, 3)]},
    {"latitude": 10.5}, {"daily_demand_litres": -5}, {"surprise": 1}, {"address": "  "},
])
def test_invalid_input_rejected(client, change):
    assert client.post("/api/assessments", json=BODY | change).status_code == 422


def test_rainfall_and_area_endpoints(client):
    rain = client.get("/api/rainfall", params={"latitude": 9.93, "longitude": 76.26}).json()
    assert sum(rain["monthly_mm"]) == pytest.approx(rain["annual_mm"])
    assert client.get("/api/rainfall", params={"latitude": 200, "longitude": 0}).status_code == 422
    area = client.post("/api/roof-area", json={"polygon": BODY["polygon"]}).json()["area_m2"]
    assert 115 < area < 125


def test_weather_outage_returns_502(client):
    app.dependency_overrides[get_rainfall_client] = lambda: OpenMeteoClient(
        "https://weather.test", transport=httpx.MockTransport(lambda _: httpx.Response(503)))
    assert client.post("/api/assessments", json=BODY).status_code == 502


def test_unknown_assessment_and_no_listing(client):
    assert client.get(f"/api/assessments/{uuid.uuid4()}").status_code == 404
    assert client.get("/api/assessments").status_code == 405


def test_indian_digit_grouping():
    assert [indian(n) for n in (0, 999, 1000, 99_999, 335_536, 12_345_678)] == [
        "0", "999", "1,000", "99,999", "3,35,536", "1,23,45,678"]
