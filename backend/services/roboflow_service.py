import base64
import cv2
import requests
import logging
import os
import numpy as np
try:
    from inference_sdk import InferenceHTTPClient, InferenceConfiguration
    HAS_INFERENCE_SDK = True
except (ImportError, Exception):
    HAS_INFERENCE_SDK = False
    InferenceHTTPClient = None
    InferenceConfiguration = None

from backend.config import (
    ROBOFLOW_API_KEY,
    ROAD_DAMAGE_MODEL,
    WATERLOGGING_MODEL,
    TRAFFIC_DENSITY_MODEL,
    ROAD_DAMAGE_CONF,
    WATERLOGGING_CONF,
    TRAFFIC_CONF
)

logger = logging.getLogger("urbaneye.roboflow")

class RoboflowService:
    def __init__(self):
        self.api_key = ROBOFLOW_API_KEY
        self.api_url = "https://detect.roboflow.com"
        self.serverless_url = "https://serverless.roboflow.com"
        
        # New Inference Client for Custom Workflows (if inference_sdk is available)
        self.workflow_client = None
        if HAS_INFERENCE_SDK:
            try:
                self.workflow_client = InferenceHTTPClient(
                    api_url="https://serverless.roboflow.com",
                    api_key=os.getenv("ROBOFLOW_WORKFLOW_API_KEY", "osF2KgLVQHvrL86AAlpk")
                ).configure(InferenceConfiguration(
                    api_key_transport="header"
                ))
            except Exception as e:
                logger.warning("Could not initialize InferenceHTTPClient: %s", str(e))

    def _encode_image(self, image_np):
        """Converts BGR OpenCV numpy frame into base64 string for REST API."""
        _, buffer = cv2.imencode(".jpg", image_np)
        return base64.b64encode(buffer).decode("utf-8")

    def infer_image(self, image_np, model_id, confidence_threshold=0.25):
        """
        Sends an image frame to Roboflow API endpoint.
        Returns model predictions or empty dict if key missing/invalid.
        """
        if not self.api_key or self.api_key == "YOUR_API_KEY" or self.api_key == "your_roboflow_api_key_here":
            logger.debug("No valid Roboflow API key configured.")
            return {"predictions": []}

        try:
            img_b64 = self._encode_image(image_np)
            conf_val = max(10, int(confidence_threshold * 100))
            url = f"{self.api_url}/{model_id}?api_key={self.api_key}&confidence={conf_val}"
            response = requests.post(
                url,
                data=img_b64,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                timeout=12.0
            )

            if response.status_code == 200:
                return response.json()
            else:
                # Try serverless url fallback
                url_alt = f"{self.serverless_url}/{model_id}?api_key={self.api_key}&confidence={conf_val}"
                response_alt = requests.post(
                    url_alt,
                    data=img_b64,
                    headers={"Content-Type": "application/x-www-form-urlencoded"},
                    timeout=12.0
                )
                if response_alt.status_code == 200:
                    return response_alt.json()

                logger.warning("Roboflow API returned status %d", response.status_code)
                return {"predictions": []}

        except Exception as e:
            logger.warning("Roboflow REST API call failed: %s", str(e))
            return {"predictions": []}

    def detect_road_damage(self, image_np):
        """
        Detects road damage using Roboflow models/workflows.
        Extracts and returns ALL potholes and cracks present in the frame.
        """
        result = None
        if self.workflow_client:
            try:
                result = self.workflow_client.run_workflow(
                    workspace_name="meghasham-nemade",
                    workflow_id="general-segmentation-api",
                    images={"image": image_np},
                    parameters={
                        "classes": "pothole, Alligator, Edge Cracking, Lateral-Crack, Longitudinal-Crack"
                    },
                    use_cache=True
                )
            except Exception as e:
                logger.debug(f"Workflow API call failed: {e}")
                result = None

        if result is None:
            # Direct Roboflow REST endpoint
            res = self.infer_image(image_np, ROAD_DAMAGE_MODEL, ROAD_DAMAGE_CONF)
            predictions = res.get("predictions", [])
            detections = []
            for p in predictions:
                conf = p.get("confidence", 0.0)
                if conf >= ROAD_DAMAGE_CONF:
                    cls_name = p.get("class", "pothole").lower()
                    subtype = "pothole" if "pothole" in cls_name else ("crack" if "crack" in cls_name or "alligator" in cls_name else cls_name)
                    bbox = {
                        "x": float(p.get("x", 0)),
                        "y": float(p.get("y", 0)),
                        "width": float(p.get("width", 0)),
                        "height": float(p.get("height", 0))
                    }
                    detections.append({
                        "event_type": "road_damage",
                        "subtype": subtype,
                        "confidence": round(conf, 4),
                        "bbox": bbox
                    })
            return detections

        # Workflows return varying structures. Extract predictions robustly.
        if isinstance(result, list) and len(result) > 0:
            result = result[0]
            
        import json
        try:
            with open("workflow_result_debug.json", "w") as f:
                json.dump(result, f, indent=2)
        except Exception:
            pass

        predictions = []
        if isinstance(result, dict):
            for key, value in result.items():
                if isinstance(value, list) and len(value) > 0 and isinstance(value[0], dict) and "class" in value[0]:
                    predictions = value
                    break
            if not predictions and "predictions" in result:
                predictions = result["predictions"]
            elif not predictions and "output" in result and isinstance(result["output"], list):
                predictions = result["output"]

        if isinstance(predictions, dict) and "predictions" in predictions:
            predictions = predictions["predictions"]
            
        if not isinstance(predictions, list):
            predictions = []

        detections = []
        for p in predictions:
            if not isinstance(p, dict):
                continue
            conf = p.get("confidence", 0.0)
            if conf >= ROAD_DAMAGE_CONF:
                cls_name = p.get("class", "pothole").lower()
                
                # Match supported classes
                if "pothole" in cls_name:
                    subtype = "pothole"
                elif "crack" in cls_name or "alligator" in cls_name:
                    subtype = cls_name
                else:
                    subtype = "pothole"

                # Extract Bounding Box (handling both direct bbox and polygon points)
                bbox = {"x": 0.0, "y": 0.0, "width": 0.0, "height": 0.0}
                if "x" in p and "y" in p and "width" in p and "height" in p:
                    bbox = {
                        "x": float(p.get("x", 0)),
                        "y": float(p.get("y", 0)),
                        "width": float(p.get("width", 0)),
                        "height": float(p.get("height", 0))
                    }
                elif "points" in p:
                    xs = [pt["x"] for pt in p["points"]]
                    ys = [pt["y"] for pt in p["points"]]
                    if xs and ys:
                        xmin, xmax = min(xs), max(xs)
                        ymin, ymax = min(ys), max(ys)
                        bbox = {
                            "x": (xmin + xmax) / 2.0,
                            "y": (ymin + ymax) / 2.0,
                            "width": float(xmax - xmin),
                            "height": float(ymax - ymin)
                        }

                detections.append({
                    "event_type": "road_damage",
                    "subtype": subtype,
                    "confidence": round(conf, 4),
                    "bbox": bbox
                })
        return detections

    def detect_waterlogging(self, image_np):
        """
        Detects waterlogging / flooded road sections.
        Returns empty list if no waterlogging detected above threshold.
        """
        res = self.infer_image(image_np, WATERLOGGING_MODEL, WATERLOGGING_CONF)
        predictions = res.get("predictions", [])

        detections = []
        for p in predictions:
            conf = p.get("confidence", 0.0)
            if conf >= WATERLOGGING_CONF:
                cls_name = p.get("class", "waterlogging").lower()
                detections.append({
                    "event_type": "waterlogging",
                    "subtype": cls_name,
                    "confidence": round(conf, 4),
                    "bbox": {
                        "x": float(p.get("x", 0)),
                        "y": float(p.get("y", 0)),
                        "width": float(p.get("width", 0)),
                        "height": float(p.get("height", 0))
                    }
                })
        return detections

    def detect_traffic_density(self, image_np):
        """
        Detects vehicle count and calculates traffic density (LOW, MEDIUM, HIGH, SEVERE).
        """
        res = self.infer_image(image_np, TRAFFIC_DENSITY_MODEL, TRAFFIC_CONF)
        predictions = res.get("predictions", [])

        vehicle_classes = ["car", "bus", "truck", "motorcycle", "vehicle", "auto", "van"]
        vehicles = [p for p in predictions if any(v in p.get("class", "").lower() for v in vehicle_classes) and p.get("confidence", 0) >= TRAFFIC_CONF]
        vehicle_count = len(vehicles)

        # If no vehicles are detected, do NOT store or display any traffic frame
        if vehicle_count == 0:
            return []

        if vehicle_count <= 4:
            density = "LOW"
            conf = round(max([p.get("confidence", 0.8) for p in vehicles]), 4)
        elif vehicle_count <= 10:
            density = "MEDIUM"
            conf = round(max([p.get("confidence", 0.8) for p in vehicles]), 4)
        elif vehicle_count <= 20:
            density = "HIGH"
            conf = round(max([p.get("confidence", 0.8) for p in vehicles]), 4)
        else:
            density = "SEVERE"
            conf = round(max([p.get("confidence", 0.8) for p in vehicles]), 4)

        # Generate detection entry for each vehicle present so they are highlighted in the frame
        results = []
        for v in vehicles:
            v_conf = v.get("confidence", 0.0)
            v_cls = v.get("class", "vehicle").capitalize()
            results.append({
                "event_type": "traffic_density",
                "subtype": f"{v_cls} ({density})",
                "confidence": round(v_conf, 4),
                "vehicle_count": vehicle_count,
                "density": density,
                "bbox": {
                    "x": float(v.get("x", 0)),
                    "y": float(v.get("y", 0)),
                    "width": float(v.get("width", 0)),
                    "height": float(v.get("height", 0))
                }
            })
        return results

roboflow_service = RoboflowService()
