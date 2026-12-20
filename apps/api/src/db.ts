import pg from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Check your .env file.");
}

export const pool = new pg.Pool({ connectionString });

pool.on("error", (error) => {
  console.error("Idle database connection lost:", error.message);
});