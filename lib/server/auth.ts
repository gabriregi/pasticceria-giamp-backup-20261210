import "server-only";
import crypto from "node:crypto";
import { config } from "./config";

const COOKIE = "giamp_staff";
const SESSION_MS = 12 * 60 * 60 * 1000;

const hmac = (secret: string, data: string) => crypto.createHmac("sha256", secret).update(data).digest("base64url");

const safeEqual = (a: string, b: string) => {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

// ── Table keys (the secret code embedded in each table's QR) ─────────

export const tableKey = (secret: string, tableId: string) => hmac(secret, `table:${tableId}`).slice(0, 10);

export function tableKeyOk(secret: string, tableId: string, key?: string) {
  if (!config.requireTableKey) return true;
  return typeof key === "string" && safeEqual(key, tableKey(secret, tableId));
}

// ── Staff session ────────────────────────────────────────────────────

export function pinOk(pin: unknown) {
  const expected = config.staffPin;
  return !!expected && typeof pin === "string" && safeEqual(pin, expected);
}

export function makeStaffCookie(secret: string, secure: boolean) {
  const exp = Date.now() + SESSION_MS;
  const token = `${exp}.${hmac(secret, `staff:${exp}`)}`;
  return `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}${secure ? "; Secure" : ""}`;
}

export const clearStaffCookie = () => `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;

export function isStaffRequest(req: Request, secret: string) {
  const header = req.headers.get("cookie") ?? "";
  const raw = header
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!raw) return false;
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  return safeEqual(sig, hmac(secret, `staff:${exp}`));
}

export const isSecureRequest = (req: Request) =>
  new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";

// ── Brute-force protection for the PIN ───────────────────────────────

const attempts = new Map<string, { n: number; reset: number }>();

export function pinThrottle(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.reset < now) {
    attempts.set(ip, { n: 1, reset: now + 60_000 });
    return { allowed: true };
  }
  entry.n += 1;
  return { allowed: entry.n <= 5, retryAfterSec: Math.ceil((entry.reset - now) / 1000) };
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
