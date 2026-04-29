// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

/** Represents a single commodity trade transaction. */
export type Transaction = {
  kode_pembeli: string; // Buyer code
  kode_penjual: string; // Seller code
  nominal: number; // Price per kilo
  jumlah_kilo: number; // Quantity in kilograms
  created_at: Date; // When the transaction happened
};

/**
 * A candlestick data point aggregated from one or more transactions
 * within a specific time interval (hour, day, week, etc.).
 */
export type Candle = {
  time: number; // Start of the interval, Unix timestamp (ms)
  open: number; // Price of the first transaction in the interval
  high: number; // Highest price in the interval
  low: number; // Lowest price in the interval
  close: number; // Price of the last transaction in the interval
  volume: number; // Total kilograms traded in the interval
  transactions?: Transaction[]; // Raw transactions that make up this candle
};

/**
 * Supported time intervals for grouping transactions into candles.
 * Used to control chart granularity.
 */
type CandleInterval =
  | "hour"
  | "day"
  | "week"
  | "month"
  | "year"
  | "3year"
  | "5year";

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

/**
 * Formats a Unix timestamp (ms) into a human-readable date-time string.
 * Output format: `YYYY-MM-DD H:MM:SS`
 *
 * @param ts - Unix timestamp in milliseconds
 */
export function formatTimestamp(ts: number): string {
  const d = new Date(ts);

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const date = String(d.getDate()).padStart(2, "0");

  const hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const seconds = String(d.getSeconds()).padStart(2, "0");

  return `${year}-${month}-${date} ${hours}:${minutes}:${seconds}`;
}

/**
 * Snaps a date to the start of its time bucket based on the given interval.
 * This is used to group transactions into the same candle.
 *
 * For example:
 * - "hour"  → rounds down to the start of the hour
 * - "week"  → rounds down to the most recent Sunday at midnight
 * - "3year" → rounds down to the nearest 3-year boundary (e.g. 2022 for 2024)
 *
 * @param date - The transaction date
 * @param interval - The desired grouping interval
 * @returns Unix timestamp (ms) of the bucket start
 */
function getBucketTimestamp(date: Date, interval: CandleInterval): number {
  const d = new Date(date);

  switch (interval) {
    case "hour":
      // Keep only the hour, zero out minutes/seconds/ms
      d.setMinutes(0, 0, 0);
      return d.getTime();

    case "day":
      // Reset to midnight of the same day
      d.setHours(0, 0, 0, 0);
      return d.getTime();

    case "week": {
      // Roll back to the most recent Sunday
      const day = d.getDay(); // 0 = Sunday, 6 = Saturday
      const diff = d.getDate() - day;
      d.setDate(diff);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }

    case "month":
      // Reset to the 1st of the current month
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();

    case "year":
      // Reset to January 1st of the current year
      d.setMonth(0, 1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();

    case "3year": {
      // Round the year down to the nearest multiple of 3 (e.g. 2021, 2024, ...)
      const y = d.getFullYear();
      const base = Math.floor(y / 3) * 3;
      d.setFullYear(base, 0, 1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }

    case "5year": {
      // Round the year down to the nearest multiple of 5 (e.g. 2020, 2025, ...)
      const y = d.getFullYear();
      const base = Math.floor(y / 5) * 5;
      d.setFullYear(base, 0, 1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }

    default:
      throw new Error("Invalid interval");
  }
}

// ─────────────────────────────────────────────
// Storage
// ─────────────────────────────────────────────

/**
 * Interface for pluggable transaction persistence.
 * Implement this to swap between localStorage, IndexedDB, API, etc.
 */
export interface TrxStorage {
  load(): Transaction[];
  save(data: Transaction[]): void;
}

/**
 * Default storage implementation that persists transactions
 * in the browser's localStorage.
 *
 * Falls back gracefully to a no-op when run server-side (SSR).
 */
export class LocalStorageTrx implements TrxStorage {
  constructor(private key: string = "trx_data") {}

  /** Returns true only when running in a browser with localStorage available. */
  private isBrowser(): boolean {
    return typeof window !== "undefined" && !!window.localStorage;
  }

  /**
   * Loads and deserializes transactions from localStorage.
   * `created_at` strings are restored to proper `Date` objects.
   */
  load(): Transaction[] {
    if (!this.isBrowser()) return [];

    const raw = localStorage.getItem(this.key);
    if (!raw) return [];

    const parsed = JSON.parse(raw);

    return parsed.map((item: any) => ({
      ...item,
      created_at: new Date(item.created_at),
    }));
  }

  /** Serializes and saves the transaction list to localStorage. */
  save(data: Transaction[]): void {
    if (!this.isBrowser()) return;

    localStorage.setItem(this.key, JSON.stringify(data));
  }
}

// ─────────────────────────────────────────────
// Builder
// ─────────────────────────────────────────────

/**
 * `TrxBuilder` manages the transaction list and provides methods to
 * create, query, clear, and convert transactions into candlestick data.
 *
 * It is reactive (backed by Vue's `ref`) so that any UI bound to
 * `.state()` will automatically update when transactions change.
 *
 * Usage:
 * ```ts
 * const builder = new TrxBuilder(new LocalStorageTrx());
 * builder.create({ kode_pembeli: 'A', kode_penjual: 'B', nominal: 500, jumlah_kilo: 10 });
 * const candles = builder.candles('day');
 * ```
 */
export class TrxBuilder {
  private data: Ref<Transaction[]>;

  constructor(private storage: TrxStorage) {
    // Load any persisted transactions from storage on initialization
    this.data = ref(storage.load());
  }

  /**
   * Adds a new transaction and immediately persists it.
   * `created_at` defaults to the current time if not provided.
   *
   * @returns `this` for method chaining
   */
  create(input: {
    kode_pembeli: string;
    kode_penjual: string;
    nominal: number;
    jumlah_kilo: number;
    created_at?: Date;
  }) {
    const trx: Transaction = {
      ...input,
      created_at: input.created_at ?? new Date(),
    };

    this.data.value.push(trx);
    this.storage.save(this.data.value);

    return this;
  }

  /** Returns the raw transaction array (non-reactive snapshot). */
  get() {
    return this.data.value;
  }

  /** Returns the reactive `Ref` — useful for binding directly to Vue templates. */
  state() {
    return this.data;
  }

  /**
   * Clears all transactions from memory and storage.
   *
   * @returns `this` for method chaining
   */
  clear() {
    this.data.value = [] as any;
    this.storage.save(this.data.value);
    return this;
  }

  /**
   * Aggregates all transactions into OHLC candlestick data
   * grouped by the specified time interval.
   *
   * Each candle represents one time bucket where:
   * - `open`  = price of the first transaction
   * - `close` = price of the last transaction
   * - `high`  = highest price in the bucket
   * - `low`   = lowest price in the bucket
   * - `volume`= total kilograms traded
   *
   * Candles are sorted in ascending time order.
   *
   * @param interval - The grouping interval (e.g. "day", "week")
   */
  candles(interval: CandleInterval): Candle[] {
    // Group transactions into buckets by their interval start timestamp
    const grouped: Record<number, Transaction[]> = {};

    for (const trx of this.data.value) {
      const key = getBucketTimestamp(trx.created_at, interval);

      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(trx);
    }

    return Object.entries(grouped)
      .map(([time, trxList]) => {
        // Sort by time to correctly identify open and close prices
        const sorted = trxList.sort(
          (a, b) => a.created_at.getTime() - b.created_at.getTime(),
        );

        const volume = trxList.reduce((acc, t) => acc + t.jumlah_kilo, 0);

        return {
          time: Number(time),
          open: sorted[0]!.nominal,
          close: sorted[sorted.length - 1]!.nominal,
          high: Math.max(...trxList.map((t) => t.nominal)),
          low: Math.min(...trxList.map((t) => t.nominal)),
          volume,
          transactions: trxList,
        };
      })
      .sort((a, b) => a.time - b.time); // Ensure chronological order
  }
}

export class PortfolioEngine {
  constructor(private trx: TrxBuilder) {}

  getPositions(): Record<string, number> {
    const positions: Record<string, number> = {};

    for (const t of this.trx.get()) {
      if (t.kode_pembeli !== "BROKER") {
        positions[t.kode_pembeli] =
          (positions[t.kode_pembeli] || 0) + t.jumlah_kilo;
      }

      if (t.kode_penjual !== "BROKER") {
        positions[t.kode_penjual] =
          (positions[t.kode_penjual] || 0) - t.jumlah_kilo;
      }
    }

    return positions;
  }

  getPosition(userId: string): number {
    return this.getPositions()[userId] || 0;
  }
}
