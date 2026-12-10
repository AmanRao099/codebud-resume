import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@/lib/shared/types";

/*
 * Session token. Edge-safe (no Node APIs, no database) so middleware can use
 * it to route. Middleware only decides where a request may GO; every API route
 * re-checks the session against the database (auth.ts). `sv` is the user's
 * session version: changing a password bumps it, which ends every other
 * session of that account.
 */

export const SESSION_COOKIE = "cbr_session";
export const SESSION_HOURS: Record<Role, number> = { student: 24 * 7, admin: 12 };

export interface SessionClaims {
  sub: string;
  role: Role;
  sv: number;
}

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(secret);
}

export async function signSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ role: claims.role, sv: claims.sv })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS[claims.role]}h`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const role = payload.role;
    if (typeof payload.sub !== "string" || typeof payload.sv !== "number") return null;
    if (role !== "admin" && role !== "student") return null;
    return { sub: payload.sub, role, sv: payload.sv };
  } catch {
    return null;
  }
}
