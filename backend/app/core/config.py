from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database — set DATABASE_URL directly to override (e.g. sqlite:///./ecommerce.db)
    DATABASE_URL: str = "sqlite:///./ecommerce.db"

    # JWT
    JWT_SECRET_KEY: str = "change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # App
    APP_ENV: str = "development"

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
