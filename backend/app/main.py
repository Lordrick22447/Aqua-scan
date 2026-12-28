import logging
import uuid
from contextlib import asynccontextmanager
from datetime import timezone
from typing import Annotated, TypeVar

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from . import models, schemas
from .config import Settings, get_settings
from .db import Base, get_engine, get_session
from .services import assessment as service
from .services import solar
from .services.geometry import InvalidPolygonError, roof_area_m2
from .services.rainfall import OpenMeteoClient, RainfallError, RainfallSummary, SunlightSummary, default_period
from .services.report import build_pdf, build_solar_pdf

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
# httpx logs full URLs, which would put property coordinates in the logs.
logging.getLogger("httpx").setLevel(logging.WARNING)


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(get_engine())
    yield


app = FastAPI(title="AQUA-SCAN API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=get_settings().cors_origins,
    allow_methods=["GET", "POST"], allow_headers=["Content-Type"],
)

T = TypeVar("T", bound=BaseModel)
DbSession = Annotated[Session, Depends(get_session)]


def get_rainfall_client(settings: Annotated[Settings, Depends(get_settings)]) -> OpenMeteoClient:
    return OpenMeteoClient(settings.open_meteo_url)


RainClient = Annotated[OpenMeteoClient, Depends(get_rainfall_client)]


@app.exception_handler(RainfallError)
def rainfall_error(_: Request, exc: RainfallError):
    return JSONResponse(status_code=502, content={"detail": str(exc)})


@app.exception_handler(InvalidPolygonError)
@app.exception_handler(service.UnknownMaterialError)
def bad_input(_: Request, exc: ValueError):
    return JSONResponse(status_code=422, content={"detail": str(exc)})


def _fetch(client: OpenMeteoClient, lat: float, lng: float) -> RainfallSummary:
    return client.fetch(lat, lng, *default_period(get_settings().rainfall_years))


def _fetch_sunlight(client: OpenMeteoClient, lat: float, lng: float) -> SunlightSummary:
    return client.fetch_sunlight(lat, lng, *default_period(get_settings().rainfall_years))


def _read(record: models.Assessment | models.SolarAssessment, schema: type[T]) -> T:
    created = record.created_at
    if created.tzinfo is None:  # SQLite drops the timezone; values are stored as UTC
        created = created.replace(tzinfo=timezone.utc)
    return schema(id=record.id, created_at=created, **record.details)


def _load(assessment_id: uuid.UUID, session: Session) -> schemas.AssessmentRead:
    record = session.get(models.Assessment, assessment_id)
    if record is None:
        raise HTTPException(404, "Assessment not found.")
    return _read(record, schemas.AssessmentRead)


def _load_solar(assessment_id: uuid.UUID, session: Session) -> schemas.SolarRead:
    record = session.get(models.SolarAssessment, assessment_id)
    if record is None:
        raise HTTPException(404, "Solar assessment not found.")
    return _read(record, schemas.SolarRead)


def _property(body: schemas.RoofInput) -> models.Property:
    return models.Property(
        property_name=body.property_name, address=body.address,
        latitude=body.latitude, longitude=body.longitude)


def _pdf(content: bytes, name: str) -> Response:
    return Response(content, media_type="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="{name}.pdf"',
        "Cache-Control": "private, no-store",
    })


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/roof-materials")
def roof_materials() -> list[schemas.RoofMaterial]:
    return service.ROOF_MATERIALS


@app.post("/api/roof-area")
def roof_area(body: schemas.RoofAreaRequest) -> schemas.RoofAreaResponse:
    return schemas.RoofAreaResponse(area_m2=roof_area_m2([(p.lat, p.lng) for p in body.polygon]))


@app.get("/api/rainfall")
def rainfall(
    client: RainClient,
    latitude: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
    longitude: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
) -> schemas.Rainfall:
    return service.rainfall_out(_fetch(client, latitude, longitude))


@app.get("/api/sunlight")
def sunlight(
    client: RainClient,
    latitude: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
    longitude: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
) -> schemas.Sunlight:
    return solar.sunlight_out(_fetch_sunlight(client, latitude, longitude))


@app.post("/api/assessments", status_code=201)
def create_assessment(body: schemas.AssessmentCreate, client: RainClient, session: DbSession) -> schemas.AssessmentRead:
    area = service.measure(body)
    result = service.build(body, area, _fetch(client, body.latitude, body.longitude))
    pick = result["tank"] and result["tank"]["recommended"]
    rain = result["rainfall"]
    record = models.Assessment(
        property=_property(body),
        measurement=models.RoofMeasurement(
            polygon_coordinates=[[p.lat, p.lng] for p in body.polygon],
            measurement_method=result["measurement_method"]),
        roof_area=area, roof_material=body.roof_material,
        rainfall_period=f"{rain['start_year']}-{rain['end_year']}", annual_rainfall=rain["annual_mm"],
        runoff_coefficient=body.runoff_coefficient, estimated_harvestable_water=result["harvestable_litres"],
        recommended_tank_capacity=pick["capacity_litres"] if pick else None,
        estimated_savings=result["annual_savings"], details=result,
    )
    session.add(record)
    session.commit()
    return _read(record, schemas.AssessmentRead)


# There is deliberately no "list all" endpoint: without accounts it would
# expose every user's address.
@app.get("/api/assessments/{assessment_id}")
def get_assessment(assessment_id: uuid.UUID, session: DbSession) -> schemas.AssessmentRead:
    return _load(assessment_id, session)


@app.get("/api/assessments/{assessment_id}/report.pdf", response_class=Response)
def get_report(assessment_id: uuid.UUID, session: DbSession):
    return _pdf(build_pdf(_load(assessment_id, session)), f"aqua-scan-{assessment_id}")


@app.post("/api/solar-assessments", status_code=201)
def create_solar(body: schemas.SolarCreate, client: RainClient, session: DbSession) -> schemas.SolarRead:
    area = service.measure(body)
    result = solar.analyse(body, area, _fetch_sunlight(client, body.latitude, body.longitude))
    record = models.SolarAssessment(property=_property(body), details=result)
    session.add(record)
    session.commit()
    return _read(record, schemas.SolarRead)


@app.get("/api/solar-assessments/{assessment_id}")
def get_solar(assessment_id: uuid.UUID, session: DbSession) -> schemas.SolarRead:
    return _load_solar(assessment_id, session)


@app.get("/api/solar-assessments/{assessment_id}/report.pdf", response_class=Response)
def get_solar_report(assessment_id: uuid.UUID, session: DbSession):
    return _pdf(build_solar_pdf(_load_solar(assessment_id, session)), f"aqua-scan-solar-{assessment_id}")
