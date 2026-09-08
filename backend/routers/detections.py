from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from backend.database import (
    get_summary_stats,
    get_detections,
    get_detection_by_id
)
from backend.services.gps_service import gps_service

router = APIRouter(prefix="/api", tags=["Detections & Analytics"])

@router.get("/summary")
def get_summary(video_id: Optional[str] = Query(None, description="Filter by specific video_id")):
    """Returns high-level summary cards metrics for dashboard visualizers."""
    return get_summary_stats(video_id=video_id)

@router.get("/detections")
def list_detections(
    event_type: Optional[str] = Query(None, description="Filter by event_type: road_damage, waterlogging, traffic_density"),
    video_id: Optional[str] = Query(None, description="Filter by specific video_id"),
    min_confidence: float = Query(0.0, description="Minimum confidence score threshold")
):
    """Fetches list of detection events matching filter criteria."""
    return get_detections(event_type=event_type, video_id=video_id, min_confidence=min_confidence)

@router.get("/detections/{detection_id}")
def get_detection_detail(detection_id: str):
    """Fetches detailed evidence and telemetry for a single detection event."""
    detection = get_detection_by_id(detection_id)
    if not detection:
        raise HTTPException(status_code=404, detail="Detection event not found")
    return detection

@router.get("/route")
def get_simulated_route():
    """Returns simulated GPS route waypoints and route metadata."""
    return {
        "route_name": gps_service.route_name,
        "waypoints": gps_service.waypoints
    }
