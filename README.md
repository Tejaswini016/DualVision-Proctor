# DualVision Proctor

DualVision Proctor is a dual-camera AI proctoring platform for high-stakes online exams. A candidate takes the exam on a laptop while a paired mobile phone streams a second camera view of the candidate, desk, laptop, and surrounding room.

## What Is Included

- React, TypeScript, Vite, Tailwind web app for candidate and admin workflows.
- Flutter mobile companion app for Android and iOS QR pairing and camera streaming.
- Node.js, Express, PostgreSQL, Redis, Socket.io backend.
- WebRTC signaling path for laptop, mobile, and proctor feeds.
- FastAPI AI monitoring service with YOLOv8, OpenCV, and face-verification endpoints.
- PostgreSQL schema for users, exams, candidates, sessions, pairings, recordings, alerts, violations, face verifications, audit logs, and risk scores.
- Docker Compose, Nginx, CI workflow, environment template, and production deployment guide.

## Repository Layout

```text
apps/
  web/                  Candidate dashboard, setup flow, live exam, admin dashboard
  mobile/               Flutter Android/iOS mobile camera app
services/
  api/                  Express API, Socket.io, risk engine, WebRTC signaling
  ai/                   FastAPI YOLO/OpenCV/face verification service
packages/
  shared/               Shared event and risk types
infra/
  postgres/migrations/  Database schema
  nginx/                Reverse proxy config
docs/                   Architecture and deployment documentation
```

## Core Flows

1. Candidate logs in on the laptop.
2. Candidate completes face verification against the registered ID photo.
3. Laptop generates a short-lived QR pairing token.
4. Mobile app scans the QR code and joins the same session.
5. Laptop validates webcam, microphone, fullscreen, and browser integrity.
6. Mobile validates environment framing.
7. Exam starts only when laptop, mobile, and identity checks are complete.
8. Both devices stream telemetry and video evidence while the risk engine updates the live score.

## Risk Scoring

The backend applies weighted event scoring capped at 100:

| Event | Weight |
| --- | ---: |
| Looking away | 5 |
| Browser switch | 10 |
| Fullscreen exit | 10 |
| Face missing | 15 |
| Mobile phone detected | 20 |
| Candidate absent | 25 |
| Multiple people | 30 |
| Face mismatch | 35 |

Bands: low `0-24`, medium `25-54`, high `55-79`, critical `80-100`.

## API Surface

REST:

- `POST /api/auth/login`
- `POST /api/sessions`
- `GET /api/sessions/:sessionId`
- `POST /api/sessions/:sessionId/pairings`
- `POST /api/sessions/:sessionId/start`
- `GET /api/sessions/:sessionId/report`
- `GET /api/health`

Socket events:

- `session:join`
- `webrtc:offer`
- `webrtc:answer`
- `webrtc:ice`
- `monitoring:event`
- `alert:new`
- `risk:update`
- `connection:update`

AI service:

- `POST /analyze/frame`
- `POST /face/verify`
- `GET /health`

## Local Development

```bash
cp .env.example .env
docker compose up --build
```

Open the web app at `http://localhost:5173`.

For non-Docker development:

```bash
npm install
npm run dev
cd services/ai
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8090
```

## Production Notes

- Put Nginx or a cloud load balancer in front of the web and API services with HTTPS enabled.
- Use managed PostgreSQL with read replicas for reporting-heavy deployments.
- Use Redis Cluster for Socket.io adapters, pairing tokens, stream health, and distributed locks.
- Store recordings and screenshots in encrypted object storage such as S3, GCS, or Azure Blob Storage.
- Use TURN servers for restricted networks and exam-center firewalls.
- Run AI workers horizontally with GPU node pools for high-volume object detection.
- Partition alerts, recordings, and risk score tables by exam date for large deployments.
- Enforce retention policies, audit exports, and role-based access for proctors and admins.

## Compliance And Safety

This scaffold implements the architecture and control points required for an enterprise proctoring system. Production deployments should complete jurisdiction-specific privacy notices, data retention rules, biometric consent, accessibility accommodations, and human-review escalation policies before live use.
