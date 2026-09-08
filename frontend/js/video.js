/**
 * UrbanEye AI Synchronized Video Player Module
 */

let currentVideoDetections = [];
let currentVideoDuration = 300.0;

function setupVideoSync(detections, duration = 300.0) {
    currentVideoDetections = detections;
    currentVideoDuration = duration;

    renderTimelineMarkers();
    renderVideoSidebarDetections();
}

function renderTimelineMarkers() {
    const timelineBar = document.getElementById('timeline-bar');
    if (!timelineBar) return;

    timelineBar.innerHTML = '';
    const player = document.getElementById('main-video-player');
    const dur = player.duration || currentVideoDuration || 300.0;

    currentVideoDetections.forEach(det => {
        const pct = (det.timestamp_seconds / dur) * 100;
        if (pct >= 0 && pct <= 100) {
            const marker = document.createElement('div');
            marker.className = `timeline-marker ${det.event_type}`;
            marker.style.left = `${pct}%`;
            marker.title = `${det.subtype || det.event_type} @ ${det.timestamp_formatted} (${(det.confidence * 100).toFixed(1)}%)`;
            marker.onclick = () => seekVideoToTimestamp(det.timestamp_seconds);
            timelineBar.appendChild(marker);
        }
    });
}

function renderVideoSidebarDetections() {
    const container = document.getElementById('timeline-detections-list');
    if (!container) return;

    if (currentVideoDetections.length === 0) {
        container.innerHTML = `<div style="color: #64748b; font-size: 13px; padding: 10px;">No detections recorded for this video.</div>`;
        return;
    }

    container.innerHTML = currentVideoDetections.map(det => `
        <div class="timeline-item ${det.event_type}" onclick="seekVideoToTimestamp(${det.timestamp_seconds})">
            <div>
                <div style="font-weight: 700; font-size: 14px; text-transform: capitalize;">
                    ${det.subtype || det.event_type}
                </div>
                <div style="font-size: 12px; color: #94a3b8;">
                    ${det.location_name || 'Bus Transit Corridor'}
                </div>
            </div>
            <div style="text-align: right;">
                <div style="color: #06b6d4; font-weight: 600; font-size: 13px;">
                    ${det.timestamp_formatted}
                </div>
                <div style="font-size: 11px; color: #64748b;">
                    ${(det.confidence * 100).toFixed(1)}%
                </div>
            </div>
        </div>
    `).join('');
}

function seekVideoToTimestamp(seconds) {
    const player = document.getElementById('main-video-player');
    if (player) {
        player.currentTime = seconds;
        player.play().catch(() => {});
        
        // Highlight active tab
        switchTab('tab-video');
    }
}

async function changeActiveVideo(videoId) {
    try {
        const video = await API.getVideoDetails(videoId);
        if (video) {
            const player = document.getElementById('main-video-player');
            const source = document.getElementById('video-source');
            source.src = video.filepath;
            player.load();

            const videoDetections = await API.getDetections("", videoId);
            setupVideoSync(videoDetections, video.duration_seconds);
        }
    } catch (e) {
        console.error("Failed to change video:", e);
    }
}
