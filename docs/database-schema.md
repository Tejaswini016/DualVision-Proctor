# DualVision Proctor Database Schema

The production schema is initialized from `infra/postgres/migrations`.

## Core Tables

### Users

Stores candidates, proctors, and admins.

```sql
create table users (
  id uuid primary key default uuid_generate_v4(),
  email text unique not null,
  username text,
  password_hash text not null,
  role user_role not null,
  status text not null default 'active',
  full_name text,
  id_photo_url text,
  email_verified boolean not null default false,
  email_verified_at timestamptz,
  last_login_at timestamptz,
  device_fingerprint jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### Exams

Stores exam metadata and scheduling.

```sql
create table exams (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  fullscreen_required boolean not null default true,
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);
```

### Sessions

Tracks a candidate's live exam session and device state.

```sql
create table sessions (
  id text primary key,
  exam_id uuid not null references exams(id),
  candidate_id uuid not null references users(id),
  status session_status not null default 'setup',
  laptop_status device_status not null default 'pending',
  mobile_status device_status not null default 'pending',
  face_verified boolean not null default false,
  network_fingerprint jsonb default '{}'::jsonb,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
```

### DevicePairings

Stores short-lived QR pairing tokens for mobile camera joining.

```sql
create table device_pairings (
  id uuid primary key default uuid_generate_v4(),
  session_id text not null references sessions(id) on delete cascade,
  pairing_token text unique not null,
  status text not null default 'pending',
  mobile_device_fingerprint jsonb default '{}'::jsonb,
  expires_at timestamptz not null,
  paired_at timestamptz,
  created_at timestamptz not null default now()
);
```

### Recordings

Stores laptop/mobile video, audio, and screenshot evidence links.

```sql
create table recordings (
  id uuid primary key default uuid_generate_v4(),
  session_id text not null references sessions(id) on delete cascade,
  device text not null check (device in ('laptop','mobile')),
  kind text not null check (kind in ('video','audio','screenshot')),
  storage_url text not null,
  checksum text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  metadata jsonb default '{}'::jsonb
);
```

### Alerts

Stores real-time alert events for dashboards.

```sql
create table alerts (
  id uuid primary key default uuid_generate_v4(),
  session_id text not null references sessions(id) on delete cascade,
  candidate_id uuid not null references users(id),
  device text not null,
  type text not null,
  severity alert_severity not null,
  confidence numeric(5,4) not null,
  metadata jsonb default '{}'::jsonb,
  acknowledged_by uuid references users(id),
  acknowledged_at timestamptz,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now()
);
```

### Violations

Stores normalized violation records for reports and replay markers.

```sql
create table violations (
  id uuid primary key default uuid_generate_v4(),
  session_id text not null references sessions(id) on delete cascade,
  candidate_id uuid not null references users(id),
  type text not null,
  severity alert_severity not null,
  evidence jsonb default '{}'::jsonb,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now()
);
```

### FaceVerifications

Stores pre-exam face verification results.

```sql
create table face_verifications (
  id uuid primary key default uuid_generate_v4(),
  session_id text not null references sessions(id) on delete cascade,
  candidate_id uuid not null references users(id),
  reference_image_url text not null,
  captured_image_url text not null,
  confidence numeric(5,4) not null,
  passed boolean not null,
  created_at timestamptz not null default now()
);
```

### AuditLogs

Stores immutable system actions such as login, session creation, QR pairing, and exam start.

```sql
create table audit_logs (
  id uuid primary key default uuid_generate_v4(),
  actor_id uuid references users(id),
  action text not null,
  resource_type text not null,
  resource_id text not null,
  ip_address inet,
  user_agent text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);
```

### RiskScores

Stores append-only risk score snapshots from 0 to 100.

```sql
create table risk_scores (
  id uuid primary key default uuid_generate_v4(),
  session_id text not null references sessions(id) on delete cascade,
  score integer not null check (score between 0 and 100),
  reason text not null,
  delta integer not null,
  created_at timestamptz not null default now()
);
```

## Risk Scoring

The live score is calculated by `services/api/src/services/riskEngine.ts` using `RISK_WEIGHTS` from `packages/shared/src/index.ts`.

| Event | Score |
| --- | ---: |
| Looking away | +5 |
| Mobile phone detected | +20 |
| Multiple people / multiple faces | +30 |
| Face missing | +15 |
| Browser switch | +10 |
| Candidate absent | +25 |
| Fullscreen exit | +10 |
| Copy/paste attempt | +12 |
| External monitor detected | +25 |

Scores are capped at 100 and broadcast live through Socket.io as `risk:update`.
