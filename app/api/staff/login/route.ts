import {
  clearStaffCookie,
  clientIp,
  isSecureRequest,
  isStaffRequest,
  makeStaffCookie,
  pinOk,
  pinThrottle,
} from "@/lib/server/auth";
import { config } from "@/lib/server/config";
import { getStore } from "@/lib/server/store";
import { noStore } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Session status: is the caller logged in as staff, and is a PIN configured at all? */
export async function GET(req: Request) {
  const staff = isStaffRequest(req, getStore().secret);
  return Response.json({ staff, pinConfigured: !!config.staffPin, demo: config.demo }, { headers: noStore });
}

export async function POST(req: Request) {
  if (!config.staffPin) {
    return Response.json(
      { ok: false, error: "PIN non configurato sul server (variabile STAFF_PIN)." },
      { status: 503, headers: noStore },
    );
  }
  const throttle = pinThrottle(clientIp(req));
  if (!throttle.allowed) {
    return Response.json(
      { ok: false, error: `Troppi tentativi. Riprova tra ${throttle.retryAfterSec}s.` },
      { status: 429, headers: noStore },
    );
  }
  let pin: unknown;
  try {
    pin = ((await req.json()) as { pin?: unknown }).pin;
  } catch {
    pin = undefined;
  }
  if (!pinOk(pin)) {
    return Response.json({ ok: false, error: "PIN errato." }, { status: 401, headers: noStore });
  }
  return Response.json(
    { ok: true },
    { headers: { ...noStore, "Set-Cookie": makeStaffCookie(getStore().secret, isSecureRequest(req)) } },
  );
}

export async function DELETE() {
  return Response.json({ ok: true }, { headers: { ...noStore, "Set-Cookie": clearStaffCookie() } });
}
