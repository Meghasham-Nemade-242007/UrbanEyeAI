# Bugfix Requirements Document

## Introduction

When a video frame contains multiple defects of the same type (e.g., two potholes, or multiple waterlogging regions visible simultaneously), only a single bounding box annotation appears on the saved evidence frame image. This happens because `deduplicate_detections()` in `video_processor.py` collapses all same-type detections within a 4-second window into one "best" detection — discarding co-located detections from the very same frame. Additionally, `draw_annotations()` is only designed to draw one detection at a time, so even if multiple detections survived deduplication, each would produce its own separate evidence image with only one annotation. The fix must ensure every defect detected in the same frame is annotated together on a single composite evidence image, while all database records remain individual per detection.

---

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a video frame contains multiple defects of the same `event_type` and `subtype` (e.g., two potholes in one frame) THEN the system discards all but the single highest-confidence detection for that type/subtype across the entire 4-second deduplication window, losing the other co-frame detections entirely.

1.2 WHEN multiple same-type detections from different frames within the same 4-second window are processed THEN the system retains only the single highest-confidence detection and discards all others, regardless of whether the others occurred on a completely different frame.

1.3 WHEN `draw_annotations()` is called for a saved event THEN the system draws exactly one bounding box, one label banner, and one confidence score — producing a single-annotation evidence image even if multiple defects were present in that frame.

1.4 WHEN multiple detections from the same `frame_idx` survive deduplication as separate events THEN the system creates a separate evidence image file for each detection, each containing only its own single annotation, instead of a unified composite image.

### Expected Behavior (Correct)

2.1 WHEN a video frame contains multiple defects of the same `event_type` and `subtype` at the same `frame_idx` THEN the system SHALL retain all such detections as individual events, bypassing cross-frame deduplication for co-located same-frame detections.

2.2 WHEN multiple detections from different frames within the same 4-second window are processed THEN the system SHALL still deduplicate across time (keeping only the best detection per type/subtype per time window), but SHALL NOT collapse detections that share the same `frame_idx`.

2.3 WHEN a `frame_idx` contains multiple detections (of any type or subtype combination) THEN the system SHALL draw all their bounding boxes, label banners, and confidence scores onto the same frame image, producing a single composite evidence image.

2.4 WHEN detections sharing the same `frame_idx` are saved to the database THEN the system SHALL store one individual database row per detection (with its own `bbox`, `confidence`, `subtype`, and `event_type`) AND SHALL set the `evidence_frame_path` for all co-frame detections to point to the same composite evidence image.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a video frame contains only a single defect of a given type THEN the system SHALL CONTINUE TO produce an evidence image with exactly one bounding box annotation for that defect, as before.

3.2 WHEN the same defect type recurs across multiple different frames more than 4 seconds apart THEN the system SHALL CONTINUE TO create a distinct evidence event and database record for each recurrence.

3.3 WHEN the same defect type appears in multiple frames within the 4-second deduplication window (on different frame indices) THEN the system SHALL CONTINUE TO deduplicate those cross-frame occurrences, retaining only the highest-confidence instance.

3.4 WHEN a frame is processed and saved THEN the system SHALL CONTINUE TO write one database row per individual detection event, preserving the `id`, `video_id`, `event_type`, `subtype`, `confidence`, `timestamp_seconds`, `latitude`, `longitude`, `bbox`, and `evidence_frame_path` fields correctly.

3.5 WHEN traffic density detection runs THEN the system SHALL CONTINUE TO operate independently from road damage and waterlogging annotation logic, with its own evidence image and database record unaffected by the multi-defect changes.

3.6 WHEN evidence images are written to disk THEN the system SHALL CONTINUE TO save them under the correct subdirectory (`road_damage`, `waterlogging`, or `traffic`) based on the primary event type of the frame group.
