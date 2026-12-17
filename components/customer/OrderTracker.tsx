"use client";

import { Ban, CheckCheck, ChefHat, Send } from "lucide-react";
import { useLang } from "@/lib/i18n";
import type { OrderStatus } from "@/lib/types";

const STEPS: {
  status: Exclude<OrderStatus, "annullato">;
  it: [string, string];
  en: [string, string];
  icon: typeof Send;
}[] = [
  { status: "inviato", it: ["Inviato", "Il banco ha ricevuto la comanda"], en: ["Sent", "The counter has received your order"], icon: Send },
  {
    status: "in_preparazione",
    it: ["In preparazione", "Stiamo preparando il tuo ordine"],
    en: ["Being prepared", "We are preparing your order"],
    icon: ChefHat,
  },
  { status: "consegnato", it: ["Consegnato", "Buona colazione!"], en: ["Delivered", "Enjoy!"], icon: CheckCheck },
];

export function OrderTracker({ status, compact = false }: { status: OrderStatus; compact?: boolean }) {
  const { lang, t } = useLang();

  if (status === "annullato") {
    return (
      <div className="flex items-center gap-2 text-sm font-semibold text-espresso-700">
        <Ban className="h-4 w-4 text-cherry" /> {t("Ordine annullato", "Order cancelled")}
      </div>
    );
  }

  const current = STEPS.findIndex((x) => x.status === status);
  const text = (i: number) => STEPS[i][lang];

  if (compact) {
    return (
      <div className="flex items-center gap-1.5" role="img" aria-label={`${t("Stato", "Status")}: ${text(current)[0]}`}>
        {STEPS.map((s, i) => (
          <span
            key={s.status}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= current ? "bg-terra" : "bg-cream-200"}`}
          />
        ))}
      </div>
    );
  }

  return (
    <ol className="relative space-y-0" aria-label={t("Stato dell'ordine", "Order status")}>
      {STEPS.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const Icon = s.icon;
        const [label, hint] = text(i);
        return (
          <li key={s.status} className="relative flex gap-4 pb-6 last:pb-0">
            {i < STEPS.length - 1 && (
              <span
                className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 rounded-full transition-colors duration-700 ${
                  done ? "bg-terra" : "bg-cream-200"
                }`}
                aria-hidden
              />
            )}
            <span
              className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full transition-all duration-500 ${
                active
                  ? "bg-terra-700 text-white shadow-lg shadow-terra/30"
                  : done
                    ? "bg-terra-100 text-terra-700"
                    : "bg-cream-100 text-espresso-500"
              }`}
            >
              {active && status !== "consegnato" && (
                <span className="absolute inset-0 animate-ping rounded-full bg-terra/30" aria-hidden />
              )}
              <Icon className="relative h-[18px] w-[18px]" />
            </span>
            <div className="pt-1.5">
              <p className={`text-sm font-semibold ${i <= current ? "text-espresso" : "text-espresso-500"}`}>{label}</p>
              <p className="text-[13px] text-espresso-500">{hint}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
