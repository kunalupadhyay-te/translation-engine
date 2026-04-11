from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days
    FRONTEND_URL: str = "http://localhost:5173"
    OPENAI_API_KEY: Optional[str] = None  # for Whisper transcription + GPT summaries

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
