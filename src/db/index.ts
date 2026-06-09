import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

// Resolve the SQLite file path. Defaults to ./data/watchlist.db, which is
// gitignored. The data/ directory is created on first run.
const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "watchlist.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

// Reuse a single connection across hot reloads in dev.
const globalForDb = globalThis as unknown as { __sqlite?: Database.Database };
const sqlite = globalForDb.__sqlite ?? new Database(dbPath);
if (!globalForDb.__sqlite) {
  globalForDb.__sqlite = sqlite;
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  initSchema(sqlite);
  seedIfEmpty(sqlite);
}

export const db = drizzle(sqlite, { schema });
export { schema };

// CREATE TABLE IF NOT EXISTS keeps the local app a single `npm run dev` away
// from running — no separate migration step. Statements mirror schema.ts.
function initSchema(d: Database.Database) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS watchlist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL UNIQUE,
      exchange TEXT NOT NULL,
      currency TEXT NOT NULL,
      company_name TEXT,
      rating TEXT,
      price_target REAL,
      pt_currency TEXT,
      date_added TEXT NOT NULL,
      price_at_add REAL,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS theses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      watchlist_item_id INTEGER NOT NULL REFERENCES watchlist_items(id) ON DELETE CASCADE,
      bull_case TEXT,
      base_case TEXT,
      bear_case TEXT,
      key_catalysts TEXT,
      key_risks TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      watchlist_item_id INTEGER NOT NULL REFERENCES watchlist_items(id) ON DELETE CASCADE,
      date TEXT NOT NULL DEFAULT (datetime('now')),
      body TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS earnings_overrides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL UNIQUE,
      next_report_date TEXT NOT NULL,
      period_label TEXT,
      source TEXT NOT NULL DEFAULT 'manual'
    );

    CREATE TABLE IF NOT EXISTS cgt_parcels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL,
      units REAL NOT NULL,
      acquisition_date TEXT NOT NULL,
      cost_base_aud REAL NOT NULL,
      notes TEXT
    );
  `);
}

// Seed the watchlist with the analyst's ASX coverage names. We do NOT invent
// prices: price_at_add is left null (since-added performance is derived from
// FMP historical close on date_added instead). Ratings/PTs blank unless given.
function seedIfEmpty(d: Database.Database) {
  const row = d.prepare("SELECT COUNT(*) AS n FROM watchlist_items").get() as { n: number };
  if (row.n > 0) return;

  const dateAdded = "2026-01-02"; // start-of-year basis for since-added metrics
  const seed = d.prepare(`
    INSERT INTO watchlist_items
      (ticker, exchange, currency, company_name, rating, price_target, pt_currency, date_added, price_at_add, status, notes)
    VALUES (@ticker, @exchange, @currency, @companyName, @rating, @priceTarget, @ptCurrency, @dateAdded, @priceAtAdd, 'active', @notes)
  `);

  const names: Array<{
    ticker: string;
    companyName: string;
    rating: string | null;
    priceTarget: number | null;
    ptCurrency: string | null;
    notes: string | null;
  }> = [
    {
      ticker: "JHX.AX",
      companyName: "James Hardie Industries plc",
      rating: "BUY",
      priceTarget: 6.5,
      ptCurrency: "AUD",
      notes: "PT A$6.50 on post-consolidation basis — CONFIRM basis before relying on it.",
    },
    { ticker: "RWC.AX", companyName: "Reliance Worldwide Corporation Ltd", rating: null, priceTarget: null, ptCurrency: null, notes: null },
    { ticker: "REH.AX", companyName: "Reece Ltd", rating: null, priceTarget: null, ptCurrency: null, notes: null },
    { ticker: "BSL.AX", companyName: "BlueScope Steel Ltd", rating: null, priceTarget: null, ptCurrency: null, notes: null },
    { ticker: "WOR.AX", companyName: "Worley Ltd", rating: null, priceTarget: null, ptCurrency: null, notes: null },
    { ticker: "DNL.AX", companyName: "Dyno Nobel Ltd", rating: null, priceTarget: null, ptCurrency: null, notes: null },
    { ticker: "PDN.AX", companyName: "Paladin Energy Ltd", rating: null, priceTarget: null, ptCurrency: null, notes: null },
  ];

  const insertMany = d.transaction(() => {
    for (const n of names) {
      seed.run({
        ticker: n.ticker,
        exchange: "ASX",
        currency: "AUD",
        companyName: n.companyName,
        rating: n.rating,
        priceTarget: n.priceTarget,
        ptCurrency: n.ptCurrency,
        dateAdded,
        priceAtAdd: null,
        notes: n.notes,
      });
    }
  });
  insertMany();
}
