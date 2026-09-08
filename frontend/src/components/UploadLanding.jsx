import React, { useState } from 'react';

export default function UploadLanding({ onAnalysisComplete }) {
    const [selectedFile, setSelectedFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [progressPct, setProgressPct] = useState(0);
    const [progressText, setProgressText] = useState("");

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

            const res = await fetch("/api/videos/upload", {
                method: "POST",
                body: formData
            });
            const uploadRes = await res.json();
            const videoId = uploadRes.video_id;

            setProgressPct(35);
            setProgressText("Processing video frames & querying Roboflow AI models...");

            const interval = setInterval(async () => {
                try {
                    const statusRes = await fetch(`/api/videos/${videoId}`);
                    const details = await statusRes.json();
                    if (details) {
                        if (details.status === 'completed') {
                            clearInterval(interval);
                            setProgressPct(100);
                            setProgressText("AI Analysis Complete! Unlocking Dashboard...");

                            setTimeout(() => {
                                setIsUploading(false);
                                onAnalysisComplete(details);
                            }, 800);
                        } else if (details.status === 'error') {
                            clearInterval(interval);
                            setIsUploading(false);
                            alert("Error processing video file.");
                        } else {
                            setProgressPct(prev => Math.min(prev + 12, 90));
                        }
                    }
                } catch (err) {
                    console.error("Polling error:", err);
                }
            }, 1500);

        } catch (err) {
            setIsUploading(false);
            alert("Upload failed. Please try again.");
        }
    };

    return (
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
    );
}
