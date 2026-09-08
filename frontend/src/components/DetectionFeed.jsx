import React, { useState } from 'react';

export default function DetectionFeed({ detections, onCardClick }) {
    const [filterCategory, setFilterCategory] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const filtered = (detections || []).filter(d => {
        const matchesCategory = !filterCategory || d.event_type === filterCategory;
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch = !q || [
            d.subtype,
            d.event_type,
            d.location_name,
            d.timestamp_formatted,
            d.density
        ].some(val => val && val.toLowerCase().includes(q));
        
        return matchesCategory && matchesSearch;
    });

    return (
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
                        <option value="">All Categories ({detections?.length || 0})</option>
                        <option value="road_damage">🕳️ Road Damage</option>
                        <option value="waterlogging">🌊 Waterlogging</option>
                        <option value="traffic_density">🚗 Traffic Density</option>
                    </select>
                </div>
            </div>

            {filtered.length === 0 ? (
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
                    {filtered.map(det => (
                        <div key={det.id} className="feed-card card-light" onClick={() => onCardClick(det)}>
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
    );
}
