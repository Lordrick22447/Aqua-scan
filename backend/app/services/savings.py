"""Potential savings, limited to water that actually replaces a purchase."""


def annual_savings(annual_supply_litres: float, purchased_share_pct: float, tariff_per_kl: float) -> float:
    """`annual_supply_litres` is simulated tank delivery, so it never exceeds demand."""
    if annual_supply_litres < 0 or tariff_per_kl < 0:
        raise ValueError("Supply and tariff cannot be negative.")
    if not 0 <= purchased_share_pct <= 100:
        raise ValueError("Purchased share must be between 0 and 100.")
    return annual_supply_litres / 1000 * purchased_share_pct / 100 * tariff_per_kl
