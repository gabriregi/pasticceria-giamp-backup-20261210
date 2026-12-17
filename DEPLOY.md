# Messa online – Ordini al tavolo Giamp

Guida passo passo per far girare l'app su un server vero, con HTTPS, backup e controllo.
Tempo stimato: 1–2 ore la prima volta.

## Cosa serve
| Cosa | Esempio | Costo indicativo |
|---|---|---|
| Server Linux (VPS) con disco | Hetzner CX22, Ubuntu 24.04 | ~5 €/mese |
| Dominio o sottodominio | `ordina.giamppasticceria.it` | ~10–15 €/anno (gratis se hanno già un dominio) |
| Monitoraggio (facoltativo) | UptimeRobot, piano gratuito | 0 € |

> **Non usare Vercel/Netlify**: l'app tiene i dati in un file e usa connessioni sempre aperte (aggiornamenti live). Serve un server "vero" sempre acceso.

## 1. Server
1. Crea il VPS (Ubuntu 24.04) e annota l'indirizzo IP.
2. Dal pannello del dominio crea un record **A**: `ordina` → IP del server. Aspetta che si propaghi (da pochi minuti a un'ora).
3. Entra nel server (`ssh root@IP`) e installa Docker:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
4. Firewall: lascia aperte solo le porte 22 (SSH), 80 e 443.
   ```bash
   ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
   ```

## 2. Codice
Il modo più comodo è un repository **privato** su GitHub:
```bash
git clone https://github.com/<tuo-utente>/pasticceria-giamp.git /opt/giamp
cd /opt/giamp
```
In alternativa copia la cartella del progetto (senza `node_modules`, `.next`, `.data`) con `scp -r` o WinSCP in `/opt/giamp`.

## 3. Configurazione
```bash
cp .env.example .env
openssl rand -base64 32      # copia il risultato in APP_SECRET
nano .env                    # compila DOMAIN, STAFF_PIN, APP_SECRET, TABLE_COUNT
```
- **STAFF_PIN**: almeno 6 cifre, non 1234. Comunicalo solo al personale.
- **APP_SECRET**: impostalo **prima** di stampare i QR e **non cambiarlo mai più** (i QR stampati smetterebbero di funzionare).
- **TABLE_COUNT**: il numero reale di tavoli.

## 4. Avvio
```bash
docker compose up -d --build
docker compose ps            # app e caddy devono essere "running"/"healthy"
curl https://ordina.esempio.it/api/health
```
Caddy ottiene da solo il certificato HTTPS (serve che il record A sia già attivo).

## 5. Primo accesso
1. Apri `https://<dominio>/staff` e inserisci il PIN.
2. Controlla il menu (Banco → Menu): prezzi, prodotti, allergeni.
3. Apri `https://<dominio>/staff/qr` e stampa i QR (solo dopo aver fissato APP_SECRET e TABLE_COUNT).
4. Prova con un telefono: inquadra un QR, ordina, verifica che al banco suoni l'avviso.

## 6. Backup
L'app salva da sola una copia al giorno in `backups/` (ultimi 30 giorni), dentro il volume `giamp-data`.
Per avere una copia **fuori dal server** (consigliato), una volta a settimana dal tuo PC:
```bash
scp -r root@IP:/var/lib/docker/volumes/giamp_giamp-data/_data ./backup-giamp-$(date +%F)
```
(Il nome del volume dipende dalla cartella: verificalo con `docker volume ls`.)

**Ripristino**: ferma l'app (`docker compose stop app`), copia il backup scelto sopra `store.json` nel volume, riavvia (`docker compose start app`).

## 7. Monitoraggio
Su UptimeRobot (gratis) crea un monitor HTTP(s) su `https://<dominio>/api/health` ogni 5 minuti con avviso via email/Telegram.

## 8. Aggiornamenti
```bash
cd /opt/giamp && git pull && docker compose up -d --build
```
I dati restano nel volume: un aggiornamento non cancella ordini né modifiche al menu.

## Tablet del banco
- Android o iPad, sempre in carica, sul Wi-Fi del locale.
- Chrome → `https://<dominio>/staff` → menu ⋮ → **Aggiungi a schermata Home** (si apre a schermo intero).
- Impostazioni → Display → spegnimento schermo **Mai** (o il massimo possibile).
- Volume alto e **tocca una volta la pagina** dopo l'apertura: i browser abilitano il suono solo dopo un tocco.
- Il login dura 12 ore: a inizio turno può essere richiesto il PIN.
