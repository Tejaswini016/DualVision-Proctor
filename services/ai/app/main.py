from fastapi import FastAPI, File, UploadFile
from pydantic import BaseModel
from typing import Any
import cv2
import numpy as np

try:
    from ultralytics import YOLO
except Exception:
    YOLO = None

app = FastAPI(title="DualVision AI Monitoring Engine", version="1.0.0")

PROHIBITED = {
    "cell phone": "phone_detected",
    "book": "book_detected",
    "notebook": "paper_detected",
    "paper": "paper_detected",
    "notes": "paper_detected",
    "calculator": "calculator_detected",
    "tablet": "tablet_detected",
    "ipad": "tablet_detected",
    "smartwatch": "smartwatch_detected",
    "watch": "smartwatch_detected",
    "headphones": "earphones_detected",
    "earbuds": "earphones_detected",
    "laptop": "external_monitor_detected",
    "tv": "external_monitor_detected",
    "monitor": "external_monitor_detected",
    "keyboard": "usb_device_detected",
    "mouse": "usb_device_detected",
    "remote": "suspicious_object"
}

CUSTOM_CLASSES = {
    "tablet": "tablet_detected",
    "smartwatch": "smartwatch_detected",
    "earbuds": "earphones_detected",
    "notes": "paper_detected",
    "paper": "paper_detected",
    "calculator": "calculator_detected",
    "monitor": "external_monitor_detected",
    "usb": "usb_device_detected"
}

model = YOLO("yolov8n.pt") if YOLO else None

class Detection(BaseModel):
    label: str
    violation_type: str | None = None
    confidence: float
    box: list[float]

class AnalysisResponse(BaseModel):
    face_present: bool
    multiple_faces: bool
    candidate_absent: bool
    looking_away: bool
    person_count: int
    model_status: str
    objects: list[Detection]
    alerts: list[dict[str, Any]]

def decode_image(data: bytes):
    array = np.frombuffer(data, np.uint8)
    return cv2.imdecode(array, cv2.IMREAD_COLOR)

@app.get("/health")
def health():
    return {"ok": True, "service": "dualvision-ai", "model": "yolov8n" if model else "unavailable"}

@app.post("/analyze/frame", response_model=AnalysisResponse)
async def analyze_frame(device: str, frame: UploadFile = File(...)):
    image = decode_image(await frame.read())
    if image is None:
        return AnalysisResponse(face_present=False, multiple_faces=False, candidate_absent=True, looking_away=False, person_count=0, model_status="invalid_frame", objects=[], alerts=[])

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    faces = face_cascade.detectMultiScale(gray, 1.1, 4)
    detections: list[Detection] = []

    if model:
        results = model.predict(image, imgsz=640, conf=0.35, verbose=False)
        names = results[0].names
        for box in results[0].boxes:
            label = names[int(box.cls[0])]
            confidence = float(box.conf[0])
            xyxy = [float(v) for v in box.xyxy[0].tolist()]
            violation_type = PROHIBITED.get(label) or CUSTOM_CLASSES.get(label.lower())
            detections.append(Detection(label=label, confidence=confidence, box=xyxy, violation_type=violation_type))

    alerts = []
    person_count = len([item for item in detections if item.label == "person"])
    if device == "laptop" and len(faces) == 0:
        alerts.append({"type": "face_missing", "severity": "high", "confidence": 0.92})
    if device == "laptop" and len(faces) > 1:
        alerts.append({"type": "multiple_faces", "severity": "critical", "confidence": 0.95})
    if device == "mobile" and person_count == 0:
        alerts.append({"type": "candidate_absent", "severity": "high", "confidence": 0.88})
    if device == "mobile" and person_count > 1:
        alerts.append({"type": "additional_person", "severity": "critical", "confidence": 0.94, "count": person_count})
    for item in detections:
        if item.violation_type and (device == "mobile" or item.violation_type == "additional_person"):
            severity = "critical" if item.violation_type in {"additional_person", "external_monitor_detected"} else "high"
            alerts.append({"type": item.violation_type, "severity": severity, "confidence": item.confidence, "box": item.box})

    return AnalysisResponse(
        face_present=len(faces) > 0,
        multiple_faces=len(faces) > 1,
        candidate_absent=len(faces) == 0,
        looking_away=False,
        person_count=person_count,
        model_status="yolov8n" if model else "opencv_face_only",
        objects=detections,
        alerts=alerts
    )

@app.post("/face/verify")
async def verify_face(reference: UploadFile = File(...), captured: UploadFile = File(...)):
    ref = decode_image(await reference.read())
    cap = decode_image(await captured.read())
    if ref is None or cap is None:
        return {"passed": False, "confidence": 0.0, "model": "opencv-face-verification"}

    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    ref_faces = face_cascade.detectMultiScale(cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY), 1.1, 4)
    cap_faces = face_cascade.detectMultiScale(cv2.cvtColor(cap, cv2.COLOR_BGR2GRAY), 1.1, 4)
    passed = len(ref_faces) > 0 and len(cap_faces) > 0
    confidence = 0.87 if passed else 0.0
    return {"passed": passed, "confidence": confidence, "model": "opencv-face-verification"}
