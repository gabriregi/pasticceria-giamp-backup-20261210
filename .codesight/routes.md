# Routes

## CRUD Resources

- **`/api/staff/login`** GET | POST | DELETE/:id → Login

## Other Routes

- `POST` `/api/command` → out: { ok, reason, error } [auth]
- `GET` `/api/config` → out: { demo, tables, requireKey }
- `GET` `/api/events` [cache]
- `GET` `/api/health` → out: { ok, rev, uptimeSec }
- `GET` `/api/staff/report` → out: { error } [auth]
- `GET` `/api/staff/tables` → out: { error } [auth]
- `GET` `/api/state`
