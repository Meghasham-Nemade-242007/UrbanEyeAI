import os
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.config import VIDEOS_DIR, EVIDENCE_DIR, BASE_DIR
from backend.database import init_db
from backend.seed_data import seed_database_if_empty
from backend.routers import videos, detections, config_router

# Configure logging format
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("urbaneye.main")

app = FastAPI(
    title="UrbanEye AI Backend API",
    description="Mobile AI-Powered Urban Sensor Telemetry & Evidence Platform for Public Buses",
    version="1.0.0"
)

# Enable CORS for local development and dashboard access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API Routers
app.include_router(videos.router)
app.include_router(detections.router)
app.include_router(config_router.router)

# Mount Static File Directories
app.mount("/videos", StaticFiles(directory=str(VIDEOS_DIR)), name="videos")
app.mount("/evidence", StaticFiles(directory=str(EVIDENCE_DIR)), name="evidence")

# Serve Frontend Directory (dist or src)
FRONTEND_DIR = BASE_DIR / "frontend"
DIST_DIR = FRONTEND_DIR / "dist"

if DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(DIST_DIR), html=True), name="frontend")
else:
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")

@app.on_event("startup")
def startup_event():
    logger.info("Initializing UrbanEye AI backend service...")
    init_db()
    seed_database_if_empty()
    logger.info("UrbanEye AI engine is online and ready.")

if __name__ == "__main__":
    import uvicorn
    from backend.config import HOST, PORT
    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=True)
