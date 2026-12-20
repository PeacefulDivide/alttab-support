import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db.js";

export const ticketsRouter = Router();

const createTicketSchema = z.object({
  product: z.string().trim().min(1).max(50),
  subject: z.string().trim().min(1).max(200),
  email: z.email().max(254),
  message: z.string().trim().min(1).max(10000),
});

ticketsRouter.post("/", async (req, res) => {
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