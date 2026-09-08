import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import UploadLanding from './components/UploadLanding';
import SummaryCards from './components/SummaryCards';
import DetectionFeed from './components/DetectionFeed';
import GisMap from './components/GisMap';
import VideoPlayerSync from './components/VideoPlayerSync';
import EvidenceModal from './components/EvidenceModal';
import { API } from './services/api';

export default function App() {
    const [step, setStep] = useState('UPLOAD'); // 'UPLOAD' vs 'DASHBOARD'
    const [currentVideoId, setCurrentVideoId] = useState(null);
    const [videoDetails, setVideoDetails] = useState(null);
    const [summary, setSummary] = useState(null);
    const [detections, setDetections] = useState([]);
    const [activeTab, setActiveTab] = useState('feed'); // 'feed', 'map', 'video'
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

    const handleAnalysisComplete = async (details) => {
        setCurrentVideoId(details.id);
        setVideoDetails(details);

        try {
            const sumData = await API.getSummary(details.id);
            setSummary(sumData);

            const detData = await API.getDetections("", details.id);
            setDetections(detData);

            setStep('DASHBOARD');
        } catch (e) {
            console.error("Failed to load telemetry:", e);
        }
    };

    return (
        <div className="app-container">
            <Header 
                step={step} 
                roboflowStatus={roboflowStatus} 
                onUploadClick={() => setStep('UPLOAD')} 
            />

            {step === 'UPLOAD' && (
                <UploadLanding onAnalysisComplete={handleAnalysisComplete} />
            )}

            {step === 'DASHBOARD' && summary && (
                <>
                    <SummaryCards summary={summary} />

                    <nav className="tabs-bar">
                        <button className={`tab-btn ${activeTab === 'feed' ? 'active' : ''}`} onClick={() => setActiveTab('feed')}>
                            <i className="fa-solid fa-list-check"></i> Detection Feed & Evidence ({detections.length})
                        </button>
                        <button className={`tab-btn ${activeTab === 'map' ? 'active' : ''}`} onClick={() => setActiveTab('map')}>
                            <i className="fa-solid fa-map-location-dot"></i> Interactive GIS Route Map
                        </button>
                        <button className={`tab-btn ${activeTab === 'video' ? 'active' : ''}`} onClick={() => setActiveTab('video')}>
                            <i className="fa-solid fa-video"></i> Synchronized Video Player
                        </button>
                    </nav>

                    {activeTab === 'feed' && (
                        <DetectionFeed 
                            detections={detections} 
                            onCardClick={(det) => setModalDetection(det)} 
                        />
                    )}

                    {activeTab === 'map' && (
                        <GisMap detections={detections} />
                    )}

                    {activeTab === 'video' && videoDetails && (
                        <VideoPlayerSync 
                            videoDetails={videoDetails} 
                            detections={detections} 
                        />
                    )}
                </>
            )}

            {modalDetection && (
                <EvidenceModal 
                    detection={modalDetection} 
                    onClose={() => setModalDetection(null)} 
                />
            )}
        </div>
    );
}
