Berikut saya rapikan dan lengkapi **catatan belajar + progres Anda hari ini** supaya bisa jadi *continuable blueprint* (bisa dilanjut kapan saja tanpa kehilangan konteks).

Saya juga akan **menyelaraskan dengan apa yang sudah Anda tambahkan hari ini**: broker, inventory, pricing, portfolio, dan UI.

---

# 🧠 CATATAN PROYEK — MINI TRADING SYSTEM (CABAI)

## 🎯 Tujuan Utama

Membangun **mini trading engine berbasis broker** menggunakan:

* TypeScript (core logic)
* Vue / Nuxt (Composition API, reactive UI)

Dengan kemampuan:

```txt
Transaksi → Aggregasi → Candlestick → UI Interaktif
            ↓
         Broker Logic
            ↓
      Portfolio & Inventory
```

---

# 🏗️ ARSITEKTUR SAAT INI (UPDATED)

## 1. Data Layer

### ✔ `Transaction`

* pembeli / penjual
* harga (nominal)
* jumlah (kg)
* timestamp

### ✔ `Candle (OHLCV)`

* open, high, low, close
* volume (Σ jumlah_kilo)
* transactions (raw)

---

## 2. Engine Layer

### ✔ `TrxBuilder`

**Tanggung jawab:**

* menyimpan transaksi
* persist ke localStorage
* generate candle (`candles(interval)`)

---

### ✔ `PricingEngine`

**Tanggung jawab:**

* menentukan harga buy / sell
* berbasis:

  * last candle (base price)
  * spread (reactive + localStorage)

---

### ✔ `BrokerEngine`

**Tanggung jawab:**

* eksekusi transaksi:

  * BUY → user beli dari broker
  * SELL → user jual ke broker
* mengelola:

  * inventory (reactive + localStorage)

---

### ✔ `PortfolioEngine` ✅ (baru hari ini)

**Tanggung jawab:**

* menghitung kepemilikan user

```txt
posisi = total_beli - total_jual
```

---

## 3. Storage Layer

Menggunakan abstraction:

```txt
LocalStorage
 ├── trx_data
 ├── broker_inventory
 └── broker_spread
```

✔ SSR-safe
✔ modular (bisa diganti API nanti)

---

## 4. UI Layer

Sudah punya:

### ✔ Page Header

* konteks simulasi trading cabai

### ✔ Broker Panel

* harga buy / sell
* input jumlah
* total transaksi
* inventory broker

### ✔ Config Panel

* setting:

  * spread
  * inventory

### ✔ Chart Panel

* candlestick visualization

### ✔ Table Panel

* OHLC table
* expandable transaksi

### ✔ Portfolio Panel ✅

* kepemilikan user

---
