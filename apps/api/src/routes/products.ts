import { Router } from "express";
import { pool } from "../db.js";

export const productsRouter = Router();

productsRouter.get("/", async (_req, res) => {
    const result = await pool.query(
        "SELECT slug, name FROM products WHERE is_active ORDER BY sort_order, name"
    );

    res.json({ products: result.rows });
});