create extension if not exists "uuid-ossp";

create type user_role as enum ('candidate','admin','proctor');
create type session_status as enum ('setup','live','completed','terminated');
create type device_status as enum ('pending','connected','disconnected','failed');
create type alert_severity as enum ('warning','high','critical');

create table users (
  id uuid primary key default uuid_generate_v4(),
  email text unique not null,
  password_hash text not null,
  role user_role not null,
  status text not null default 'active',
  full_name text,
  id_photo_url text,
  device_fingerprint jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table exams (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  fullscreen_required boolean not null default true,
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);

create table candidates (
  id uuid primary key references users(id) on delete cascade,
  external_ref text,
  institution text,
  metadata jsonb default '{}'::jsonb
);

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

create table risk_scores (
  id uuid primary key default uuid_generate_v4(),
  session_id text not null references sessions(id) on delete cascade,
  score integer not null check (score between 0 and 100),
  reason text not null,
  delta integer not null,
  created_at timestamptz not null default now()
);

create index idx_alerts_session_time on alerts(session_id, occurred_at);
create index idx_violations_session_time on violations(session_id, occurred_at);
create index idx_recordings_session on recordings(session_id);
create index idx_risk_scores_session on risk_scores(session_id, created_at desc);
