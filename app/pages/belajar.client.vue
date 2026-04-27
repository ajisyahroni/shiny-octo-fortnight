<script setup lang="ts">
import { TrxBuilder, type Candle, type Transaction } from "@/utils/trx-builder";
import type { TableColumn } from "@nuxt/ui";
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
</script>
<template>
  <UContainer>
    <div class="mb-4">
      <UButton @click="seeding">Init Seeding</UButton>
      <UButton @click="trx.clear()" variant="soft">Clear Data</UButton>
    </div>

    <CandleChart :data="candles" symbol="Cabai" />

    <UTable
      :data="formattedCandles"
      :columns="candleColumns"
      v-model:expanded="expanded"
      :ui="{ tr: 'data-[expanded=true]:bg-elevated/50' }"
      class="flex-1 mt-4"
    >
      <template #expanded="{ row }">
        <UTable
          :data="row.original.transactions || []"
          :columns="trxColumns"
          class="ml-4"
        />
      </template>
    </UTable>
  </UContainer>
</template>
