import React from 'react';

export default function EvidenceModal({ detection, onClose }) {
    if (!detection) return null;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
                <button className="modal-close" onClick={onClose}>&times;</button>
                
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '20px', fontWeight: 700, marginBottom: '16px' }}>
                    <span className={`badge-tag ${detection.event_type}`} style={{ position: 'static', marginRight: '8px' }}>
                        {detection.subtype || detection.event_type}
                    </span>
                    Visual Evidence Frame Inspection
                </h3>

                <div className="modal-grid">
                    <div>
                        <div className="modal-img-container">
                            <img src={detection.evidence_frame_path} alt="Evidence Frame" />
                        </div>
                        <div style={{ marginTop: '10px', fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#f1f5f9', padding: '6px 12px', borderRadius: '6px' }}>
                            <i className="fa-solid fa-layer-group" style={{ color: '#0284c7' }}></i>
                            <span>All defects present in this frame (potholes, cracks, waterlogging) are clearly marked and bordered.</span>
                        </div>
                    </div>

                    <div className="modal-meta-list">
                        <div className="meta-row">
                            <span className="meta-label">Confidence Score:</span>
                            <span className="meta-val" style={{ color: '#0284c7' }}>{(detection.confidence * 100).toFixed(1)}%</span>
                        </div>
                        <div className="meta-row">
                            <span className="meta-label">Video Timestamp:</span>
                            <span className="meta-val">{detection.timestamp_formatted} ({detection.timestamp_seconds.toFixed(1)}s)</span>
                        </div>
                        <div className="meta-row">
                            <span className="meta-label">Simulated GPS:</span>
                            <span className="meta-val">{detection.latitude}, {detection.longitude}</span>
                        </div>
                        <div className="meta-row">
                            <span className="meta-label">Location Name:</span>
                            <span className="meta-val">{detection.location_name}</span>
                        </div>
                        {detection.event_type === 'traffic_density' && (
                            <div className="meta-row">
                                <span className="meta-label">Vehicle Count:</span>
                                <span className="meta-val">{detection.vehicle_count || 0} Vehicles ({detection.density})</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
