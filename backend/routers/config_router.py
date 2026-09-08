from fastapi import APIRouter
from backend.config import (
    ROAD_DAMAGE_MODEL,
    WATERLOGGING_MODEL,
    TRAFFIC_DENSITY_MODEL,
    ROAD_DAMAGE_CONF,
    WATERLOGGING_CONF,
    TRAFFIC_CONF,
    PROCESS_EVERY_N_FRAMES,
    ROBOFLOW_API_KEY
)

router = APIRouter(prefix="/api/config", tags=["Configuration"])

@router.get("")
def get_system_config():
    """Returns active Roboflow model IDs, confidence thresholds, and system settings."""
    has_api_key = bool(ROBOFLOW_API_KEY and ROBOFLOW_API_KEY != "YOUR_API_KEY")
    return {
        "models": {
            "road_damage": ROAD_DAMAGE_MODEL,
            "waterlogging": WATERLOGGING_MODEL,
            "traffic_density": TRAFFIC_DENSITY_MODEL
        },
        "thresholds": {
            "road_damage": ROAD_DAMAGE_CONF,
            "waterlogging": WATERLOGGING_CONF,
            "traffic_density": TRAFFIC_CONF
        },
        "process_every_n_frames": PROCESS_EVERY_N_FRAMES,
        "roboflow_status": "Connected" if has_api_key else "Fallback Mode Active",
        "api_key_configured": has_api_key
    }
