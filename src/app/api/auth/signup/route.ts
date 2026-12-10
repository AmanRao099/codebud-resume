import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, handle, HttpError, ok } from "@/lib/server/http";
import { clientIp, hashPassword, normalizeEmail, openSession, throttleCheck, throttleHit, type UserDoc } from "@/lib/server/auth";

const Schema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().email("Enter a valid email").max(120),
  password: z.string().min(8, "Use at least 8 characters").max(128),
  phone: z.string().trim().max(20).optional().default(""),
  college: z.string().trim().min(2, "Enter your college").max(120),
  branch: z.string().trim().max(80).optional().default(""),
  grad_year: z.coerce.number().int().min(2000).max(2100).optional(),
  consent: z.literal(true, { errorMap: () => ({ message: "Agree to the storage and review of your resume to continue" }) }),
});

/** Open sign-up for students. Free: no plan, no payment, no invite needed. */
export const POST = handle(async (req: Request) => {
  const input = await body(req, Schema);
  const ip = await clientIp();
  const key = `signup:${ip}`;
  await throttleCheck([{ key, max: 10 }]);

  const d = await db();
  const email = normalizeEmail(input.email);
  if (await d.collection("users").findOne({ email }, { projection: { _id: 1 } })) {
    throw new HttpError(409, "An account with this email already exists. Sign in instead.");
  }
  const doc: Omit<UserDoc, "_id"> = {
    email,
    name: input.name,
    role: "student",
    password_hash: await hashPassword(input.password),
    sv: 0,
    phone: input.phone || undefined,
    college: input.college,
    branch: input.branch || undefined,
    grad_year: input.grad_year,
    consent_at: new Date(),
    created_at: new Date(),
  };
  let insertedId;
  try {
    insertedId = (await d.collection("users").insertOne(doc)).insertedId;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new HttpError(409, "An account with this email already exists. Sign in instead.");
    throw err;
  }
  await throttleHit([key], 60);
  const user = await openSession({ ...doc, _id: insertedId } as UserDoc);
  return ok({ user });
});
