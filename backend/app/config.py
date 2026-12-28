from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./aquascan.db"
    cors_origins: list[str] = ["http://localhost:3000"]
    open_meteo_url: str = "https://archive-api.open-meteo.com/v1/archive"
    rainfall_years: int = Field(default=10, ge=1, le=30)


@lru_cache
def get_settings() -> Settings:
    return Settings()
