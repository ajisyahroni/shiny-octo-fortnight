<script setup lang="ts">
import { h, resolveComponent } from "vue";
// ─── Types ────────────────────────────────────────────────────────────────────
interface Candle {
  time: number; // unix timestamp (seconds)
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

// ─── Query params (controllable) ─────────────────────────────────────────────
const symbol = ref("FX_IDC:XAUIDRG");
const range = ref("390");
const period = ref("1");

// ─── Time-range presets ───────────────────────────────────────────────────────
const TIME_RANGES = [
  { label: "1D", period: "1", range: "390" }, // 1-min bars for 1 trading day
  { label: "1W", period: "1D", range: "7" }, // 5-min bars for ~1 week
  { label: "1M", period: "1W", range: "30" }, // 1-hour bars for ~1 month
  { label: "1Y", period: "1M", range: "365" }, // daily bars for 1 year
  { label: "5Y", period: "1M", range: "1825" }, // weekly bars for 5 years
  { label: "All", period: "1M", range: "10000" }, // monthly bars, max history
];

const activeRange = ref("1D");

function selectRange(preset: (typeof TIME_RANGES)[number]) {
  activeRange.value = preset.label;
  period.value = preset.period;
  range.value = preset.range;
  sendMarketUpdate();
}

// ─── WebSocket ────────────────────────────────────────────────────────────────
const candles = ref<Candle[]>([]);
const isConnected = ref(false);
const isLoading = ref(false);
const lastUpdate = ref<Date | null>(null);

const formattedCandles = computed(() => candles.value
  .slice() // avoid mutating original array
  .sort((a, b) => a.time - b.time)
  .map((c) => ({
    time: c.time,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
  })))

let wsInstance: WebSocket | null = null;

function buildWsUrl() {
  return `/ws/chart?symbol=${symbol.value}&period=${period.value}&range=${range.value}`;
}

/**
 * Send a setMarket command over the existing socket instead of reconnecting.
 * Falls back to a full reconnect if the socket is not open.
 */
function sendMarketUpdate() {
  if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
    isLoading.value = true;
    candles.value = [];
    wsInstance.send(
      JSON.stringify({
        type: "setMarket",
        symbol: symbol.value,
        timeframe: period.value,
        range: range.value,
      }),
    );
  } else {
    connect(); // reconnect if socket is gone
  }
}

function connect() {
  if (wsInstance) {
    wsInstance.close();
    wsInstance = null;
  }
  isLoading.value = true;
  candles.value = [];

  const ws = new WebSocket(buildWsUrl());
  wsInstance = ws;

  ws.onopen = () => {
    isConnected.value = true;
    isLoading.value = false;
  };

  ws.onmessage = (event) => {
    try {
      const res = JSON.parse(event.data);
      if (res.error) {
        console.error("WS error from server", res.message);
        return;
      }
      candles.value = (res.data ?? []) as Candle[];
      lastUpdate.value = new Date();
      isLoading.value = false;
    } catch (e) {
      console.error("WS parse error", e);
    }
  };

  ws.onerror = () => {
    isLoading.value = false;
  };
  ws.onclose = () => {
    isConnected.value = false;
    isLoading.value = false;
  };
}

onMounted(connect);
onUnmounted(() => wsInstance?.close());

// ─── Table ────────────────────────────────────────────────────────────────────
const UBadge = resolveComponent("UBadge");

const fmt = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const fmtVolume = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 2,
});

const tableRows = computed(() =>
  [...candles.value]
    .sort((a, b) => b.time - a.time)
    .map((c) => {
      const change = c.close - c.open;
      const pct = c.open ? ((change / c.open) * 100).toFixed(2) : "0.00";
      const bull = change >= 0;
      return {
        ...c,
        time: new Date(c.time * 1000).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",

        }),
        open: fmt.format(c.open),
        high: fmt.format(c.high),
        low: fmt.format(c.low),
        close: fmt.format(c.close),
        change: `${bull ? "+" : ""}${fmt.format(change)} (${bull ? "+" : ""}${pct}%)`,
        volume: c.volume != null ? fmtVolume.format(c.volume) : "—",
        _volumeRaw: c.volume ?? 0,
        trend: bull ? "Bullish" : "Bearish",
        _bull: bull,
      };
    }),
);

type TableRow = (typeof tableRows.value)[number];

// ─── Column pinning ───────────────────────────────────────────────────────────
const columnPinning = ref({ left: ["time"] });

// ─── Max volume for bar scaling ───────────────────────────────────────────────
const maxVolume = computed(() =>
  Math.max(1, ...candles.value.map((c) => c.volume ?? 0)),
);

const columns: import("@nuxt/ui").TableColumn<TableRow>[] = [
  { accessorKey: "time", header: "Date/Time" },
  { accessorKey: "open", header: "Open" },
  { accessorKey: "high", header: "High" },
  { accessorKey: "low", header: "Low" },
  {
    accessorKey: "close",
    header: "Close",
    cell: ({ row }) =>
      h(
        "span",
        {
          class: [
            "font-medium tabular-nums",
            row.original._bull ? "text-green-400" : "text-red-400",
          ],
        },
        row.original.close,
      ),
  },
  {
    accessorKey: "change",
    header: "Change",
    cell: ({ row }) =>
      h(
        "span",
        {
          class: [
            "tabular-nums font-medium",
            row.original._bull ? "text-green-400" : "text-red-400",
          ],
        },
        row.original.change,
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
        h("div", { class: "flex-1 h-1.5 rounded-full bg-slate-700 overflow-hidden" }, [
          h("div", {
            class: "h-full rounded-full transition-all duration-300",
            style: {
              width: `${pct.toFixed(1)}%`,
              background: row.original._bull
                ? "rgb(74 222 128)"
                : "rgb(248 113 113)",
            },
          }),
        ]),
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

// ─── Stats ────────────────────────────────────────────────────────────────────
const stats = computed(() => {
  if (!candles.value.length) return null;
  const last = candles.value.at(0)!;
  const first = candles.value.at(-1)!;
  const chg = last.close - first.open;
  const pct = first.open ? ((chg / first.open) * 100).toFixed(2) : "0.00";
  const bull = chg >= 0;
  return {
    close: last.close.toLocaleString("id-ID"),
    high: Math.max(...candles.value.map((c) => c.high)).toLocaleString("id-ID"),
    low: Math.min(...candles.value.map((c) => c.low)).toLocaleString("id-ID"),
    change: `${bull ? "+" : ""}${chg.toFixed(0)}`,
    pct: `${bull ? "+" : ""}${pct}%`,
    bull,
  };
});

// ─── Display symbol label ─────────────────────────────────────────────────────
const displaySymbol = computed(() =>
  symbol.value.includes(":") ? symbol.value.split(":")[1] : symbol.value,
);

// ─── CSV Export ───────────────────────────────────────────────────────────────
function exportToCSV() {
  if (!candles.value.length) return;

  const headers = ["Date/Time", "Open", "High", "Low", "Close", "Volume"];

  const rows = [...candles.value]
    .sort((a, b) => a.time - b.time)
    .map((c) => [
      new Date(c.time * 1000).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      c.open,
      c.high,
      c.low,
      c.close,
      c.volume ?? "",
    ]);

  const csvContent = [
    headers.join(","),
    ...rows.map((r) => r.map((v) => `"${v}"`).join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  link.href = url;
  link.download = `${displaySymbol.value}_${activeRange.value}_${timestamp}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <UContainer class="py-8 max-w-7xl">
    <!-- ── Header ── -->
    <div class="flex items-center justify-between mb-6 flex-wrap gap-3">
      <div>
        <h1 class="text-2xl font-bold text-white tracking-tight">
          {{ displaySymbol }}
          <UBadge :color="stats?.bull ? 'success' : 'error'" variant="soft"
            class="ml-2 text-sm font-semibold align-middle">
            {{ stats?.pct ?? "—" }}
          </UBadge>
        </h1>
        <p class="text-slate-400 text-sm mt-0.5">
          Real-time candlestick chart · Period: {{ period }} · Range:
          {{ range }}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <UBadge :color="isConnected ? 'success' : 'error'" variant="subtle"
          :icon="isConnected ? 'i-lucide-wifi' : 'i-lucide-wifi-off'">
          {{ isConnected ? "Live" : "Disconnected" }}
        </UBadge>
        <span v-if="lastUpdate" class="text-xs text-slate-500">
          Updated {{ lastUpdate.toLocaleTimeString("id-ID") }}
        </span>
      </div>
    </div>

    <!-- ── Stats Row ── -->
    <div v-if="stats" class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      <UCard v-for="item in [
        {
          label: 'Last Price',
          value: stats.close,
          color: stats.bull ? 'text-green-400' : 'text-red-400',
        },
        {
          label: 'Change',
          value: stats.change,
          color: stats.bull ? 'text-green-400' : 'text-red-400',
        },
        { label: 'Period High', value: stats.high, color: 'text-slate-100' },
        { label: 'Period Low', value: stats.low, color: 'text-slate-100' },
      ]" :key="item.label" class="bg-slate-900 border border-slate-800">
        <p class="text-xs text-slate-500 mb-1">{{ item.label }}</p>
        <p :class="['text-lg font-bold tabular-nums', item.color]">
          {{ item.value }}
        </p>
      </UCard>
    </div>

    <!-- ── Control Panel ── -->
    <div class="mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
      <!-- Symbol input -->
      <UInput v-model="symbol" placeholder="e.g. FX_IDC:XAUIDRG" icon="i-lucide-search" class="w-full sm:w-64"
        @keyup.enter="connect" />

      <!-- Time-range pill buttons -->
      <div class="flex items-center gap-1 rounded-lg bg-slate-800 p-1 border border-slate-700">
        <button v-for="preset in TIME_RANGES" :key="preset.label"
          class="px-3 py-1.5 rounded-md text-xs font-semibold transition-all duration-150" :class="activeRange === preset.label
            ? 'bg-primary-500 text-white shadow'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'" @click="selectRange(preset)">
          {{ preset.label }}
        </button>
      </div>

      <!-- Manual reconnect -->
      <UButton icon="i-lucide-refresh-cw" :loading="isLoading" color="neutral" variant="subtle" @click="connect" />
    </div>



    <!-- ── Candlestick Chart ── -->
    <UCard class="mb-6 bg-slate-900 border border-slate-800">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-chart-candlestick" class="text-slate-400" />
            <span class="text-sm font-semibold text-slate-300">Candlestick Chart</span>
          </div>
          <div class="flex items-center gap-3 text-xs text-slate-500">
            <span class="flex items-center gap-1">
              <span class="inline-block w-3 h-3 rounded-sm bg-green-500"></span>
              Bullish
            </span>
            <span class="flex items-center gap-1">
              <span class="inline-block w-3 h-3 rounded-sm bg-red-500"></span>
              Bearish
            </span>
          </div>
        </div>
      </template>

      <div v-if="isLoading" class="flex items-center justify-center h-[400px]">
        <UIcon name="i-lucide-loader-circle" class="animate-spin text-3xl text-slate-500" />
      </div>
      <div v-else-if="!candles.length" class="flex flex-col items-center justify-center h-[400px] gap-2 text-slate-500">
        <UIcon name="i-lucide-chart-no-axes-combined" class="text-4xl" />
        <p class="text-sm">No data received yet</p>
      </div>
      <!-- <CandleChart v-else :data="candles" :symbol="displaySymbol" /> -->
      <LightweightCandleStick v-else :data="formattedCandles" />

    </UCard>

    <!-- ── Data Table ── -->
    <UCard class="bg-slate-900 border border-slate-800">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-table-2" class="text-slate-400" />
            <span class="text-sm font-semibold text-slate-300">
              OHLC Data
              <UBadge v-if="candles.length" color="neutral" variant="soft" class="ml-1">
                {{ candles.length }} bars
              </UBadge>
            </span>
          </div>
          <UButton icon="i-lucide-download" label="Export CSV" color="neutral" variant="subtle" size="sm"
            :disabled="!candles.length" @click="exportToCSV" />
        </div>
      </template>

      <UTable sticky virtualize :data="tableRows" :columns="columns" :column-pinning="columnPinning"
        class="w-full max-h-[712px]" :ui="{
          th: 'text-slate-400 text-xs uppercase tracking-wider',
          td: 'text-sm tabular-nums',
        }" />
    </UCard>
  </UContainer>
</template>
