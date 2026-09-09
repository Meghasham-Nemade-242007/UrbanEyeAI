import React from 'react';

export default function SummaryCards({ summary }) {
    if (!summary) return null;

    const isTrafficAvailable = summary.current_traffic_density && summary.current_traffic_density !== 'NOT AVAILABLE' && (summary.traffic_events_count > 0);
    const density = isTrafficAvailable ? summary.current_traffic_density.toUpperCase() : 'NOT AVAILABLE';

    let trafficColor = '#64748b'; // Gray for Not Available
    let trafficBg = '#f1f5f9';
    let trafficSub = 'No Vehicles Detected';
    let trafficBadge = 'NO DATA';

    if (density === 'LOW') {
        trafficColor = '#059669'; // Emerald for LOW
        trafficBg = '#ecfdf5';
        trafficSub = 'Optimal Traffic Flow';
        trafficBadge = 'TELEMETRY';
    } else if (density === 'MEDIUM') {
        trafficColor = '#d97706';
        trafficBg = '#fffbeb';
        trafficSub = 'Moderate Vehicle Density';
        trafficBadge = 'TELEMETRY';
    } else if (density === 'HIGH') {
        trafficColor = '#dc2626';
        trafficBg = '#fef2f2';
        trafficSub = 'Heavy Vehicle Congestion';
        trafficBadge = 'CONGESTION';
    } else if (density === 'SEVERE') {
        trafficColor = '#e11d48';
        trafficBg = '#fff1f2';
        trafficSub = 'Severe Transit Gridlock';
        trafficBadge = 'GRIDLOCK';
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
                        <h2 className="card-value" style={{ color: trafficColor, fontSize: density === 'NOT AVAILABLE' ? '19px' : undefined }}>
                            {density}
                        </h2>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', backgroundColor: trafficBg, color: trafficColor }}>
                            {trafficBadge}
                        </span>
                    </div>
                    <span className="card-sub">{trafficSub}</span>
                </div>
            </div>
        </section>
    );
}
