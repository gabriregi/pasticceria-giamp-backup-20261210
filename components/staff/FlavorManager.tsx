"use client";

import { Check, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useShop } from "@/context/ShopContext";

const SWATCHES = ["#F4EEE2", "#EFD49A", "#F2E27A", "#E07A7A", "#C2416B", "#9DB16A", "#7FB8C9", "#B08A5E", "#7A4E33", "#4A2C20"];

/**
 * "Gusti del giorno": the flavours change every day, so the counter can switch the whole showcase on/off in
 * one tap, add a new flavour and remove the ones the shop no longer makes.
 */
export function FlavorManager() {
  const { flavors, isAvailable, setAvailability, addFlavor, removeFlavor } = useShop();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [swatch, setSwatch] = useState(SWATCHES[1]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const onCount = flavors.filter((f) => isAvailable(f.id)).length;
  const setAll = (available: boolean) => flavors.forEach((f) => isAvailable(f.id) !== available && setAvailability(f.id, available));

  const submit = async () => {
    if (!name.trim()) return setError("Scrivi il nome del gusto");
    setBusy(true);
    const res = await addFlavor({ name: name.trim(), note: note.trim(), swatch });
    setBusy(false);
    if (!res.ok) return setError(res.message ?? "Impossibile aggiungere il gusto");
    setName("");
    setNote("");
    setError(null);
    setAdding(false);
  };

  return (
    <div className="mb-4 rounded-2xl bg-white p-3.5 ring-1 ring-cream-200">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm">
          <strong>Gusti del giorno</strong> · <span className="tabular-nums">{onCount}</span> in vetrina su {flavors.length}
        </p>
        <button type="button" onClick={() => setAll(false)} className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ring-1 ring-cream-300 hover:bg-cream-100">
          <EyeOff className="h-3.5 w-3.5" /> Svuota vetrina
        </button>
        <button type="button" onClick={() => setAll(true)} className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ring-1 ring-cream-300 hover:bg-cream-100">
          <Eye className="h-3.5 w-3.5" /> Tutti in vetrina
        </button>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          aria-pressed={editing}
          className={`flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ring-1 ${editing ? "bg-espresso text-cream ring-espresso" : "ring-cream-300 hover:bg-cream-100"}`}
        >
          <Pencil className="h-3.5 w-3.5" /> Modifica elenco
        </button>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="flex h-9 items-center gap-1.5 rounded-xl bg-terra px-3 text-xs font-semibold text-white hover:bg-terra-600"
        >
          <Plus className="h-3.5 w-3.5" /> Nuovo gusto
        </button>
      </div>
      <p className="mt-1.5 text-xs text-espresso-500">
        Ogni mattina: «Svuota vetrina», poi tocca i gusti che ci sono oggi. I clienti vedono e possono scegliere solo quelli accesi.
      </p>

      {adding && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="mt-3 grid gap-2 rounded-xl bg-cream p-3 sm:grid-cols-2"
        >
          <label className="text-xs font-semibold">
            Nome del gusto
            <input
              autoFocus
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              placeholder="es. Zabaione"
              className="mt-1 h-10 w-full rounded-lg bg-white px-3 text-sm ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra"
            />
          </label>
          <label className="text-xs font-semibold">
            Descrizione breve (facoltativa)
            <input
              value={note}
              maxLength={60}
              onChange={(e) => setNote(e.target.value)}
              placeholder="es. Con Marsala"
              className="mt-1 h-10 w-full rounded-lg bg-white px-3 text-sm ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra"
            />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-xs font-semibold">Colore della pallina</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSwatch(c)}
                  aria-label={`Colore ${c}`}
                  aria-pressed={swatch === c}
                  className={`h-8 w-8 rounded-full ring-1 ring-espresso/15 ${swatch === c ? "outline outline-2 outline-offset-2 outline-terra" : ""}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </fieldset>
          {error && <p className="text-sm font-semibold text-cherry sm:col-span-2">{error}</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className="flex h-10 items-center gap-1.5 rounded-xl bg-espresso px-4 text-sm font-semibold text-cream disabled:opacity-60">
              <Check className="h-4 w-4" /> Aggiungi
            </button>
            <button type="button" onClick={() => setAdding(false)} className="h-10 rounded-xl px-4 text-sm font-semibold ring-1 ring-cream-300">
              Annulla
            </button>
          </div>
        </form>
      )}

      {editing && (
        <ul className="mt-3 divide-y divide-cream-200 rounded-xl bg-cream px-3 text-sm">
          {flavors.map((f) => (
            <li key={f.id} className="flex items-center gap-2.5 py-2">
              <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-espresso/10" style={{ background: f.swatch }} aria-hidden />
              <span className="min-w-0 flex-1 truncate">
                <strong>{f.name}</strong>
                {f.note && <span className="text-espresso-500"> · {f.note}</span>}
              </span>
              <button
                type="button"
                onClick={async () => {
                  if (confirmDelete !== f.id) return setConfirmDelete(f.id);
                  setConfirmDelete(null);
                  const res = await removeFlavor(f.id);
                  if (!res.ok) setError(res.message ?? "Impossibile eliminare");
                }}
                className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold ${confirmDelete === f.id ? "bg-cherry text-white" : "text-cherry hover:bg-cherry-100"}`}
              >
                {confirmDelete === f.id ? <X className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                {confirmDelete === f.id ? "Conferma" : "Elimina"}
              </button>
            </li>
          ))}
          {error && !adding && <li className="py-2 text-sm font-semibold text-cherry">{error}</li>}
        </ul>
      )}
    </div>
  );
}
