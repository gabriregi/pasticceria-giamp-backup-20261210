/** The 14 allergens that EU rules require to be declared. */
export const ALLERGENS: { id: string; it: string; en: string }[] = [
  { id: "glutine", it: "Glutine", en: "Gluten" },
  { id: "crostacei", it: "Crostacei", en: "Crustaceans" },
  { id: "uova", it: "Uova", en: "Eggs" },
  { id: "pesce", it: "Pesce", en: "Fish" },
  { id: "arachidi", it: "Arachidi", en: "Peanuts" },
  { id: "soia", it: "Soia", en: "Soy" },
  { id: "latte", it: "Latte e lattosio", en: "Milk & lactose" },
  { id: "frutta-a-guscio", it: "Frutta a guscio", en: "Tree nuts" },
  { id: "sedano", it: "Sedano", en: "Celery" },
  { id: "senape", it: "Senape", en: "Mustard" },
  { id: "sesamo", it: "Sesamo", en: "Sesame" },
  { id: "solfiti", it: "Solfiti", en: "Sulphites" },
  { id: "lupini", it: "Lupini", en: "Lupin" },
  { id: "molluschi", it: "Molluschi", en: "Molluscs" },
];

export const ALLERGEN_IDS = new Set(ALLERGENS.map((a) => a.id));

export const allergenLabel = (id: string, lang: "it" | "en") => {
  const a = ALLERGENS.find((x) => x.id === id);
  return a ? a[lang] : id;
};
