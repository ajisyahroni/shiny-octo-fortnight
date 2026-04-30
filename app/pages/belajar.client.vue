<script setup lang="ts">
import { TrxBuilder, type Candle, type Transaction } from "@/utils/trx-builder";
import type { TableColumn } from "@nuxt/ui";
import { U } from "vue-router/dist/index-D_VEAp3P.js";
import CandleChart from "~/components/CandleChart.vue";

const trx = new TrxBuilder(new LocalStorageTrx());
const candles = computed(() => trx.candles("day"));
const maxVolume = computed(() =>
  Math.max(1, ...candles.value.map((c) => c.volume ?? 0)),
);

const formattedCandles = computed(() =>
  candles.value.map((c) => {
    const change = c.close - c.open;
    const pct = c.open ? ((change / c.open) * 100).toFixed(2) : "0.00";
    const bull = change >= 0;
    const trend = bull ? "Bullish" : "Bearish";

    return {
      ...c,
      change,
      pct,
      trend,
      _volumeRaw: c.volume ?? 0,
      _bull: bull,
    };
  }),
);

const UBadge = resolveComponent("UBadge");
const UButton = resolveComponent("UButton");

// ── Add Transaction form ──────────────────────────────────────────
const isOpen = ref(false);

type TrxForm = {
  nominal: string;
  jumlah_kilo: string;
  kode_pembeli: string;
  kode_penjual: string;
  created_at: string;
};

type SavedFields = Omit<TrxForm, "created_at">;

const SESSION_KEY = "belajar_trx_last_form";

/** Format a Date as "YYYY-MM-DDTHH:mm" for datetime-local input */
function toDatetimeLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

function loadSavedFields(): SavedFields {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw) as SavedFields;
  } catch {}
  return { nominal: "", jumlah_kilo: "", kode_pembeli: "", kode_penjual: "" };
}

function saveFields(f: TrxForm) {
  const { created_at: _ignored, ...rest } = f;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(rest));
}

const defaultForm = (): TrxForm => ({
  ...loadSavedFields(),
  created_at: toDatetimeLocal(new Date()),
});

const form = reactive<TrxForm>(defaultForm());

type FormErrors = Partial<Record<keyof TrxForm, string>>;
const errors = reactive<FormErrors>({});

// Restore saved fields + refresh created_at every time the drawer opens
watch(isOpen, (open) => {
  if (!open) return;
  const saved = loadSavedFields();
  Object.assign(form, { ...saved, created_at: toDatetimeLocal(new Date()) });
  Object.keys(errors).forEach((k) => delete (errors as any)[k]);
});

function validateForm(): boolean {
  const e: FormErrors = {};
  if (!form.nominal || isNaN(Number(form.nominal)) || Number(form.nominal) <= 0)
    e.nominal = "Nominal harus angka positif";
  if (
    !form.jumlah_kilo ||
    isNaN(Number(form.jumlah_kilo)) ||
    Number(form.jumlah_kilo) <= 0
  )
    e.jumlah_kilo = "Jumlah kilo harus angka positif";
  if (!form.kode_pembeli.trim()) e.kode_pembeli = "Kode pembeli wajib diisi";
  if (!form.kode_penjual.trim()) e.kode_penjual = "Kode penjual wajib diisi";
  Object.assign(errors, e);
  return Object.keys(e).length === 0;
}

function clearError(field: keyof TrxForm) {
  delete errors[field];
}

function submitTrx() {
  if (!validateForm()) return;
  trx.create({
    nominal: Number(form.nominal),
    jumlah_kilo: Number(form.jumlah_kilo),
    kode_pembeli: form.kode_pembeli.trim(),
    kode_penjual: form.kode_penjual.trim(),
    created_at: form.created_at ? new Date(form.created_at) : new Date(),
  });
  saveFields(form); // persist non-time fields for next open
  isOpen.value = false;
}
const expanded = ref({ 1: false });
const candleColumns: TableColumn<
  Candle & {
    change: number;
    pct: string;
    trend: string;
    _bull: boolean;
    _volumeRaw: number;
  }
>[] = [
  {
    id: "expand",
    cell: ({ row }) =>
      h(UButton, {
        color: "neutral",
        variant: "ghost",
        icon: "i-lucide-chevron-down",
        square: true,
        "aria-label": "Expand",
        ui: {
          leadingIcon: [
            "transition-transform",
            row.getIsExpanded() ? "duration-200 rotate-180" : "",
          ],
        },
        onClick: () => row.toggleExpanded(),
      }),
  },
  {
    accessorKey: "time",
    header: "Time",
    cell: ({ row }) => formatTimestamp(row.original.time),
  },
  {
    accessorKey: "open",
    header: "Open",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
    cell: ({ row }) => h("span", row.original.open.toLocaleString("id-ID")),
  },
  {
    accessorKey: "high",
    header: "High",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
    cell: ({ row }) => h("span", row.original.high.toLocaleString("id-ID")),
  },
  {
    accessorKey: "low",
    header: "Low",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
    cell: ({ row }) => h("span", row.original.low.toLocaleString("id-ID")),
  },
  {
    accessorKey: "close",
    header: "Close",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
    cell: ({ row }) =>
      h(
        "span",
        {
          class: [
            "font-medium tabular-nums",
            row.original._bull ? "text-green-400" : "text-red-400",
          ],
        },
        row.original.close.toLocaleString("id-ID"),
      ),
  },
  {
    accessorKey: "change",
    header: "Change",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
    cell: ({ row }) =>
      h(
        "span",
        {
          class: [
            "tabular-nums font-medium",
            row.original._bull ? "text-green-400" : "text-red-400",
          ],
        },
        row.original.change.toLocaleString("id-ID"),
      ),
  },
  {
    accessorKey: "volume",
    header: "Volume",
    cell: ({ row }) => {
      const pct = maxVolume.value
        ? (row.original._volumeRaw / maxVolume.value) * 100
        : 0;
      return h("div", { class: "flex items-center gap-2 min-w-[90px]" }, [
        h(
          "div",
          { class: "flex-1 h-1.5 rounded-full bg-slate-700 overflow-hidden" },
          [
            h("div", {
              class: "h-full rounded-full transition-all duration-300",
              style: {
                width: `${pct.toFixed(1)}%`,
                background: row.original._bull
                  ? "rgb(74 222 128)"
                  : "rgb(248 113 113)",
              },
            }),
          ],
        ),
        h(
          "span",
          { class: "text-xs tabular-nums text-slate-300 shrink-0" },
          row.original.volume,
        ),
      ]);
    },
  },
  {
    accessorKey: "trend",
    header: "Trend",
    cell: ({ row }) =>
      h(
        UBadge,
        {
          color: row.original._bull ? "success" : "error",
          variant: "soft",
          icon: row.original._bull
            ? "i-lucide-trending-up"
            : "i-lucide-trending-down",
          size: "sm",
        },
        () => row.original.trend,
      ),
  },
];

const trxColumns: TableColumn<Transaction>[] = [
  {
    accessorKey: "created_at",
    header: "Waktu",
    cell: ({ row }) => formatTimestamp(row.original.created_at.getTime()),
  },
  {
    accessorKey: "nominal",
    header: "Nominal",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
    cell: ({ row }) => h("span", row.original.nominal.toLocaleString("id-ID")),
  },
  {
    accessorKey: "jumlah_kilo",
    header: "Jumlah (kg)",
    meta: {
      class: {
        th: "text-right",
        td: "text-right",
      },
    },
  },
  { accessorKey: "kode_pembeli", header: "Pembeli" },
  { accessorKey: "kode_penjual", header: "Penjual" },
];

function seeding() {
  seedMonthlyTransactions(trx, {
    days: 90,
    transactionsPerDay: 15,
  });
}

const DEFAULT_PRICE = 50_000; // harga dasar untuk pricing engine, bisa diubah-ubah untuk testing
const DEFAULT_SPREAD = 0.02; // spread 2% untuk pricing engine
const DEFAULT_INITIAL_INVENTORY = 1000; // stok awal broker dalam kg

const pricingEngine = new PricingEngine(
  trx,
  DEFAULT_PRICE,
  new LocalStorageSpread(),
  DEFAULT_SPREAD,
);
const broker = new BrokerEngine(
  trx,
  pricingEngine,
  new LocalStorageInventory(),
  DEFAULT_INITIAL_INVENTORY,
);

const spreadInput = ref(pricingEngine.spread.value * 100);
const inventoryInput = ref(broker.inventory.value);

function applyConfig() {
  const spread = Number(spreadInput.value) / 100;
  const inventory = Number(inventoryInput.value);

  if (!isNaN(spread)) {
    pricingEngine.setSpread(spread);
  }

  if (!isNaN(inventory)) {
    broker.setInventory(inventory);
  }
}

function resetConfig() {
  spreadInput.value = 2;
  inventoryInput.value = 1000;

  pricingEngine.setSpread(0.02);
  broker.setInventory(1000);
}

const buyTotal = computed(() => {
  const amount = Number(buyAmount.value);
  if (!amount) return 0;
  return amount * pricingEngine.getBuyPrice();
});

const sellTotal = computed(() => {
  const amount = Number(sellAmount.value);
  if (!amount) return 0;
  return amount * pricingEngine.getSellPrice();
});

const toast = useToast();

const buyAmount = ref(0);
const sellAmount = ref(0);
const buyCreatedAt = ref(toDatetimeLocal(new Date()));
const sellCreatedAt = ref(toDatetimeLocal(new Date()));

function createBrokerTrx(side?: "buy" | "sell") {
  const resolvedSide = side || (Math.random() > 0.5 ? "buy" : "sell");
  const order: OrderForm = {
    side: resolvedSide,
    jumlah_kilo: resolvedSide === "buy" ? buyAmount.value : sellAmount.value,
    user_id: `U${Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, "0")}`,
    created_at: resolvedSide === "buy"
      ? (buyCreatedAt.value ? new Date(buyCreatedAt.value) : new Date())
      : (sellCreatedAt.value ? new Date(sellCreatedAt.value) : new Date()),
  };

  try {
    order.side === "buy"
      ? broker.buy(order.user_id, order.jumlah_kilo, order.created_at)
      : broker.sell(order.user_id, order.jumlah_kilo, order.created_at);

    toast.add({
      title: "Successs",
      description: `${order.side === "buy" ? "Bought" : "Sold"} ${order.jumlah_kilo} kg by ${order.user_id}`,
      icon: "i-lucide-check",
    });
  } catch (e: any) {
    toast.add({
      title: "Error",
      description: e.message || "Gagal melakukan transaksi",
      icon: "i-lucide-triangle-alert",
      color: "error",
    });
  }
}

const portfolio = new PortfolioEngine(trx);

const positionList = computed(() =>
  Object.entries(portfolio.getPositions())
    .map(([user, qty]) => ({
      user,
      qty,
    }))
    .sort((a, b) => b.qty - a.qty),
);
</script>
<template>
  <UContainer>
    <div
      class="mb-6 p-5 rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/70 to-slate-900/40"
    >
      <!-- TITLE -->
      <div class="text-2xl font-bold text-white">
        Simulasi Transaksi Cabai 🌶️
      </div>

      <!-- SUBTITLE -->
      <div class="mt-1 text-sm text-slate-400">
        Platform simulasi jual beli cabai berbasis model broker dengan
        visualisasi candlestick
      </div>

      <!-- DESCRIPTION -->
      <div class="mt-3 text-xs text-slate-500 max-w-2xl leading-relaxed">
        Halaman ini mensimulasikan aktivitas perdagangan cabai di mana pengguna
        dapat melakukan transaksi
        <span class="text-green-400 font-medium">buy</span> dan
        <span class="text-red-400 font-medium">sell</span> melalui broker.
        Setiap transaksi akan mempengaruhi harga pasar, volume perdagangan,
        serta membentuk data candlestick yang merepresentasikan pergerakan harga
        dari waktu ke waktu.
      </div>

      <!-- META INFO -->
      <div class="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
        <div>📊 Data: Transaksi Real-time (Simulasi)</div>
        <div>📈 Visualisasi: Candlestick (OHLC)</div>
        <div>🏪 Model: Broker (Inventory-based)</div>
      </div>
    </div>

    <!--  -->
    <div class="mb-4 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <!-- LEFT: Title -->
        <div>
          <div class="text-sm text-slate-400">Kontrol Data</div>
          <div class="text-lg font-semibold text-white">
            Simulasi Market Cabai
          </div>
        </div>

        <!-- RIGHT: Actions -->
        <div class="flex flex-wrap items-center gap-2">
          <UButton
            icon="i-lucide-database"
            color="primary"
            variant="soft"
            @click="seeding"
          >
            Seeding
          </UButton>

          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="soft"
            @click="trx.clear()"
          >
            Reset
          </UButton>

          <UButton icon="i-lucide-plus" color="primary" @click="isOpen = true">
            Transaksi Manual
          </UButton>
        </div>
      </div>
    </div>

    <div class="mt-6 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
      <!-- HEADER -->
      <div class="mb-4">
        <div class="text-sm text-slate-400">Pengaturan Sistem</div>
        <div class="text-lg font-semibold text-white">Konfigurasi Broker</div>
        <div class="text-xs text-slate-500">
          Atur parameter broker seperti spread harga dan stok inventory
        </div>
      </div>

      <!-- FORM -->
      <div class="grid grid-cols-2 gap-4">
        <!-- SPREAD -->
        <div class="space-y-2">
          <div class="text-xs text-slate-400">Spread (%)</div>

          <UInput type="number" v-model="spreadInput" placeholder="Contoh: 2" />

          <div class="text-xs text-slate-500">
            Spread menentukan selisih harga beli & jual
          </div>
        </div>

        <!-- INVENTORY -->
        <div class="space-y-2">
          <div class="text-xs text-slate-400">Stok Broker (kg)</div>

          <UInput
            type="number"
            v-model="inventoryInput"
            placeholder="Contoh: 1000"
          />

          <div class="text-xs text-slate-500">
            Jumlah stok yang dimiliki broker
          </div>
        </div>
      </div>

      <!-- ACTION -->
      <div class="mt-4 flex justify-end gap-2">
        <UButton variant="ghost" @click="resetConfig"> Reset </UButton>

        <UButton color="primary" icon="i-lucide-save" @click="applyConfig">
          Terapkan
        </UButton>
      </div>
    </div>

    <!--  -->
    <div class="mt-6 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
      <!-- HEADER -->
      <div class="mb-4 flex items-center justify-between">
        <div>
          <div class="text-sm text-slate-400">Broker Simulation</div>
          <div class="text-lg font-semibold text-white">
            Simulasi Buy & Sell
          </div>
          <div class="text-xs text-slate-500">
            Berikut mensimulasikan aktivitas buy dan sell yang dilakukan oleh
            user
          </div>
        </div>

        <!-- INVENTORY -->
        <div class="text-right">
          <div class="text-xs text-slate-400">Stok Broker</div>
          <div class="text-sm font-semibold text-white tabular-nums">
            {{ broker.inventory }} kg
          </div>
        </div>
      </div>

      <!-- CONTENT -->
      <div class="grid grid-cols-2 gap-4">
        <!-- BUY SIDE -->
        <div class="flex flex-col space-y-4">
          <!-- HEADER -->
          <div class="text-center">
            <div class="text-xs text-slate-400 uppercase tracking-wide">
              Harga Beli
            </div>
            <div class="text-2xl font-bold text-green-400 tabular-nums">
              Rp {{ pricingEngine.getBuyPrice().toLocaleString("id-ID") }}
            </div>
          </div>

          <!-- INPUT + TOTAL -->
          <div class="space-y-2 w-full">
            <div class="flex gap-2">
              <UInput
                v-model="buyAmount"
                type="number"
                placeholder="Jumlah (kg)"
                class="flex-1"
              >
                <template #trailing>
                  <span class="text-xs text-slate-400">kg</span>
                </template>
              </UInput>

              <UButton
                icon="i-lucide-plus"
                color="success"
                size="sm"
                class="shrink-0 px-4"
                :disabled="!buyAmount || Number(buyAmount) <= 0"
                @click="createBrokerTrx('buy')"
              >
                Beli
              </UButton>
            </div>

            <!-- Waktu Beli -->
            <div class="flex items-center gap-2">
              <span class="text-xs text-slate-400 shrink-0">Waktu</span>
              <input
                v-model="buyCreatedAt"
                type="datetime-local"
                class="flex-1 rounded-md bg-slate-800 border border-slate-700 text-slate-200 text-xs px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-green-500/60"
              />
            </div>

            <!-- TOTAL -->
            <div class="flex justify-between text-sm px-1">
              <span class="text-slate-400">Total Pembelian</span>
              <span class="font-semibold text-green-300 tabular-nums">
                Rp {{ buyTotal.toLocaleString("id-ID") }}
              </span>
            </div>
          </div>
        </div>

        <!-- SELL SIDE -->
        <div class="flex flex-col space-y-4 border-l border-slate-800 pl-4">
          <!-- HEADER -->
          <div class="text-center">
            <div class="text-xs text-slate-400 uppercase tracking-wide">
              Harga Jual
            </div>
            <div class="text-2xl font-bold text-red-400 tabular-nums">
              Rp {{ pricingEngine.getSellPrice().toLocaleString("id-ID") }}
            </div>
          </div>

          <!-- INPUT + TOTAL -->
          <div class="space-y-2 w-full">
            <div class="flex gap-2">
              <UInput
                v-model="sellAmount"
                type="number"
                placeholder="Jumlah (kg)"
                class="flex-1"
              >
                <template #trailing>
                  <span class="text-xs text-slate-400">kg</span>
                </template>
              </UInput>

              <UButton
                icon="i-lucide-minus"
                color="error"
                size="sm"
                class="shrink-0 px-4"
                :disabled="!sellAmount || Number(sellAmount) <= 0"
                @click="createBrokerTrx('sell')"
              >
                Jual
              </UButton>
            </div>

            <!-- Waktu Jual -->
            <div class="flex items-center gap-2">
              <span class="text-xs text-slate-400 shrink-0">Waktu</span>
              <input
                v-model="sellCreatedAt"
                type="datetime-local"
                class="flex-1 rounded-md bg-slate-800 border border-slate-700 text-slate-200 text-xs px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-500/60"
              />
            </div>

            <!-- TOTAL -->
            <div class="flex justify-between text-sm px-1">
              <span class="text-slate-400">Total Penjualan</span>
              <span class="font-semibold text-red-300 tabular-nums">
                Rp {{ sellTotal.toLocaleString("id-ID") }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!--  -->

    <!-- Add Transaction Slide-over -->
    <USlideover
      v-model:open="isOpen"
      title="Tambah Transaksi"
      description="Isi detail transaksi baru"
      side="right"
    >
      <template #body>
        <div class="p-6 space-y-5">
          <!-- Nominal -->
          <UFormField label="Nominal (Rp)" :error="errors.nominal" required>
            <UInput
              v-model="form.nominal"
              type="number"
              placeholder="Contoh: 45000"
              class="w-full"
              @update:model-value="clearError('nominal')"
            />
          </UFormField>

          <!-- Jumlah Kilo -->
          <UFormField label="Jumlah (kg)" :error="errors.jumlah_kilo" required>
            <UInput
              v-model="form.jumlah_kilo"
              type="number"
              placeholder="Contoh: 10"
              class="w-full"
              @update:model-value="clearError('jumlah_kilo')"
            />
          </UFormField>

          <!-- Kode Pembeli -->
          <UFormField
            label="Kode Pembeli"
            :error="errors.kode_pembeli"
            required
          >
            <UInput
              v-model="form.kode_pembeli"
              placeholder="Contoh: B001"
              class="w-full"
              @update:model-value="clearError('kode_pembeli')"
            />
          </UFormField>

          <!-- Kode Penjual -->
          <UFormField
            label="Kode Penjual"
            :error="errors.kode_penjual"
            required
          >
            <UInput
              v-model="form.kode_penjual"
              placeholder="Contoh: S001"
              class="w-full"
              @update:model-value="clearError('kode_penjual')"
            />
          </UFormField>

          <!-- Waktu Transaksi -->
          <UFormField
            label="Waktu Transaksi"
            hint="Opsional – kosongkan untuk sekarang"
          >
            <UInput
              v-model="form.created_at"
              type="datetime-local"
              class="w-full"
            />
          </UFormField>
        </div>
      </template>

      <template #footer>
        <div class="flex justify-end gap-3 px-6 py-4">
          <UButton variant="ghost" color="neutral" @click="isOpen = false"
            >Batal</UButton
          >
          <UButton icon="i-lucide-save" @click="submitTrx">Simpan</UButton>
        </div>
      </template>
    </USlideover>

    <div class="mt-6 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
      <!-- HEADER -->
      <div class="mb-4 flex items-center justify-between">
        <!-- Title -->
        <div>
          <div class="text-sm text-slate-400">Market Overview</div>
          <div class="text-lg font-semibold text-white">Candlestick Cabai</div>
          <div class="text-xs text-slate-500">
            Visualisasi pergerakan harga berdasarkan transaksi pasar
          </div>
        </div>

        <!-- Optional: Info kecil -->
        <div class="text-xs text-slate-500">Interval: Harian</div>
      </div>

      <!-- CHART -->
      <div class="rounded-lg overflow-hidden border border-slate-800">
        <CandleChart :data="candles" symbol="Cabai" />
      </div>
    </div>

    <div class="mt-6 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
      <!-- HEADER -->
      <div class="mb-4 flex items-center justify-between">
        <!-- Title -->
        <div>
          <div class="text-sm text-slate-400">Market Data</div>
          <div class="text-lg font-semibold text-white">
            Riwayat Candlestick
          </div>
          <div class="text-xs text-slate-500">
            Detail OHLC dan volume berdasarkan agregasi transaksi
          </div>
        </div>

        <!-- Info kanan -->
        <div class="text-xs text-slate-500">
          Total: {{ formattedCandles.length }} candle
        </div>
      </div>

      <!-- TABLE WRAPPER -->
      <div class="rounded-lg border border-slate-800 overflow-hidden">
        <UTable
          :data="formattedCandles"
          :columns="candleColumns"
          v-model:expanded="expanded"
          :ui="{ tr: 'data-[expanded=true]:bg-slate-800/40' }"
          class="flex-1"
        >
          <template #expanded="{ row }">
            <div class="bg-slate-900/40 p-3">
              <div class="text-xs text-slate-400 mb-2">Detail Transaksi</div>

              <UTable
                :data="row.original.transactions || []"
                :columns="trxColumns"
                class="ml-2"
              />
            </div>
          </template>
        </UTable>
      </div>
    </div>

    <div class="mt-6 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
      <!-- HEADER -->
      <div class="mb-4 flex items-center justify-between">
        <div>
          <div class="text-sm text-slate-400">Portfolio</div>
          <div class="text-lg font-semibold text-white">Kepemilikan User</div>
          <div class="text-xs text-slate-500">
            Ringkasan jumlah cabai yang dimiliki oleh masing-masing user
          </div>
        </div>

        <div class="text-xs text-slate-500">
          Total User: {{ positionList.length }}
        </div>
      </div>

      <!-- TABLE -->
      <div class="rounded-lg border border-slate-800 overflow-hidden">
        <table class="w-full text-sm">
          <thead class="bg-slate-800/50 text-slate-400">
            <tr>
              <th class="text-left px-4 py-2">User</th>
              <th class="text-right px-4 py-2">Kepemilikan (kg)</th>
              <th class="text-right px-4 py-2">Status</th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="row in positionList"
              :key="row.user"
              class="border-t border-slate-800"
            >
              <!-- USER -->
              <td class="px-4 py-2 text-white font-medium">
                {{ row.user }}
              </td>

              <!-- QTY -->
              <td class="px-4 py-2 text-right tabular-nums">
                {{ row.qty }}
              </td>

              <!-- STATUS -->
              <td class="px-4 py-2 text-right">
                <span
                  :class="[
                    'text-xs font-semibold',
                    row.qty > 0
                      ? 'text-green-400'
                      : row.qty < 0
                        ? 'text-red-400'
                        : 'text-slate-400',
                  ]"
                >
                  {{
                    row.qty > 0
                      ? "Net Buyer"
                      : row.qty < 0
                        ? "Net Seller"
                        : "Neutral"
                  }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </UContainer>
</template>
