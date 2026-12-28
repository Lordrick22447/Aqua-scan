from io import BytesIO

import pytest
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app import models
from app.schemas import SolarCreate
from app.services.rainfall import SunlightSummary
from app.services.solar import analyse, capacity_kwp, matched_size_kwp, monthly_output_kwh
from tests.test_api import BODY, client, engine  # noqa: F401  (fixtures)

ROOF = {k: v for k, v in BODY.items() if k != "runoff_coefficient"}
URL = "/api/solar-assessments"
SETUP = {"usable_roof_pct": 50, "panel_efficiency_pct": 20, "performance_ratio": 0.75}
MONEY = {"monthly_use_kwh": 300, "tariff_per_kwh": 6, "cost_per_kwp": 50_000}
SUN = SunlightSummary(2024, 2024, [2024], [], 0, [150.0] * 12, 1800.0)


def test_capacity_and_output_by_hand():
    assert capacity_kwp(50, 0.2) == pytest.approx(10)
    assert sum(monthly_output_kwh(10, SUN.monthly_kwh_m2, 0.75)) == pytest.approx(13_500)
    for bad in [(0, 0.2), (10, 0), (10, 1.5)]:
        with pytest.raises(ValueError):
            capacity_kwp(*bad)


def test_size_covers_use_but_never_exceeds_roof():
    assert matched_size_kwp(3600, 1350, 10) == 3.0
    assert matched_size_kwp(100_000, 1350, 10) == 10


def test_analysis_with_money():
    r = analyse(SolarCreate(**ROOF, **SETUP, **MONEY), 100, SUN)
    assert r["max_capacity_kwp"] == pytest.approx(10)
    # 3 kWp gives 337.5 kWh a month, but only the 300 kWh used counts.
    assert r["suggested"]["used_kwh"] == pytest.approx(3600)
    assert r["annual_savings"] == pytest.approx(21_600)
    assert r["payback_years"] == pytest.approx(150_000 / 21_600)


def test_small_roof_covers_only_part_of_use():
    r = analyse(SolarCreate(**ROOF, **SETUP, monthly_use_kwh=300), 10, SUN)
    assert r["suggested"]["capacity_kwp"] == pytest.approx(1)
    assert r["suggested"]["use_covered_pct"] == pytest.approx(37.5)


def test_missing_inputs_are_named_and_asbestos_warned():
    r = analyse(SolarCreate(**ROOF | {"roof_material": "asbestos_cement"}, **SETUP), 100, SUN)
    assert r["suggested"] is r["annual_savings"] is r["payback_years"] is None
    assert len(r["missing_inputs"]) == 3
    assert any("Asbestos" in line for line in r["assumptions"])


def test_api_saves_and_reports_solar_alone(client, engine):  # noqa: F811
    response = client.post(URL, json=ROOF | SETUP | MONEY)
    assert response.status_code == 201, response.text
    saved = response.json()
    assert client.get(f"{URL}/{saved['id']}").json() == saved
    assert saved["sunlight"]["annual_kwh_m2"] == pytest.approx(18 / 3.6 * 365.25, rel=0.002)
    assert sum(saved["max_monthly_kwh"]) == pytest.approx(saved["max_annual_kwh"])
    pages = PdfReader(BytesIO(client.get(f"{URL}/{saved['id']}/report.pdf").content)).pages
    text = "".join(p.extract_text() for p in pages)
    assert saved["id"] in text and "Simple payback" in text and "ainwater" not in text
    # The two kinds are stored apart: a solar id is not a rainwater assessment.
    assert client.get(f"/api/assessments/{saved['id']}").status_code == 404
    with Session(engine) as s:
        assert s.query(models.Assessment).count() == 0


def test_rainwater_report_has_no_solar(client):  # noqa: F811
    a = client.post("/api/assessments", json=BODY).json()
    pages = PdfReader(BytesIO(client.get(f"/api/assessments/{a['id']}/report.pdf").content)).pages
    assert "solar" not in "".join(p.extract_text() for p in pages).lower()


@pytest.mark.parametrize("change", [
    {"usable_roof_pct": 0}, {"usable_roof_pct": 101}, {"panel_efficiency_pct": 90}, {"performance_ratio": 1.2},
    {"monthly_use_kwh": -1}, {"extra": 1}, {"roof_material": "cheese"}, {"latitude": 10.5},
])
def test_api_rejects_bad_input(client, change):  # noqa: F811
    assert client.post(URL, json=ROOF | SETUP | change).status_code == 422


def test_api_unknown_assessment(client):  # noqa: F811
    assert client.get(f"{URL}/00000000-0000-0000-0000-000000000000").status_code == 404
    assert client.get(URL).status_code == 405


def test_sunlight_endpoint(client):  # noqa: F811
    sun = client.get("/api/sunlight", params={"latitude": 9.93, "longitude": 76.26}).json()
    assert sum(sun["monthly_kwh_m2"]) == pytest.approx(sun["annual_kwh_m2"])
    assert client.get("/api/sunlight", params={"latitude": 95, "longitude": 0}).status_code == 422
