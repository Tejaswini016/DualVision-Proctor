# Authentication Architecture

DualVision Proctor now includes a production-style authentication module.

## Frontend

- `/login`: username/email and password sign in.
- `/sign-in`: full account creation with full name, username, email, password, confirm password, and role.
- `/forgot-password`: password reset request.
- `/reset-password?token=...`: password reset completion.
- `/verify-email?token=...`: email verification completion.
- `/oauth/google` and `/oauth/github`: demo provider account selection screens.
- Protected routes guard candidate, proctor, and admin areas.
- UI supports dark/light mode, show/hide password, remember me, role selection, responsive layouts, and Framer Motion transitions.

## Backend APIs

- `POST /api/auth/login`
- `POST /api/auth/register`
- `POST /api/auth/social/:provider`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `POST /api/auth/verify-email`

## Security

- Passwords are hashed with bcrypt.
- Access tokens are short-lived JWTs.
- Refresh tokens are random opaque tokens stored only as SHA-256 hashes.
- Password reset and email verification tokens are single-use hashed tokens.
- Role-based access supports `candidate`, `proctor`, and `admin`.
- Production OAuth should replace demo provider selection with Google and GitHub authorization-code flow and client secrets stored in a secret manager.
