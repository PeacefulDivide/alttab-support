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
import { loginLimiter } from "../rate-limit.js";

export const adminRouter = Router();

const loginSchema = z.object({
    email: z.email().max(254),
    password: z.string().min(1).max(200),
});

const dummyHash = await argon2.hash(randomBytes(32).toString("hex"));

adminRouter.post("/login", loginLimiter, async (req, res) => {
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

adminRouter.get("/tickets/:id", requireAdmin, async (req, res) => {
    
    const ticketId = ticketIdSchema.safeParse(req.params.id);

    if (!ticketId.success) {
        res.status(404).json({ error: "Not found" });
        return;
    }

    
    const ticketResult = await pool.query(
        `SELECT t.id, p.name AS "product", t.subject, t.status, t.priority,
            t.customer_email AS "customerEmail", t.created_at AS "createdAt"
     FROM tickets t
     JOIN products p ON p.slug = t.product
     WHERE t.id = $1`,
        [ticketId.data]
    );

    const ticket = ticketResult.rows[0];

    if (!ticket) {
        res.status(404).json({ error: "Not found" });
        return;
    }

    
    const messagesResult = await pool.query(
        `SELECT author, body, is_internal_note AS "isInternalNote",
            created_at AS "createdAt"
     FROM messages
     WHERE ticket_id = $1
     ORDER BY created_at`,
        [ticketId.data]
    );

    
    res.json({ ticket: ticket, messages: messagesResult.rows });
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

const ticketIdSchema = z.string().regex(/^\d{1,18}$/);

const replySchema = z.object({
    body: z.string().trim().min(1).max(10000),
    internalNote: z.boolean().default(false),
});

adminRouter.post("/tickets/:id/messages", requireAdmin, async (req, res) => {
    const ticketId = ticketIdSchema.safeParse(req.params.id);

    if (!ticketId.success) {
        res.status(404).json({ error: "Not found" });
        return;
    }

    const parsed = replySchema.safeParse(req.body);

    if (!parsed.success) {
        res.status(400).json({
            error: "Invalid input",
            fields: z.flattenError(parsed.error).fieldErrors,
        });
        return;
    }

    const { body, internalNote } = parsed.data;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const updated = await client.query(
            `UPDATE tickets
       SET updated_at = now(),
           status = CASE WHEN $2 THEN status ELSE 'waiting' END,
           first_response_at = CASE WHEN $2 THEN first_response_at
                                    ELSE COALESCE(first_response_at, now()) END
       WHERE id = $1
       RETURNING id`,
            [ticketId.data, internalNote]
        );

        if (updated.rowCount === 0) {
            await client.query("ROLLBACK");
            res.status(404).json({ error: "Not found" });
            return;
        }

        await client.query(
            `INSERT INTO messages (ticket_id, author, body, is_internal_note)
       VALUES ($1, 'agent', $2, $3)`,
            [ticketId.data, body, internalNote]
        );

        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }

    res.status(201).json({ ok: true });
});