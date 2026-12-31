import express from "express";
import cookieParser from "cookie-parser";
import { pool } from "./db.js";
import { ticketsRouter } from "./routes/tickets.js";
import { adminRouter } from "./routes/admin.js";
import { errorHandler, notFound } from "./errors.js";
import { productsRouter } from "./routes/products.js";
import cors from "cors";

export const app = express();

app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 0));

app.use(cors({ origin: process.env.WEB_ORIGIN ?? false, credentials: true }));

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "ok" });
  } catch {
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

app.use("/tickets", ticketsRouter);
app.use("/admin", adminRouter);
app.use("/products", productsRouter);
app.use(notFound);
app.use(errorHandler);