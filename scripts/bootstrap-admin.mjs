import crypto from "node:crypto";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;
const name = process.env.ADMIN_NAME?.trim();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!databaseUrl || !name || !email || !password) {
  console.error("Set DATABASE_URL, ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD before running this command.");
  process.exit(1);
}

if (!/^\S+@\S+\.\S+$/.test(email)) {
  console.error("ADMIN_EMAIL must be a valid email address.");
  process.exit(1);
}

if (password.length < 12) {
  console.error("ADMIN_PASSWORD must be at least 12 characters long.");
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl });

try {
  const existing = await pool.query("select id from users where lower(email) = $1 limit 1", [email]);
  if (existing.rowCount) {
    throw new Error("An account with this email already exists. No account was changed.");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = `${salt}:${crypto.scryptSync(password, salt, 32).toString("hex")}`;
  const result = await pool.query(
    "insert into users (name, email, password_hash, role) values ($1, $2, $3, 'SUPER_ADMIN') returning id",
    [name, email, passwordHash],
  );

  console.log(`Created the initial SUPER_ADMIN account (user ID ${result.rows[0].id}).`);
} catch (error) {
  console.error(`Admin bootstrap failed: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
