# UrbanEye AI 🚌🤖

> **Turning Public Buses into Mobile AI-Powered Urban Sensors**

UrbanEye AI transforms pre-recorded public transport bus videos into structured urban intelligence. Instead of relying solely on fixed CCTV cameras or manual street inspections, UrbanEye AI analyzes bus camera footage to detect road damage (potholes, cracks), waterlogging, and traffic density. Every detection event is paired with visual evidence frames, timestamp tracking, and simulated GPS route coordinates.

---

## 🌟 Key Features

1. **Road Damage Detection**: Identifies potholes, longitudinal cracks, transverse cracks, and alligator cracks using Roboflow-hosted AI models (`damage-road/1`).
2. **Waterlogging Detection**: Detects flooded roads and significant water accumulation affecting traffic (`waterlogging/2`).
3. **Traffic Density Classification**: Analyzes vehicle counts and classifies traffic density into `LOW`, `MEDIUM`, `HIGH`, or `SEVERE` (`traffic-density-izacs/2`).
4. **Evidence Frame Capture**: Saves high-resolution video frames with annotated bounding boxes, confidence percentages, and metadata for every detection event.
5. **Simulated GPS Location Mapping**: Maps video timestamps to simulated urban transit route coordinates (`gps/routes.json`).
6. **Duplicate Detection Handling**: Groups consecutive predictions into single distinct events and selects the highest-confidence evidence frame.
7. **Interactive Dashboard**: Features summary cards, search/filter feed, Leaflet.js interactive GIS route map, synchronized video timestamp player, and evidence modal inspector.

---

## 🏗️ System Architecture

```text
Pre-Recorded Bus MP4 Video
            │
            ▼
 FastAPI Processing Engine (OpenCV Frame Sampler)
            │
    ┌───────┴────────┐
    ▼                ▼
Roboflow AI APIs   GPS Interpolator
(3 Model Inference) (routes.json)
    │                │
    ▼                │
Evidence Capture &   │
Deduplication Engine │
    │                │
    └────────┬───────┘
             ▼
      SQLite Database
             ▼
 Interactive GIS Dashboard (HTML5 / Leaflet / CSS Glassmorphism)
 ┌────────────────────────────────────────────────────────────┐
 │  Summary Cards  │  GIS Route Map  │  Video Player Sync     │
 └────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start Instructions

### Prerequisites
- Python 3.9+
- Web Browser (Chrome, Firefox, Edge)

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (already configured with Roboflow API key):
```env
ROBOFLOW_API_KEY=rUKr4rS8sHNHOmA8eOar
ROAD_DAMAGE_MODEL=damage-road/1
WATERLOGGING_MODEL=waterlogging/2
TRAFFIC_DENSITY_MODEL=traffic-density-izacs/2
ROAD_DAMAGE_CONF=0.40
WATERLOGGING_CONF=0.35
TRAFFIC_CONF=0.30
PROCESS_EVERY_N_FRAMES=30
PORT=8000
```

### 3. Launch Application
Run the one-click server launcher:
```bash
python run_backend.py
```

Open your browser at: **`http://localhost:8000`**

---

## 📁 Project Structure

```text
UrbanEyeAI/
├── backend/
│   ├── config.py             # Environment & model threshold settings
│   ├── database.py           # SQLite schema & detection queries
│   ├── main.py               # FastAPI entry point & static file mounts
│   ├── seed_data.py          # Sample video & telemetry generator
│   ├── routers/              # API endpoints for videos, detections, config
│   └── services/             # Roboflow client, OpenCV video processor, GPS service
├── frontend/                 # Interactive SPA Dashboard
│   ├── index.html            # Dashboard layout
│   ├── css/style.css         # Dark-mode glassmorphic design system
│   └── js/                   # API client, Leaflet map, video player, app state
├── gps/
│   └── routes.json           # Simulated bus route GPS waypoints
├── evidence/                 # Saved annotated evidence frames
├── videos/                   # Pre-recorded bus MP4 videos
├── .env                      # API keys & model settings
├── requirements.txt          # Python packages
└── run_backend.py            # One-click launcher script
```

---

## 🧪 Hackathon Demo Flow

1. **Launch Dashboard**: Open `http://localhost:8000` to view pre-loaded seed urban detections.
2. **Explore Feed & Evidence**: Filter events by category (Road Damage vs Waterlogging vs Traffic) and click any card to inspect full-screen evidence frames.
3. **Interactive Map**: Navigate to the GIS Map tab to view the simulated bus route polyline and color-coded location pins.
4. **Video Timeline Sync**: Switch to the Video tab to play the bus video; click timeline markers or detection items to seek directly to specific video timestamps.
5. **Upload & Analyze**: Drag & drop any pre-recorded MP4 video in the Upload tab to run real-time frame extraction, Roboflow model inference, and evidence generation.