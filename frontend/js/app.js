/**
 * UrbanEye AI Main Application Logic
 */

let allDetections = [];
let activeDetectionForModal = null;
let uploadStatusInterval = null;

document.addEventListener('DOMContentLoaded', () => {
    initDashboard();
});

async function initDashboard() {
    await checkSystemStatus();
    await refreshSummaryMetrics();
    await loadVideosList();
    await loadDetectionFeed();
}

async function checkSystemStatus() {
    try {
        const config = await API.getConfig();
        const badge = document.getElementById('roboflow-status-badge');
        const badgeText = document.getElementById('roboflow-status-text');

        if (config.api_key_configured) {
            badge.className = 'status-badge connected';
            badgeText.innerText = 'Roboflow Connected';
        } else {
            badge.className = 'status-badge fallback';
            badgeText.innerText = 'Roboflow Fallback Active';
        }
    } catch (e) {
        console.warn("Backend configuration endpoint unreachable:", e);
    }
}

async function refreshSummaryMetrics() {
    try {
        const summary = await API.getSummary();
        document.getElementById('stat-total-detections').innerText = summary.total_detections || 0;
        document.getElementById('stat-road-damage').innerText = summary.road_damage_count || 0;
        document.getElementById('stat-waterlogging').innerText = summary.waterlogging_count || 0;
        
        const densityEl = document.getElementById('stat-traffic-density');
        const currentDensity = summary.current_traffic_density || "LOW";
        densityEl.innerText = currentDensity;

        // Apply traffic density badge color
        if (currentDensity === 'HIGH' || currentDensity === 'SEVERE') {
            densityEl.style.color = '#ef4444';
        } else if (currentDensity === 'MEDIUM') {
            densityEl.style.color = '#f59e0b';
        } else {
            densityEl.style.color = '#06b6d4';
        }

    } catch (e) {
        console.error("Failed to load summary metrics:", e);
    }
}

async function loadVideosList() {
    try {
        const videos = await API.getVideos();
        const activeSelector = document.getElementById('active-video-selector');
        const filterSelector = document.getElementById('filter-video-id');

        if (videos && videos.length > 0) {
            activeSelector.innerHTML = videos.map(v => `<option value="${v.id}">${v.filename}</option>`).join('');
            filterSelector.innerHTML = `<option value="">All Videos</option>` + videos.map(v => `<option value="${v.id}">${v.filename}</option>`).join('');
        }
    } catch (e) {
        console.error("Failed to load videos list:", e);
    }
}

async function loadDetectionFeed() {
    const eventType = document.getElementById('filter-event-type').value;
    const videoId = document.getElementById('filter-video-id').value;

    try {
        allDetections = await API.getDetections(eventType, videoId);
        renderDetectionFeedCards(allDetections);
        
        // Also sync map and video player
        renderMapRouteAndDetections(allDetections);
        setupVideoSync(allDetections);
    } catch (e) {
        console.error("Failed to load detection feed:", e);
    }
}

function renderDetectionFeedCards(detections) {
    const container = document.getElementById('detections-feed-container');
    if (!container) return;

    if (!detections || detections.length === 0) {
        container.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #64748b;" class="glass-card">
                <i class="fa-solid fa-folder-open" style="font-size: 36px; margin-bottom: 10px;"></i>
                <p>No detection events recorded for the selected filter.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = detections.map(det => {
        const confPct = (det.confidence * 100).toFixed(1) + '%';
        const typeBadge = det.event_type.replace('_', ' ');

        return `
            <div class="feed-card glass-card" onclick="openEvidenceModal('${det.id}')">
                <div class="feed-thumb-container">
                    <img src="${det.evidence_frame_path}" alt="${det.subtype}" loading="lazy">
                    <span class="card-badge ${det.event_type}">${det.subtype || typeBadge}</span>
                    <span class="card-conf-tag">${confPct}</span>
                </div>
                
                <div class="feed-card-info">
                    <div class="feed-card-title">${det.subtype || det.event_type}</div>
                    
                    <div class="feed-meta-row">
                        <span><i class="fa-solid fa-clock"></i> ${det.timestamp_formatted}</span>
                        <span class="feed-gps-link"><i class="fa-solid fa-location-dot"></i> ${det.latitude.toFixed(4)}, ${det.longitude.toFixed(4)}</span>
                    </div>

                    <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
                        <i class="fa-solid fa-bus"></i> ${det.location_name || 'Urban Bus Route'}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function filterFeed() {
    const query = document.getElementById('feed-search').value.toLowerCase();
    if (!query) {
        renderDetectionFeedCards(allDetections);
        return;
    }

    const filtered = allDetections.filter(d => 
        (d.subtype && d.subtype.toLowerCase().includes(query)) ||
        (d.event_type && d.event_type.toLowerCase().includes(query)) ||
        (d.location_name && d.location_name.toLowerCase().includes(query)) ||
        (d.timestamp_formatted && d.timestamp_formatted.includes(query))
    );

    renderDetectionFeedCards(filtered);
}

function switchTab(tabId) {
    // Deactivate all tabs & panels
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

    // Activate target
    const btn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
    const panel = document.getElementById(tabId);

    if (btn) btn.classList.add('active');
    if (panel) panel.classList.add('active');

    // Trigger Leaflet resize calculation when switching to map tab
    if (tabId === 'tab-map' && map) {
        setTimeout(() => map.invalidateSize(), 200);
    }
}

async function openEvidenceModal(detectionId) {
    try {
        const det = await API.getDetectionById(detectionId);
        if (!det) return;

        activeDetectionForModal = det;

        document.getElementById('modal-event-badge').innerText = (det.subtype || det.event_type).toUpperCase();
        document.getElementById('modal-event-badge').className = `badge card-badge ${det.event_type}`;
        document.getElementById('modal-event-title').innerText = `${det.subtype || det.event_type} - Visual Evidence Frame`;
        document.getElementById('modal-evidence-img').src = det.evidence_frame_path;

        document.getElementById('modal-confidence').innerText = (det.confidence * 100).toFixed(1) + '%';
        document.getElementById('modal-timestamp').innerText = `${det.timestamp_formatted} (${det.timestamp_seconds.toFixed(1)}s)`;
        document.getElementById('modal-gps').innerText = `${det.latitude}, ${det.longitude} (Simulated GPS)`;
        document.getElementById('modal-location').innerText = det.location_name || 'Urban Bus Transit Route';

        const trafficRow = document.getElementById('modal-row-traffic');
        if (det.event_type === 'traffic_density') {
            trafficRow.style.display = 'flex';
            document.getElementById('modal-traffic-info').innerText = `${det.density || 'MEDIUM'} Density (${det.vehicle_count || 0} Vehicles Counted)`;
        } else {
            trafficRow.style.display = 'none';
        }

        document.getElementById('evidence-modal').classList.remove('hidden');
    } catch (e) {
        console.error("Failed to open evidence modal:", e);
    }
}

function closeEvidenceModal() {
    document.getElementById('evidence-modal').classList.add('hidden');
}

function jumpToEvidenceVideo() {
    if (activeDetectionForModal) {
        closeEvidenceModal();
        seekVideoToTimestamp(activeDetectionForModal.timestamp_seconds);
    }
}

function handleFileSelect(input) {
    if (input.files && input.files[0]) {
        document.getElementById('file-selected-name').innerText = `Selected File: ${input.files[0].name}`;
    }
}

async function handleVideoUpload(event) {
    event.preventDefault();
    const fileInput = document.getElementById('file-input');
    if (!fileInput.files || !fileInput.files[0]) {
        alert("Please select an MP4 video file first.");
        return;
    }

    const formData = new FormData();
    formData.append("file", fileInput.files[0]);

    const btnSubmit = document.getElementById('btn-upload-submit');
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Uploading & Analyzing...`;

    const progressContainer = document.getElementById('processing-progress-container');
    const progressBar = document.getElementById('progress-bar-fill');
    const progressText = document.getElementById('progress-percentage');
    progressContainer.classList.remove('hidden');
    progressBar.style.width = '20%';
    progressText.innerText = '20%';

    try {
        const res = await API.uploadVideo(formData);
        const videoId = res.video_id;

        // Poll status until complete
        uploadStatusInterval = setInterval(async () => {
            try {
                const details = await API.getVideoDetails(videoId);
                if (details) {
                    if (details.status === 'completed') {
                        clearInterval(uploadStatusInterval);
                        progressBar.style.width = '100%';
                        progressText.innerText = '100% Completed';
                        document.getElementById('progress-status-title').innerText = 'Analysis Complete! Updating Dashboard...';

                        setTimeout(async () => {
                            btnSubmit.disabled = false;
                            btnSubmit.innerHTML = `<i class="fa-solid fa-play"></i> Upload & Start AI Analysis`;
                            progressContainer.classList.add('hidden');
                            await initDashboard();
                            switchTab('tab-feed');
                        }, 1000);

                    } else if (details.status === 'error') {
                        clearInterval(uploadStatusInterval);
                        alert("Error processing video file.");
                        btnSubmit.disabled = false;
                        btnSubmit.innerHTML = `<i class="fa-solid fa-play"></i> Upload & Start AI Analysis`;
                    } else {
                        // Simulated progress update during processing
                        const currentPct = parseInt(progressBar.style.width) || 20;
                        if (currentPct < 90) {
                            progressBar.style.width = (currentPct + 15) + '%';
                            progressText.innerText = (currentPct + 15) + '%';
                        }
                    }
                }
            } catch (err) {
                console.error("Status check failed:", err);
            }
        }, 1500);

    } catch (e) {
        alert("Upload failed. Please try again.");
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `<i class="fa-solid fa-play"></i> Upload & Start AI Analysis`;
    }
}
