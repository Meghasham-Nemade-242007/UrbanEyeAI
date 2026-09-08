/**
 * UrbanEye AI Interactive GIS Map Module (Leaflet.js)
 */
let map = null;
let markersLayerGroup = null;
let routePolyline = null;

function initGISMap() {
    if (map) return; // Already initialized

    // Default center: Pune urban transit corridor (FC Road / Deccan)
    map = L.map('gis-map').setView([18.5180, 73.8410], 13);

    // Dark tile layer (CartoDB Dark Matter)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);

    markersLayerGroup = L.layerGroup().addTo(map);
}

async function renderMapRouteAndDetections(detections) {
    initGISMap();
    markersLayerGroup.clearLayers();

    // Fetch simulated route waypoints
    try {
        const routeData = await API.getRoute();
        const waypoints = routeData.waypoints || [];

        if (waypoints.length > 0) {
            const latLngs = waypoints.map(wp => [wp.latitude, wp.longitude]);

            // Draw glowing bus route polyline
            if (routePolyline) map.removeLayer(routePolyline);
            routePolyline = L.polyline(latLngs, {
                color: '#06b6d4',
                weight: 4,
                opacity: 0.85,
                dashArray: '8, 8'
            }).addTo(map);

            map.fitBounds(routePolyline.getBounds(), { padding: [40, 40] });

            // Populate sidebar waypoints
            renderWaypointsList(waypoints);
        }
    } catch (e) {
        console.error("Failed to load map route:", e);
    }

    // Render detection location pins
    detections.forEach(det => {
        const lat = det.latitude;
        const lng = det.longitude;
        if (!lat || !lng) return;

        let pinColor = '#06b6d4';
        let pinIcon = 'fa-triangle-exclamation';

        if (det.event_type === 'road_damage') {
            pinColor = '#ef4444';
            pinIcon = 'fa-road';
        } else if (det.event_type === 'waterlogging') {
            pinColor = '#3b82f6';
            pinIcon = 'fa-water';
        } else if (det.event_type === 'traffic_density') {
            pinColor = '#f59e0b';
            pinIcon = 'fa-car-side';
        }

        const customHtmlIcon = L.divIcon({
            className: 'custom-map-pin',
            html: `<div style="background-color: ${pinColor}; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; box-shadow: 0 0 12px ${pinColor}; border: 2px solid #fff; font-size: 12px;">
                     <i class="fa-solid ${pinIcon}"></i>
                   </div>`,
            iconSize: [28, 28],
            iconAnchor: [14, 14]
        });

        const popupContent = `
            <div style="font-family: 'Inter', sans-serif; color: #1e293b; max-width: 220px;">
                <img src="${det.evidence_frame_path}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 6px; margin-bottom: 6px;">
                <div style="font-weight: 700; font-size: 14px; text-transform: uppercase; color: ${pinColor};">
                    ${det.subtype || det.event_type}
                </div>
                <div style="font-size: 12px; margin: 4px 0;">
                    <b>Confidence:</b> ${(det.confidence * 100).toFixed(1)}%<br>
                    <b>Timestamp:</b> ${det.timestamp_formatted}<br>
                    <b>Location:</b> ${det.location_name || 'Bus Transit Sector'}
                </div>
                <button onclick="openEvidenceModal('${det.id}')" style="width: 100%; padding: 6px; background: #06b6d4; color: #fff; border: none; border-radius: 4px; font-weight: 600; cursor: pointer; margin-top: 4px;">
                    Inspect Evidence Frame
                </button>
            </div>
        `;

        L.marker([lat, lng], { icon: customHtmlIcon })
            .bindPopup(popupContent)
            .addTo(markersLayerGroup);
    });
}

function renderWaypointsList(waypoints) {
    const container = document.getElementById('waypoints-list');
    if (!container) return;

    container.innerHTML = waypoints.map(wp => `
        <div class="waypoint-item">
            <span class="time"><i class="fa-solid fa-clock"></i> ${wp.formatted_time}</span>
            <span class="loc"><b>${wp.location_name}</b></span>
            <span style="color: #64748b; font-size: 11px;">GPS: ${wp.latitude.toFixed(4)}, ${wp.longitude.toFixed(4)}</span>
        </div>
    `).join('');
}
