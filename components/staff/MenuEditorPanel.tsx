"use client";

import { ChevronDown, Eye, EyeOff, Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { ALLERGENS } from "@/data/allergens";
import { CATEGORIES } from "@/data/menuData";
import { formatEuro } from "@/lib/format";
import type { CategoryId, MenuEdit, MenuItem } from "@/lib/types";

type Result = { ok: boolean; message?: string };

interface MenuEditorPanelProps {
  menu: MenuItem[];
  onEdit: (id: string, edit: MenuEdit) => Promise<Result>;
  onAdd: (item: Partial<MenuItem>) => Promise<Result>;
  onRemove: (id: string) => void;
}

const parsePrice = (v: string) => Number(v.replace(",", "."));

export function MenuEditorPanel({ menu, onEdit, onAdd, onRemove }: MenuEditorPanelProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <section aria-labelledby="menu-title" className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="menu-title" className="font-serif text-2xl font-semibold">
            Menu e prezzi
          </h2>
          <p className="text-sm text-espresso-500">Le modifiche compaiono subito su tutti i tavoli. Nascondere un prodotto non lo cancella.</p>
        </div>
        <button
          type="button"
          onClick={() => setAdding((a) => !a)}
          className="flex h-12 items-center gap-2 rounded-2xl bg-espresso px-4 text-sm font-semibold text-cream transition hover:bg-espresso-800 active:scale-[0.97]"
        >
          <Plus className="h-4 w-4" /> Aggiungi prodotto
        </button>
      </div>

      {adding && <AddForm onAdd={onAdd} onDone={() => setAdding(false)} />}

      <div className="mt-5 space-y-7">
        {CATEGORIES.map((cat) => (
          <div key={cat.id}>
            <h3 className="mb-2 font-serif text-lg font-semibold">{cat.label}</h3>
            <ul className="space-y-2">
              {menu
                .filter((i) => i.category === cat.id)
                .map((item) => (
                  <li key={item.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-cream-200">
                    <div className="flex items-center gap-3 p-3">
                      <span className={`text-2xl ${item.hidden ? "opacity-40 grayscale" : ""}`} aria-hidden>
                        {item.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate font-semibold ${item.hidden ? "text-espresso-500 line-through" : ""}`}>
                          {item.name}
                          {item.custom && (
                            <span className="ml-2 rounded bg-terra-100 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase text-terra-700">tuo</span>
                          )}
                        </p>
                        <p className="text-sm tabular-nums text-espresso-500">
                          {formatEuro(item.price)}
                          {item.allergens === undefined && <span className="ml-2 text-xs text-amber-800">· allergeni non indicati</span>}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onEdit(item.id, { hidden: !item.hidden })}
                        aria-label={item.hidden ? `Mostra ${item.name} nel menu` : `Nascondi ${item.name} dal menu`}
                        title={item.hidden ? "Mostra nel menu" : "Nascondi dal menu"}
                        className="grid h-10 w-10 place-items-center rounded-xl text-espresso-500 ring-1 ring-cream-300 hover:bg-cream-100"
                      >
                        {item.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenId(openId === item.id ? null : item.id)}
                        aria-expanded={openId === item.id}
                        aria-label={`Modifica ${item.name}`}
                        className="grid h-10 w-10 place-items-center rounded-xl text-espresso-500 ring-1 ring-cream-300 hover:bg-cream-100"
                      >
                        <ChevronDown className={`h-4 w-4 transition ${openId === item.id ? "rotate-180" : ""}`} />
                      </button>
                    </div>
                    {openId === item.id && (
                      <ItemForm
                        item={item}
                        onSave={async (edit) => {
                          const res = await onEdit(item.id, edit);
                          if (res.ok) setOpenId(null);
                          return res;
                        }}
                        onRemove={item.custom ? () => onRemove(item.id) : undefined}
                      />
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

const field = "mt-1 h-11 w-full rounded-xl bg-cream px-3 text-sm ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra";
const label = "block text-xs font-bold uppercase tracking-[0.1em] text-espresso-500";

function ItemForm({ item, onSave, onRemove }: { item: MenuItem; onSave: (e: MenuEdit) => Promise<Result>; onRemove?: () => void }) {
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(String(item.price).replace(".", ","));
  const [emoji, setEmoji] = useState(item.emoji);
  const [description, setDescription] = useState(item.description);
  const [nameEn, setNameEn] = useState(item.nameEn ?? "");
  const [descriptionEn, setDescriptionEn] = useState(item.descriptionEn ?? "");
  const [tag, setTag] = useState(item.tag ?? "");
  const [image, setImage] = useState(item.image ?? "");
  const [allergens, setAllergens] = useState<string[] | undefined>(item.allergens);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggleAllergen = (id: string) =>
    setAllergens((prev) => {
      const list = prev ?? [];
      return list.includes(id) ? list.filter((a) => a !== id) : [...list, id];
    });

  const save = async () => {
    const p = parsePrice(price);
    if (!Number.isFinite(p) || p < 0) return setError("Prezzo non valido.");
    setBusy(true);
    setError(null);
    const res = await onSave({
      name,
      price: p,
      emoji,
      description,
      nameEn,
      descriptionEn,
      tag,
      image,
      allergens: allergens === undefined ? null : allergens,
    });
    setBusy(false);
    if (!res.ok) setError(res.message ?? "Salvataggio non riuscito.");
  };

  return (
    <div className="space-y-4 border-t border-cream-200 bg-cream-100/50 p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem_5rem]">
        <label className={label}>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} className={field} maxLength={60} />
        </label>
        <label className={label}>
          Prezzo €
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className={field} />
        </label>
        <label className={label}>
          Emoji
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className={field} maxLength={8} />
        </label>
      </div>
      <label className={label}>
        Descrizione
        <input value={description} onChange={(e) => setDescription(e.target.value)} className={field} maxLength={200} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Nome in inglese <span className="font-medium normal-case tracking-normal">(facoltativo)</span>
          <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} className={field} maxLength={60} />
        </label>
        <label className={label}>
          Etichetta <span className="font-medium normal-case tracking-normal">(es. “Della casa”)</span>
          <input value={tag} onChange={(e) => setTag(e.target.value)} className={field} maxLength={60} />
        </label>
      </div>
      <label className={label}>
        Descrizione in inglese <span className="font-medium normal-case tracking-normal">(facoltativa)</span>
        <input value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} className={field} maxLength={200} />
      </label>
      <label className={label}>
        Foto <span className="font-medium normal-case tracking-normal">(percorso in /public, es. /menu/cornetto.jpg, oppure https://…)</span>
        <input value={image} onChange={(e) => setImage(e.target.value)} className={field} placeholder="Lascia vuoto per usare l'emoji" />
      </label>

      <fieldset>
        <legend className={label}>Allergeni</legend>
        <p className="mt-1 text-xs text-espresso-500">
          {allergens === undefined
            ? "Non indicati: ai clienti verrà mostrato “chiedi al personale”. Compila solo con dati certi."
            : allergens.length === 0
              ? "Dichiarato: nessun allergene."
              : "Dichiarati i seguenti allergeni."}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const on = allergens?.includes(a.id) ?? false;
            return (
              <button
                key={a.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleAllergen(a.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  on ? "bg-cherry text-white" : "bg-white text-espresso-700 ring-1 ring-cream-300"
                }`}
              >
                {a.it}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex gap-3 text-xs font-semibold">
          <button type="button" onClick={() => setAllergens([])} className="text-basil-600 hover:underline">
            Dichiara: nessun allergene
          </button>
          <button type="button" onClick={() => setAllergens(undefined)} className="text-espresso-500 hover:underline">
            Torna a “non indicati”
          </button>
        </div>
      </fieldset>

      {error && (
        <p className="text-sm font-semibold text-cherry" role="alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="flex h-11 items-center gap-2 rounded-full bg-terra px-6 text-sm font-semibold text-white shadow-md shadow-terra/30 active:scale-[0.98] disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Salva
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={() => (confirmDelete ? onRemove() : setConfirmDelete(true))}
            className={`ml-auto flex items-center gap-1.5 text-sm font-semibold ${confirmDelete ? "text-cherry" : "text-espresso-500 hover:text-cherry"}`}
          >
            <Trash2 className="h-4 w-4" /> {confirmDelete ? "Tocca di nuovo per eliminare" : "Elimina"}
          </button>
        )}
      </div>
    </div>
  );
}

function AddForm({ onAdd, onDone }: { onAdd: (item: Partial<MenuItem>) => Promise<Result>; onDone: () => void }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<CategoryId>("mignon");
  const [emoji, setEmoji] = useState("🍰");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const p = parsePrice(price);
    if (!name.trim() || !Number.isFinite(p) || p < 0) return setError("Inserisci nome e prezzo validi.");
    setBusy(true);
    setError(null);
    const res = await onAdd({ name, price: p, category, emoji, description });
    setBusy(false);
    if (res.ok) onDone();
    else setError(res.message ?? "Impossibile aggiungere il prodotto.");
  };

  return (
    <div className="mt-4 space-y-3 rounded-2xl bg-white p-4 ring-1 ring-terra/40 animate-rise">
      <h3 className="font-serif text-lg font-semibold">Nuovo prodotto</h3>
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem_5rem]">
        <label className={label}>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} className={field} maxLength={60} autoFocus />
        </label>
        <label className={label}>
          Prezzo €
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className={field} />
        </label>
        <label className={label}>
          Emoji
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className={field} maxLength={8} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Categoria
          <select value={category} onChange={(e) => setCategory(e.target.value as CategoryId)} className={field}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Descrizione
          <input value={description} onChange={(e) => setDescription(e.target.value)} className={field} maxLength={200} />
        </label>
      </div>
      {error && (
        <p className="text-sm font-semibold text-cherry" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="flex h-11 items-center gap-2 rounded-full bg-terra px-6 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Aggiungi al menu
        </button>
        <button type="button" onClick={onDone} className="px-3 text-sm font-semibold text-espresso-500 hover:text-espresso">
          Annulla
        </button>
      </div>
    </div>
  );
}
