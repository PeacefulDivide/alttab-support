import { readdir, readFile } from "node:fs/promises";
import { pool } from "./db.js";

const migrationsDir = new URL("../migrations/", import.meta.url);

await pool.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    filename text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )
`);

const files = (await readdir(migrationsDir))
  .filter((file) => file.endsWith(".sql"))
  .sort();

const { rows } = await pool.query<{ filename: string }>(
  "SELECT filename FROM schema_migrations"
);
const applied = new Set(rows.map((row) => row.filename));

for (const file of files) {
  if (applied.has(file)) continue;

  const sql = await readFile(new URL(file, migrationsDir), "utf8");
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query(
      "INSERT INTO schema_migrations (filename) VALUES ($1)",
      [file]
    );
    await client.query("COMMIT");
    console.log(`Applied ${file}`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

console.log("Migrations are up to date.");
await pool.end();