"""Indicative tank sizing from a daily storage simulation."""

import math
from dataclasses import dataclass

STANDARD_SIZES_LITRES = [500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 25000, 30000, 50000]
# Pick the smallest tank delivering this share of what the largest fitting tank would.
TARGET_SHARE = 0.9
# A cylindrical tank fills pi/4 of the square floor it stands on.
CYLINDER_FILL = math.pi / 4


@dataclass(frozen=True)
class TankOption:
    capacity_litres: int
    annual_supply_litres: float
    demand_met_pct: float


@dataclass(frozen=True)
class TankRecommendation:
    recommended: TankOption | None
    options: list[TankOption]
    max_fitting_litres: float
    explanation: str


def simulate_supply(daily_inflow: list[float], daily_demand: float, capacity: float) -> float:
    """Total litres delivered, using the yield-after-spillage rule.

    Each day's demand is met from water stored the day before; rain is then
    added and anything above capacity overflows. The tank starts empty.
    """
    stored = delivered = 0.0
    for inflow in daily_inflow:
        used = min(daily_demand, stored)
        delivered += used
        stored = min(stored + inflow, capacity) - used
        stored = max(stored, 0.0)
    return delivered


def recommend(
    daily_rain_mm: list[float], years: int, roof_area_m2: float, runoff_coefficient: float,
    daily_demand_litres: float, floor_area_m2: float, max_height_m: float,
) -> TankRecommendation:
    max_fit = floor_area_m2 * max_height_m * 1000 * CYLINDER_FILL
    fitting = [size for size in STANDARD_SIZES_LITRES if size <= max_fit]
    if not fitting:
        return TankRecommendation(None, [], max_fit, (
            f"The space entered holds roughly {max_fit:,.0f} L, less than the smallest standard "
            f"size considered ({STANDARD_SIZES_LITRES[0]} L)."))
    inflow = [mm * roof_area_m2 * runoff_coefficient for mm in daily_rain_mm]
    total_demand = daily_demand_litres * len(daily_rain_mm)
    options = []
    for size in fitting:
        delivered = simulate_supply(inflow, daily_demand_litres, size)
        options.append(TankOption(size, delivered / years, 100 * delivered / total_demand))
    best = options[-1].annual_supply_litres
    if best <= 0:
        return TankRecommendation(None, options, max_fit, "Recorded rainfall is too low to supply this demand.")
    chosen = next(o for o in options if o.annual_supply_litres >= TARGET_SHARE * best)
    return TankRecommendation(chosen, options, max_fit, (
        f"Using {years} year(s) of daily rainfall and your demand of {daily_demand_litres:,.0f} L/day, a "
        f"{chosen.capacity_litres:,} L tank would have met about {chosen.demand_met_pct:.0f}% of demand. It is the "
        f"smallest standard size that supplies at least {TARGET_SHARE:.0%} of what the largest size fitting your "
        f"space ({options[-1].capacity_litres:,} L) would. This is an indicative estimate, not an optimised design."))
