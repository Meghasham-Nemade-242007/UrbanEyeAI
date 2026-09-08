import json
import logging
from backend.config import ROUTES_FILE

logger = logging.getLogger("urbaneye.gps")

class GPSService:
    def __init__(self, routes_path=ROUTES_FILE):
        self.routes_path = routes_path
        self.waypoints = []
        self.route_name = "Default Bus Route"
        self.load_routes()

    def load_routes(self):
        if not self.routes_path.exists():
            logger.warning("Route file not found at %s. Using fallback coordinates.", self.routes_path)
            self.waypoints = [
                {"timestamp_sec": 0, "latitude": 18.5204, "longitude": 73.8567, "location_name": "Shivajinagar Bus Hub"},
                {"timestamp_sec": 300, "latitude": 18.5030, "longitude": 73.8155, "location_name": "Chandani Chowk"}
            ]
            return

        try:
            with open(self.routes_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                self.route_name = data.get("route_name", "Urban Transit Route")
                self.waypoints = sorted(data.get("waypoints", []), key=lambda x: x["timestamp_sec"])
            logger.info("Loaded %d GPS waypoints for route: %s", len(self.waypoints), self.route_name)
        except Exception as e:
            logger.error("Failed to parse GPS routes file: %s", str(e))
            self.waypoints = [
                {"timestamp_sec": 0, "latitude": 18.5204, "longitude": 73.8567, "location_name": "Default Bus Hub"}
            ]

    def get_coordinates_at_timestamp(self, timestamp_sec):
        """
        Interpolates (latitude, longitude) for a given video timestamp in seconds.
        Includes simulated GPS tag as required by hackathon specification.
        """
        if not self.waypoints:
            return {"latitude": 18.5204, "longitude": 73.8567, "location_name": "Simulated GPS Point", "is_simulated": True}

        # If timestamp is before or equal to first waypoint
        if timestamp_sec <= self.waypoints[0]["timestamp_sec"]:
            wp = self.waypoints[0]
            return {
                "latitude": round(wp["latitude"], 6),
                "longitude": round(wp["longitude"], 6),
                "location_name": wp.get("location_name", "Transit Stop"),
                "is_simulated": True
            }

        # If timestamp is past or equal to last waypoint
        if timestamp_sec >= self.waypoints[-1]["timestamp_sec"]:
            wp = self.waypoints[-1]
            return {
                "latitude": round(wp["latitude"], 6),
                "longitude": round(wp["longitude"], 6),
                "location_name": wp.get("location_name", "Route Terminal"),
                "is_simulated": True
            }

        # Find surrounding waypoints for linear interpolation
        for i in range(len(self.waypoints) - 1):
            wp1 = self.waypoints[i]
            wp2 = self.waypoints[i + 1]
            t1, t2 = wp1["timestamp_sec"], wp2["timestamp_sec"]

            if t1 <= timestamp_sec <= t2:
                if t2 == t1:
                    ratio = 0.0
                else:
                    ratio = (timestamp_sec - t1) / (t2 - t1)

                lat = wp1["latitude"] + ratio * (wp2["latitude"] - wp1["latitude"])
                lng = wp1["longitude"] + ratio * (wp2["longitude"] - wp1["longitude"])
                loc_name = wp1.get("location_name", "En-route") if ratio < 0.5 else wp2.get("location_name", "En-route")

                return {
                    "latitude": round(lat, 6),
                    "longitude": round(lng, 6),
                    "location_name": loc_name,
                    "is_simulated": True
                }

        return {"latitude": 18.5204, "longitude": 73.8567, "location_name": "Simulated GPS Point", "is_simulated": True}

gps_service = GPSService()
