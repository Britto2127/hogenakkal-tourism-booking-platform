import { cookies } from "next/headers";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, vendors, type Role } from "@/db/schema";

const COOKIE = "hogenakkal_session";
const SECRET = process.env.AUTH_SECRET ?? "hogenakkal-tourism-dev-secret-key";

export type Session = {
  userId: number;
  email: string;
  name: string;
  role: Role;
  vendorId: number | null;
};

/* ------------------------- password hashing ------------------------- */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(derived, "hex"), Buffer.from(hash, "hex"));
}

/* ---------------------------- sessions ------------------------------ */

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function serializeSession(session: Session): string {
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function parseSession(token: string | undefined): Session | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  if (sign(body) !== signature) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Session;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return parseSession(store.get(COOKIE)?.value);
}

export async function setSessionCookie(session: Session) {
  const store = await cookies();
  store.set(COOKIE, serializeSession(session), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function createSessionForUser(userId: number) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new Error("User not found");
  const [vendor] = await db.select().from(vendors).where(eq(vendors.userId, user.id)).limit(1);
  const session: Session = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
    vendorId: vendor?.id ?? null,
  };
  await setSessionCookie(session);
  return session;
}


/**
 * Email aliases that resolve to the same platform account.
 * The sandbox preview advertises `admin@hogenakkal.in`, while the seeded
 * account is `admin@hogenakkal.travel` — both must log in as the admin.
 */
export const EMAIL_ALIASES: Record<string, string> = {
  "admin@hogenakkal.in": "admin@hogenakkal.travel",
  "admin@hogenakkal.travel": "admin@hogenakkal.travel",
  "admin@hogenakkal.com": "admin@hogenakkal.travel",
};

/** Resolve a typed email to its canonical account email. */
export function canonicalEmail(email: string): string {
  const key = email.trim().toLowerCase();
  return EMAIL_ALIASES[key] ?? key;
}

export const ADMIN_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN"];

export const VENDOR_ROLES: Role[] = [
  "HOTEL_VENDOR",
  "COTTAGE_VENDOR",
  "BOAT_OPERATOR",
  "MASSAGE_PROVIDER",
  "FOOD_PROVIDER",
  "RESTAURANT_VENDOR",
  "FISH_SHOP_VENDOR",
  "CAB_VENDOR",
];

export function isAdmin(role?: string | null) {
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

export function isVendor(role?: string | null) {
  return (VENDOR_ROLES as string[]).includes(role ?? "");
}

/** Where each role should land after signing in. */
export function homePathForRole(role: string) {
  if (isAdmin(role)) return "/admin";
  if (isVendor(role)) return "/vendor";
  return "/account/bookings";
}
