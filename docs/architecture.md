# Production Architecture

```mermaid
flowchart LR
  Candidate["Candidate Laptop<br/>React Web App"] -->|WebRTC media + telemetry| API["Express API<br/>Socket.io Signaling"]
  Mobile["Mobile Phone<br/>Flutter App"] -->|WebRTC media + telemetry| API
  Admin["Admin Dashboard"] -->|Live monitoring| API
  API --> Redis["Redis<br/>presence, socket adapter, pairing state"]
  API --> Postgres["PostgreSQL<br/>sessions, alerts, audit, risk"]
  API --> Storage["Encrypted Object Storage<br/>recordings, screenshots"]
  API --> AI["FastAPI AI Engine<br/>YOLOv8, OpenCV, Face, Pose"]
  AI --> GPU["GPU Worker Pool"]
  API --> Email["Email / Push Notifications"]
  API --> TURN["STUN/TURN"]
  Candidate -.-> TURN
  Mobile -.-> TURN
  Admin -.-> TURN
```

## Scaling Model

- Web app is static and can be served globally from CDN.
- API runs as stateless Node.js pods behind a load balancer.
- Socket.io uses Redis adapter in production so sessions can move across API nodes.
- WebRTC media should use an SFU such as mediasoup, Janus, LiveKit, or Twilio Live for thousands of concurrent sessions.
- AI inference should be asynchronous for continuous streams and synchronous for setup checks.
- Object detection can sample frames every 1-3 seconds, while browser and audio events stream instantly.

## Security Model

- JWT authentication with role-based access control.
- Short-lived QR pairing tokens.
- HTTPS/WSS everywhere.
- DTLS-SRTP encrypted WebRTC streams.
- Device fingerprinting and IP/network drift detection.
- Immutable audit logs for admin, proctor, and candidate-sensitive actions.
- Recording checksums for evidence integrity.

## Event Pipeline

```mermaid
sequenceDiagram
  participant L as Laptop
  participant M as Mobile
  participant API as API + Socket.io
  participant AI as AI Engine
  participant DB as PostgreSQL
  participant A as Admin

  L->>API: session:join laptop
  M->>API: session:join mobile
  L->>API: browser/mic/camera telemetry
  M->>API: sampled frame metadata
  API->>AI: analyze frame
  AI-->>API: detections and alerts
  API->>DB: persist alert, violation, risk score
  API-->>A: alert:new and risk:update
```

## AI Monitoring Rules

Laptop stream:
- Face detector checks `face_present`, `face_missing`, `multiple_faces`, and `candidate_absent`.
- Gaze/head-position heuristics raise `looking_away` and `suspicious_head_movement`.
- Web Audio analysis raises `talking` and `microphone_activity`.
- Browser hooks raise `browser_switch`, `screen_switch`, `copy_paste`, `shortcut`, `browser_minimize`, and `fullscreen_exit`.
- Device disconnect and network drift raise `device_disconnected` and `network_tamper`.

Mobile stream:
- The rear camera samples frames and sends them to the FastAPI AI engine.
- YOLOv8 detections map prohibited objects to alert types:
  - person count `0`: `candidate_absent`
  - person count `>1`: `additional_person`
  - cell phone: `phone_detected`
  - tablet/iPad: `tablet_detected`
  - smartwatch/watch: `smartwatch_detected`
  - headphones/earbuds: `earphones_detected`
  - book: `book_detected`
  - notes/paper: `paper_detected`
  - calculator: `calculator_detected`
  - laptop/monitor/tv: `external_monitor_detected`
  - keyboard/mouse/USB-like device: `usb_device_detected`
  - unknown prohibited item: `suspicious_object`

Identity verification:
- Before setup, the candidate uploads an ID photo and captures a live laptop-camera face image.
- The AI service verifies that both images contain a face and returns a confidence score.
- Production deployments should replace the OpenCV-compatible fallback with face embeddings, liveness detection, and anti-spoofing.
- During the exam, continuous face detection raises `face_mismatch` when the production embedding model disagrees with the verified candidate reference.
