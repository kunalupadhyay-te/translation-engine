from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from config import settings
from database import engine
from models import Base
from routers.auth import router as auth_router
from routers.resources import router as resources_router
from routers.bookings import router as bookings_router
from routers.comms import messages_router, network_router, orgs_router, admin_router
from routers.meetings import router as meetings_router

# Create tables on startup (use Alembic for migrations in production)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Translation Engine API",
    description="DeepTech Commercialization Platform — connecting entrepreneurs with labs, pilots, problems & experts",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded audio files (meeting recordings)
import os
from fastapi.staticfiles import StaticFiles
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

app.include_router(auth_router)
app.include_router(resources_router)
app.include_router(bookings_router)
app.include_router(messages_router)
app.include_router(network_router)
app.include_router(orgs_router)
app.include_router(admin_router)
app.include_router(meetings_router)

@app.get("/")
def root():
    return {"message": "Translation Engine API v1.0", "docs": "/docs"}

@app.get("/health")
def health():
    return {"status": "ok"}
