import { execSync } from "node:child_process";

export default function setup() {
  execSync("npx tsx src/migrate.ts", { stdio: "inherit" });
}