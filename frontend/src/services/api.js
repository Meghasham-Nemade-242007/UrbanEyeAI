/**
 * API Wrapper Helper for UrbanEye AI
 */
export const API = {
    async getSummary(videoId = "") {
        let url = "/api/summary";
        if (videoId) url += `?video_id=${encodeURIComponent(videoId)}`;
        const res = await fetch(url);
        return await res.json();
    },

    async getDetections(eventType = "", videoId = "") {
        let url = "/api/detections";
        const params = [];
        if (eventType) params.push(`event_type=${encodeURIComponent(eventType)}`);
        if (videoId) params.push(`video_id=${encodeURIComponent(videoId)}`);
        if (params.length > 0) url += "?" + params.join("&");
        const res = await fetch(url);
        return await res.json();
    },

    async getDetectionById(id) {
        const res = await fetch(`/api/detections/${id}`);
        return await res.json();
    },

    async getVideoDetails(videoId) {
        const res = await fetch(`/api/videos/${videoId}`);
        return await res.json();
    },

    async getRoute() {
        const res = await fetch("/api/route");
        return await res.json();
    },

    async getConfig() {
        const res = await fetch("/api/config");
        return await res.json();
    },

    async uploadVideo(formData) {
        const res = await fetch("/api/videos/upload", {
            method: "POST",
            body: formData
        });
        return await res.json();
    }
};
