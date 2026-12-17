"use client";

import { Loader2, Lock } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Brand } from "@/components/Brand";
import { ShopProvider } from "@/context/ShopContext";
import { StaffDashboard } from "./StaffDashboard";

interface Session {
  staff: boolean;
  pinConfigured: boolean;
  demo: boolean;
}

/** PIN screen in front of the counter. The session lives in an httpOnly cookie signed by the server. */
export function StaffGate() {
  const [session, setSession] = useState<Session | null>(null);

  const check = useCallback(async () => {
    try {
      const res = await fetch("/api/staff/login", { cache: "no-store" });
      setSession((await res.json()) as Session);
    } catch {
      setSession({ staff: false, pinConfigured: true, demo: false });
    }
  }, []);

  useEffect(() => void check(), [check]);

  const logout = async () => {
    await fetch("/api/staff/login", { method: "DELETE" });
    await check();
  };

  if (!session) return <div className="paper min-h-dvh" aria-busy="true" />;

  if (session.staff) {
    return (
      <ShopProvider scope={{ kind: "staff" }}>
        <StaffDashboard demo={session.demo} onLogout={logout} />
      </ShopProvider>
    );
  }
  return <PinForm pinConfigured={session.pinConfigured} onSuccess={check} />;
}

function PinForm({ pinConfigured, onSuccess }: { pinConfigured: boolean; onSuccess: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !pin) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (data.ok) onSuccess();
      else setError(data.error ?? "Accesso negato.");
    } catch {
      setError("Nessuna connessione al server.");
    } finally {
      setBusy(false);
      setPin("");
    }
  };

  return (
    <main className="paper grid min-h-dvh place-items-center px-5">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-xl shadow-espresso/10 ring-1 ring-cream-200">
        <Brand size="sm" subtitle="Banco · Accesso personale" />
        <div className="mt-6 flex items-center gap-2 text-sm font-semibold">
          <Lock className="h-4 w-4 text-terra" /> Inserisci il PIN del banco
        </div>

        {!pinConfigured ? (
          <p className="mt-3 rounded-xl bg-cherry-100 p-3 text-sm text-cherry" role="alert">
            Il PIN non è configurato sul server. Imposta la variabile d&apos;ambiente <code>STAFF_PIN</code> e riavvia.
          </p>
        ) : (
          <>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              aria-label="PIN"
              aria-invalid={!!error}
              className="mt-3 h-14 w-full rounded-2xl bg-cream px-4 text-center font-serif text-2xl tracking-[0.4em] ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra"
            />
            {error && (
              <p className="mt-2 text-sm font-semibold text-cherry" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || !pin}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso font-semibold text-cream transition hover:bg-espresso-800 active:scale-[0.98] disabled:bg-cream-300"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Entra
            </button>
          </>
        )}
      </form>
    </main>
  );
}
