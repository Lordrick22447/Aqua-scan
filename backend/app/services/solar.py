"""Rooftop solar estimate from roof area and historical sunlight."""

import math
from dataclasses import asdict

from ..schemas import SolarCreate, Sunlight
from .assessment import MATERIALS_BY_ID
from .rainfall import SOURCE, SunlightSummary

SIZE_STEP_KWP = 0.5


def sunlight_out(sun: SunlightSummary) -> Sunlight:
    return Sunlight(source=SOURCE, **asdict(sun))


def capacity_kwp(usable_area_m2: float, panel_efficiency: float) -> float:
    """Panels are rated at 1 kW of sunlight per m², so 1 m² gives `efficiency` kWp."""
    if usable_area_m2 <= 0 or not 0 < panel_efficiency <= 1:
        raise ValueError("Area must be positive and efficiency between 0 and 1.")
    return usable_area_m2 * panel_efficiency


def monthly_output_kwh(kwp: float, monthly_kwh_m2: list[float], performance_ratio: float) -> list[float]:
    if not 0 < performance_ratio <= 1:
        raise ValueError("Performance ratio must be above 0 and at most 1.")
    return [kwp * sun * performance_ratio for sun in monthly_kwh_m2]


def matched_size_kwp(annual_use_kwh: float, annual_kwh_per_kwp: float, max_kwp: float) -> float:
    """Smallest half-kWp step covering a year's use, limited to what the roof holds."""
    needed = math.ceil(annual_use_kwh / annual_kwh_per_kwp / SIZE_STEP_KWP) * SIZE_STEP_KWP
    return min(needed, max_kwp)


def analyse(data: SolarCreate, roof_area_m2: float, sun: SunlightSummary) -> dict:
    ratio = data.performance_ratio
    usable = roof_area_m2 * data.usable_roof_pct / 100
    max_kwp = capacity_kwp(usable, data.panel_efficiency_pct / 100)
    max_monthly = monthly_output_kwh(max_kwp, sun.monthly_kwh_m2, ratio)

    suggested = savings = cost = payback = None
    if data.monthly_use_kwh is not None and sun.annual_kwh_m2 > 0:
        use = data.monthly_use_kwh
        size = matched_size_kwp(use * 12, sun.annual_kwh_m2 * ratio, max_kwp)
        output = monthly_output_kwh(size, sun.monthly_kwh_m2, ratio)
        # Output beyond a month's own use is not counted as a saving.
        used = sum(min(month, use) for month in output)
        suggested = {
            "capacity_kwp": size, "panel_area_m2": size / (data.panel_efficiency_pct / 100),
            "annual_kwh": sum(output), "monthly_kwh": output, "used_kwh": used,
            "use_covered_pct": 100 * used / (use * 12),
        }
        if data.tariff_per_kwh is not None:
            savings = used * data.tariff_per_kwh
        if data.cost_per_kwp is not None:
            cost = size * data.cost_per_kwp
        if savings and cost is not None:
            payback = cost / savings

    names = {
        "monthly_use_kwh": "monthly electricity use", "tariff_per_kwh": "electricity tariff",
        "cost_per_kwp": "installed cost per kWp",
    }
    missing = [label for name, label in names.items() if getattr(data, name) is None]

    assumptions = [
        "Sunlight is historical and averaged; it is not a forecast.",
        "Shade from trees, buildings or water tanks is not detected. Allow for it in the usable roof share.",
        f"Usable roof ({data.usable_roof_pct:g}%), panel efficiency ({data.panel_efficiency_pct:g}%) and performance "
        f"ratio ({ratio:g}) are typical or user-entered values, not measurements.",
        "Sunlight on a horizontal surface is used. Roof slope and direction are not known and change the output.",
        "Roof strength, wiring and grid approval are not checked. An installer must inspect the site.",
        "Roof area is the horizontal outline drawn on satellite imagery. Its accuracy depends on the corners marked.",
    ]
    if data.roof_material == "asbestos_cement":
        assumptions.append("Asbestos cement sheets are brittle, and drilling them releases harmful fibres. "
                           "Get specialist advice before mounting anything on this roof.")
    if savings is not None:
        assumptions.append("Savings assume each month's solar output offsets that month's use at a flat tariff, which "
                           "needs a net-metering style arrangement. Surplus output, tariff slabs and fixed charges are not counted.")
    if payback is not None:
        assumptions.append("Payback is cost divided by yearly savings. It leaves out subsidies, loans, maintenance, "
                           "panel ageing and tariff changes.")
    if sun.missing_days:
        assumptions.append(f"{sun.missing_days} day(s) without data were counted as zero sunlight.")
    if sun.years_excluded:
        assumptions.append("Years left out because of missing data: " + ", ".join(map(str, sun.years_excluded)) + ".")

    return {
        "inputs": data.model_dump(mode="json"),
        "roof_material_label": MATERIALS_BY_ID[data.roof_material].label,
        "roof_area_m2": roof_area_m2, "usable_area_m2": usable,
        "sunlight": sunlight_out(sun).model_dump(mode="json"),
        "max_capacity_kwp": max_kwp, "max_annual_kwh": sum(max_monthly), "max_monthly_kwh": max_monthly,
        "suggested": suggested, "annual_savings": savings, "estimated_cost": cost, "payback_years": payback,
        "missing_inputs": missing,
        "methodology": [
            "Panel capacity (kWp) = roof area × usable share × panel efficiency.",
            "Yearly output (kWh) = capacity (kWp) × sunlight (kWh/m²) × performance ratio.",
            "Suggested size: the smallest 0.5 kWp step covering a year of your use, limited by the usable roof.",
        ],
        "assumptions": assumptions,
    }
