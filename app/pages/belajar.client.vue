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
  if (!form.jumlah_kilo || isNaN(Number(form.jumlah_kilo)) || Number(form.jumlah_kilo) <= 0)
    e.jumlah_kilo = "Jumlah kilo harus angka positif";
  if (!form.kode_pembeli.trim())
    e.kode_pembeli = "Kode pembeli wajib diisi";
  if (!form.kode_penjual.trim())
    e.kode_penjual = "Kode penjual wajib diisi";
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
</script>
<template>
  <UContainer>
    <div class="mb-4 flex flex-wrap items-center gap-2">
      <UButton @click="seeding">Init Seeding</UButton>
      <UButton @click="trx.clear()" variant="soft" color="error">Clear Data</UButton>
      <UButton
        icon="i-lucide-plus"
        color="primary"
        @click="isOpen = true"
      >Tambah Transaksi</UButton>
    </div>

    <!-- Add Transaction Slide-over -->
    <USlideover v-model:open="isOpen" title="Tambah Transaksi" description="Isi detail transaksi baru" side="right">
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
          <UFormField label="Kode Pembeli" :error="errors.kode_pembeli" required>
            <UInput
              v-model="form.kode_pembeli"
              placeholder="Contoh: B001"
              class="w-full"
              @update:model-value="clearError('kode_pembeli')"
            />
          </UFormField>

          <!-- Kode Penjual -->
          <UFormField label="Kode Penjual" :error="errors.kode_penjual" required>
            <UInput
              v-model="form.kode_penjual"
              placeholder="Contoh: S001"
              class="w-full"
              @update:model-value="clearError('kode_penjual')"
            />
          </UFormField>

          <!-- Waktu Transaksi -->
          <UFormField label="Waktu Transaksi" hint="Opsional – kosongkan untuk sekarang">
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
          <UButton variant="ghost" color="neutral" @click="isOpen = false">Batal</UButton>
          <UButton icon="i-lucide-save" @click="submitTrx">Simpan</UButton>
        </div>
      </template>
    </USlideover>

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
