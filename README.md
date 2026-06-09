# Research Watchlist

A single-user, local-first equity research watchlist for an Australian analyst
covering ASX building products / industrials / resources with US peer
visibility. Base currency **AUD**. Market data from **Yahoo Finance** (via the
`yahoo-finance2` library — **no API key required**). No login — it runs locally
on your machine.

## Stack

- **Next.js** (App Router, TypeScript)
- **SQLite** via **Drizzle ORM** (`better-sqlite3`) — self-initialising, no
  separate migration step
- **Recharts** for the price-vs-benchmark chart
- All market data access is behind a single server-side module
  (`src/lib/marketdata.ts`) with response caching. **The data provider is
  never called from the client**, and the source can be swapped by replacing
  that one module.

## Setup

```bash
npm install
npm run dev                 # http://localhost:3000
```

That's it — **no API key and no `.env` needed**. On first run the app creates
`./data/watchlist.db`, the tables, and seeds the watchlist. `npm run test` runs
the unit tests for the financial / CGT / alert logic.

### Environment variables (all optional)

A `.env` file is **optional**. Copy `.env.example` to `.env` only if you want to
override a default.

| Variable        | Required | Default                  | Purpose                       |
| --------------- | -------- | ------------------------ | ----------------------------- |
| `DATABASE_PATH` | no       | `./data/watchlist.db`    | SQLite file location          |
| `SETTINGS_PATH` | no       | `./data/settings.json`   | Alert-threshold settings file |

**The SQLite database (and any `.env`) are gitignored — never commit data.**

## Features by page

- **Dashboard** (`/`) — KPI cards (active names, average upside to PT across
  rated names, best/worst vs benchmark, AUDUSD spot), an **alerts panel**, and
  the full watchlist table. Manual **Refresh quotes** button + last-updated
  timestamp.
- **Watchlist** (`/watchlist`) — add / archive / restore / delete names; live
  pricing columns (see below).
- **Name detail** (`/names/[id]`) — price snapshot, **rebased price-vs-benchmark
  chart** since `date_added`, editable details, **thesis tabs**
  (bull/base/bear/catalysts/risks, full revision history retained), and a
  timestamped **research notes log**.
- **CGT parcels** (`/parcels`) — parcel CRUD; live market value (AUD), unrealised
  gain/loss (AUD), holding period, 12-month CGT discount eligibility, sortable by
  unrealised gain or eligibility date; **PROPOSED reform watch** banner counting
  down to 1 July 2027.
- **Earnings** (`/earnings`) — merged Yahoo earnings dates + manual overrides
  (override wins on conflict).
- **Settings** (`/settings`) — alert thresholds.

### Watchlist table columns

Last price (native), day change %, AUD-equivalent price, upside/downside to PT,
% move since `date_added` (native **and** AUD), benchmark % move over the same
window, and active-vs-benchmark spread since added.

### Alerts (computed at load — no external notifications in v1)

1. price within X% of PT (configurable, default 5%)
2. PT reached / exceeded
3. earnings within N days (configurable, default 7)
4. price within X% of the 52-week high or low (configurable, default 2%)

> Sanity check: set the PT threshold to 100% on the Settings page and every
> rated name appears under the within-x%-of-PT rule; reset to 5% for normal use.

## Ticker & currency conventions

- **ASX** tickers use the **`.AX`** suffix (e.g. `JHX.AX`, `RWC.AX`, `REH.AX`,
  `BSL.AX`, `WOR.AX`, `DNL.AX`, `PDN.AX`) — the same convention Yahoo uses.
- **US** tickers are plain (e.g. `MAS`, `TREX`, `FBIN`, `AZEK`).
- **FX**: `AUDUSD=X` (USD per 1 AUD) from Yahoo. Native-currency values are
  stored; AUD conversion happens at display time using live FX. Since-added AUD
  returns use the historical FX rate on `date_added`.
- **Benchmark**: S&P/ASX 200 via the Yahoo index symbol **`^AXJO`** (used
  directly — no proxy fallback). The benchmark in use is labelled in the UI.

## Yahoo (yahoo-finance2) calls used (via `src/lib/marketdata.ts`)

| Purpose                  | yahoo-finance2 call                                      | Cache TTL |
| ------------------------ | -------------------------------------------------------- | --------- |
| Batch quotes             | `quote([...symbols])`                                    | 5 min     |
| AUDUSD FX                 | `quote("AUDUSD=X")`                                      | 5 min     |
| Benchmark quote          | `quote("^AXJO")`                                         | 5 min     |
| 52-week high / low        | from the quote payload (`fiftyTwoWeekHigh` / `…Low`)    | 5 min     |
| Company profile          | `quoteSummary(symbol, { modules: ["assetProfile","price"] })` | 24 h |
| Historical daily closes  | `chart(symbol, { period1, period2, interval: "1d" })`    | 24 h      |
| Earnings dates           | `quoteSummary(symbol, { modules: ["calendarEvents"] })`  | 24 h      |

The **Refresh quotes** button invalidates the quote/FX/benchmark cache so the
next load re-fetches from Yahoo. If a call fails, the UI shows an explicit
**“data unavailable”** state — the app never invents prices.

### Known yahoo-finance2 caveats

- It uses Yahoo's **unofficial** endpoints — no SLA. Yahoo can change or
  rate-limit them, so treat data as best-effort and expect occasional gaps
  (handled as “data unavailable”).
- **ASX earnings dates are unreliable.** That's why `earnings_overrides`
  exists and **wins over Yahoo on conflict** — set a manual date on the Earnings
  page where Yahoo is missing or wrong.
- Requires outbound network access to Yahoo Finance hosts
  (`query1`/`query2.finance.yahoo.com`).
- `^AXJO` and `=X` FX symbols follow Yahoo's conventions, not FMP's.

## Data model (SQLite)

- `watchlist_items` — coverage names (ticker, exchange, currency, rating, PT,
  date_added, price_at_add, status, …)
- `theses` — bull/base/bear/catalysts/risks; **append-only** (new row per save,
  full history retained)
- `notes` — timestamped research log per name
- `earnings_overrides` — manual next-report dates (Yahoo ASX dates are unreliable)
- `cgt_parcels` — units, acquisition date, AUD cost base (incl. brokerage)

## Visual style

White backgrounds throughout. Blue ladder palette (navy `#1F3864` → mid blue
`#2E5496` → light blue `#8EAADC` → pale blue `#D6E0F0`), greys for text/borders.
Red/green appear **only** as functional signal on: daily price change,
upside/downside to PT, unrealised gain/loss, and active-vs-benchmark spread.

## Seeded watchlist

`JHX.AX` (BUY, PT **A$6.50** — flagged as a post-consolidation basis to confirm
before relying on it), `RWC.AX`, `REH.AX`, `BSL.AX`, `WOR.AX`, `DNL.AX`,
`PDN.AX`. Ratings/PTs are left blank where not given. Seed prices are **not**
invented — since-added performance is derived from Yahoo historical closes on
`date_added`.

## Tax disclaimer

CGT figures and the reform countdown are **planning context, not tax advice**.
Everything reform-related is labelled **PROPOSED** and is subject to change.
Consult a registered tax adviser before acting.

## Notes

- Local only — no authentication, multi-user support, or deployment config.
- The market-data integration is isolated in `src/lib/marketdata.ts` so the
  data source can be swapped by replacing that one module.
