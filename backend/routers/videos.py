import uuid
import shutil
import logging
from datetime import datetime
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, BackgroundTasks, HTTPException

from backend.config import VIDEOS_DIR
from backend.database import get_all_videos, get_video_by_id, save_video_record
from backend.services.video_processor import process_video

router = APIRouter(prefix="/api/videos", tags=["Videos"])
logger = logging.getLogger("urbaneye.routers.videos")

@router.get("")
def list_videos():
    """Returns list of all uploaded and sample bus transit videos."""
    return get_all_videos()

@router.get("/{video_id}")
def get_video_details(video_id: str):
    """Returns details and status of a specific video."""
    video = get_video_by_id(video_id)
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    return video

@router.post("/upload")
def upload_video(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    """
    Uploads a pre-recorded bus MP4 video file and triggers async AI analysis.
    """
    if not file.filename.endswith((".mp4", ".MP4", ".avi", ".mov", ".mkv")):
        raise HTTPException(status_code=400, detail="Invalid video format. Please upload an .mp4 file.")

    video_id = f"video_{uuid.uuid4().hex[:8]}"
    saved_filename = f"{video_id}_{file.filename}"
    save_path = VIDEOS_DIR / saved_filename

    try:
        with open(save_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        logger.error("Failed to save uploaded video: %s", str(e))
        raise HTTPException(status_code=500, detail="Failed to save uploaded file on server.")

    video_record = {
        "id": video_id,
        "filename": file.filename,
        "filepath": f"/videos/{saved_filename}",
        "duration_seconds": 0,
        "fps": 30.0,
        "total_frames": 0,
        "status": "uploaded",
        "processed_frames": 0,
        "created_at": datetime.utcnow().isoformat()
    }
    save_video_record(video_record)

    # Convert relative web path to local file path for background processing
    video_record["filepath"] = str(save_path)
    background_tasks.add_task(process_video, video_record)

    return {
        "message": "Video uploaded successfully. Analysis started in background.",
        "video_id": video_id,
        "filename": file.filename,
        "status": "processing"
    }

@router.post("/{video_id}/analyze")
def analyze_video(video_id: str, background_tasks: BackgroundTasks):
    """Triggers analysis for an existing video record."""
    video = get_video_by_id(video_id)
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    # Map relative web path to absolute file path if needed
    local_path = VIDEOS_DIR / Path(video["filepath"]).name
    if not local_path.exists():
        raise HTTPException(status_code=404, detail=f"Video file not found at {local_path}")

    video["filepath"] = str(local_path)
    background_tasks.add_task(process_video, video)

    return {
        "message": f"Started AI analysis for video {video_id}",
        "video_id": video_id,
        "status": "processing"
    }
