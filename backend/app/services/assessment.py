"""Combines the calculation modules into one assessment."""

import json
from dataclasses import asdict
from pathlib import Path

from ..schemas import AssessmentCreate, Rainfall, RoofInput, RoofMaterial
from . import calculations, rainfall, savings, tank
from .geometry import roof_area_m2

ROOF_MATERIALS = [
    RoofMaterial(**m)
    for m in json.loads((Path(__file__).parent.parent / "data/roof_materials.json").read_text(encoding="utf-8"))
] + [RoofMaterial(id="other", label="Other (enter your own coefficient)", runoff_coefficient=None)]
MATERIALS_BY_ID = {m.id: m for m in ROOF_MATERIALS}


class UnknownMaterialError(ValueError):
    pass


def rainfall_out(summary: rainfall.RainfallSummary) -> Rainfall:
    data = asdict(summary)
    data.pop("daily_mm")
    return Rainfall(source=rainfall.SOURCE, **data)


def _missing(data: AssessmentCreate, fields: dict[str, str]) -> list[str]:
    return [label for name, label in fields.items() if getattr(data, name) is None]


def measure(data: RoofInput) -> float:
    if data.roof_material not in MATERIALS_BY_ID:
        raise UnknownMaterialError("Unknown roof material.")
    return roof_area_m2([(p.lat, p.lng) for p in data.polygon])


def build(data: AssessmentCreate, area: float, rain: rainfall.RainfallSummary) -> dict:
    coefficient = data.runoff_coefficient
    tank_missing = _missing(data, {
        "household_size": "household size", "daily_demand_litres": "daily water requirement",
        "intended_usage": "intended use", "tank_floor_area_m2": "floor space for a tank",
        "tank_max_height_m": "maximum tank height",
    })
    recommendation = None
    if not tank_missing:
        recommendation = tank.recommend(
            rain.daily_mm, len(rain.years_used), area, coefficient,
            data.daily_demand_litres, data.tank_floor_area_m2, data.tank_max_height_m)

    savings_missing = _missing(data, {
        "tariff_per_kl": "water tariff", "purchased_share_pct": "share of water you currently buy"})
    if recommendation is None or recommendation.recommended is None:
        savings_missing.append("a tank recommendation")
    saved = None
    if not savings_missing:
        saved = savings.annual_savings(
            recommendation.recommended.annual_supply_litres, data.purchased_share_pct, data.tariff_per_kl)

    assumptions = [
        "Rainfall is historical and averaged; it is not a forecast. Individual years vary widely.",
        "Rainfall comes from a gridded weather dataset covering several kilometres, not a gauge at the property. "
        "Local rainfall can differ, especially in hilly areas.",
        "Roof area is the horizontal outline drawn on satellite imagery. Its accuracy depends on the corners marked.",
        f"The runoff coefficient ({coefficient:g}) is a typical or user-entered value, not a measurement. It should "
        "be confirmed for the actual roof. First-flush diversion and filter losses are not deducted separately.",
        "Harvestable water assumes the whole outlined roof drains to the tank.",
        "Water quality is not assessed. Collected water needs suitable treatment and testing before drinking.",
    ]
    if rain.missing_days:
        assumptions.append(f"{rain.missing_days} day(s) without data were counted as zero rainfall.")
    if rain.years_excluded:
        assumptions.append("Years left out because of missing data: " + ", ".join(map(str, rain.years_excluded)) + ".")
    if recommendation:
        assumptions.append(
            "Tank simulation: constant daily demand, tank empty at the start, each day's use drawn from the previous "
            "day's storage. Tank space assumes one upright cylindrical tank on a square floor.")
    if saved is not None:
        assumptions.append(
            f"Savings count only the {data.purchased_share_pct:g}% of this water you said you currently buy, at a flat "
            "tariff. Tariff slabs, fixed charges and the cost of the system are not included.")

    return {
        "inputs": data.model_dump(mode="json"),
        "roof_material_label": MATERIALS_BY_ID[data.roof_material].label,
        "measurement_method": "map_polygon",
        "roof_area_m2": area,
        "rainfall": rainfall_out(rain).model_dump(mode="json"),
        "theoretical_litres": calculations.rainfall_volume_litres(area, rain.annual_mm),
        "harvestable_litres": calculations.harvestable_litres(area, rain.annual_mm, coefficient),
        "monthly_harvest_litres": [calculations.harvestable_litres(area, mm, coefficient) for mm in rain.monthly_mm],
        "tank": asdict(recommendation) if recommendation else None,
        "tank_missing_inputs": tank_missing,
        "annual_savings": saved,
        "savings_missing_inputs": savings_missing,
        "methodology": [
            "Roof area: geodesic area of the marked coordinates on the WGS84 ellipsoid.",
            "Rainfall: daily precipitation summed by month and year, then averaged over the years used.",
            "Harvestable water (L) = roof area (m²) × annual rainfall (mm) × runoff coefficient.",
            "Tank: daily storage simulation over the same rainfall record (yield-after-spillage rule).",
            "Savings = simulated tank supply (kL) × share currently purchased × your tariff.",
        ],
        "assumptions": assumptions,
    }
