# Pasticceria Giamp – ordini al tavolo

Next.js 15 · il cliente ordina da `/table/N` (QR), il banco lavora su `/staff`, si paga sempre in cassa.

## Avvio

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # vitest (reducer, comandi, report, privacy, migrazione)
npm run typecheck
```

## Variabili d'ambiente

| Variabile | Default | Note |
|---|---|---|
| `STAFF_PIN` | `1234` in sviluppo | **Obbligatoria in produzione.** PIN del banco (cookie firmato 12h, 5 tentativi/min per IP). |
| `REQUIRE_TABLE_KEY` | `true` in produzione, `false` in sviluppo | Se attiva, serve il codice segreto del tavolo (`?k=…`) per ordinare. |
| `TABLE_COUNT` | `15` | Numero di tavoli. |
| `APP_SECRET` | casuale, salvato in `.data` | Segreto dei QR e delle sessioni (min. 16 caratteri). **Impostalo prima di stampare i QR e non cambiarlo più.** |
| `DATA_DIR` | `.data` | Cartella di dati e backup giornalieri (`backups/`, ultimi 30 giorni). |
| `NEXT_PUBLIC_SHOW_DEMO` | `false` in produzione | `true` mostra `/demo` e il selettore di viste anche in produzione (da impostare prima della build). |

Messa online (Docker + HTTPS, backup, tablet del banco): vedi **[DEPLOY.md](DEPLOY.md)**. Controllo di stato: `GET /api/health`.
Menu da far compilare alla pasticceria: `docs/menu-da-compilare.csv`.

I QR con i codici corretti si stampano da `/staff/qr` (dopo il PIN).

## Come funziona

- **Il server è la fonte di verità**: stato in memoria salvato in `.data/store.json`, aggiornamenti in tempo reale via SSE (`/api/events`).
- Un unico reducer (`lib/shop.ts`) usato da server e browser; i comandi (`lib/commands.ts`) sono validati e i prezzi **ricalcolati dal server**.
- Anti-spam: 15 s tra un ordine e l'altro per tavolo, max 3 ordini in attesa.
- Il banco funziona anche offline: le azioni vanno in coda (outbox) e vengono riprodotte alla riconnessione.
- PWA: manifest, icona, service worker (solo in produzione, mai sulle `/api`).
- Stato versionato (`version: 2`) con migrazione dal formato precedente.

## Limiti noti

- Lo store è su file: **una sola istanza** del server. Per più istanze serve un database.
- Allergeni: nessun dato è inventato. Finché non li inserisci dal banco (Menu → modifica), i prodotti risultano "da verificare con il personale".
- Foto: campo `image` opzionale per prodotto (URL); senza foto resta l'emoji.
- Stampa scontrino: dialogo di stampa del browser (formato 58 mm), nessun driver per stampanti termiche.
- Il carrello resta sul dispositivo del cliente.
