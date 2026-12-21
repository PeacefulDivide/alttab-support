import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import argon2 from "argon2";
import { z } from "zod";
import { pool } from "./db.js";

const rl = createInterface({ input, output });
const email = (await rl.question("Admin email: ")).trim().toLowerCase();
const password = await rl.question("Password (at least 12 characters): ");
rl.close();

if (!z.email().safeParse(email).success) {
  console.error("That isn't a valid email address.");
  process.exit(1);
}

if (password.length < 12) {
  console.error("Password must be at least 12 characters.");
  process.exit(1);
}

const passwordHash = await argon2.hash(password);

await pool.query(
  `INSERT INTO admin_users (email, password_hash)
   VALUES ($1, $2)
   ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
  [email, passwordHash]
);

console.log(`Saved admin ${email}.`);
await pool.end();