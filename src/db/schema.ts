import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// ── watchlist_items ──────────────────────────────────────────────────────
// One row per name under coverage. Native-currency values are stored as-is;
// AUD conversion happens at display time using live FX.
export const watchlistItems = sqliteTable("watchlist_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ticker: text("ticker").notNull().unique(),
  exchange: text("exchange").notNull(), // ASX | NYSE | NASDAQ
  currency: text("currency").notNull(), // native trading currency, e.g. AUD | USD
  companyName: text("company_name"),
  rating: text("rating"), // BUY | HOLD | SELL | null
  priceTarget: real("price_target"), // native PT currency
  ptCurrency: text("pt_currency"), // currency of the price target
  dateAdded: text("date_added").notNull(), // ISO date (YYYY-MM-DD)
  priceAtAdd: real("price_at_add"), // native-currency price captured at add time
  status: text("status").notNull().default("active"), // active | archived
  notes: text("notes"), // short free-text note shown inline on the watchlist row
});

// ── theses ───────────────────────────────────────────────────────────────
// Full history retained: every save inserts a NEW row, never overwrites.
// The latest row (max updated_at / id) is the current thesis.
export const theses = sqliteTable("theses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  watchlistItemId: integer("watchlist_item_id")
    .notNull()
    .references(() => watchlistItems.id, { onDelete: "cascade" }),
  bullCase: text("bull_case"),
  baseCase: text("base_case"),
  bearCase: text("bear_case"),
  keyCatalysts: text("key_catalysts"),
  keyRisks: text("key_risks"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`), // ISO timestamp
});

// ── notes ────────────────────────────────────────────────────────────────
// Running research log per name. Append-only by convention.
export const notes = sqliteTable("notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  watchlistItemId: integer("watchlist_item_id")
    .notNull()
    .references(() => watchlistItems.id, { onDelete: "cascade" }),
  date: text("date")
    .notNull()
    .default(sql`(datetime('now'))`), // ISO timestamp of the log entry
  body: text("body").notNull(),
});

// ── earnings_overrides ─────────────────────────────────────────────────────
// Manual override for next report date, because FMP earnings-calendar
// coverage of ASX names is patchy. Override wins over FMP on conflict.
export const earningsOverrides = sqliteTable("earnings_overrides", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ticker: text("ticker").notNull().unique(),
  nextReportDate: text("next_report_date").notNull(), // ISO date
  periodLabel: text("period_label"), // e.g. "FY25 Full Year", "H1 FY26"
  source: text("source").notNull().default("manual"),
});

// ── cgt_parcels ────────────────────────────────────────────────────────────
// Australian CGT parcel tracking. cost_base_aud is inclusive of brokerage.
export const cgtParcels = sqliteTable("cgt_parcels", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ticker: text("ticker").notNull(),
  units: real("units").notNull(),
  acquisitionDate: text("acquisition_date").notNull(), // ISO date
  costBaseAud: real("cost_base_aud").notNull(), // total AUD cost incl. brokerage
  notes: text("notes"),
});

export type WatchlistItem = typeof watchlistItems.$inferSelect;
export type NewWatchlistItem = typeof watchlistItems.$inferInsert;
export type Thesis = typeof theses.$inferSelect;
export type Note = typeof notes.$inferSelect;
export type EarningsOverride = typeof earningsOverrides.$inferSelect;
export type CgtParcel = typeof cgtParcels.$inferSelect;
