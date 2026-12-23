import { pool } from "../src/db.js";
import argon2 from "argon2";
import request from "supertest";
import { app } from "../src/app.js";

export async function resetDatabase() {
  await pool.query("TRUNCATE tickets, admin_users RESTART IDENTITY CASCADE");
  await pool.query("UPDATE products SET is_active = true");
}

export const adminEmail = "admin@example.com";
export const adminPassword = "correct-horse-battery";

export async function createAdmin() {
  const hash = await argon2.hash(adminPassword);
  await pool.query(
    "INSERT INTO admin_users (email, password_hash) VALUES ($1, $2)",
    [adminEmail, hash]
  );
}

export async function loginAsAdmin() {
  await createAdmin();
  const agent = request.agent(app);
  await agent
    .post("/admin/login")
    .send({ email: adminEmail, password: adminPassword })
    .expect(200);
  return agent;
}