"""Historical daily weather from the Open-Meteo archive, and its aggregation."""

import calendar
import logging
import time
from dataclasses import dataclass
from datetime import date, timedelta

import httpx

logger = logging.getLogger(__name__)

SOURCE = "Open-Meteo Historical Weather API"
FIRST_YEAR = 1940
# The archive trails real time by several days.
ARCHIVE_DELAY = timedelta(days=7)
# A year with more missing days than this is left out of the averages.
MAX_MISSING_DAYS_PER_YEAR = 18
_CACHE_SECONDS = 24 * 3600
_CACHE_MAX = 256
_cache: dict[tuple, tuple[float, "RainfallSummary"]] = {}
MJ_PER_KWH = 3.6


class RainfallError(Exception):
    """Weather data could not be obtained."""


@dataclass(frozen=True)
class RainfallSummary:
    start_year: int
    end_year: int
    years_used: list[int]
    years_excluded: list[int]
    missing_days: int
    monthly_mm: list[float]
    annual_mm: float
    annual_by_year: dict[int, float]
    daily_mm: list[float]


@dataclass(frozen=True)
class SunlightSummary:
    start_year: int
    end_year: int
    years_used: list[int]
    years_excluded: list[int]
    missing_days: int
    monthly_kwh_m2: list[float]
    annual_kwh_m2: float


def default_period(years: int, today: date | None = None) -> tuple[int, int]:
    """The latest `years` complete calendar years held by the archive."""
    end = ((today or date.today()) - ARCHIVE_DELAY).year - 1
    return max(FIRST_YEAR, end - years + 1), end


def aggregate(days: list[date], values: list[float | None]) -> RainfallSummary:
    """Average monthly and annual totals over the same set of usable years.

    Because both use the same years, the twelve monthly means add up to the
    annual mean. Missing days in a usable year count as zero and are reported.
    """
    if len(days) != len(values) or not days:
        raise RainfallError("The weather service returned no usable data.")
    by_year: dict[int, dict[date, float | None]] = {}
    for day, value in zip(days, values):
        if value is not None and value < 0:
            value = None
        by_year.setdefault(day.year, {})[day] = value

    used, excluded, missing_total = [], [], 0
    monthly_sums = [0.0] * 12
    annual_by_year: dict[int, float] = {}
    daily: list[float] = []
    for year in sorted(by_year):
        records = by_year[year]
        expected = 366 if calendar.isleap(year) else 365
        missing = expected - sum(v is not None for v in records.values())
        if missing > MAX_MISSING_DAYS_PER_YEAR:
            excluded.append(year)
            continue
        used.append(year)
        missing_total += missing
        year_total = 0.0
        for offset in range(expected):
            day = date(year, 1, 1) + timedelta(days=offset)
            mm = records.get(day) or 0.0
            daily.append(mm)
            monthly_sums[day.month - 1] += mm
            year_total += mm
        annual_by_year[year] = year_total
    if not used:
        raise RainfallError("There is not enough weather data for this location and period.")
    monthly = [total / len(used) for total in monthly_sums]
    return RainfallSummary(
        start_year=min(by_year), end_year=max(by_year), years_used=used, years_excluded=excluded,
        missing_days=missing_total, monthly_mm=monthly, annual_mm=sum(monthly),
        annual_by_year=annual_by_year, daily_mm=daily,
    )


class OpenMeteoClient:
    def __init__(self, base_url: str, timeout: float = 30, transport: httpx.BaseTransport | None = None):
        self._base_url = base_url
        self._timeout = timeout
        self._transport = transport

    def fetch(self, latitude: float, longitude: float, start_year: int, end_year: int) -> RainfallSummary:
        """Daily precipitation in mm."""
        return self._summary("precipitation_sum", latitude, longitude, start_year, end_year)

    def fetch_sunlight(self, latitude: float, longitude: float, start_year: int, end_year: int) -> SunlightSummary:
        """Solar energy reaching a horizontal surface, in kWh per m²."""
        raw = self._summary("shortwave_radiation_sum", latitude, longitude, start_year, end_year)
        monthly = [mj / MJ_PER_KWH for mj in raw.monthly_mm]
        return SunlightSummary(
            start_year=raw.start_year, end_year=raw.end_year, years_used=raw.years_used,
            years_excluded=raw.years_excluded, missing_days=raw.missing_days,
            monthly_kwh_m2=monthly, annual_kwh_m2=sum(monthly))

    def _summary(
        self, variable: str, latitude: float, longitude: float, start_year: int, end_year: int,
    ) -> RainfallSummary:
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            raise ValueError("Invalid coordinates.")
        # The weather grid is kilometres wide, so 3 decimals (about 100 m) loses
        # nothing and avoids sending the exact property position.
        lat, lon = round(latitude, 3), round(longitude, 3)
        key = (self._base_url, variable, lat, lon, start_year, end_year)
        cached = _cache.get(key)
        if self._transport is None and cached and time.monotonic() - cached[0] < _CACHE_SECONDS:
            return cached[1]
        try:
            with httpx.Client(timeout=self._timeout, transport=self._transport) as client:
                response = client.get(self._base_url, params={
                    "latitude": lat, "longitude": lon,
                    "start_date": f"{start_year}-01-01", "end_date": f"{end_year}-12-31",
                    "daily": variable, "timezone": "auto",
                })
                response.raise_for_status()
                daily = response.json()["daily"]
                days = [date.fromisoformat(d) for d in daily["time"]]
                summary = aggregate(days, daily[variable])
        except (httpx.HTTPError, KeyError, TypeError, ValueError) as exc:
            logger.warning("Open-Meteo request failed: %s", type(exc).__name__)
            raise RainfallError("The weather service is unavailable. Please try again shortly.") from exc
        if self._transport is None:
            if len(_cache) >= _CACHE_MAX:
                _cache.pop(next(iter(_cache)))
            _cache[key] = (time.monotonic(), summary)
        return summary
