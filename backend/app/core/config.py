import warnings

from pydantic_settings import BaseSettings

_INSECURE_DEFAULT_KEY = "INSECURE-DEMO-KEY-CHANGE-BEFORE-ANY-REAL-DEPLOY"


class Settings(BaseSettings):
    # Database — set DATABASE_URL directly to override (e.g. sqlite:///./ecommerce.db)
    DATABASE_URL: str = "sqlite:///./ecommerce.db"

    # JWT — MUST be overridden in production via JWT_SECRET_KEY env var or .env file
    JWT_SECRET_KEY: str = _INSECURE_DEFAULT_KEY
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS — comma-separated list of allowed origins (e.g. "https://myapp.com,https://www.myapp.com")
    CORS_ORIGINS: str = "http://localhost:5173"

    # App
    APP_ENV: str = "development"

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()

if settings.JWT_SECRET_KEY == _INSECURE_DEFAULT_KEY and settings.APP_ENV == "production":
    raise RuntimeError(
        "JWT_SECRET_KEY must be set to a strong random value in production. "
        "Set it via the JWT_SECRET_KEY environment variable or .env file."
    )

if settings.JWT_SECRET_KEY == _INSECURE_DEFAULT_KEY:
    warnings.warn(
        "JWT_SECRET_KEY is using the insecure demo default. "
        "Set JWT_SECRET_KEY in your .env file before any real deployment.",
        stacklevel=1,
    )
