import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { pool } from "../src/db.js";
import { resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);
afterAll(() => pool.end());

const validTicket = {
  product: "kept",
  subject: "Backup will not restore",
  email: "Test@Example.com",
  message: "When I restore my backup, nothing happens.",
};

it("views a ticket before any ticket is created through the API", async () => {
  const token = "a".repeat(32);
  await pool.query(
    `INSERT INTO tickets (public_token, product, subject, customer_email)
     VALUES ($1, 'kept', 'Seeded ticket', 'seed@example.com')`,
    [token]
  );

  const res = await request(app).get(`/tickets/${token}`);

  expect(res.status).toBe(200);
  expect(res.body.ticket.subject).toBe("Seeded ticket");
});

describe("GET /health", () => {
  it("reports the database as ok", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "ok" });
  });
});

describe("POST /tickets", () => {
  it("creates a ticket and its first message", async () => {
    const res = await request(app).post("/tickets").send(validTicket);

    expect(res.status).toBe(201);
    expect(res.body.token).toMatch(/^[A-Za-z0-9_-]{32}$/);

    const saved = await pool.query(
      `SELECT t.customer_email, count(m.id)::int AS messages
       FROM tickets t JOIN messages m ON m.ticket_id = t.id
       GROUP BY t.id`
    );
    expect(saved.rows).toEqual([{ customer_email: "test@example.com", messages: 1 }]);
  });

  it("rejects a bad email and saves nothing", async () => {
    const res = await request(app)
      .post("/tickets")
      .send({ ...validTicket, email: "not-an-email" });

    expect(res.status).toBe(400);
    expect(res.body.fields.email).toBeDefined();

    const count = await pool.query("SELECT count(*)::int AS n FROM tickets");
    expect(count.rows[0].n).toBe(0);
  });

  it("rejects a retired product", async () => {
    await pool.query("UPDATE products SET is_active = false WHERE slug = 'kept'");

    const res = await request(app).post("/tickets").send(validTicket);

    expect(res.status).toBe(400);
    expect(res.body.fields.product).toEqual(["Unknown product"]);
  });

  it("answers broken JSON without leaking a stack trace", async () => {
    const res = await request(app)
      .post("/tickets")
      .set("Content-Type", "application/json")
      .send('{ "product": ');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Malformed JSON" });
  });
});

describe("GET /tickets/:token", () => {
  it("hides internal notes from the customer", async () => {
    const created = await request(app).post("/tickets").send(validTicket);
    await pool.query(
      `INSERT INTO messages (ticket_id, author, body, is_internal_note)
       VALUES (1, 'agent', 'SECRET note', true)`
    );

    const res = await request(app).get(`/tickets/${created.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body.messages).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toContain("SECRET");
  });

  it("returns 404 for a token that doesn't exist", async () => {
    const res = await request(app).get(`/tickets/${"b".repeat(32)}`);

    expect(res.status).toBe(404);
  });
});

describe("POST /tickets/:token/messages", () => {
  it("adds a customer reply and reopens the ticket", async () => {
    const created = await request(app).post("/tickets").send(validTicket);
    await pool.query("UPDATE tickets SET status = 'waiting'");

    const res = await request(app)
      .post(`/tickets/${created.body.token}/messages`)
      .send({ message: "I'm on version 1.2." });

    expect(res.status).toBe(201);

    const ticket = await pool.query("SELECT status FROM tickets");
    expect(ticket.rows[0].status).toBe("open");
  });
});