import { and, desc, eq } from "drizzle-orm";
import { db } from "./index";
import { cgtParcels, earningsOverrides, notes, theses, watchlistItems } from "./schema";

// ── Watchlist ──────────────────────────────────────────────────────────────
export function listWatchlist(status?: "active" | "archived") {
  if (status) {
    return db.select().from(watchlistItems).where(eq(watchlistItems.status, status)).all();
  }
  return db.select().from(watchlistItems).all();
}

export function getWatchlistItem(id: number) {
  return db.select().from(watchlistItems).where(eq(watchlistItems.id, id)).get();
}

export function getWatchlistItemByTicker(ticker: string) {
  return db.select().from(watchlistItems).where(eq(watchlistItems.ticker, ticker)).get();
}

// ── Theses (history retained: latest row per item is current) ───────────────
export function getLatestThesis(watchlistItemId: number) {
  return db
    .select()
    .from(theses)
    .where(eq(theses.watchlistItemId, watchlistItemId))
    .orderBy(desc(theses.id))
    .limit(1)
    .get();
}

export function getThesisHistory(watchlistItemId: number) {
  return db
    .select()
    .from(theses)
    .where(eq(theses.watchlistItemId, watchlistItemId))
    .orderBy(desc(theses.id))
    .all();
}

// ── Notes ────────────────────────────────────────────────────────────────
export function listNotes(watchlistItemId: number) {
  return db
    .select()
    .from(notes)
    .where(eq(notes.watchlistItemId, watchlistItemId))
    .orderBy(desc(notes.id))
    .all();
}

// ── Earnings overrides ──────────────────────────────────────────────────────
export function listEarningsOverrides() {
  return db.select().from(earningsOverrides).all();
}

export function getEarningsOverride(ticker: string) {
  return db.select().from(earningsOverrides).where(eq(earningsOverrides.ticker, ticker)).get();
}

// ── CGT parcels ─────────────────────────────────────────────────────────────
export function listParcels() {
  return db.select().from(cgtParcels).all();
}

export function getParcel(id: number) {
  return db.select().from(cgtParcels).where(eq(cgtParcels.id, id)).get();
}

export { and, eq };
