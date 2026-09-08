import React from 'react';

export default function Header({ step, roboflowStatus, onUploadClick }) {
    return (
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
                    <button className="btn btn-secondary" onClick={onUploadClick}>
                        <i className="fa-solid fa-cloud-arrow-up"></i> Upload Another Video
                    </button>
                )}
            </div>
        </header>
    );
}
