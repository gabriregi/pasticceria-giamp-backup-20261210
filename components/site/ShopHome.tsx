import { CakeSlice, CalendarDays, ChefHat, Croissant, Gem, Gift, Instagram, MessageCircle, Sparkles, Trophy, Wine } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ALL_YEAR, CROISSANTS, GIFTS, PANETTONI, SHOP } from "@/data/shop";
import { ChalkArrow, ChalkUnderline, Eyebrow } from "./Chalk";

const NAV = [
  { href: "#vetrina", label: "Vetrina" },
  { href: "#panettoni", label: "Panettoni" },
  { href: "#regali", label: "Regali" },
  { href: "#tutto-lanno", label: "Torte & Matrimoni" },
  { href: "#chi-siamo", label: "Chi siamo" },
];

const GIFT_ICONS: LucideIcon[] = [CalendarDays, Gift, Sparkles];
const YEAR_ICONS: LucideIcon[] = [Croissant, CakeSlice, Gem, ChefHat, Wine];

function External({ href, children, className }: { href: string; children: React.ReactNode; className: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

const btnPrimary =
  "inline-flex h-12 items-center gap-2 rounded-full bg-chalk px-6 font-display text-sm font-semibold uppercase tracking-[0.14em] text-night transition hover:bg-white active:scale-[0.98]";
const btnGhost =
  "inline-flex h-12 items-center gap-2 rounded-full px-6 font-display text-sm font-semibold uppercase tracking-[0.14em] text-chalk ring-1 ring-chalk/30 transition hover:bg-white/5";

export function ShopHome() {
  return (
    <div className="min-h-dvh bg-night text-chalk selection:bg-gold/30">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-night/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-3 sm:px-8">
          <a href="#top" className="flex items-center gap-3">
            <Image src="/logo-giamp.png" alt="" width={44} height={44} priority className="rounded-full ring-1 ring-white/10" />
            <span className="font-display text-lg font-light uppercase tracking-[0.3em]">
              Giamp<span className="sr-only"> Pasticceria</span>
            </span>
          </a>
          <nav aria-label="Sezioni" className="hidden items-center gap-7 lg:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="font-display text-xs uppercase tracking-[0.22em] text-chalk-dim transition hover:text-chalk">
                {n.label}
              </a>
            ))}
          </nav>
          <External href={SHOP.whatsappUrl} className={`${btnPrimary} h-10 px-5 text-xs`}>
            Prenota
          </External>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="chalkboard relative overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <Eyebrow>
                Pasticceria · {SHOP.city} · {SHOP.region}
              </Eyebrow>
              <h1 className="mt-6 font-display text-5xl font-light uppercase leading-[1.02] tracking-[0.06em] sm:text-7xl">
                Colazioni
                <br />
                che valgono
                <span className="mt-2 block font-chalk text-6xl normal-case tracking-normal text-gold sm:text-8xl">la sveglia.</span>
              </h1>
              <p className="mt-8 max-w-lg text-lg leading-relaxed text-chalk-dim">
                La sobrietà, a dicembre, non è chiaramente una nostra priorità. Neanche a colazione.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <External href={SHOP.whatsappUrl} className={btnPrimary}>
                  <MessageCircle className="h-4 w-4" /> Prenota dallo shop
                </External>
                <a href="#vetrina" className={btnGhost}>
                  Cosa c&apos;è in vetrina
                </a>
              </div>
            </div>

            {/* Logo with chalk annotations */}
            <div className="relative mx-auto w-full max-w-md">
              <Image
                src="/logo-giamp.png"
                alt="Logo Giamp Pasticceria"
                width={420}
                height={420}
                priority
                className="mx-auto w-[78%] rounded-full shadow-2xl shadow-black/50 ring-[10px] ring-white/[0.04]"
              />
              <div className="absolute -top-4 left-0 hidden -rotate-6 sm:block">
                <p className="font-chalk text-3xl leading-none">due Torte</p>
                <p className="font-chalk text-2xl leading-none text-gold">Gambero Rosso</p>
                <ChalkArrow direction="down-right" className="ml-16 text-chalk/70" />
              </div>
              <div className="absolute -bottom-6 right-0 hidden rotate-3 text-right sm:block">
                <ChalkArrow direction="left" className="ml-auto mr-10 rotate-180 text-chalk/70" />
                <p className="font-chalk text-2xl leading-none text-chalk-dim">croissant Christmas Edition</p>
                <p className="font-chalk text-3xl leading-none">dall&apos;8 dicembre</p>
              </div>
            </div>
          </div>
        </section>

        {/* Proof strip */}
        <section aria-label="In breve" className="border-y border-white/5 bg-night-800">
          <ul className="mx-auto grid max-w-7xl gap-px px-5 sm:grid-cols-3 sm:px-8">
            {[
              { icon: Trophy, k: "Due Torte", v: "Gambero Rosso" },
              { icon: ChefHat, k: "Età media del team", v: "28 anni" },
              { icon: MessageCircle, k: "Tutto su prenotazione", v: "dallo shop WhatsApp" },
            ].map(({ icon: Icon, k, v }) => (
              <li key={k} className="flex items-center gap-4 py-6">
                <Icon className="h-6 w-6 shrink-0 text-gold" strokeWidth={1.4} aria-hidden />
                <p>
                  <span className="block font-display text-xs uppercase tracking-[0.22em] text-chalk-dim">{k}</span>
                  <span className="font-chalk text-2xl leading-tight">{v}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* In vetrina ora */}
        <section id="vetrina" className="scroll-mt-20 mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>In vetrina ora</Eyebrow>
              <h2 className="mt-4 font-display text-4xl font-light uppercase tracking-[0.08em] sm:text-5xl">
                Christmas <span className="font-chalk normal-case tracking-normal text-gold">Edition 2026</span>
              </h2>
            </div>
            <p className="max-w-sm text-chalk-dim">
              Tre croissant, disponibili dall&apos;8 dicembre. Per i buoni propositi c&apos;è gennaio. E anche lì, non garantiamo nulla.
            </p>
          </div>

          <ul className="mt-12 grid gap-6 md:grid-cols-3">
            {CROISSANTS.map((c, i) => (
              <li key={c.name}>
                <figure className="chalkboard group relative aspect-[4/5] overflow-hidden rounded-[1.75rem] ring-1 ring-white/5">
                  {c.image ? (
                    <>
                      <Image src={c.image} alt={c.name} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                      <div className="absolute inset-0 bg-gradient-to-b from-night/80 via-night/10 to-transparent" />
                    </>
                  ) : (
                    <Croissant
                      aria-hidden
                      strokeWidth={0.7}
                      className={`absolute bottom-8 h-48 w-48 text-chalk/60 transition duration-700 group-hover:scale-105 ${i % 2 ? "left-6 -scale-x-100" : "right-6"}`}
                    />
                  )}
                  <figcaption className="absolute inset-x-6 top-6">
                    <p className="font-chalk text-4xl leading-none">
                      {c.name} <span aria-hidden className="text-2xl">{c.emoji}</span>
                    </p>
                    <ChalkUnderline className="mt-1 w-2/3 text-gold/80" />
                    <p className="mt-3 max-w-[15rem] font-chalk text-2xl leading-tight text-chalk-dim">{c.note}</p>
                    <ChalkArrow direction={i % 2 ? "down-left" : "down-right"} className={`mt-1 text-chalk/60 ${i % 2 ? "ml-24" : "ml-10"}`} />
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>

        {/* Panettoni: chalkboard menu */}
        <section id="panettoni" className="scroll-mt-20 chalkboard">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <Eyebrow>Collezione 2026</Eyebrow>
              <h2 className="mt-4 font-display text-4xl font-light uppercase tracking-[0.08em] sm:text-5xl">Panettoni</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-chalk-dim">
                Classici, rivisitati, golosi. E qualcuno un po&apos; fuori dagli schemi.
              </p>
              <p className="mt-8 font-chalk text-3xl text-gold">Quale assaggeresti?</p>
              <External href={SHOP.whatsappUrl} className={`${btnPrimary} mt-6`}>
                Prenota il tuo panettone
              </External>
            </div>
            <ul className="divide-y divide-dashed divide-chalk/15">
              {PANETTONI.map((p) => (
                <li key={p.name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5">
                  <div>
                    <p className="font-chalk text-4xl leading-none">{p.name}</p>
                    <p className="mt-1 text-chalk-dim">{p.note}</p>
                  </div>
                  <p className="font-display text-xs uppercase tracking-[0.22em] text-gold">500 g · 750 g</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Regali */}
        <section id="regali" className="scroll-mt-20 mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <Eyebrow>Regali di Natale</Eyebrow>
          <h2 className="mt-4 max-w-3xl font-display text-4xl font-light uppercase leading-tight tracking-[0.08em] sm:text-5xl">
            Per i parenti che <span className="font-chalk normal-case tracking-normal text-gold">non vedi da un anno</span>
          </h2>
          <ul className="mt-12 grid gap-6 md:grid-cols-3">
            {GIFTS.map((g, i) => {
              const Icon = GIFT_ICONS[i % GIFT_ICONS.length];
              return (
                <li key={g.title} className="flex flex-col rounded-[1.75rem] bg-night-800 p-7 ring-1 ring-white/5">
                  <Icon className="h-9 w-9 text-gold" strokeWidth={1.2} aria-hidden />
                  <h3 className="mt-6 font-display text-lg font-semibold uppercase tracking-[0.14em]">{g.title}</h3>
                  <p className="mt-2 font-chalk text-3xl leading-tight">{g.line}</p>
                  <p className="mt-4 text-sm leading-relaxed text-chalk-dim">{g.detail}</p>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Tutto l'anno */}
        <section id="tutto-lanno" className="scroll-mt-20 border-t border-white/5 bg-night-800">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
            <Eyebrow>Tutto l&apos;anno</Eyebrow>
            <h2 className="mt-4 font-display text-4xl font-light uppercase tracking-[0.08em] sm:text-5xl">
              Non solo <span className="font-chalk normal-case tracking-normal text-gold">a dicembre</span>
            </h2>
            <ul className="mt-12 grid gap-px overflow-hidden rounded-[1.75rem] bg-white/5 ring-1 ring-white/5 sm:grid-cols-2 lg:grid-cols-5">
              {ALL_YEAR.map((s, i) => {
                const Icon = YEAR_ICONS[i % YEAR_ICONS.length];
                return (
                  <li key={s.title} className="bg-night-800 p-7 transition hover:bg-night-700">
                    <Icon className="h-8 w-8 text-chalk/80" strokeWidth={1.1} aria-hidden />
                    <h3 className="mt-5 font-chalk text-3xl leading-none">{s.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-chalk-dim">{s.line}</p>
                  </li>
                );
              })}
            </ul>
            <p className="mt-8 text-chalk-dim">
              Torte su misura, matrimoni e corsi: scrivici su{" "}
              <External href={SHOP.whatsappUrl} className="text-chalk underline decoration-gold underline-offset-4 hover:text-gold">
                WhatsApp
              </External>
              .
            </p>
          </div>
        </section>

        {/* Chi siamo */}
        <section id="chi-siamo" className="scroll-mt-20 chalkboard">
          <div className="mx-auto max-w-4xl px-5 py-24 text-center sm:px-8 sm:py-32">
            <Eyebrow>Chi siamo</Eyebrow>
            <blockquote className="mt-8">
              <p className="font-chalk text-4xl leading-tight sm:text-5xl">
                «Da GIAMP l&apos;età media è di 28 anni. E ogni giorno vediamo passione, impegno e voglia di crescere.»
              </p>
              <p className="mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-chalk-dim">
                Perché il lavoro deve essere anche un posto in cui stare bene. Un laboratorio a {SHOP.city} dove le persone si sentono
                rispettate, valorizzate e parte di qualcosa.
              </p>
            </blockquote>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="flex flex-col items-start justify-between gap-8 rounded-[2rem] bg-giamp p-10 sm:p-14 lg:flex-row lg:items-center">
            <div>
              <p className="font-chalk text-4xl leading-tight text-white sm:text-5xl">Per i buoni propositi c&apos;è gennaio.</p>
              <p className="mt-2 text-giamp-100">Per tutto il resto, prenota dallo shop o passa da noi a {SHOP.city}.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <External href={SHOP.whatsappUrl} className={btnPrimary}>
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </External>
              <External href={SHOP.instagramUrl} className={`${btnGhost} ring-white/50`}>
                <Instagram className="h-4 w-4" /> @{SHOP.instagramHandle}
              </External>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-chalk-dim sm:px-8">
          <p className="font-display uppercase tracking-[0.22em]">
            {SHOP.name} · {SHOP.city}
          </p>
          <nav aria-label="Link" className="flex gap-6">
            <External href={SHOP.instagramUrl} className="hover:text-chalk">
              Instagram
            </External>
            <External href={SHOP.whatsappUrl} className="hover:text-chalk">
              WhatsApp
            </External>
            <Link href="/staff" className="hover:text-chalk">
              Area staff
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
