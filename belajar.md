Saya sedang membangun mini trading data engine menggunakan TypeScript dan Vue (Composition API).

**Tujuan:**
Membuat sistem yang dapat mengolah data transaksi (jual beli produk) menjadi candlestick (OHLCV) dan menampilkannya secara interaktif (table + chart), dengan arsitektur yang scalable seperti sistem trading nyata.

**Progress Saat Ini:**

* Sudah memiliki model `Transaction` dan agregasi menjadi `Candle (OHLCV)`
* Sudah implement fungsi `candles(interval)` dengan grouping berbasis waktu (hour, day, dll)
* Sudah menghitung volume (Σ jumlah_kilo)
* Sudah menggunakan reactive state (Vue) sehingga UI auto-update
* Sudah membuat seeding data 1 bulan dengan simulasi random walk
* Sudah implement storage abstraction (localStorage + SSR-safe pattern)
* Sudah membuat UI:

  * candlestick chart
  * expandable table (parent = candle, child = transaksi)

**Kondisi Saat Ini:**

* Data masih berbasis local (localStorage)
* Perhitungan masih full recompute (belum incremental)
* Belum ada real-time update / streaming
* Belum ada advanced metrics seperti VWAP

**Saya ingin lanjut ke arah:**

1. Optimasi perhitungan (incremental candle update, bukan recompute semua)
2. Tambah metrik market realistis (VWAP, value/turnover)
3. Simulasi real-time transaction (streaming → update candle live)
4. Integrasi chart yang lebih advanced (sync dengan data table)
5. Arsitektur yang lebih production-ready (API / backend)

Berikan saran langkah berikutnya yang paling impactful, beserta contoh implementasi yang clean dan scalable.
