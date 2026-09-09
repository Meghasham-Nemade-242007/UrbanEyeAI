import os
from pathlib import Path
from dotenv import load_dotenv

# Base Directory of Project
BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env file
load_dotenv(dotenv_path=BASE_DIR / ".env")

# Roboflow API Credentials & Models
ROBOFLOW_API_KEY = os.getenv("ROBOFLOW_API_KEY", "rUKr4rS8sHNHOmA8eOar")
ROAD_DAMAGE_MODEL = os.getenv("ROAD_DAMAGE_MODEL", "damage-road/1")
WATERLOGGING_MODEL = os.getenv("WATERLOGGING_MODEL", "waterlogging/2")
TRAFFIC_DENSITY_MODEL = os.getenv("TRAFFIC_DENSITY_MODEL", "traffic-density-izacs/2")

# Model Detection Thresholds
ROAD_DAMAGE_CONF = float(os.getenv("ROAD_DAMAGE_CONF", "0.25"))
WATERLOGGING_CONF = float(os.getenv("WATERLOGGING_CONF", "0.25"))
TRAFFIC_CONF = float(os.getenv("TRAFFIC_CONF", "0.30"))

# Processing Parameters
PROCESS_EVERY_N_FRAMES = int(os.getenv("PROCESS_EVERY_N_FRAMES", "30"))

# Server Parameters
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))

# Directory Paths
VIDEOS_DIR = BASE_DIR / "videos"
EVIDENCE_DIR = BASE_DIR / "evidence"
EVIDENCE_DAMAGE_DIR = EVIDENCE_DIR / "road_damage"
EVIDENCE_WATER_DIR = EVIDENCE_DIR / "waterlogging"
EVIDENCE_TRAFFIC_DIR = EVIDENCE_DIR / "traffic"
GPS_DIR = BASE_DIR / "gps"
ROUTES_FILE = GPS_DIR / "routes.json"
DB_FILE = BASE_DIR / "backend" / "urbaneye.db"

# Create directories if they do not exist
for directory in [VIDEOS_DIR, EVIDENCE_DIR, EVIDENCE_DAMAGE_DIR, EVIDENCE_WATER_DIR, EVIDENCE_TRAFFIC_DIR, GPS_DIR]:
    directory.mkdir(parents=True, exist_ok=True)
