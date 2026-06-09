"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { cgtParcels, earningsOverrides, notes, theses, watchlistItems } from "@/db/schema";
import { getQuote, invalidateQuotes } from "@/lib/marketdata";
import { saveThresholds } from "@/lib/settings";
import type { AlertThresholds } from "@/lib/alerts";

const EXCHANGE_CURRENCY: Record<string, string> = {
  ASX: "AUD",
  NYSE: "USD",
  NASDAQ: "USD",
};

function str(v: FormDataEntryValue | null): string | null {
  const s = (v ?? "").toString().trim();
  return s === "" ? null : s;
}
function numOrNull(v: FormDataEntryValue | null): number | null {
  const s = (v ?? "").toString().trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// ── Watchlist CRUD ───────────────────────────────────────────────────────
export async function addWatchlistItem(formData: FormData) {
  const ticker = (str(formData.get("ticker")) || "").toUpperCase();
  if (!ticker) throw new Error("Ticker is required.");
  const exchange = str(formData.get("exchange")) || "ASX";
  const currency = str(formData.get("currency")) || EXCHANGE_CURRENCY[exchange] || "AUD";
  const dateAdded = str(formData.get("dateAdded")) || new Date().toISOString().slice(0, 10);

  // Capture the live price at add time if available — never invent it.
  let priceAtAdd: number | null = numOrNull(formData.get("priceAtAdd"));
  if (priceAtAdd == null) {
    const q = await getQuote(ticker);
    priceAtAdd = q?.price ?? null;
  }

  db.insert(watchlistItems)
    .values({
      ticker,
      exchange,
      currency,
      companyName: str(formData.get("companyName")),
      rating: str(formData.get("rating")),
      priceTarget: numOrNull(formData.get("priceTarget")),
      ptCurrency: str(formData.get("ptCurrency")) || currency,
      dateAdded,
      priceAtAdd,
      status: "active",
      notes: str(formData.get("notes")),
    })
    .run();

  revalidatePath("/watchlist");
  revalidatePath("/");
}

export async function updateWatchlistItem(formData: FormData) {
  const id = numOrNull(formData.get("id"));
  if (id == null) throw new Error("Missing id.");
  const exchange = str(formData.get("exchange")) || "ASX";
  db.update(watchlistItems)
    .set({
      exchange,
      currency: str(formData.get("currency")) || EXCHANGE_CURRENCY[exchange] || "AUD",
      companyName: str(formData.get("companyName")),
      rating: str(formData.get("rating")),
      priceTarget: numOrNull(formData.get("priceTarget")),
      ptCurrency: str(formData.get("ptCurrency")),
      dateAdded: str(formData.get("dateAdded")) || new Date().toISOString().slice(0, 10),
      priceAtAdd: numOrNull(formData.get("priceAtAdd")),
      notes: str(formData.get("notes")),
    })
    .where(eq(watchlistItems.id, id))
    .run();
  revalidatePath("/watchlist");
  revalidatePath(`/names/${id}`);
  revalidatePath("/");
}

export async function setItemStatus(formData: FormData) {
  const id = numOrNull(formData.get("id"));
  const status = str(formData.get("status")) === "archived" ? "archived" : "active";
  if (id == null) throw new Error("Missing id.");
  db.update(watchlistItems).set({ status }).where(eq(watchlistItems.id, id)).run();
  revalidatePath("/watchlist");
  revalidatePath("/");
}

export async function deleteWatchlistItem(formData: FormData) {
  const id = numOrNull(formData.get("id"));
  if (id == null) throw new Error("Missing id.");
  db.delete(watchlistItems).where(eq(watchlistItems.id, id)).run();
  revalidatePath("/watchlist");
  revalidatePath("/");
}

// ── Thesis (append-only history) ───────────────────────────────────────────
export async function saveThesis(formData: FormData) {
  const watchlistItemId = numOrNull(formData.get("watchlistItemId"));
  if (watchlistItemId == null) throw new Error("Missing watchlistItemId.");
  db.insert(theses)
    .values({
      watchlistItemId,
      bullCase: str(formData.get("bullCase")),
      baseCase: str(formData.get("baseCase")),
      bearCase: str(formData.get("bearCase")),
      keyCatalysts: str(formData.get("keyCatalysts")),
      keyRisks: str(formData.get("keyRisks")),
      updatedAt: new Date().toISOString(),
    })
    .run();
  revalidatePath(`/names/${watchlistItemId}`);
}

// ── Notes (running log) ─────────────────────────────────────────────────────
export async function addNote(formData: FormData) {
  const watchlistItemId = numOrNull(formData.get("watchlistItemId"));
  const body = str(formData.get("body"));
  if (watchlistItemId == null || !body) throw new Error("Note body required.");
  db.insert(notes)
    .values({ watchlistItemId, body, date: new Date().toISOString() })
    .run();
  revalidatePath(`/names/${watchlistItemId}`);
}

export async function deleteNote(formData: FormData) {
  const id = numOrNull(formData.get("id"));
  const watchlistItemId = numOrNull(formData.get("watchlistItemId"));
  if (id == null) throw new Error("Missing id.");
  db.delete(notes).where(eq(notes.id, id)).run();
  if (watchlistItemId != null) revalidatePath(`/names/${watchlistItemId}`);
}

// ── Earnings overrides ──────────────────────────────────────────────────────
export async function saveEarningsOverride(formData: FormData) {
  const ticker = (str(formData.get("ticker")) || "").toUpperCase();
  const nextReportDate = str(formData.get("nextReportDate"));
  if (!ticker || !nextReportDate) throw new Error("Ticker and date required.");
  const existing = db.select().from(earningsOverrides).where(eq(earningsOverrides.ticker, ticker)).get();
  if (existing) {
    db.update(earningsOverrides)
      .set({ nextReportDate, periodLabel: str(formData.get("periodLabel")), source: "manual" })
      .where(eq(earningsOverrides.ticker, ticker))
      .run();
  } else {
    db.insert(earningsOverrides)
      .values({ ticker, nextReportDate, periodLabel: str(formData.get("periodLabel")), source: "manual" })
      .run();
  }
  revalidatePath("/earnings");
}

export async function deleteEarningsOverride(formData: FormData) {
  const id = numOrNull(formData.get("id"));
  if (id == null) throw new Error("Missing id.");
  db.delete(earningsOverrides).where(eq(earningsOverrides.id, id)).run();
  revalidatePath("/earnings");
}

// ── CGT parcels ─────────────────────────────────────────────────────────────
export async function addParcel(formData: FormData) {
  const ticker = (str(formData.get("ticker")) || "").toUpperCase();
  const units = numOrNull(formData.get("units"));
  const acquisitionDate = str(formData.get("acquisitionDate"));
  const costBaseAud = numOrNull(formData.get("costBaseAud"));
  if (!ticker || units == null || !acquisitionDate || costBaseAud == null) {
    throw new Error("Ticker, units, acquisition date and cost base are required.");
  }
  db.insert(cgtParcels)
    .values({ ticker, units, acquisitionDate, costBaseAud, notes: str(formData.get("notes")) })
    .run();
  revalidatePath("/parcels");
}

export async function updateParcel(formData: FormData) {
  const id = numOrNull(formData.get("id"));
  const units = numOrNull(formData.get("units"));
  const acquisitionDate = str(formData.get("acquisitionDate"));
  const costBaseAud = numOrNull(formData.get("costBaseAud"));
  if (id == null || units == null || !acquisitionDate || costBaseAud == null) {
    throw new Error("Missing required parcel fields.");
  }
  db.update(cgtParcels)
    .set({
      ticker: (str(formData.get("ticker")) || "").toUpperCase(),
      units,
      acquisitionDate,
      costBaseAud,
      notes: str(formData.get("notes")),
    })
    .where(eq(cgtParcels.id, id))
    .run();
  revalidatePath("/parcels");
}

export async function deleteParcel(formData: FormData) {
  const id = numOrNull(formData.get("id"));
  if (id == null) throw new Error("Missing id.");
  db.delete(cgtParcels).where(eq(cgtParcels.id, id)).run();
  revalidatePath("/parcels");
}

// ── Settings (alert thresholds) ─────────────────────────────────────────────
export async function saveSettings(formData: FormData) {
  const t: AlertThresholds = {
    ptProximityPct: numOrNull(formData.get("ptProximityPct")) ?? 5,
    highLowProximityPct: numOrNull(formData.get("highLowProximityPct")) ?? 2,
    earningsWithinDays: numOrNull(formData.get("earningsWithinDays")) ?? 7,
  };
  saveThresholds(t);
  revalidatePath("/settings");
  revalidatePath("/");
}

// ── Manual refresh: drop cached quotes/FX so next load hits FMP ─────────────
export async function refreshQuotes() {
  invalidateQuotes();
  revalidatePath("/");
  revalidatePath("/watchlist");
  revalidatePath("/parcels");
}
