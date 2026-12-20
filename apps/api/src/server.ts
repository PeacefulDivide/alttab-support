import express from "express";
import { pool } from "./db.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "ok" });
  } catch {
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});