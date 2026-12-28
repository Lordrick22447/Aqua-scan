import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Latitude = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Longitude = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]
Usage = Literal["toilet_flushing", "garden", "cleaning_laundry", "all_household"]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class Point(_Input):
    lat: Latitude
    lng: Longitude


Polygon = Annotated[list[Point], Field(min_length=3, max_length=200)]


class RoofAreaRequest(_Input):
    polygon: Polygon


class RoofAreaResponse(BaseModel):
    area_m2: float


class RoofMaterial(BaseModel):
    id: str
    label: str
    runoff_coefficient: float | None  # None: the user must supply one


class Rainfall(BaseModel):
    source: str
    start_year: int
    end_year: int
    years_used: list[int]
    years_excluded: list[int]
    missing_days: int
    monthly_mm: list[float]
    annual_mm: float
    annual_by_year: dict[int, float]


class RoofInput(_Input):
    """The property and its outlined roof, needed by every kind of assessment."""

    property_name: str = Field(default="My property", min_length=1, max_length=200)
    address: str = Field(min_length=1, max_length=500)
    latitude: Latitude
    longitude: Longitude
    polygon: Polygon
    roof_material: str = Field(max_length=50)

    @model_validator(mode="after")
    def polygon_near_location(self):
        if any(abs(p.lat - self.latitude) > 0.02 or abs(p.lng - self.longitude) > 0.02 for p in self.polygon):
            raise ValueError("The roof outline is not at the selected property location.")
        return self


class AssessmentCreate(RoofInput):
    runoff_coefficient: float = Field(gt=0, le=1)
    household_size: int | None = Field(default=None, ge=1, le=1000)
    daily_demand_litres: float | None = Field(default=None, gt=0, le=1_000_000)
    intended_usage: Usage | None = None
    tank_floor_area_m2: float | None = Field(default=None, gt=0, le=10_000)
    tank_max_height_m: float | None = Field(default=None, gt=0, le=20)
    tariff_per_kl: float | None = Field(default=None, ge=0, le=100_000)
    purchased_share_pct: float | None = Field(default=None, ge=0, le=100)


class TankOption(BaseModel):
    capacity_litres: int
    annual_supply_litres: float
    demand_met_pct: float


class Tank(BaseModel):
    recommended: TankOption | None
    options: list[TankOption]
    max_fitting_litres: float
    explanation: str


class SolarCreate(RoofInput):
    usable_roof_pct: float = Field(gt=0, le=100)
    panel_efficiency_pct: float = Field(ge=5, le=30)
    performance_ratio: float = Field(ge=0.3, le=1)
    monthly_use_kwh: float | None = Field(default=None, gt=0, le=1_000_000)
    tariff_per_kwh: float | None = Field(default=None, gt=0, le=1000)
    cost_per_kwp: float | None = Field(default=None, gt=0, le=10_000_000)


class Sunlight(BaseModel):
    source: str
    start_year: int
    end_year: int
    years_used: list[int]
    years_excluded: list[int]
    missing_days: int
    monthly_kwh_m2: list[float]
    annual_kwh_m2: float


class SolarSystem(BaseModel):
    capacity_kwp: float
    panel_area_m2: float
    annual_kwh: float
    monthly_kwh: list[float]
    used_kwh: float
    use_covered_pct: float


class SolarRead(BaseModel):
    id: uuid.UUID
    created_at: datetime
    inputs: SolarCreate
    roof_material_label: str
    roof_area_m2: float
    usable_area_m2: float
    sunlight: Sunlight
    max_capacity_kwp: float
    max_annual_kwh: float
    max_monthly_kwh: list[float]
    suggested: SolarSystem | None
    annual_savings: float | None
    estimated_cost: float | None
    payback_years: float | None
    missing_inputs: list[str]
    methodology: list[str]
    assumptions: list[str]


class AssessmentRead(BaseModel):
    id: uuid.UUID
    created_at: datetime
    inputs: AssessmentCreate
    roof_material_label: str
    measurement_method: str
    roof_area_m2: float
    rainfall: Rainfall
    theoretical_litres: float
    harvestable_litres: float
    monthly_harvest_litres: list[float]
    tank: Tank | None
    tank_missing_inputs: list[str]
    annual_savings: float | None
    savings_missing_inputs: list[str]
    methodology: list[str]
    assumptions: list[str]
