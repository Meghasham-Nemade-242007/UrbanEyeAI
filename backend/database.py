import sqlite3
import json
import logging
from datetime import datetime
from backend.config import DB_FILE

logger = logging.getLogger("urbaneye.database")

def get_db_connection():
    conn = sqlite3.connect(str(DB_FILE))
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS videos (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        filepath TEXT NOT NULL,
        duration_seconds REAL DEFAULT 0,
        fps REAL DEFAULT 30.0,
        total_frames INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending',
        processed_frames INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS detections (
        id TEXT PRIMARY KEY,
        video_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        subtype TEXT,
        confidence REAL NOT NULL,
        timestamp_seconds REAL NOT NULL,
        timestamp_formatted TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        location_name TEXT,
        vehicle_count INTEGER,
        density TEXT,
        evidence_frame_path TEXT NOT NULL,
        bbox_json TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (video_id) REFERENCES videos (id)
    )
    """)

    conn.commit()
    conn.close()

def save_video_record(video_dict):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT OR REPLACE INTO videos (id, filename, filepath, duration_seconds, fps, total_frames, status, processed_frames, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        video_dict["id"],
        video_dict["filename"],
        video_dict["filepath"],
        video_dict.get("duration_seconds", 0),
        video_dict.get("fps", 30.0),
        video_dict.get("total_frames", 0),
        video_dict.get("status", "pending"),
        video_dict.get("processed_frames", 0),
        video_dict.get("created_at", datetime.utcnow().isoformat())
    ))
    conn.commit()
    conn.close()

def update_video_status(video_id, status, processed_frames=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    if processed_frames is not None:
        cursor.execute("UPDATE videos SET status = ?, processed_frames = ? WHERE id = ?", (status, processed_frames, video_id))
    else:
        cursor.execute("UPDATE videos SET status = ? WHERE id = ?", (status, video_id))
    conn.commit()
    conn.close()

def save_detection_event(event_dict):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT OR REPLACE INTO detections 
    (id, video_id, event_type, subtype, confidence, timestamp_seconds, timestamp_formatted, latitude, longitude, location_name, vehicle_count, density, evidence_frame_path, bbox_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        event_dict["id"],
        event_dict["video_id"],
        event_dict["event_type"],
        event_dict.get("subtype"),
        event_dict["confidence"],
        event_dict["timestamp_seconds"],
        event_dict["timestamp_formatted"],
        event_dict["latitude"],
        event_dict["longitude"],
        event_dict.get("location_name", "Urban Transit Corridor"),
        event_dict.get("vehicle_count"),
        event_dict.get("density"),
        event_dict["evidence_frame_path"],
        json.dumps(event_dict.get("bbox", {})),
        event_dict.get("created_at", datetime.utcnow().isoformat())
    ))
    conn.commit()
    conn.close()

def get_all_videos():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM videos ORDER BY created_at DESC")
    rows = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return rows

def get_video_by_id(video_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM videos WHERE id = ?", (video_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def get_detections(event_type=None, video_id=None, min_confidence=0.0):
    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT * FROM detections WHERE confidence >= ?"
    params = [min_confidence]
    
    if event_type:
        query += " AND event_type = ?"
        params.append(event_type)
    if video_id:
        query += " AND video_id = ?"
        params.append(video_id)
        
    query += " ORDER BY timestamp_seconds ASC"
    cursor.execute(query, params)
    rows = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    for r in rows:
        if r.get("bbox_json"):
            try:
                r["bbox"] = json.loads(r["bbox_json"])
            except Exception:
                r["bbox"] = {}
    return rows

def get_detection_by_id(detection_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM detections WHERE id = ?", (detection_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        d = dict(row)
        if d.get("bbox_json"):
            try:
                d["bbox"] = json.loads(d["bbox_json"])
            except Exception:
                d["bbox"] = {}
        return d
    return None

def get_summary_stats(video_id=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    if video_id:
        cursor.execute("SELECT COUNT(*) as total FROM detections WHERE video_id = ?", (video_id,))
        total_detections = cursor.fetchone()["total"]
        
        cursor.execute("SELECT COUNT(*) as cnt FROM detections WHERE event_type = 'road_damage' AND video_id = ?", (video_id,))
        road_damage_count = cursor.fetchone()["cnt"]
        
        cursor.execute("SELECT COUNT(*) as cnt FROM detections WHERE event_type = 'waterlogging' AND video_id = ?", (video_id,))
        waterlogging_count = cursor.fetchone()["cnt"]
        
        cursor.execute("SELECT COUNT(*) as cnt FROM detections WHERE event_type = 'traffic_density' AND video_id = ?", (video_id,))
        traffic_events_count = cursor.fetchone()["cnt"]
        
        # Query latest traffic density event for video
        cursor.execute("SELECT density, vehicle_count FROM detections WHERE event_type = 'traffic_density' AND vehicle_count > 0 AND video_id = ? ORDER BY timestamp_seconds DESC LIMIT 1", (video_id,))
        latest_traffic_row = cursor.fetchone()
        
        if latest_traffic_row and latest_traffic_row["density"]:
            latest_traffic_density = latest_traffic_row["density"].upper()
        else:
            latest_traffic_density = "NOT AVAILABLE"
        
        cursor.execute("SELECT duration_seconds FROM videos WHERE id = ?", (video_id,))
        dur_row = cursor.fetchone()
        total_duration_seconds = dur_row["duration_seconds"] if dur_row else 0
    else:
        cursor.execute("SELECT COUNT(*) as total FROM detections")
        total_detections = cursor.fetchone()["total"]
        
        cursor.execute("SELECT COUNT(*) as cnt FROM detections WHERE event_type = 'road_damage'")
        road_damage_count = cursor.fetchone()["cnt"]
        
        cursor.execute("SELECT COUNT(*) as cnt FROM detections WHERE event_type = 'waterlogging'")
        waterlogging_count = cursor.fetchone()["cnt"]
        
        cursor.execute("SELECT COUNT(*) as cnt FROM detections WHERE event_type = 'traffic_density' AND vehicle_count > 0")
        traffic_events_count = cursor.fetchone()["cnt"]
        
        cursor.execute("SELECT density, vehicle_count FROM detections WHERE event_type = 'traffic_density' AND vehicle_count > 0 ORDER BY timestamp_seconds DESC LIMIT 1")
        latest_traffic_row = cursor.fetchone()
        if latest_traffic_row and latest_traffic_row["density"]:
            latest_traffic_density = latest_traffic_row["density"].upper()
        else:
            latest_traffic_density = "NOT AVAILABLE"
        
        cursor.execute("SELECT SUM(duration_seconds) as total_dur FROM videos WHERE status = 'completed'")
        total_duration_row = cursor.fetchone()
        total_duration_seconds = total_duration_row["total_dur"] or 0
    
    conn.close()
    return {
        "total_detections": total_detections,
        "road_damage_count": road_damage_count,
        "waterlogging_count": waterlogging_count,
        "traffic_events_count": traffic_events_count,
        "current_traffic_density": latest_traffic_density,
        "total_video_duration_seconds": round(total_duration_seconds, 1)
    }
