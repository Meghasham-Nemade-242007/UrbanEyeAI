/**
 * UrbanEye AI API Client Module
 */
const API_BASE = "";

const API = {
    async getSummary() {
        const res = await fetch(`${API_BASE}/api/summary`);
        return await res.json();
    },

    async getDetections(eventType = "", videoId = "", minConfidence = 0.0) {
        let url = `${API_BASE}/api/detections?min_confidence=${minConfidence}`;
        if (eventType) url += `&event_type=${encodeURIComponent(eventType)}`;
        if (videoId) url += `&video_id=${encodeURIComponent(videoId)}`;
        
        const res = await fetch(url);
        return await res.json();
    },

    async getDetectionById(detectionId) {
        const res = await fetch(`${API_BASE}/api/detections/${detectionId}`);
        return await res.json();
    },

    async getVideos() {
        const res = await fetch(`${API_BASE}/api/videos`);
        return await res.json();
    },

    async getVideoDetails(videoId) {
        const res = await fetch(`${API_BASE}/api/videos/${videoId}`);
        return await res.json();
    },

    async getRoute() {
        const res = await fetch(`${API_BASE}/api/route`);
        return await res.json();
    },

    async getConfig() {
        const res = await fetch(`${API_BASE}/api/config`);
        return await res.json();
    },

    async uploadVideo(formData) {
        const res = await fetch(`${API_BASE}/api/videos/upload`, {
            method: "POST",
            body: formData
        });
        return await res.json();
    }
};
