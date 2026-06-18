# Deployment Guide

## Required Infrastructure

- Kubernetes or container platform
- PostgreSQL 16+
- Redis 7+
- Object storage with server-side encryption
- HTTPS ingress
- STUN/TURN servers
- GPU nodes for AI inference at scale
- Observability stack for logs, metrics, traces, and alerting

## Environment Variables

Use `.env.example` as the base. In production, set:

- `JWT_SECRET` to a high-entropy secret from a secret manager.
- `DATABASE_URL` to managed PostgreSQL.
- `REDIS_URL` to Redis Cluster or managed Redis.
- `AI_SERVICE_URL` to the internal AI service URL.
- `STORAGE_ROOT` only for local deployments; use object storage in production.
- `TURN_URL`, `TURN_USERNAME`, and `TURN_PASSWORD` for WebRTC reliability.

## Database

Apply migrations from `infra/postgres/migrations`. For large deployments, convert `alerts`, `violations`, `recordings`, and `risk_scores` to time-partitioned tables.

## Media And Recording

This scaffold includes signaling and evidence metadata. For thousands of concurrent sessions, route media through an SFU and recording service:

- LiveKit, mediasoup, Janus, or equivalent SFU.
- Separate recording workers that write encrypted objects.
- Hash each artifact and persist checksums in `recordings`.
- Create lifecycle policies for evidence retention.

## AI Inference

Recommended production design:

- Setup checks use synchronous FastAPI requests.
- Live monitoring uses frame sampling over a queue.
- GPU workers run YOLOv8 or newer object-detection models.
- Face verification uses embeddings plus liveness detection.
- Gaze and pose detection use MediaPipe or a dedicated attention model.

## Hardening Checklist

- Enforce CSP, HSTS, secure cookies, and HTTPS-only redirects.
- Enable rate limits on auth, pairing, and reporting endpoints.
- Add Socket.io origin checks and per-session authorization.
- Replace placeholder mobile pairing auth with signed pairing-token exchange.
- Add audit entries for every report view, alert acknowledgement, and recording access.
- Add human review workflows for critical biometric or misconduct decisions.
