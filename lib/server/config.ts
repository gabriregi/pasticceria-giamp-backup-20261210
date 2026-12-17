import "server-only";

/**
 * Runtime configuration (environment variables, read lazily).
 *
 *  STAFF_PIN           PIN for the counter. Required in production (login is disabled without it).
 *                      In development it defaults to 1234.
 *  REQUIRE_TABLE_KEY   "true" | "false". Default: true in production, false in development/demo.
 *                      When true, ordering needs the secret code that is embedded in each table's QR.
 *  TABLE_COUNT         Number of tables (default 15).
 *  APP_SECRET          Secret behind the table QR codes and staff sessions (min. 16 chars). Set it BEFORE printing
 *                      the QR codes: then they keep working even if the data file is lost. If unset, a random
 *                      secret is generated and kept in the data file.
 *  DATA_DIR            Where orders, menu and daily backups are saved. Default: ./.data
 *  NEXT_PUBLIC_SHOW_DEMO  "true" shows the demo page and view switcher in production (default: hidden).
 */

const isProd = () => process.env.NODE_ENV === "production";

export const config = {
  get isProd() {
    return isProd();
  },
  get demo() {
    return !isProd();
  },
  get staffPin() {
    return process.env.STAFF_PIN ?? (isProd() ? "" : "1234");
  },
  get requireTableKey() {
    const v = process.env.REQUIRE_TABLE_KEY;
    return v ? v === "true" : isProd();
  },
  /** Shop time zone for reports (the server itself may run in UTC). */
  get shopTz() {
    return process.env.SHOP_TZ || "Europe/Rome";
  },
  get dataDir() {
    return process.env.DATA_DIR || ".data";
  },
  get appSecret() {
    const s = process.env.APP_SECRET ?? "";
    return s.length >= 16 ? s : "";
  },
  /** Demo page + view switcher: always in development, opt-in in production. */
  get showDemo() {
    return !isProd() || process.env.NEXT_PUBLIC_SHOW_DEMO === "true";
  },
  get tables() {
    const n = Number(process.env.TABLE_COUNT);
    return Number.isInteger(n) && n >= 1 && n <= 99 ? n : 15;
  },
};
