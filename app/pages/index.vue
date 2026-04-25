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
const range = ref("100");
const period = ref("60");

const PERIOD_OPTIONS = [
  { label: "5 Min", value: "5" },
  { label: "15 Min", value: "15" },
  { label: "30 Min", value: "30" },
  { label: "1 Hour", value: "60" },
  { label: "4 Hour", value: "240" },
  { label: "1 Day", value: "1D" },
  { label: "1 Week", value: "1W" },
  { label: "1 Month", value: "1M" },
];

const RANGE_OPTIONS = [
  { label: "1", value: "1" },
  { label: "10", value: "10" },
  { label: "50", value: "50" },
  { label: "100", value: "100" },
  { label: "1000", value: "1000" },
  { label: "10.000", value: "10000" },
];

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
      candles.value = (res.data ?? []) as Candle[];
      lastUpdate.value = new Date();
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
    <UCard class="mb-6 bg-slate-900 border border-slate-800">
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-sliders-horizontal" class="text-slate-400" />
          <span class="text-sm font-semibold text-slate-300">Chart Controls</span>
        </div>
      </template>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <!-- Symbol -->
        <UFormField label="Symbol" name="symbol">
          <UInput v-model="symbol" placeholder="e.g. FX_IDC:XAUIDRG" icon="i-lucide-search" class="w-full" />
        </UFormField>

        <!-- Period -->
        <UFormField label="Timeframe (Period)" name="period">
          <USelect v-model="period" :items="PERIOD_OPTIONS" value-key="value" label-key="label" class="w-full" />
        </UFormField>

        <!-- Range -->
        <UFormField label="Range" name="range">
          <USelect v-model="range" :items="RANGE_OPTIONS" value-key="value" label-key="label" class="w-full" />
        </UFormField>
      </div>

      <template #footer>
        <div class="flex justify-end">
          <UButton icon="i-lucide-refresh-cw" :loading="isLoading" color="primary" @click="connect">
            Apply & Reconnect
          </UButton>
        </div>
      </template>
    </UCard>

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
