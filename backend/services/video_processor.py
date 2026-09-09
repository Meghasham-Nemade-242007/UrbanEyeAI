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

def _draw_single_annotation(annotated, detection, w, h):
    """
    Draws one bounding box + label banner onto an already-copied frame (in-place).
    Called by draw_annotations() for each detection in the list.
    """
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
        box_color = (68, 68, 239)      # Vivid Red/Orange for Potholes & Cracks
        label_bg = (30, 30, 180)
    elif event_type == "waterlogging":
        box_color = (246, 130, 59)     # Blue for Waterlogging
        label_bg = (180, 80, 20)
    else:
        box_color = (11, 158, 245)     # Amber for Traffic
        label_bg = (10, 100, 180)

    thickness = max(2, int(w / 350))
    cv2.rectangle(annotated, (x1, y1), (x2, y2), box_color, thickness)

    if event_type == "traffic_density":
        density_str = detection.get("density", "LOW")
        veh_cnt = detection.get("vehicle_count", 0)
        label_text = f"TRAFFIC: {density_str} ({veh_cnt} veh | {conf_pct})"
    else:
        label_text = f"{subtype} | {conf_pct}"

    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = max(0.45, w / 1400.0)
    font_thickness = max(1, int(font_scale * 2))

    (text_w, text_h), _ = cv2.getTextSize(label_text, font, font_scale, font_thickness)

    # Position label banner: above bbox if space permits, otherwise inside top edge
    if y1 - text_h - 12 >= 0:
        banner_y1 = y1 - text_h - 12
        banner_y2 = y1
        text_y = y1 - 4
    else:
        banner_y1 = y1
        banner_y2 = y1 + text_h + 12
        text_y = banner_y2 - 4

    banner_x2 = min(w, x1 + text_w + 16)

    cv2.rectangle(annotated, (x1, banner_y1), (banner_x2, banner_y2), label_bg, -1)
    cv2.rectangle(annotated, (x1, banner_y1), (banner_x2, banner_y2), box_color, 1)

    text_x = x1 + 6
    cv2.putText(annotated, label_text, (text_x, text_y), font, font_scale, (255, 255, 255), font_thickness, cv2.LINE_AA)


def draw_annotations(frame_np, detections):
    """
    Draws bounding boxes, label banners, and confidence scores for ALL detections
    onto a single composite frame image.

    `detections` can be a single detection dict or a list of dicts.
    Every defect present in the frame is clearly marked and bordered.
    """
    annotated = frame_np.copy()
    h, w = annotated.shape[:2]

    if isinstance(detections, dict):
        detections = [detections]

    for detection in detections:
        _draw_single_annotation(annotated, detection, w, h)

    return annotated


def bbox_iou(b1, b2):
    """Calculates Intersection-over-Union between two center-format bounding boxes."""
    if not b1 or not b2:
        return 0.0
    w1, h1 = b1.get("width", 0), b1.get("height", 0)
    w2, h2 = b2.get("width", 0), b2.get("height", 0)
    if w1 <= 0 or h1 <= 0 or w2 <= 0 or h2 <= 0:
        return 0.0

    x1_min = b1.get("x", 0) - w1 / 2.0
    x1_max = b1.get("x", 0) + w1 / 2.0
    y1_min = b1.get("y", 0) - h1 / 2.0
    y1_max = b1.get("y", 0) + h1 / 2.0

    x2_min = b2.get("x", 0) - w2 / 2.0
    x2_max = b2.get("x", 0) + w2 / 2.0
    y2_min = b2.get("y", 0) - h2 / 2.0
    y2_max = b2.get("y", 0) + h2 / 2.0

    inter_x_min = max(x1_min, x2_min)
    inter_x_max = min(x1_max, x2_max)
    inter_y_min = max(y1_min, y2_min)
    inter_y_max = min(y2_min, y2_max)

    inter_w = max(0.0, inter_x_max - inter_x_min)
    inter_h = max(0.0, inter_y_max - inter_y_min)
    inter_area = inter_w * inter_h

    area1 = w1 * h1
    area2 = w2 * h2
    union_area = area1 + area2 - inter_area

    if union_area <= 0:
        return 0.0
    return inter_area / union_area


def is_same_physical_defect(det1, det2, time_threshold_sec=3.5):
    """
    Determines if two detections represent the exact same physical defect
    observed across consecutive video frames as the vehicle moves along the street.
    """
    # CRITICAL: Multiple defects in the exact same frame are separate defects!
    if det1.get("frame_idx") == det2.get("frame_idx"):
        return False

    # Event types must match
    if det1["event_type"] != det2["event_type"]:
        return False

    # Time proximity check
    time_diff = abs(det1["timestamp_seconds"] - det2["timestamp_seconds"])
    if time_diff > time_threshold_sec:
        return False

    # Subtypes should be compatible
    sub1 = det1.get("subtype", "")
    sub2 = det2.get("subtype", "")
    if sub1 != sub2:
        return False

    # For traffic_density, traffic is a frame-level property; deduplicate within time window
    if det1["event_type"] == "traffic_density":
        return True

    b1 = det1.get("bbox", {})
    b2 = det2.get("bbox", {})
    iou = bbox_iou(b1, b2)
    if iou >= 0.15:
        return True

    # Check lane/spatial alignment: as the vehicle advances, the defect moves down/up the screen
    # while maintaining similar horizontal lane position (dx).
    x1, y1 = b1.get("x", 0), b1.get("y", 0)
    x2, y2 = b2.get("x", 0), b2.get("y", 0)
    dx = abs(x1 - x2)
    dy = abs(y1 - y2)

    max_dx = max(b1.get("width", 0), b2.get("width", 0), 120)
    max_dy = max(b1.get("height", 0), b2.get("height", 0), 200)

    if dx <= max_dx and dy <= max_dy:
        return True

    return False


def deduplicate_detections(detections, time_threshold_sec=3.5):
    """
    Spatial & Temporal Deduplication Engine:
    - Multiple defects occurring in the same frame are NEVER merged or dropped:
      each one is preserved as an individual distinct defect.
    - Across consecutive frames, multiple observations of the exact same defect
      are clustered, and the highest-confidence frame instance is chosen.
    """
    if not detections:
        return []

    sorted_dets = sorted(detections, key=lambda d: (d["timestamp_seconds"], d["frame_idx"]))
    tracks = []

    for det in sorted_dets:
        matched_track = None
        for track in reversed(tracks):
            last_det = track[-1]
            if is_same_physical_defect(last_det, det, time_threshold_sec):
                matched_track = track
                break

        if matched_track is not None:
            matched_track.append(det)
        else:
            tracks.append([det])

    # Select the highest-confidence instance for each distinct defect track
    deduped = []
    for track in tracks:
        best_instance = max(track, key=lambda d: d["confidence"])
        deduped.append(best_instance)

    deduped.sort(key=lambda d: d["timestamp_seconds"])
    return deduped


def process_video(video_record):
    from collections import defaultdict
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

                # 1. Road Damage Detection (All potholes and cracks in this frame)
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

                # 2. Waterlogging Detection (All waterlogged regions in this frame)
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

    # Index ALL raw detections by frame_idx so any evidence frame can draw all co-occurring defects
    all_detections_by_frame = defaultdict(list)
    for d in raw_detections:
        all_detections_by_frame[d["frame_idx"]].append(d)

    # Deduplicate predictions into distinct physical defects across time
    grouped_events = deduplicate_detections(raw_detections, time_threshold_sec=3.5)

    # Save evidence frames with ALL detected defects rendered together
    saved_evidence_frames = {}  # frame_idx -> web_path

    for event in grouped_events:
        frame_idx = event["frame_idx"]
        timestamp_sec = event["timestamp_seconds"]
        frame_np = event["frame_np"]

        if frame_idx not in saved_evidence_frames:
            # Retrieve all defects detected in this exact frame (potholes, cracks, waterlogging, etc.)
            frame_all_defects = all_detections_by_frame.get(frame_idx, [event])

            # Draw ALL defects onto this single composite evidence frame
            annotated_frame = draw_annotations(frame_np, frame_all_defects)

            # Determine routing category
            event_types_present = {d["event_type"] for d in frame_all_defects}
            if "road_damage" in event_types_present:
                folder_dir = EVIDENCE_DAMAGE_DIR
                folder_name = "road_damage"
            elif "waterlogging" in event_types_present:
                folder_dir = EVIDENCE_WATER_DIR
                folder_name = "waterlogging"
            else:
                folder_dir = EVIDENCE_TRAFFIC_DIR
                folder_name = "traffic"

            filename = f"evidence_{video_id}_{int(timestamp_sec)}_{uuid.uuid4().hex[:6]}.jpg"
            save_path = folder_dir / filename
            web_path = f"/evidence/{folder_name}/{filename}"

            cv2.imwrite(str(save_path), annotated_frame)
            saved_evidence_frames[frame_idx] = web_path

        # Link each individual defect to the composite evidence frame showing all defects
        web_path = saved_evidence_frames[frame_idx]

        db_event = {
            "id": f"evt_{uuid.uuid4().hex[:10]}",
            "video_id": video_id,
            "event_type": event["event_type"],
            "subtype": event.get("subtype"),
            "confidence": event["confidence"],
            "timestamp_seconds": event["timestamp_seconds"],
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

    logger.info("Successfully processed video ID %s (%d distinct defect events saved)", video_id, len(grouped_events))
