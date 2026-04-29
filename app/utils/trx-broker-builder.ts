export type OrderForm = {
  side: "buy" | "sell";
  jumlah_kilo: number;
  user_id: string;
};
export class PricingEngine {
  public spread: Ref<number>;

  constructor(
    private trx: TrxBuilder,
    private defaultPrice: number,
    private storage: SpreadStorage,
    defaultSpread: number = 0.02
  ) {
    const saved = this.storage.load();

    this.spread = ref(
      saved !== null ? saved : defaultSpread
    );

    // auto-save kalau berubah
    watch(this.spread, (val) => {
      this.storage.save(val);
    });
  }

  private getBasePrice(): number {
    const candles = this.trx.candles("month");
    const last = candles[candles.length - 1];

    return last?.close ?? this.defaultPrice;
  }

  getBuyPrice() {
    return this.defaultPrice * (1 + this.spread.value);
  }

  getSellPrice() {
    return this.defaultPrice * (1 - this.spread.value);
  }

  setSpread(val: number) {
    this.spread.value = val;
  }
}

export interface InventoryStorage {
  load(): number;
  save(value: number): void;
}

export class LocalStorageInventory implements InventoryStorage {
  constructor(private key: string = "broker_inventory") {}

  private isBrowser(): boolean {
    return typeof window !== "undefined" && !!window.localStorage;
  }

  load(): number {
    if (!this.isBrowser()) return 0;

    const raw = localStorage.getItem(this.key);
    if (!raw) return 0;

    return Number(raw);
  }

  save(value: number): void {
    if (!this.isBrowser()) return;

    localStorage.setItem(this.key, String(value));
  }
}

export class BrokerEngine {
  public inventory: Ref<number>;

  constructor(
    private trx: TrxBuilder,
    private pricing: PricingEngine,
    private storage: InventoryStorage,
    initialInventory: number = 1000,
  ) {
    const saved = this.storage.load();

    this.inventory = ref(saved || initialInventory);
    

    // Auto-save setiap inventory berubah
    watch(this.inventory, (val) => {
      this.storage.save(val);
    });
  }

  buy(userId: string, kilo: number) {
    if (kilo <= 0) {
      throw new Error("Jumlah kilo harus lebih dari 0");
    }
    if (kilo > this.inventory.value) {
      throw new Error("Stok broker tidak cukup");
    }

    const price = this.pricing.getBuyPrice();

    this.inventory.value -= kilo;

    this.trx.create({
      kode_pembeli: userId,
      kode_penjual: "BROKER",
      nominal: price,
      jumlah_kilo: kilo,
    });
  }

  sell(userId: string, kilo: number) {
    if (kilo <= 0) {
      throw new Error("Jumlah kilo harus lebih dari 0");
    }
    const price = this.pricing.getSellPrice();

    this.inventory.value += kilo;

    this.trx.create({
      kode_pembeli: "BROKER",
      kode_penjual: userId,
      nominal: price,
      jumlah_kilo: kilo,
    });
  }

  setInventory(val: number) {
    this.inventory.value = val;
  }
}


export interface SpreadStorage {
  load(): number | null;
  save(value: number): void;
}

export class LocalStorageSpread implements SpreadStorage {
  constructor(private key: string = "broker_spread") {}

  private isBrowser(): boolean {
    return typeof window !== "undefined" && !!window.localStorage;
  }

  load(): number | null {
    if (!this.isBrowser()) return null;

    const raw = localStorage.getItem(this.key);
    if (!raw) return null;

    const val = Number(raw);
    return isNaN(val) ? null : val;
  }

  save(value: number): void {
    if (!this.isBrowser()) return;

    localStorage.setItem(this.key, String(value));
  }
}