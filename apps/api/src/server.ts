import express from "express";
import { pool } from "./db.js";
import { ticketsRouter } from "./routes/tickets.js";
import { errorHandler, notFound } from "./errors.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json({ limit: "100kb" }));

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "ok" });
  } catch {
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

app.use("/tickets", ticketsRouter);

app.use(notFound);
app.use(errorHandler);

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});