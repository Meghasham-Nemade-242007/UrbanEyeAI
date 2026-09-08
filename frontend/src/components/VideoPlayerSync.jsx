import React, { useRef, useState, useEffect } from 'react';

export default function VideoPlayerSync({ videoDetails, detections }) {
    const videoRef = useRef(null);
    const [playbackRate, setPlaybackRate] = useState(1.0);
    const [currentTimeSec, setCurrentTimeSec] = useState(0.0);

    // Reload HTML5 video player element whenever videoDetails changes
    useEffect(() => {
        if (videoRef.current && videoDetails?.filepath) {
            videoRef.current.load();
        }
    }, [videoDetails?.filepath]);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const handleTimeUpdate = () => {
            setCurrentTimeSec(video.currentTime);
        };

        video.addEventListener('timeupdate', handleTimeUpdate);
        return () => video.removeEventListener('timeupdate', handleTimeUpdate);
    }, []);

    const changePlaybackRate = (rate) => {
        setPlaybackRate(rate);
        if (videoRef.current) {
            videoRef.current.playbackRate = rate;
        }
    };

    const stepFrame = (direction) => {
        if (!videoRef.current) return;
        videoRef.current.pause();
        const fps = videoDetails?.fps || 30.0;
        const frameTime = 1.0 / fps;
        videoRef.current.currentTime = Math.max(0, Math.min(videoDetails?.duration_seconds || 300, videoRef.current.currentTime + (direction * frameTime)));
    };

    const seekTo = (sec) => {
        if (videoRef.current) {
            videoRef.current.currentTime = sec;
            videoRef.current.play().catch(() => {});
        }
    };

    const formatPreciseTime = (sec) => {
        const totalSec = Math.floor(sec);
        const ms = Math.floor((sec - totalSec) * 1000);
        const minutes = Math.floor(totalSec / 60);
        const seconds = totalSec % 60;
        const hours = Math.floor(minutes / 60);
        const minsFormatted = minutes % 60;
        return `${String(hours).padStart(2, '0')}:${String(minsFormatted).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
    };

    if (!videoDetails) return null;

    const fps = videoDetails?.fps || 30.0;
    const currentFrameIdx = Math.floor(currentTimeSec * fps);

    return (
        <div className="card-light video-layout">
            <div>
                <video ref={videoRef} id="main-video-player" controls style={{ borderRadius: '8px', width: '100%' }}>
                    <source src={videoDetails.filepath} />
                </video>

                {/* Playback Controls & Stepper */}
                <div style={{ marginTop: '12px', padding: '12px 16px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                    
                    {/* Timestamp & Frame Counter */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '15px', color: '#0284c7', backgroundColor: '#e0f2fe', padding: '6px 12px', borderRadius: '6px', border: '1px solid #bae6fd' }}>
                            <i className="fa-solid fa-clock"></i> {formatPreciseTime(currentTimeSec)}
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>
                            Frame #{currentFrameIdx}
                        </span>
                    </div>

                    {/* Frame Stepper */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => stepFrame(-1)} title="Step 1 Frame Back">
                            <i className="fa-solid fa-backward-step"></i> -1 Frame
                        </button>
                        <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => stepFrame(1)} title="Step 1 Frame Forward">
                            +1 Frame <i className="fa-solid fa-forward-step"></i>
                        </button>
                    </div>

                    {/* Speed Selector */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Speed:</label>
                        {[0.25, 0.5, 0.75, 1.0, 1.5, 2.0].map(rate => (
                            <button 
                                key={rate} 
                                className={`btn ${playbackRate === rate ? 'btn-primary' : 'btn-secondary'}`}
                                style={{ padding: '4px 8px', fontSize: '12px', minWidth: '36px' }}
                                onClick={() => changePlaybackRate(rate)}
                            >
                                {rate}x
                            </button>
                        ))}
                    </div>
                </div>

                {/* Timeline Bar */}
                <div className="timeline-bar">
                    {detections.map(det => {
                        const pct = (det.timestamp_seconds / (videoDetails.duration_seconds || 300)) * 100;
                        return (
                            <div 
                                key={det.id}
                                className={`timeline-tick ${det.event_type}`}
                                style={{ left: `${pct}%` }}
                                onClick={() => seekTo(det.timestamp_seconds)}
                                title={`${det.subtype || det.event_type} @ ${det.timestamp_formatted}`}
                            />
                        );
                    })}
                </div>
            </div>

            <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '16px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <i className="fa-solid fa-film" style={{ color: '#0284c7' }}></i> Telemetry Detections ({detections.length})
                </h3>
                <div className="timeline-list">
                    {detections.map(det => (
                        <div key={det.id} className={`timeline-card ${det.event_type}`} onClick={() => seekTo(det.timestamp_seconds)}>
                            <div>
                                <div style={{ fontWeight: 700, textTransform: 'capitalize', color: '#0f172a' }}>{det.subtype || det.event_type}</div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>{det.location_name}</div>
                            </div>
                            <div style={{ textAlign: 'right', color: '#0284c7', fontWeight: 600, fontSize: '13px' }}>
                                {det.timestamp_formatted}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
