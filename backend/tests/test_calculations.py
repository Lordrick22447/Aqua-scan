import math

import pytest

from app.services.calculations import harvestable_litres, rainfall_volume_litres
from app.services.geometry import InvalidPolygonError, roof_area_m2
from app.services.savings import annual_savings
from app.services.tank import recommend, simulate_supply

LAT, LNG = 9.93, 76.26


def rectangle(width_m, height_m):
    # Independent of the code under test: WGS84 metres per degree series.
    phi = math.radians(LAT)
    per_lat = 111132.92 - 559.82 * math.cos(2 * phi) + 1.175 * math.cos(4 * phi)
    per_lng = 111412.84 * math.cos(phi) - 93.5 * math.cos(3 * phi)
    dy, dx = height_m / per_lat, width_m / per_lng
    return [(LAT, LNG), (LAT, LNG + dx), (LAT + dy, LNG + dx), (LAT + dy, LNG)]


def test_area_matches_known_rectangle_in_either_direction():
    points = rectangle(10, 15)
    assert roof_area_m2(points) == pytest.approx(150, rel=1e-3)
    assert roof_area_m2(points[::-1]) == pytest.approx(150, rel=1e-3)
    assert roof_area_m2(points + points[:1]) == pytest.approx(150, rel=1e-3)


def test_area_of_concave_roof():
    a, b, c, d = rectangle(10, 10)
    middle = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
    assert roof_area_m2([a, b, middle, c, d]) == pytest.approx(75, rel=1e-3)


@pytest.mark.parametrize("points", [
    rectangle(10, 10)[:2],
    [(LAT, LNG)] * 4,
    [rectangle(10, 10)[i] for i in (0, 2, 1, 3)],
    rectangle(0.5, 0.5),
    rectangle(1000, 1000),
])
def test_bad_outlines_rejected(points):
    with pytest.raises(InvalidPolygonError):
        roof_area_m2(points)


def test_harvest_formula():
    assert rainfall_volume_litres(100, 3000) == 300_000
    assert harvestable_litres(100, 3000, 0.8) == pytest.approx(240_000)
    assert harvestable_litres(100, 0, 0.8) == 0


@pytest.mark.parametrize("args", [(0, 100, 0.8), (-1, 100, 0.8), (100, -1, 0.8), (100, 100, 0), (100, 100, 1.1)])
def test_harvest_rejects_bad_values(args):
    with pytest.raises(ValueError):
        harvestable_litres(*args)


def test_storage_simulation_by_hand():
    # Day 1 stores 100 (150 spills to capacity); days 2 and 3 use 60 then 40.
    assert simulate_supply([150, 0, 0], 60, 100) == 100
    assert simulate_supply([0, 0], 60, 100) == 0


def test_supply_never_exceeds_demand_or_inflow():
    inflow = [500, 0, 20, 0, 900, 0, 0] * 20
    assert simulate_supply(inflow, 50, 1000) <= min(sum(inflow), 50 * len(inflow))


def test_tank_recommendation_respects_space_and_target():
    rain = ([20.0] * 120 + [0.0] * 245) * 2
    result = recommend(rain, 2, 100, 0.8, 200, floor_area_m2=4, max_height_m=2)
    pick = result.recommended
    assert pick.capacity_litres <= result.max_fitting_litres == pytest.approx(8000 * math.pi / 4)
    best = result.options[-1].annual_supply_litres
    assert pick.annual_supply_litres >= 0.9 * best
    assert all(o.annual_supply_litres < 0.9 * best for o in result.options if o.capacity_litres < pick.capacity_litres)
    supplies = [o.annual_supply_litres for o in result.options]
    assert supplies == sorted(supplies)


def test_tank_without_space_or_rain():
    assert recommend([5.0] * 365, 1, 100, 0.8, 200, 0.2, 1).recommended is None
    assert recommend([0.0] * 365, 1, 100, 0.8, 200, 4, 2).recommended is None


def test_savings():
    assert annual_savings(50_000, 100, 20) == 1000
    assert annual_savings(50_000, 25, 20) == 250
    assert annual_savings(50_000, 0, 20) == 0
    with pytest.raises(ValueError):
        annual_savings(1, 101, 20)
