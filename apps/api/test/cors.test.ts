import request from "supertest";
import { expect, it, vi } from "vitest";

it("allows only the support website to call the API", async () => {
  vi.stubEnv("WEB_ORIGIN", "https://support.example.com");
  const { app } = await import("../src/app.js");

  const res = await request(app)
    .get("/nope")
    .set("Origin", "https://evil.example.com");

  expect(res.headers["access-control-allow-origin"]).toBe("https://support.example.com");
});