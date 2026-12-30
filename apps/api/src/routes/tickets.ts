import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db.js";
import { createTicketLimiter, replyLimiter } from "../rate-limit.js";

export const ticketsRouter = Router();

const createTicketSchema = z.object({
    product: z.string().trim().min(1).max(50),
    subject: z.string().trim().min(1).max(200),
    email: z.email().max(254),
    message: z.string().trim().min(1).max(10000),
});

ticketsRouter.post("/", createTicketLimiter, async (req, res) => {
    const result = createTicketSchema.safeParse(req.body);

    if (!result.success) {
        res.status(400).json({
            error: "Invalid input",
            fields: z.flattenError(result.error).fieldErrors,
        });
        return;
    }

    const { product, subject, email, message } = result.data;

    const productCheck = await pool.query(
        "SELECT 1 FROM products WHERE slug = $1 AND is_active",
        [product]
    );

    if (productCheck.rowCount === 0) {
        res.status(400).json({
            error: "Invalid input",
            fields: { product: ["Unknown product"] },
        });
        return;
    }

    const publicToken = randomBytes(24).toString("base64url");
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const ticket = await client.query<{ id: string }>(
            `INSERT INTO tickets (public_token, product, subject, customer_email)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
            [publicToken, product, subject, email.toLowerCase()]
        );

        await client.query(
            `INSERT INTO messages (ticket_id, author, body)
       VALUES ($1, 'customer', $2)`,
            [ticket.rows[0].id, message]
        );

        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }

    res.status(201).json({ token: publicToken });
});

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{32}$/);

ticketsRouter.get("/:token", async (req, res) => {
    const token = tokenSchema.safeParse(req.params.token);

    if (!token.success) {
        res.status(404).json({ error: "Not found" });
        return;
    }

    const ticketResult = await pool.query<{
        id: string;
        productName: string;
        subject: string;
        status: string;
        createdAt: Date;
    }>(
        `SELECT t.id, p.name AS "productName", t.subject, t.status,
            t.created_at AS "createdAt"
        FROM tickets t
        JOIN products p ON p.slug = t.product
        WHERE t.public_token = $1`,
        [token.data]
    );

    const ticket = ticketResult.rows[0];

    if (!ticket) {
        res.status(404).json({ error: "Not found" });
        return;
    }

    const messagesResult = await pool.query(
        `SELECT author, body, created_at AS "createdAt"
        FROM messages
        WHERE ticket_id = $1 AND NOT is_internal_note
        ORDER BY created_at`,
        [ticket.id]
    );

    res.json({
        ticket: {
            product: ticket.productName,
            subject: ticket.subject,
            status: ticket.status,
            createdAt: ticket.createdAt,
        },
        messages: messagesResult.rows,
    });
});

const customerReplySchema = z.object({
    message: z.string().trim().min(1, "Please enter a message").max(10000),
});

ticketsRouter.post("/:token/messages", replyLimiter, async (req, res) => {
    const token = tokenSchema.safeParse(req.params.token);

    if (!token.success) {
        res.status(404).json({ error: "Not found" });
        return;
    }

    const parsed = customerReplySchema.safeParse(req.body);

    if (!parsed.success) {
        res.status(400).json({
            error: "Invalid input",
            fields: z.flattenError(parsed.error).fieldErrors,
        });
        return;
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const updated = await client.query<{ id: string }>(
            `UPDATE tickets
       SET status = 'open', updated_at = now()
       WHERE public_token = $1
       RETURNING id`,
            [token.data]
        );

        const ticket = updated.rows[0];

        if (!ticket) {
            await client.query("ROLLBACK");
            res.status(404).json({ error: "Not found" });
            return;
        }

        await client.query(
            `INSERT INTO messages (ticket_id, author, body)
       VALUES ($1, 'customer', $2)`,
            [ticket.id, parsed.data.message]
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