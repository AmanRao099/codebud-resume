/**
 * Create (or reset the password of) the OWNER admin: the account that can add
 * and remove reviewers from Settings.
 *
 *   npm run seed:admin -- <email> "<Full name>" [password]
 *
 * Without a password one is generated and printed once. Re-running it is the
 * recovery path for a lost owner password; it signs that account out everywhere.
 */
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { MongoClient } from "mongodb";

config({ path: ".env.local" });
config();

async function main() {
  const [emailRaw, name = "Administrator", passwordArg] = process.argv.slice(2);
  if (!emailRaw || !emailRaw.includes("@")) {
    console.error('Usage: npm run seed:admin -- <email> "<Full name>" [password]');
    process.exit(1);
  }
  const email = emailRaw.trim().toLowerCase();
  const password = passwordArg || randomBytes(9).toString("base64url");
  if (password.length < 8) throw new Error("Password must be at least 8 characters");

  const client = await new MongoClient(process.env.MONGODB_URI!).connect();
  try {
    const users = client.db(process.env.MONGODB_DB || "codebud_resume").collection("users");
    await users.createIndex({ email: 1 }, { unique: true });
    const existing = await users.findOne({ email });
    if (existing && existing.role !== "admin") throw new Error(`${email} is a student account, not an admin`);
    await users.updateOne(
      { email },
      {
        $set: { name, role: "admin", is_owner: true, password_hash: await bcrypt.hash(password, 10), disabled: false },
        $inc: { sv: 1 },
        $setOnInsert: { created_at: new Date() },
      },
      { upsert: true },
    );
    console.log(`${existing ? "Updated" : "Created"} owner admin "${email}"`);
    if (!passwordArg) console.log(`Password: ${password}`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
