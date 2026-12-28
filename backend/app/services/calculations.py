"""Rainwater harvesting formula. 1 mm of rain on 1 m² is 1 litre."""


def rainfall_volume_litres(roof_area_m2: float, rainfall_mm: float) -> float:
    if roof_area_m2 <= 0:
        raise ValueError("Roof area must be positive.")
    if rainfall_mm < 0:
        raise ValueError("Rainfall cannot be negative.")
    return roof_area_m2 * rainfall_mm


def harvestable_litres(roof_area_m2: float, rainfall_mm: float, runoff_coefficient: float) -> float:
    if not 0 < runoff_coefficient <= 1:
        raise ValueError("Runoff coefficient must be above 0 and at most 1.")
    return rainfall_volume_litres(roof_area_m2, rainfall_mm) * runoff_coefficient
