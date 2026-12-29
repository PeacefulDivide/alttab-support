import request from "supertest";
import { afterAll, beforeEach, expect, it } from "vitest";
import { app } from "../src/app.js";
import { pool } from "../src/db.js";
import { resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);
afterAll(() => pool.end());

it("lists active products only", async () => {
    await pool.query("UPDATE products SET is_active = false WHERE slug = 'kept'");

    const res = await request(app).get("/products");

    expect(res.status).toBe(200);
    expect(res.body.products[0]).toEqual({ slug: "oilbook", name: "Oilbook" });
    expect(JSON.stringify(res.body)).not.toContain("kept");
});