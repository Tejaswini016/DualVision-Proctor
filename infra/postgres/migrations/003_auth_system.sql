alter table users add column if not exists username text;
alter table users add column if not exists email_verified boolean not null default false;
alter table users add column if not exists email_verified_at timestamptz;
alter table users add column if not exists last_login_at timestamptz;
alter table users add column if not exists updated_at timestamptz not null default now();

create unique index if not exists idx_users_username_lower on users (lower(username)) where username is not null;
create unique index if not exists idx_users_email_lower on users (lower(email));

create table if not exists refresh_tokens (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  remember_me boolean not null default false,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists email_verification_tokens (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists password_reset_tokens (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

update users
set username = coalesce(username, split_part(email, '@', 1)),
    email_verified = true,
    email_verified_at = coalesce(email_verified_at, now())
where username is null;

create index if not exists idx_refresh_tokens_user on refresh_tokens(user_id, expires_at desc);
create index if not exists idx_email_verification_tokens_user on email_verification_tokens(user_id, expires_at desc);
create index if not exists idx_password_reset_tokens_user on password_reset_tokens(user_id, expires_at desc);
