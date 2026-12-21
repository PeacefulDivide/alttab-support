import { createHash, randomBytes } from "node:crypto";
import type { CookieOptions, RequestHandler } from "express";
import { pool } from "./db.js";

export const SESSION_COOKIE = "alttab_session";
const SESSION_DAYS = 7;

export const sessionCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
};

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(adminUserId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");

  await pool.query(
    `INSERT INTO admin_sessions (token_hash, admin_user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [hashToken(token), adminUserId, SESSION_DAYS]
  );

  return token;
}

export const requireAdmin: RequestHandler = async (req, res, next) => {
  const token = req.cookies[SESSION_COOKIE];

  if (typeof token !== "string") {
    res.status(401).json({ error: "Not signed in" });
    return;
  }

  const result = await pool.query<{ adminUserId: string }>(
    `SELECT admin_user_id AS "adminUserId"
     FROM admin_sessions
     WHERE token_hash = $1 AND expires_at > now()`,
    [hashToken(token)]
  );

  const session = result.rows[0];

  if (!session) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }

  res.locals.adminUserId = session.adminUserId;
  next();
};