<script setup lang="ts">
interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

const props = defineProps<{
  data: Candle[];
  symbol?: string;
}>();

const chartRef = ref<InstanceType<
  typeof import("vue3-apexcharts").default
> | null>(null);

// ─── Series ───────────────────────────────────────────────────────────────────
const buildSeries = (data: Candle[]) => [
  {
    data: [...data]
      .sort((a, b) => a.time - b.time)
      .map((c) => ({
        x: new Date(c.time * 1000),
        y: [c.open, c.high, c.low, c.close],
      })),
  },
];

const series = ref(buildSeries(props.data));

// ─── Options ──────────────────────────────────────────────────────────────────
const options = computed(() => ({
  chart: {
    type: "candlestick" as const,
    height: 400,
    toolbar: { show: true },
    animations: { enabled: false }, // disable for financial data – less jank on updates
    background: "transparent",
  },
  theme: { mode: "dark" as const },
  title: {
    text: props.symbol || "Candlestick",
    align: "left" as const,
    style: { color: "#94a3b8", fontSize: "14px", fontWeight: 600 },
  },
  xaxis: {
    type: "datetime" as const,
    labels: { datetimeUTC: false },
  },
  yaxis: {
    tooltip: { enabled: true },
    labels: {
      formatter: (v: number) => v.toLocaleString("id-ID"),
    },
  },
  plotOptions: {
    candlestick: {
      colors: {
        upward: "#22c55e",
        downward: "#ef4444",
      },
      wick: { useFillColor: true },
    },
  },
  tooltip: {
    x: { format: "dd MMM yyyy HH:mm" },
  },
  grid: {
    borderColor: "#1e293b",
  },
}));

// ─── Reactive update ──────────────────────────────────────────────────────────
watch(
  () => props.data,
  (newData) => {
    const next = buildSeries(newData);

    // updateSeries is faster than re-rendering the whole chart
    if (chartRef.value?.chart) {
      chartRef.value.chart.updateSeries(next, false);
    } else {
      series.value = next;
    }
  },
  { deep: true },
);

// Also react if symbol changes (re-render title)
watch(
  () => props.symbol,
  () => {
    chartRef.value?.chart?.updateOptions(
      { title: { text: props.symbol } },
      false,
      false,
    );
  },
);
</script>

<template>
  <ClientOnly>
    <ApexChart
      ref="chartRef"
      type="candlestick"
      height="400"
      :options="options"
      :series="series"
      class="w-full"
    />
    <template #fallback>
      <div class="flex items-center justify-center h-[400px] text-slate-500">
        <UIcon name="i-lucide-loader-circle" class="animate-spin text-3xl" />
      </div>
    </template>
  </ClientOnly>
</template>
