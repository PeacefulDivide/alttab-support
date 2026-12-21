import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db.js";
import {
  SESSION_COOKIE,
  createSession,
  hashToken,
  requireAdmin,
  sessionCookieOptions,
} from "../auth.js";

export const adminRouter = Router();

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

const dummyHash = await argon2.hash(randomBytes(32).toString("hex"));

adminRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const result = await pool.query<{ id: string; passwordHash: string }>(
    `SELECT id, password_hash AS "passwordHash"
     FROM admin_users
     WHERE email = $1`,
    [parsed.data.email.toLowerCase()]
  );

  const admin = result.rows[0];
  const passwordOk = await argon2.verify(
    admin?.passwordHash ?? dummyHash,
    parsed.data.password
  );

  if (!admin || !passwordOk) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = await createSession(admin.id);
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions);
  res.json({ ok: true });
});

adminRouter.post("/logout", requireAdmin, async (req, res) => {
  await pool.query("DELETE FROM admin_sessions WHERE token_hash = $1", [
    hashToken(req.cookies[SESSION_COOKIE]),
  ]);

  res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
  res.status(204).end();
});

adminRouter.get("/tickets", requireAdmin, async (_req, res) => {
  const result = await pool.query(
    `SELECT t.id, p.name AS "product", t.subject, t.status, t.priority,
            t.customer_email AS "customerEmail", t.created_at AS "createdAt",
            count(m.id)::int AS "messageCount"
     FROM tickets t
     JOIN products p ON p.slug = t.product
     LEFT JOIN messages m ON m.ticket_id = t.id
     GROUP BY t.id, p.name
     ORDER BY t.created_at DESC`
  );

  res.json({ tickets: result.rows });
});