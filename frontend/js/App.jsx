const { useState, useEffect, useRef } = React;

/**
 * API Wrapper Helper
 */
const API = {
    async getSummary(videoId = "") {
        let url = "/api/summary";
        if (videoId) url += `?video_id=${encodeURIComponent(videoId)}`;
        const res = await fetch(url);
        return await res.json();
    },

    async getDetections(eventType = "", videoId = "") {
        let url = "/api/detections";
        const params = [];
        if (eventType) params.push(`event_type=${encodeURIComponent(eventType)}`);
        if (videoId) params.push(`video_id=${encodeURIComponent(videoId)}`);
        if (params.length > 0) url += "?" + params.join("&");
        const res = await fetch(url);
        return await res.json();
    },

    async getDetectionById(id) {
        const res = await fetch(`/api/detections/${id}`);
        return await res.json();
    },

    async getVideoDetails(videoId) {
        const res = await fetch(`/api/videos/${videoId}`);
        return await res.json();
    },

    async getRoute() {
        const res = await fetch("/api/route");
        return await res.json();
    },

    async getConfig() {
        const res = await fetch("/api/config");
        return await res.json();
    },

    async uploadVideo(formData) {
        const res = await fetch("/api/videos/upload", {
            method: "POST",
            body: formData
        });
        return await res.json();
    }
};

/**
 * Main Application Component
 */
function App() {
    const [step, setStep] = useState('UPLOAD'); // 'UPLOAD' vs 'DASHBOARD'
    const [currentVideoId, setCurrentVideoId] = useState(null);
    const [videoDetails, setVideoDetails] = useState(null);
    const [summary, setSummary] = useState(null);
    const [detections, setDetections] = useState([]);
    const [selectedFile, setSelectedFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [progressPct, setProgressPct] = useState(0);
    const [progressText, setProgressText] = useState("");
    const [activeTab, setActiveTab] = useState('feed'); // 'feed', 'map', 'video'
    const [filterCategory, setFilterCategory] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [modalDetection, setModalDetection] = useState(null);
    const [roboflowStatus, setRoboflowStatus] = useState("Connected");

    useEffect(() => {
        API.getConfig().then(cfg => {
            if (cfg && cfg.api_key_configured) {
                setRoboflowStatus("Connected");
            } else {
                setRoboflowStatus("Fallback Mode");
            }
        }).catch(() => {});
    }, []);

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const startAnalysis = async (e) => {
        e.preventDefault();
        if (!selectedFile) {
            alert("Please select a pre-recorded bus MP4 video file first.");
            return;
        }

        setIsUploading(true);
        setProgressPct(15);
        setProgressText("Uploading video file to backend...");

        try {
            const formData = new FormData();
            formData.append("file", selectedFile);

            const uploadRes = await API.uploadVideo(formData);
            const videoId = uploadRes.video_id;
            setCurrentVideoId(videoId);

            setProgressPct(35);
            setProgressText("Processing video frames & querying Roboflow AI models...");

            const interval = setInterval(async () => {
                try {
                    const details = await API.getVideoDetails(videoId);
                    if (details) {
                        if (details.status === 'completed') {
                            clearInterval(interval);
                            setProgressPct(100);
                            setProgressText("AI Analysis Complete! Unlocking Dashboard...");

                            setTimeout(() => {
                                setIsUploading(false);
                                setVideoDetails(details);
                                loadDashboardData(videoId);
                                setStep('DASHBOARD');
                            }, 800);

                        } else if (details.status === 'error') {
                            clearInterval(interval);
                            setIsUploading(false);
                            alert("Error analyzing video file.");
                        } else {
                            setProgressPct(prev => Math.min(prev + 12, 90));
                        }
                    }
                } catch (err) {
                    console.error("Status polling failed:", err);
                }
            }, 1500);

        } catch (err) {
            setIsUploading(false);
            alert("Upload failed. Please try again.");
        }
    };

    const loadDashboardData = async (videoId) => {
        try {
            const sumData = await API.getSummary(videoId);
            setSummary(sumData);

            const detData = await API.getDetections("", videoId);
            setDetections(detData);
        } catch (e) {
            console.error("Failed to load dashboard telemetry:", e);
        }
    };

    const filteredDetections = detections.filter(d => {
        const matchesCategory = !filterCategory || d.event_type === filterCategory;
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch = !q || 
            (d.subtype && d.subtype.toLowerCase().includes(q)) ||
            (d.event_type && d.event_type.toLowerCase().includes(q)) ||
            (d.location_name && d.location_name.toLowerCase().includes(q)) ||
            (d.timestamp_formatted && d.timestamp_formatted.toLowerCase().includes(q)) ||
            (d.density && d.density.toLowerCase().includes(q));
        return matchesCategory && matchesSearch;
    });

    return (
        <div className="app-container">
            
            {/* Header Navbar */}
            <header className="navbar">
                <div className="nav-brand">
                    <div className="brand-logo">
                        <i className="fa-solid fa-bus-simple"></i>
                    </div>
                    <div className="brand-text">
                        <h1>URBANEYE AI</h1>
                        <p>Mobile Bus Urban Sensing & Visual Telemetry Platform</p>
                    </div>
                </div>

                <div className="nav-controls">
                    <div className={`status-badge ${roboflowStatus === 'Connected' ? 'connected' : 'fallback'}`}>
                        <span className="status-dot"></span>
                        <span>Roboflow {roboflowStatus}</span>
                    </div>

                    {step === 'DASHBOARD' && (
                        <button className="btn btn-secondary" onClick={() => setStep('UPLOAD')}>
                            <i className="fa-solid fa-cloud-arrow-up"></i> Upload Another Video
                        </button>
                    )}
                </div>
            </header>

            {/* STEP 1: INITIAL UPLOAD LANDING SCREEN */}
            {step === 'UPLOAD' && (
                <div className="hero-container">
                    <div className="hero-header">
                        <h2>Upload Bus Footage to Begin Analysis</h2>
                        <p>UrbanEye AI turns pre-recorded public transport bus videos into structured urban intelligence.</p>
                    </div>

                    <div className="card-light hero-card">
                        <form onSubmit={startAnalysis}>
                            <div className="drop-zone" onClick={() => document.getElementById('hero-file-input').click()}>
                                <i className="fa-solid fa-file-video drop-icon"></i>
                                <span className="drop-text">Click or Drag & Drop Pre-Recorded Bus MP4 Video</span>
                                <span className="drop-sub">Supported Formats: .mp4, .avi, .mov</span>
                                <input 
                                    type="file" 
                                    id="hero-file-input" 
                                    accept="video/mp4,video/avi,video/mov" 
                                    style={{ display: 'none' }} 
                                    onChange={handleFileChange}
                                />
                            </div>

                            {selectedFile && (
                                <div className="selected-file-banner" style={{ marginTop: '16px' }}>
                                    <i className="fa-solid fa-circle-check"></i>
                                    <span>Selected Video: <b>{selectedFile.name}</b> ({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)</span>
                                </div>
                            )}

                            {!isUploading ? (
                                <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: '20px' }}>
                                    <i className="fa-solid fa-play"></i> Upload & Start AI Analysis
                                </button>
                            ) : (
                                <div className="progress-box">
                                    <div className="progress-info">
                                        <span>{progressText}</span>
                                        <span>{progressPct}%</span>
                                    </div>
                                    <div className="progress-track">
                                        <div className="progress-fill" style={{ width: `${progressPct}%` }}></div>
                                    </div>
                                </div>
                            )}
                        </form>
                    </div>
                </div>
            )}

            {/* STEP 2: FULL INTERACTIVE DASHBOARD */}
            {step === 'DASHBOARD' && summary && (
                <>
                    <SummaryCardsView summary={summary} />

                    <nav className="tabs-bar">
                        <button className={`tab-btn ${activeTab === 'feed' ? 'active' : ''}`} onClick={() => setActiveTab('feed')}>
                            <i className="fa-solid fa-list-check"></i> Detection Feed & Evidence ({filteredDetections.length})
                        </button>
                        <button className={`tab-btn ${activeTab === 'map' ? 'active' : ''}`} onClick={() => setActiveTab('map')}>
                            <i className="fa-solid fa-map-location-dot"></i> Interactive GIS Route Map
                        </button>
                        <button className={`tab-btn ${activeTab === 'video' ? 'active' : ''}`} onClick={() => setActiveTab('video')}>
                            <i className="fa-solid fa-video"></i> Synchronized Video Player
                        </button>
                    </nav>

                    {/* TAB 1: DETECTION FEED */}
                    {activeTab === 'feed' && (
                        <section style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div className="card-light" style={{ padding: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
                                <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
                                    <i className="fa-solid fa-magnifying-glass" style={{ position: 'absolute', left: '14px', top: '13px', color: '#94a3b8' }}></i>
                                    <input 
                                        type="text" 
                                        placeholder="Search detections by keyword, pothole, timestamp (00:02:37)..." 
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        style={{ width: '100%', padding: '10px 14px 10px 38px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', outline: 'none' }}
                                    />
                                    {searchQuery && (
                                        <button 
                                            onClick={() => setSearchQuery('')}
                                            style={{ position: 'absolute', right: '12px', top: '10px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '16px' }}
                                        >
                                            &times;
                                        </button>
                                    )}
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>Filter Category:</label>
                                    <select 
                                        value={filterCategory} 
                                        onChange={(e) => setFilterCategory(e.target.value)}
                                        style={{ padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', backgroundColor: '#ffffff', cursor: 'pointer' }}
                                    >
                                        <option value="">All Categories ({detections.length})</option>
                                        <option value="road_damage">🕳️ Road Damage</option>
                                        <option value="waterlogging">🌊 Waterlogging</option>
                                        <option value="traffic_density">🚗 Traffic Density</option>
                                    </select>
                                </div>
                            </div>

                            {filteredDetections.length === 0 ? (
                                <div className="card-light" style={{ textAlign: 'center', padding: '48px 24px', color: '#64748b' }}>
                                    <i className="fa-solid fa-shield-check" style={{ fontSize: '42px', color: '#10b981', marginBottom: '12px', display: 'block' }}></i>
                                    <h3 style={{ fontFamily: 'Outfit, sans-serif', color: '#0f172a', fontSize: '18px', fontWeight: 700 }}>
                                        {searchQuery || filterCategory ? 'No Matching Telemetry Detections Found' : 'Clean Transit Section — No Defects Detected'}
                                    </h3>
                                    <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '6px', maxWidth: '420px', margin: '6px auto 0' }}>
                                        {searchQuery || filterCategory ? 'Try adjusting your search keywords or category filter.' : 'The AI model analyzed the video frames and detected no severe road damage or waterlogging.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="feed-grid">
                                    {filteredDetections.map(det => (
                                        <div key={det.id} className="feed-card card-light" onClick={() => setModalDetection(det)}>
                                            <div className="feed-thumb-box">
                                                <img src={det.evidence_frame_path} alt={det.subtype} />
                                                <span className={`badge-tag ${det.event_type}`}>{det.subtype || det.event_type}</span>
                                                <span className="conf-pill">{(det.confidence * 100).toFixed(1)}%</span>
                                            </div>

                                            <div className="feed-info">
                                                <div className="feed-title">{det.subtype || det.event_type}</div>
                                                <div className="feed-meta">
                                                    <span><i className="fa-solid fa-clock"></i> {det.timestamp_formatted}</span>
                                                    <span style={{ color: '#0284c7' }}><i className="fa-solid fa-location-dot"></i> {det.latitude.toFixed(4)}, {det.longitude.toFixed(4)}</span>
                                                </div>
                                                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                                    <i className="fa-solid fa-bus"></i> {det.location_name || 'Urban Bus Route'}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}

                    {/* TAB 2: GIS MAP PLACEHOLDER */}
                    {activeTab === 'map' && (
                        <GisMapPlaceholderView />
                    )}

                    {/* TAB 3: VIDEO PLAYER WITH SPEED CONTROLS & FRAME STEPPERS */}
                    {activeTab === 'video' && videoDetails && (
                        <VideoSyncControlsView videoDetails={videoDetails} detections={detections} />
                    )}
                </>
            )}

            {/* EVIDENCE INSPECTION MODAL */}
            {modalDetection && (
                <div className="modal-overlay" onClick={() => setModalDetection(null)}>
                    <div className="modal-box" onClick={(e) => e.stopPropagation()}>
                        <button className="modal-close" onClick={() => setModalDetection(null)}>&times;</button>
                        
                        <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '20px', fontWeight: 700, marginBottom: '16px' }}>
                            <span className={`badge-tag ${modalDetection.event_type}`} style={{ position: 'static', marginRight: '8px' }}>
                                {modalDetection.subtype || modalDetection.event_type}
                            </span>
                            Visual Evidence Frame Inspection
                        </h3>

                        <div className="modal-grid">
                            <div className="modal-img-container">
                                <img src={modalDetection.evidence_frame_path} alt="Evidence Frame" />
                            </div>

                            <div className="modal-meta-list">
                                <div className="meta-row">
                                    <span className="meta-label">Confidence Score:</span>
                                    <span className="meta-val" style={{ color: '#0284c7' }}>{(modalDetection.confidence * 100).toFixed(1)}%</span>
                                </div>
                                <div className="meta-row">
                                    <span className="meta-label">Video Timestamp:</span>
                                    <span className="meta-val">{modalDetection.timestamp_formatted} ({modalDetection.timestamp_seconds.toFixed(1)}s)</span>
                                </div>
                                <div className="meta-row">
                                    <span className="meta-label">Simulated GPS:</span>
                                    <span className="meta-val">{modalDetection.latitude}, {modalDetection.longitude}</span>
                                </div>
                                <div className="meta-row">
                                    <span className="meta-label">Location Name:</span>
                                    <span className="meta-val">{modalDetection.location_name}</span>
                                </div>
                                {modalDetection.event_type === 'traffic_density' && (
                                    <div className="meta-row">
                                        <span className="meta-label">Vehicle Count:</span>
                                        <span className="meta-val">{modalDetection.vehicle_count || 0} Vehicles ({modalDetection.density})</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}

/**
 * Summary Cards Sub-Component with Traffic Status Calculation
 */
function SummaryCardsView({ summary }) {
    if (!summary) return null;

    const density = (summary.current_traffic_density || 'LOW').toUpperCase();

    let trafficColor = '#059669'; // Emerald for LOW
    let trafficBg = '#ecfdf5';
    let trafficSub = 'Optimal Traffic Flow';

    if (density === 'MEDIUM') {
        trafficColor = '#d97706';
        trafficBg = '#fffbeb';
        trafficSub = 'Moderate Vehicle Density';
    } else if (density === 'HIGH') {
        trafficColor = '#dc2626';
        trafficBg = '#fef2f2';
        trafficSub = 'Heavy Vehicle Congestion';
    } else if (density === 'SEVERE') {
        trafficColor = '#e11d48';
        trafficBg = '#fff1f2';
        trafficSub = 'Severe Transit Gridlock';
    }

    return (
        <section className="metrics-grid">
            <div className="metric-card card-light" style={{ borderTop: '3px solid #0284c7' }}>
                <div className="card-icon cyan"><i className="fa-solid fa-database"></i></div>
                <div className="card-content">
                    <span className="card-title">Total Urban Detections</span>
                    <h2 className="card-value">{summary.total_detections}</h2>
                    <span className="card-sub">Saved Evidence Frames</span>
                </div>
            </div>

            <div className="metric-card card-light" style={{ borderTop: '3px solid #dc2626' }}>
                <div className="card-icon red"><i className="fa-solid fa-triangle-exclamation"></i></div>
                <div className="card-content">
                    <span className="card-title">Road Surface Damage</span>
                    <h2 className="card-value">{summary.road_damage_count}</h2>
                    <span className="card-sub">Potholes & Road Cracks</span>
                </div>
            </div>

            <div className="metric-card card-light" style={{ borderTop: '3px solid #2563eb' }}>
                <div className="card-icon blue"><i className="fa-solid fa-water"></i></div>
                <div className="card-content">
                    <span className="card-title">Waterlogging Incidents</span>
                    <h2 className="card-value">{summary.waterlogging_count}</h2>
                    <span className="card-sub">Flooded Transit Sections</span>
                </div>
            </div>

            <div className="metric-card card-light" style={{ borderTop: `3px solid ${trafficColor}` }}>
                <div className="card-icon" style={{ backgroundColor: trafficBg, color: trafficColor }}>
                    <i className="fa-solid fa-car-side"></i>
                </div>
                <div className="card-content">
                    <span className="card-title">Traffic Density Status</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                        <h2 className="card-value" style={{ color: trafficColor }}>
                            {density}
                        </h2>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', backgroundColor: trafficBg, color: trafficColor }}>
                            TELEMETRY
                        </span>
                    </div>
                    <span className="card-sub">{trafficSub}</span>
                </div>
            </div>
        </section>
    );
}

/**
 * GIS Map Placeholder View Component
 */
function GisMapPlaceholderView() {
    return (
        <div className="card-light map-layout">
            <div className="map-sidebar">
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '16px' }}>
                    <i className="fa-solid fa-route"></i> GIS Route Telemetry
                </h3>
                <p style={{ fontSize: '13px', color: '#64748b', marginTop: '6px' }}>
                    Spatial mapping interface reserved for custom GPS telemetry implementation.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', marginTop: '16px' }}>
                    <div style={{ padding: '8px 12px', backgroundColor: '#f1f5f9', borderRadius: '6px', color: '#475569', fontWeight: 500 }}>
                        <i className="fa-solid fa-satellite-dish"></i> Status: Standby
                    </div>
                </div>
            </div>
            <div className="map-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' }}>
                <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    <i className="fa-solid fa-map-location-dot" style={{ fontSize: '48px', color: '#cbd5e1', marginBottom: '16px', display: 'block' }}></i>
                    <h3 style={{ fontFamily: 'Outfit, sans-serif', color: '#334155', fontSize: '18px', fontWeight: 700 }}>GIS Mapping Interface</h3>
                    <p style={{ fontSize: '13.5px', color: '#94a3b8', marginTop: '6px', maxWidth: '380px' }}>
                        Map visualization module reserved for custom spatial telemetry & route mapping integration.
                    </p>
                </div>
            </div>
        </div>
    );
}

/**
 * Synchronized Video Player Component with Video Reloading & Speed Controls
 */
function VideoSyncControlsView({ videoDetails, detections }) {
    const videoRef = useRef(null);
    const [playbackRate, setPlaybackRate] = useState(1.0);
    const [currentTimeSec, setCurrentTimeSec] = useState(0.0);

    // Reload HTML5 video player when videoDetails changes
    useEffect(() => {
        if (videoRef.current && videoDetails) {
            videoRef.current.load();
        }
    }, [videoDetails?.filepath]);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const handleTimeUpdate = () => {
            setCurrentTimeSec(video.currentTime);
        };

        video.addEventListener('timeupdate', handleTimeUpdate);
        return () => video.removeEventListener('timeupdate', handleTimeUpdate);
    }, []);

    const changePlaybackRate = (rate) => {
        setPlaybackRate(rate);
        if (videoRef.current) {
            videoRef.current.playbackRate = rate;
        }
    };

    const stepFrame = (direction) => {
        if (!videoRef.current) return;
        videoRef.current.pause();
        const fps = videoDetails?.fps || 30.0;
        const frameTime = 1.0 / fps;
        videoRef.current.currentTime = Math.max(0, Math.min(videoDetails?.duration_seconds || 300, videoRef.current.currentTime + (direction * frameTime)));
    };

    const seekTo = (sec) => {
        if (videoRef.current) {
            videoRef.current.currentTime = sec;
            videoRef.current.play().catch(() => {});
        }
    };

    const formatPreciseTime = (sec) => {
        const totalSec = Math.floor(sec);
        const ms = Math.floor((sec - totalSec) * 1000);
        const minutes = Math.floor(totalSec / 60);
        const seconds = totalSec % 60;
        const hours = Math.floor(minutes / 60);
        const minsFormatted = minutes % 60;
        return `${String(hours).padStart(2, '0')}:${String(minsFormatted).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
    };

    const fps = videoDetails?.fps || 30.0;
    const currentFrameIdx = Math.floor(currentTimeSec * fps);

    return (
        <div className="card-light video-layout">
            <div>
                <video ref={videoRef} id="main-video-player" controls style={{ borderRadius: '8px', width: '100%' }}>
                    <source src={videoDetails.filepath} type="video/mp4" />
                </video>

                {/* Advanced Playback Speed & Frame Controls Bar */}
                <div style={{ marginTop: '12px', padding: '12px 16px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                    
                    {/* Timestamp & Frame Counter */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '15px', color: '#0284c7', backgroundColor: '#e0f2fe', padding: '6px 12px', borderRadius: '6px', border: '1px solid #bae6fd' }}>
                            <i className="fa-solid fa-clock"></i> {formatPreciseTime(currentTimeSec)}
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>
                            Frame #{currentFrameIdx}
                        </span>
                    </div>

                    {/* Frame-by-Frame Stepper */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => stepFrame(-1)} title="Step 1 Frame Back">
                            <i className="fa-solid fa-backward-step"></i> -1 Frame
                        </button>
                        <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => stepFrame(1)} title="Step 1 Frame Forward">
                            +1 Frame <i className="fa-solid fa-forward-step"></i>
                        </button>
                    </div>

                    {/* Playback Speed Selector */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Speed:</label>
                        {[0.25, 0.5, 0.75, 1.0, 1.5, 2.0].map(rate => (
                            <button 
                                key={rate} 
                                className={`btn ${playbackRate === rate ? 'btn-primary' : 'btn-secondary'}`}
                                style={{ padding: '4px 8px', fontSize: '12px', minWidth: '36px' }}
                                onClick={() => changePlaybackRate(rate)}
                            >
                                {rate}x
                            </button>
                        ))}
                    </div>
                </div>

                {/* Timeline Detection Ticks Bar */}
                <div className="timeline-bar">
                    {detections.map(det => {
                        const pct = (det.timestamp_seconds / (videoDetails.duration_seconds || 300)) * 100;
                        return (
                            <div 
                                key={det.id}
                                className={`timeline-tick ${det.event_type}`}
                                style={{ left: `${pct}%` }}
                                onClick={() => seekTo(det.timestamp_seconds)}
                                title={`${det.subtype || det.event_type} @ ${det.timestamp_formatted}`}
                            />
                        );
                    })}
                </div>
            </div>

            <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '16px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <i className="fa-solid fa-film" style={{ color: '#0284c7' }}></i> Telemetry Detections ({detections.length})
                </h3>
                <div className="timeline-list">
                    {detections.map(det => (
                        <div key={det.id} className={`timeline-card ${det.event_type}`} onClick={() => seekTo(det.timestamp_seconds)}>
                            <div>
                                <div style={{ fontWeight: 700, textTransform: 'capitalize', color: '#0f172a' }}>{det.subtype || det.event_type}</div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>{det.location_name}</div>
                            </div>
                            <div style={{ textAlign: 'right', color: '#0284c7', fontWeight: 600, fontSize: '13px' }}>
                                {det.timestamp_formatted}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
