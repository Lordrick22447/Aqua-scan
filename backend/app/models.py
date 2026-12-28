import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Reserved for Supabase Auth; nothing creates users yet."""

    __tablename__ = "users"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Property(Base):
    __tablename__ = "properties"
    __table_args__ = (
        CheckConstraint("latitude BETWEEN -90 AND 90", name="ck_latitude"),
        CheckConstraint("longitude BETWEEN -180 AND 180", name="ck_longitude"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    property_name: Mapped[str] = mapped_column(String(200))
    address: Mapped[str] = mapped_column(String(500))
    latitude: Mapped[float]
    longitude: Mapped[float]


class Assessment(Base):
    __tablename__ = "assessments"
    __table_args__ = (
        CheckConstraint("roof_area > 0", name="ck_roof_area"),
        CheckConstraint("runoff_coefficient > 0 AND runoff_coefficient <= 1", name="ck_runoff"),
        CheckConstraint("annual_rainfall >= 0", name="ck_rainfall"),
    )
    # Random UUIDs: until accounts exist, knowing the id is what grants access.
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    property_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("properties.id"), index=True)
    roof_area: Mapped[float]
    roof_material: Mapped[str] = mapped_column(String(50))
    rainfall_period: Mapped[str] = mapped_column(String(20))
    annual_rainfall: Mapped[float]
    runoff_coefficient: Mapped[float]
    estimated_harvestable_water: Mapped[float]
    recommended_tank_capacity: Mapped[int | None]
    estimated_savings: Mapped[float | None]
    # Full inputs and results as calculated, so page and PDF always match.
    details: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    property: Mapped[Property] = relationship()
    measurement: Mapped["RoofMeasurement"] = relationship(cascade="all, delete-orphan")


class SolarAssessment(Base):
    """Separate from the rainwater Assessment: neither needs the other."""

    __tablename__ = "solar_assessments"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    property_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("properties.id"), index=True)
    details: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    property: Mapped[Property] = relationship()


class RoofMeasurement(Base):
    __tablename__ = "roof_measurements"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    assessment_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("assessments.id"), unique=True)
    polygon_coordinates: Mapped[list] = mapped_column(JSON)  # [[latitude, longitude], ...]
    measurement_method: Mapped[str] = mapped_column(String(50))
