import "server-only";
import { cookies, headers } from "next/headers";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import type { ObjectId } from "mongodb";
import { db, oid } from "./db";
import { HttpError } from "./http";
import { SESSION_COOKIE, SESSION_HOURS, signSession, verifySession } from "./session";
import type { Role, SessionUser } from "@/lib/shared/types";

export interface UserDoc {
  _id: ObjectId;
  email: string;
  name: string;
  role: Role;
  password_hash: string;
  /** Session version; bumping it signs the account out everywhere. */
  sv: number;
  is_owner?: boolean;
  disabled?: boolean;
  phone?: string;
  college?: string;
  branch?: string;
  grad_year?: number;
  consent_at?: Date;
  created_at: Date;
  created_by?: string;
  last_login_at?: Date;
}

export const hashPassword = (plain: string) => bcrypt.hash(plain, 10);

/** Readable one-time passwords (no 0/O/1/l). */
export function generatePassword(length = 12): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export const normalizeEmail = (raw: string) => raw.trim().toLowerCase();

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}

// ─── Throttling ───────────────────────────────────────────────────────────────
//
// One TTL collection, keyed by purpose:
//   login  email + IP: 5 failures lock that pair for 15 minutes
//   login  email alone: 30 failures from anywhere lock it for 15 minutes
//   signup per IP: 10 accounts an hour (a college lab shares one address)

export async function throttleCheck(keys: { key: string; max: number }[]) {
  const d = await db();
  const rows = await d.collection("throttle").find({ _id: { $in: keys.map((k) => k.key) } as never }).toArray();
  const now = new Date();
  for (const row of rows) {
    const max = keys.find((k) => k.key === String(row._id))?.max ?? Infinity;
    if (row.count >= max && row.until > now) {
      const mins = Math.max(1, Math.ceil((row.until.getTime() - now.getTime()) / 60000));
      throw new HttpError(429, `Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`);
    }
  }
}

export async function throttleHit(keys: string[], minutes: number) {
  const d = await db();
  const until = new Date(Date.now() + minutes * 60000);
  await Promise.all(
    keys.map((k) =>
      d.collection("throttle").updateOne({ _id: k as never }, { $inc: { count: 1 }, $set: { until } }, { upsert: true }),
    ),
  );
}

async function throttleClear(key: string) {
  await (await db()).collection("throttle").deleteOne({ _id: key as never });
}

// ─── Sessions ─────────────────────────────────────────────────────────────────

let dummy: string | null = null;
function dummyHash() {
  if (!dummy) dummy = bcrypt.hashSync(randomBytes(12).toString("hex"), 10);
  return dummy;
}

export function toSessionUser(u: Pick<UserDoc, "_id" | "email" | "name" | "role" | "is_owner">): SessionUser {
  return { id: String(u._id), email: u.email, name: u.name, role: u.role, ...(u.role === "admin" ? { is_owner: !!u.is_owner } : {}) };
}

export async function openSession(user: Pick<UserDoc, "_id" | "email" | "name" | "role" | "sv" | "is_owner">): Promise<SessionUser> {
  const d = await db();
  await d.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: { last_login_at: new Date() } });
  const token = await signSession({ sub: String(user._id), role: user.role, sv: user.sv ?? 0 });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS[user.role] * 3600,
  });
  return toSessionUser(user);
}

export async function login(emailRaw: string, password: string): Promise<SessionUser> {
  const email = normalizeEmail(emailRaw);
  const ip = await clientIp();
  const pair = `login:${email}|${ip}`;
  const solo = `login:${email}`;
  await throttleCheck([{ key: pair, max: 5 }, { key: solo, max: 30 }]);
  const d = await db();
  const user = await d.collection<UserDoc>("users").findOne({ email });
  // Compare against a dummy hash when the user is missing, so response time
  // does not reveal which emails have accounts.
  const valid = await bcrypt.compare(password, user?.password_hash ?? dummyHash());
  if (!user || !valid) {
    await throttleHit([pair, solo], 15);
    throw new HttpError(401, "That email and password do not match.");
  }
  if (user.disabled) throw new HttpError(403, "This account has been disabled. Contact the MyCodeBud team.");
  await throttleClear(pair);
  return openSession(user);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed-in user, checked against the database. Null when signed out. */
export async function currentUser(): Promise<SessionUser | null> {
  const claims = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const id = oid(claims.sub);
  if (!id) return null;
  const user = await (await db()).collection<UserDoc>("users").findOne(
    { _id: id },
    { projection: { email: 1, name: 1, role: 1, sv: 1, disabled: 1, is_owner: 1 } },
  );
  if (!user || user.disabled || (user.sv ?? 0) !== claims.sv || user.role !== claims.role) return null;
  return toSessionUser(user);
}

export async function requireUser(role?: Role): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Your session has ended. Sign in again.", "signed_out");
  if (role && user.role !== role) throw new HttpError(403, "You do not have access to this.");
  return user;
}

/** Change a password and end every other session of the account. */
export async function changePassword(userId: ObjectId, newPassword: string, keepThisSession: boolean) {
  const d = await db();
  const updated = await d.collection<UserDoc>("users").findOneAndUpdate(
    { _id: userId },
    { $set: { password_hash: await hashPassword(newPassword) }, $inc: { sv: 1 } },
    { returnDocument: "after" },
  );
  if (updated && keepThisSession) await openSession(updated);
  return updated;
}
