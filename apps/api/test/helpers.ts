import { pool } from "../src/db.js";

export async function resetDatabase() {
  await pool.query("TRUNCATE tickets, admin_users RESTART IDENTITY CASCADE");
  await pool.query("UPDATE products SET is_active = true");
}