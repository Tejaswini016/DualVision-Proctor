insert into users (id, email, password_hash, role, status, full_name, id_photo_url)
values
  ('00000000-0000-0000-0000-000000000002', 'candidate@example.com', '$2a$10$KxVxADqzm4ItwA5y4U7IsetbLYkjNg6mWATk7FIQyNJ0h2gARQJQ2', 'candidate', 'active', 'Demo Candidate', 'https://example.com/id/candidate.jpg'),
  ('00000000-0000-0000-0000-000000000003', 'admin@example.com', '$2a$10$KxVxADqzm4ItwA5y4U7IsetbLYkjNg6mWATk7FIQyNJ0h2gARQJQ2', 'admin', 'active', 'Demo Admin', null),
  ('00000000-0000-0000-0000-000000000004', 'proctor@example.com', '$2a$10$KxVxADqzm4ItwA5y4U7IsetbLYkjNg6mWATk7FIQyNJ0h2gARQJQ2', 'proctor', 'active', 'Demo Proctor', null)
on conflict (email) do update set
  password_hash = excluded.password_hash,
  role = excluded.role,
  status = excluded.status,
  full_name = excluded.full_name;

insert into candidates (id, external_ref, institution, metadata)
values ('00000000-0000-0000-0000-000000000002', 'DEMO-CANDIDATE-001', 'DualVision Demo University', '{"program":"Online Certification"}')
on conflict (id) do update set
  external_ref = excluded.external_ref,
  institution = excluded.institution,
  metadata = excluded.metadata;

insert into exams (id, title, starts_at, ends_at, fullscreen_required, created_by)
values (
  '00000000-0000-0000-0000-000000000001',
  'DualVision Demo Secure Exam',
  now() - interval '1 day',
  now() + interval '30 days',
  true,
  '00000000-0000-0000-0000-000000000003'
)
on conflict (id) do update set
  title = excluded.title,
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  fullscreen_required = excluded.fullscreen_required,
  created_by = excluded.created_by;
