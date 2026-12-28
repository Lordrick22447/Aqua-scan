from datetime import date, timedelta

import httpx
import pytest

from app.services.rainfall import OpenMeteoClient, RainfallError, aggregate, default_period


def days_of(*years):
    return [date(y, 1, 1) + timedelta(days=n) for y in years for n in range((date(y + 1, 1, 1) - date(y, 1, 1)).days)]


def test_monthly_means_add_up_to_annual():
    days = days_of(2023, 2024)
    summary = aggregate(days, [d.month + (d.year - 2023) for d in days])
    assert sum(summary.monthly_mm) == pytest.approx(summary.annual_mm)
    assert summary.annual_mm == pytest.approx(sum(summary.annual_by_year.values()) / 2)
    assert summary.monthly_mm[0] == pytest.approx((31 * 1 + 31 * 2) / 2)
    assert len(summary.daily_mm) == 731


def test_few_missing_days_are_counted():
    days = days_of(2023)
    summary = aggregate(days, [None] * 10 + [1.0] * 355)
    assert (summary.missing_days, summary.annual_mm) == (10, 355)


def test_incomplete_year_is_excluded():
    days = days_of(2023, 2024)
    summary = aggregate(days, [None] * 100 + [1.0] * 265 + [2.0] * 366)
    assert summary.years_excluded == [2023]
    assert summary.annual_mm == 732


def test_no_usable_data():
    with pytest.raises(RainfallError):
        aggregate(days_of(2023), [None] * 365)
    with pytest.raises(RainfallError):
        aggregate([], [])


def test_default_period_uses_complete_years_only():
    assert default_period(10, date(2026, 12, 28)) == (2016, 2025)
    assert default_period(10, date(2026, 1, 3)) == (2015, 2024)


@pytest.mark.parametrize("response", [
    httpx.Response(500), httpx.Response(429), httpx.Response(200, json={}), httpx.Response(200, text="nope"),
])
def test_api_failures_become_rainfall_errors(response):
    client = OpenMeteoClient("https://weather.test", transport=httpx.MockTransport(lambda _: response))
    with pytest.raises(RainfallError):
        client.fetch(9.9, 76.2, 2023, 2023)


def test_timeout_and_bad_coordinates():
    def timeout(request):
        raise httpx.ReadTimeout("slow", request=request)
    client = OpenMeteoClient("https://weather.test", transport=httpx.MockTransport(timeout))
    with pytest.raises(RainfallError):
        client.fetch(9.9, 76.2, 2023, 2023)
    with pytest.raises(ValueError):
        client.fetch(91, 0, 2023, 2023)
