import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { pool } from "../src/db.js";
import { adminEmail, adminPassword, createAdmin, loginAsAdmin, resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);
afterAll(() => pool.end());

async function createTicket() {
    await request(app)
        .post("/tickets")
        .send({
            product: "kept",
            subject: "Backup will not restore",
            email: "test@example.com",
            message: "Nothing happens.",
        })
        .expect(201);
}

describe("admin guard", () => {
    it("refuses the ticket list without a session", async () => {
        const res = await request(app).get("/admin/tickets");

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: "Not signed in" });
    });

    it("refuses a made up session cookie", async () => {
        const res = (await request(app).get("/admin/tickets").set("Cookie", "alttab_session=fake"));

        expect(res.status).toBe(401);
    });
});

describe("POST /admin/login", () => {
    it("logs in and sets an httpOnly cookie", async () => {
        await createAdmin();

        const res = await request(app)
            .post("/admin/login")
            .send({ email: "Admin@Example.com", password: adminPassword });

        expect(res.status).toBe(200);

        const cookie = res.headers["set-cookie"]?.[0] ?? "";
        expect(cookie).toContain("alttab_session=");
        expect(cookie).toContain("HttpOnly");
        expect(cookie).toContain("SameSite=Strict");

        const sessions = await pool.query("SELECT count(*)::int AS n FROM admin_sessions");
        expect(sessions.rows[0].n).toBe(1);
    });

    it("gives the same answer for a wrong password and an unknown email", async () => {
        await createAdmin();

        const wrong = await request(app)
            .post("/admin/login")
            .send({ email: adminEmail, password: "nope" });

        const unknown = await request(app)
            .post("/admin/login")
            .send({ email: "nobody@example.com", password: "nope" });

        expect(wrong.status).toBe(401);
        expect(unknown.status).toBe(401);
        expect(wrong.body).toEqual(unknown.body);
        expect(wrong.headers["set-cookie"]).toBeUndefined();
    });
});

describe("POST /admin/logout", () => {
    it("ends the session for good", async () => {
        const admin = await loginAsAdmin();

        const before = await admin.get("/admin/tickets");
        expect(before.status).toBe(200);

        const logout = await admin.post("/admin/logout");
        expect(logout.status).toBe(204);

        const after = await admin.get("/admin/tickets");
        expect(after.status).toBe(401);

        const sessions = await pool.query("SELECT count(*)::int AS n FROM admin_sessions");
        expect(sessions.rows[0].n).toBe(0);
    });
});

describe("admin tickets and replies", () => {
    it("lists tickets", async () => {
        await createTicket();
        const admin = await loginAsAdmin();

        const res = await admin.get("/admin/tickets");

        expect(res.status).toBe(200);
        expect(res.body.tickets).toHaveLength(1);
        expect(res.body.tickets[0].messageCount).toBe(1);
    });

    it("marks the ticket as waiting after a reply", async () => {
        await createTicket();
        const admin = await loginAsAdmin();

        const res = await admin
            .post("/admin/tickets/1/messages")
            .send({ body: "Which version are you on?" });

        expect(res.status).toBe(201);

        const ticket = await pool.query("SELECT status, first_response_at FROM tickets");
        expect(ticket.rows[0].status).toBe("waiting");
        expect(ticket.rows[0].first_response_at).not.toBeNull();
    });

    it("leaves the ticket unchanged after an internal note", async () => {
        await createTicket();
        const admin = await loginAsAdmin();

        const res = await admin
            .post("/admin/tickets/1/messages")
            .send({ body: "Probably the restore bug", internalNote: true });

        expect(res.status).toBe(201);

        const ticket = await pool.query("SELECT status, first_response_at FROM tickets");
        expect(ticket.rows[0]).toEqual({ status: "open", first_response_at: null });
    });

    it("returns 404 for a ticket that doesn't exist", async () => {
        const admin = await loginAsAdmin();

        const res = await admin
            .post("/admin/tickets/999/messages")
            .send({ body: "Hello?" });

        expect(res.status).toBe(404);
    });

    it("shows a ticket with its internal notes", async () => {
        await createTicket();
        const admin = await loginAsAdmin();
        await admin
            .post("/admin/tickets/1/messages")
            .send({ body: "Probably the restore bug", internalNote: true })
            .expect(201);

        const res = await admin.get("/admin/tickets/1");

        expect(res.status).toBe(200);
        expect(res.body.ticket.customerEmail).toBe("test@example.com");
        expect(res.body.messages).toHaveLength(2);
        expect(res.body.messages[1].isInternalNote).toBe(true);
    });

    it("refuses to show a ticket without a session", async () => {
        const res = await request(app).get("/admin/tickets/1");

        expect(res.status).toBe(401);
    });

    it("returns 404 when viewing a ticket that doesn't exist", async () => {
        const admin = await loginAsAdmin();

        const res = await admin.get("/admin/tickets/999");

        expect(res.status).toBe(404);
    });
});