export type Transaction = {
  kode_pembeli: string;
  kode_penjual: string;
  nominal: number;
  jumlah_kilo: number;
  created_at: Date;
};
export type Candle = {
  time: number; // unix timestamp (ms)
  open: number;
  high: number;
  low: number;
  close: number;
  transactions?: Transaction[];
  volume: number;
};

type CandleInterval =
  | "hour"
  | "day"
  | "week"
  | "month"
  | "year"
  | "3year"
  | "5year";

export function formatTimestamp(ts: number): string {
  const d = new Date(ts);

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const date = String(d.getDate()).padStart(2, "0");

  const hours = d.getHours(); // <-- tanpa padStart
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const seconds = String(d.getSeconds()).padStart(2, "0");

  return `${year}-${month}-${date} ${hours}:${minutes}:${seconds}`;
}

function getBucketTimestamp(date: Date, interval: CandleInterval): number {
  const d = new Date(date);

  switch (interval) {
    case "hour":
      d.setMinutes(0, 0, 0);
      return d.getTime();

    case "day":
      d.setHours(0, 0, 0, 0);
      return d.getTime();

    case "week": {
      const day = d.getDay(); // 0 = Sunday
      const diff = d.getDate() - day;
      d.setDate(diff);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }

    case "month":
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();

    case "year":
      d.setMonth(0, 1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();

    case "3year": {
      const y = d.getFullYear();
      const base = Math.floor(y / 3) * 3;
      d.setFullYear(base, 0, 1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }

    case "5year": {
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

export interface TrxStorage {
  load(): Transaction[];
  save(data: Transaction[]): void;
}

export class LocalStorageTrx implements TrxStorage {
  constructor(private key: string = "trx_data") {}

  private isBrowser(): boolean {
    return typeof window !== "undefined" && !!window.localStorage;
  }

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

  save(data: Transaction[]): void {
    if (!this.isBrowser()) return;

    localStorage.setItem(this.key, JSON.stringify(data));
  }
}

export class TrxBuilder {
  private data: Ref<Transaction[]>;

  constructor(private storage: TrxStorage) {
    this.data = ref(storage.load());
  }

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

  get() {
    return this.data.value;
  }
  
  state() {
    return this.data;
  }

  clear() {
    this.data = [] as any;
    this.storage.save(this.data as any);
    return this;
  }

  candles(interval: CandleInterval): Candle[] {
    const grouped: Record<number, Transaction[]> = {};

    for (const trx of this.data.value) {
      const key = getBucketTimestamp(trx.created_at, interval);

      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(trx);
    }

    return Object.entries(grouped)
      .map(([time, trxList]) => {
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
      .sort((a, b) => a.time - b.time);
  }
}
