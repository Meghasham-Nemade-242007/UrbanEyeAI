import cv2
import os
import uuid
import logging
import numpy as np
from pathlib import Path
from datetime import datetime

from backend.config import (
    PROCESS_EVERY_N_FRAMES,
    EVIDENCE_DAMAGE_DIR,
    EVIDENCE_WATER_DIR,
    EVIDENCE_TRAFFIC_DIR
)
from backend.services.roboflow_service import roboflow_service
from backend.services.gps_service import gps_service
from backend.database import save_detection_event, update_video_status

logger = logging.getLogger("urbaneye.video_processor")

def format_timestamp(seconds):
    """Formats float seconds into HH:MM:SS format."""
    seconds = int(seconds)
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    secs = seconds % 60
    return f"{hours:02d}:{minutes:02d}:{secs:02d}"

def draw_annotations(frame_np, detection):
    """Draws bounding box, label banner, and confidence percentage on image frame."""
    annotated = frame_np.copy()
    h, w = annotated.shape[:2]
    
    event_type = detection.get("event_type")
    subtype = detection.get("subtype", event_type).upper()
    conf = detection.get("confidence", 0.0)
    conf_pct = f"{conf * 100:.1f}%"
    
    bbox = detection.get("bbox", {})
    cx, cy = bbox.get("x", w / 2), bbox.get("y", h / 2)
    bw, bh = bbox.get("width", w * 0.4), bbox.get("height", h * 0.3)
    
    x1 = int(max(0, cx - bw / 2))
    y1 = int(max(0, cy - bh / 2))
    x2 = int(min(w, cx + bw / 2))
    y2 = int(min(h, cy + bh / 2))
    
    if event_type == "road_damage":
        box_color = (68, 68, 239)      # Red/Orange
        label_bg = (30, 30, 180)
    elif event_type == "waterlogging":
        box_color = (246, 130, 59)     # Blue
        label_bg = (180, 80, 20)
    else:
        box_color = (11, 158, 245)     # Amber
        label_bg = (10, 100, 180)

    thickness = max(2, int(w / 300))
    cv2.rectangle(annotated, (x1, y1), (x2, y2), box_color, thickness)
    
    if event_type == "traffic_density":
        density_str = detection.get("density", "LOW")
        veh_cnt = detection.get("vehicle_count", 0)
        label_text = f"TRAFFIC: {density_str} ({veh_cnt} veh | {conf_pct})"
    else:
        label_text = f"{subtype} | {conf_pct}"

    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = max(0.5, w / 1200.0)
    font_thickness = max(1, int(font_scale * 2))

    (text_w, text_h), _ = cv2.getTextSize(label_text, font, font_scale, font_thickness)
    
    banner_y1 = max(0, y1 - text_h - 14)
    banner_y2 = y1
    banner_x2 = min(w, x1 + text_w + 16)

    cv2.rectangle(annotated, (x1, banner_y1), (banner_x2, banner_y2), label_bg, -1)
    cv2.rectangle(annotated, (x1, banner_y1), (banner_x2, banner_y2), box_color, 1)

    text_x = x1 + 8
    text_y = banner_y2 - 6
    cv2.putText(annotated, label_text, (text_x, text_y), font, font_scale, (255, 255, 255), font_thickness, cv2.LINE_AA)

    return annotated

def process_video(video_record):
    video_id = video_record["id"]
    filepath = video_record["filepath"]

    logger.info("Starting analysis for video ID %s (%s)", video_id, filepath)
    update_video_status(video_id, "processing", processed_frames=0)

    cap = cv2.VideoCapture(filepath)
    if not cap.isOpened():
        logger.error("Could not open video file: %s", filepath)
        update_video_status(video_id, "error")
        return

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
    duration_seconds = total_frames / fps if fps > 0 else 0

    frame_interval = PROCESS_EVERY_N_FRAMES
    current_frame_idx = 0
    raw_detections = []

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if current_frame_idx % frame_interval == 0:
                timestamp_sec = current_frame_idx / fps
                timestamp_str = format_timestamp(timestamp_sec)
                gps_info = gps_service.get_coordinates_at_timestamp(timestamp_sec)

                # 1. Road Damage Detection (NO false positives on clean road)
                damage_results = roboflow_service.detect_road_damage(frame)
                for d in damage_results:
                    d.update({
                        "frame_idx": current_frame_idx,
                        "timestamp_seconds": timestamp_sec,
                        "timestamp_formatted": timestamp_str,
                        "gps": gps_info,
                        "frame_np": frame
                    })
                    raw_detections.append(d)

                # 2. Waterlogging Detection
                water_results = roboflow_service.detect_waterlogging(frame)
                for w in water_results:
                    w.update({
                        "frame_idx": current_frame_idx,
                        "timestamp_seconds": timestamp_sec,
                        "timestamp_formatted": timestamp_str,
                        "gps": gps_info,
                        "frame_np": frame
                    })
                    raw_detections.append(w)

                # 3. Traffic Density Detection (Sampled periodically)
                if (current_frame_idx // frame_interval) % 3 == 0:
                    traffic_results = roboflow_service.detect_traffic_density(frame)
                    for t in traffic_results:
                        t.update({
                            "frame_idx": current_frame_idx,
                            "timestamp_seconds": timestamp_sec,
                            "timestamp_formatted": timestamp_str,
                            "gps": gps_info,
                            "frame_np": frame
                        })
                        raw_detections.append(t)

                update_video_status(video_id, "processing", processed_frames=current_frame_idx)

            current_frame_idx += 1

    except Exception as e:
        logger.error("Error during video processing loop: %s", str(e), exc_info=True)
        update_video_status(video_id, "error")
        cap.release()
        try:
            if os.path.exists(filepath):
                os.remove(filepath)
                logger.info("Deleted raw video file %s after processing error", filepath)
        except Exception:
            pass
        return

    cap.release()

    # Deduplicate predictions into distinct events
    grouped_events = deduplicate_detections(raw_detections, time_threshold_sec=4.0)

    # Save evidence frames & write to database
    for event in grouped_events:
        frame_np = event["frame_np"]
        event_type = event["event_type"]
        timestamp_sec = event["timestamp_seconds"]
        
        annotated_frame = draw_annotations(frame_np, event)
        
        filename = f"evidence_{video_id}_{int(timestamp_sec)}_{uuid.uuid4().hex[:6]}.jpg"
        if event_type == "road_damage":
            save_path = EVIDENCE_DAMAGE_DIR / filename
            web_path = f"/evidence/road_damage/{filename}"
        elif event_type == "waterlogging":
            save_path = EVIDENCE_WATER_DIR / filename
            web_path = f"/evidence/waterlogging/{filename}"
        else:
            save_path = EVIDENCE_TRAFFIC_DIR / filename
            web_path = f"/evidence/traffic/{filename}"

        cv2.imwrite(str(save_path), annotated_frame)

        db_event = {
            "id": f"evt_{uuid.uuid4().hex[:10]}",
            "video_id": video_id,
            "event_type": event_type,
            "subtype": event.get("subtype"),
            "confidence": event["confidence"],
            "timestamp_seconds": timestamp_sec,
            "timestamp_formatted": event["timestamp_formatted"],
            "latitude": event["gps"]["latitude"],
            "longitude": event["gps"]["longitude"],
            "location_name": event["gps"].get("location_name", "Urban Transit Corridor"),
            "vehicle_count": event.get("vehicle_count"),
            "density": event.get("density"),
            "evidence_frame_path": web_path,
            "bbox": event.get("bbox", {}),
            "created_at": datetime.utcnow().isoformat()
        }

        save_detection_event(db_event)

    # Save video duration & update completed status
    video_record["duration_seconds"] = duration_seconds
    video_record["fps"] = fps
    video_record["total_frames"] = total_frames
    update_video_status(video_id, "completed", processed_frames=total_frames)

    # Clean up the raw video file from disk
    try:
        if os.path.exists(filepath):
            os.remove(filepath)
            logger.info("Successfully deleted raw video file %s to save disk space", filepath)
    except Exception as e:
        logger.error("Failed to delete video file %s: %s", filepath, str(e))

    logger.info("Successfully processed video ID %s (%d events saved)", video_id, len(grouped_events))

def deduplicate_detections(detections, time_threshold_sec=4.0):
    if not detections:
        return []

    detections.sort(key=lambda d: (d["event_type"], d.get("subtype", ""), d["timestamp_seconds"]))

    deduped = []
    current_group = [detections[0]]

    for i in range(1, len(detections)):
        prev = current_group[-1]
        curr = detections[i]

        same_type = prev["event_type"] == curr["event_type"]
        same_subtype = prev.get("subtype") == curr.get("subtype")
        time_diff = abs(curr["timestamp_seconds"] - prev["timestamp_seconds"])

        if same_type and same_subtype and time_diff <= time_threshold_sec:
            current_group.append(curr)
        else:
            best_event = max(current_group, key=lambda d: d["confidence"])
            deduped.append(best_event)
            current_group = [curr]

    if current_group:
        best_event = max(current_group, key=lambda d: d["confidence"])
        deduped.append(best_event)

    deduped.sort(key=lambda d: d["timestamp_seconds"])
    return deduped
