import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { INITIAL_STATE, normalizeState, reducer, type Action } from "@/lib/shop";
import type { ShopState } from "@/lib/types";
import { config } from "./config";

/**
 * Server-side source of truth: one in-memory state, persisted to DATA_DIR/store.json (default .data/).
 * Node runs this code on a single thread, so each update() is atomic.
 * Fine for one shop on one server. For several server instances, swap this class for a database.
 * A copy is kept once a day in DATA_DIR/backups/ (last BACKUP_DAYS days).
 */

const DIR = path.resolve(process.cwd(), config.dataDir);
const FILE = path.join(DIR, "store.json");
const BACKUP_DIR = path.join(DIR, "backups");
const BACKUP_DAYS = 30;

async function dailyBackup(day: string) {
  await fs.promises.mkdir(BACKUP_DIR, { recursive: true });
  try {
    await fs.promises.copyFile(FILE, path.join(BACKUP_DIR, `store-${day}.json`), fs.constants.COPYFILE_EXCL);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
  }
  const old = (await fs.promises.readdir(BACKUP_DIR))
    .filter((f) => /^store-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .slice(0, -BACKUP_DAYS);
  await Promise.all(old.map((f) => fs.promises.unlink(path.join(BACKUP_DIR, f))));
}

interface Persisted {
  secret: string;
  state: ShopState;
}

type Listener = (state: ShopState) => void;

class Store {
  state: ShopState;
  /** Signs table keys and staff sessions: APP_SECRET if set, otherwise the one kept in the data file. */
  readonly secret: string;
  private readonly fileSecret: string;
  private listeners = new Set<Listener>();
  private writing: Promise<void> = Promise.resolve();
  private lastBackupDay = "";

  constructor() {
    const loaded = this.load();
    this.fileSecret = loaded?.secret ?? crypto.randomBytes(24).toString("base64url");
    this.secret = config.appSecret || this.fileSecret;
    this.state = loaded?.state ?? { ...INITIAL_STATE, epoch: crypto.randomBytes(6).toString("hex") };
    if (!this.state.epoch) this.state = { ...this.state, epoch: crypto.randomBytes(6).toString("hex") };
    this.state = reducer(this.state, { type: "prune", now: Date.now() });
    this.persist();
  }

  private load(): Persisted | null {
    let text: string;
    try {
      text = fs.readFileSync(FILE, "utf8");
    } catch {
      return null; // first start: no file yet
    }
    try {
      const raw = JSON.parse(text) as Partial<Persisted>;
      const state = normalizeState(raw.state);
      if (state && typeof raw.secret === "string") return { secret: raw.secret, state };
    } catch {
      /* unreadable: handled below */
    }
    // Never overwrite an unreadable data file: set it aside so it can be recovered (see backups/ too).
    const aside = `${FILE}.corrupt-${Date.now()}`;
    try {
      fs.renameSync(FILE, aside);
    } catch {
      /* best effort */
    }
    console.error(`[store] ${FILE} unreadable, moved to ${aside}. Starting from an empty state; restore from backups/ if needed.`);
    return null;
  }

  private persist() {
    const snapshot = JSON.stringify({ secret: this.fileSecret, state: this.state } satisfies Persisted);
    this.writing = this.writing
      .then(async () => {
        await fs.promises.mkdir(DIR, { recursive: true });
        const tmp = `${FILE}.tmp`;
        await fs.promises.writeFile(tmp, snapshot);
        await fs.promises.rename(tmp, FILE);
        const day = new Date().toISOString().slice(0, 10);
        if (day !== this.lastBackupDay) {
          await dailyBackup(day);
          this.lastBackupDay = day;
        }
      })
      .catch((err) => console.error("[store] persist failed", err));
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  /** Applies reducer actions atomically, bumps the revision, saves and notifies every connected client. */
  apply(actions: Action[]) {
    if (actions.length === 0) return this.state;
    const next = actions.reduce(reducer, this.state);
    this.state = reducer({ ...next, rev: this.state.rev + 1 }, { type: "prune", now: Date.now() });
    this.persist();
    for (const fn of this.listeners) {
      try {
        fn(this.state);
      } catch {
        /* a dead connection must not break the others */
      }
    }
    return this.state;
  }
}

const g = globalThis as unknown as { __giampStore?: Store };

export function getStore(): Store {
  g.__giampStore ??= new Store();
  return g.__giampStore;
}
