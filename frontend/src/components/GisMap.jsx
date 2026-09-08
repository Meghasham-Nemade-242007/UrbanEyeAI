import React from 'react';

export default function GisMap() {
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
