import bcrypt from "bcryptjs";
import crypto from "crypto";
import type { Request, Response } from "express";
import { query } from "../config/db.js";
import { signAccessToken } from "../middleware/auth.js";

type AuthRole = "candidate" | "admin" | "proctor";
type AuthRecord = {
  id: string;
  email: string;
  username: string | null;
  full_name: string | null;
  role: AuthRole;
  password_hash: string;
  email_verified: boolean;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernameRegex = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{2,29}$/;

function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function publicUser(user: AuthRecord) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    fullName: user.full_name,
    role: user.role,
    emailVerified: user.email_verified
  };
}

async function createRefreshToken(userId: string, rememberMe = false) {
  const token = crypto.randomBytes(48).toString("base64url");
  const days = rememberMe ? 30 : 7;
  await query(
    `insert into refresh_tokens (user_id, token_hash, remember_me, expires_at)
     values ($1, $2, $3, now() + ($4 || ' days')::interval)`,
    [userId, sha256(token), rememberMe, days]
  );
  return token;
}

async function createEmailVerification(userId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  await query(
    `insert into email_verification_tokens (user_id, token_hash, expires_at)
     values ($1, $2, now() + interval '24 hours')`,
    [userId, sha256(token)]
  );
  return token;
}

async function createPasswordReset(userId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  await query(
    `insert into password_reset_tokens (user_id, token_hash, expires_at)
     values ($1, $2, now() + interval '30 minutes')`,
    [userId, sha256(token)]
  );
  return token;
}

function authResponse(user: AuthRecord, refreshToken: string, extra: Record<string, unknown> = {}) {
  return {
    accessToken: signAccessToken({ id: user.id, email: user.email, role: user.role, username: user.username ?? undefined }),
    token: signAccessToken({ id: user.id, email: user.email, role: user.role, username: user.username ?? undefined }),
    refreshToken,
    user: publicUser(user),
    ...extra
  };
}

async function findByIdentifier(identifier: string) {
  const value = identifier.trim().toLowerCase();
  const result = await query<AuthRecord>(
    `select id,email,username,full_name,role,password_hash,email_verified
     from users
     where status='active' and (lower(email)=$1 or lower(username)=$1)
     limit 1`,
    [value]
  );
  return result.rows[0];
}

export async function login(req: Request, res: Response) {
  const identifier = String(req.body.identifier ?? req.body.email ?? "").trim();
  const password = String(req.body.password ?? "");
  const rememberMe = Boolean(req.body.rememberMe);
  if (!identifier || !password) return res.status(400).json({ error: "missing_credentials" });

  const user = await findByIdentifier(identifier);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "invalid_credentials" });
  }
  await query("update users set last_login_at=now(), updated_at=now() where id=$1", [user.id]);
  const refreshToken = await createRefreshToken(user.id, rememberMe);
  res.json(authResponse(user, refreshToken));
}

export async function register(req: Request, res: Response) {
  const fullName = String(req.body.fullName ?? req.body.full_name ?? "").trim();
  const username = String(req.body.username ?? "").trim().toLowerCase();
  const email = String(req.body.email ?? "").trim().toLowerCase();
  const password = String(req.body.password ?? "");
  const confirmPassword = String(req.body.confirmPassword ?? req.body.confirm_password ?? "");
  const role = (String(req.body.role ?? "candidate").toLowerCase() as AuthRole);

  if (!fullName) return res.status(400).json({ error: "full_name_required" });
  if (!usernameRegex.test(username)) return res.status(400).json({ error: "invalid_username" });
  if (!emailRegex.test(email)) return res.status(400).json({ error: "invalid_email" });
  if (password.length < 8) return res.status(400).json({ error: "weak_password" });
  if (password !== confirmPassword) return res.status(400).json({ error: "password_mismatch" });
  if (!["candidate", "proctor", "admin"].includes(role)) return res.status(400).json({ error: "invalid_role" });

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const created = await query<AuthRecord>(
      `insert into users (email, username, password_hash, role, status, full_name, email_verified)
       values ($1,$2,$3,$4,'active',$5,false)
       returning id,email,username,full_name,role,password_hash,email_verified`,
      [email, username, passwordHash, role, fullName]
    );
    const user = created.rows[0];
    if (role === "candidate") {
      await query(
        `insert into candidates (id, external_ref, institution, metadata)
         values ($1, $2, 'Self registered candidate', '{}'::jsonb)
         on conflict (id) do nothing`,
        [user.id, `CAND-${username}`]
      );
    }
    const verificationToken = await createEmailVerification(user.id);
    const refreshToken = await createRefreshToken(user.id, false);
    res.status(201).json(authResponse(user, refreshToken, { verificationToken, verificationUrl: `/verify-email?token=${verificationToken}` }));
  } catch {
    res.status(409).json({ error: "account_already_exists" });
  }
}

export async function socialLogin(req: Request, res: Response) {
  const provider = String(req.params.provider ?? "").toLowerCase();
  if (!["google", "github"].includes(provider)) return res.status(400).json({ error: "unsupported_provider" });
  const email = String(req.body.email ?? `${provider}.candidate@example.com`).trim().toLowerCase();
  if (!emailRegex.test(email)) return res.status(400).json({ error: "invalid_email" });

  let user = await findByIdentifier(email);
  if (!user) {
    const username = `${provider}_${email.split("@")[0]}`.replace(/[^a-zA-Z0-9_.-]/g, "_").slice(0, 30);
    const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12);
    const created = await query<AuthRecord>(
      `insert into users (email, username, password_hash, role, status, full_name, email_verified, email_verified_at, device_fingerprint)
       values ($1,$2,$3,'candidate','active',$4,true,now(),$5)
       returning id,email,username,full_name,role,password_hash,email_verified`,
      [email, username, passwordHash, email.split("@")[0], { authProvider: provider }]
    );
    user = created.rows[0];
    await query(
      `insert into candidates (id, external_ref, institution, metadata)
       values ($1, $2, 'OAuth candidate', $3)
       on conflict (id) do nothing`,
      [user.id, `OAUTH-${user.id}`, { provider }]
    );
  }
  const refreshToken = await createRefreshToken(user.id, true);
  res.json(authResponse(user, refreshToken, { provider, mode: "oauth" }));
}

export async function refresh(req: Request, res: Response) {
  const refreshToken = String(req.body.refreshToken ?? "");
  if (!refreshToken) return res.status(400).json({ error: "missing_refresh_token" });
  const found = await query<AuthRecord & { token_id: string }>(
    `select rt.id as token_id, u.id,u.email,u.username,u.full_name,u.role,u.password_hash,u.email_verified
     from refresh_tokens rt
     join users u on u.id=rt.user_id
     where rt.token_hash=$1 and rt.revoked_at is null and rt.expires_at > now() and u.status='active'
     limit 1`,
    [sha256(refreshToken)]
  );
  const user = found.rows[0];
  if (!user) return res.status(401).json({ error: "invalid_refresh_token" });
  const nextRefreshToken = await createRefreshToken(user.id, true);
  await query("update refresh_tokens set revoked_at=now() where id=$1", [user.token_id]);
  res.json(authResponse(user, nextRefreshToken));
}

export async function logout(req: Request, res: Response) {
  const refreshToken = String(req.body.refreshToken ?? "");
  if (refreshToken) await query("update refresh_tokens set revoked_at=now() where token_hash=$1", [sha256(refreshToken)]);
  res.json({ ok: true });
}

export async function forgotPassword(req: Request, res: Response) {
  const identifier = String(req.body.identifier ?? req.body.email ?? "").trim();
  const user = await findByIdentifier(identifier);
  if (!user) return res.json({ ok: true });
  const resetToken = await createPasswordReset(user.id);
  res.json({ ok: true, resetToken, resetUrl: `/reset-password?token=${resetToken}` });
}

export async function resetPassword(req: Request, res: Response) {
  const token = String(req.body.token ?? "");
  const password = String(req.body.password ?? "");
  const confirmPassword = String(req.body.confirmPassword ?? "");
  if (password.length < 8) return res.status(400).json({ error: "weak_password" });
  if (password !== confirmPassword) return res.status(400).json({ error: "password_mismatch" });
  const found = await query<{ id: string; user_id: string }>(
    `select id,user_id from password_reset_tokens
     where token_hash=$1 and consumed_at is null and expires_at > now()
     limit 1`,
    [sha256(token)]
  );
  const reset = found.rows[0];
  if (!reset) return res.status(400).json({ error: "invalid_or_expired_token" });
  await query("update users set password_hash=$1, updated_at=now() where id=$2", [await bcrypt.hash(password, 12), reset.user_id]);
  await query("update password_reset_tokens set consumed_at=now() where id=$1", [reset.id]);
  await query("update refresh_tokens set revoked_at=now() where user_id=$1", [reset.user_id]);
  res.json({ ok: true });
}

export async function verifyEmail(req: Request, res: Response) {
  const token = String(req.body.token ?? req.query.token ?? "");
  const found = await query<{ id: string; user_id: string }>(
    `select id,user_id from email_verification_tokens
     where token_hash=$1 and consumed_at is null and expires_at > now()
     limit 1`,
    [sha256(token)]
  );
  const verification = found.rows[0];
  if (!verification) return res.status(400).json({ error: "invalid_or_expired_token" });
  await query("update users set email_verified=true, email_verified_at=now(), updated_at=now() where id=$1", [verification.user_id]);
  await query("update email_verification_tokens set consumed_at=now() where id=$1", [verification.id]);
  res.json({ ok: true });
}
