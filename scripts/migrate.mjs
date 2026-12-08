// Applies db/schema.sql to the database in DATABASE_URL.
// Usage: npm run db:migrate   (reads .env.local via node --env-file)
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  process.exit(1);
}

const sql = neon(url);
const file = new URL("../db/schema.sql", import.meta.url);
const raw = await readFile(file, "utf8");

// The HTTP driver runs one statement per request, so split on statement ends.
const statements = raw
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n")
  .split(/;\s*(?:\n|$)/)
  .map((s) => s.trim())
  .filter(Boolean);

for (const statement of statements) {
  const label = statement.replace(/\s+/g, " ").slice(0, 70);
  await sql.query(statement);
  console.log("ok  ", label);
}
console.log(`\nApplied ${statements.length} statements.`);
