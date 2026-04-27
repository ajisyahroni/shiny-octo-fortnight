type SeedOptions = {
  startDate?: Date;
  days?: number;
  minPrice?: number;
  maxPrice?: number;
  minQty?: number;
  maxQty?: number;
  transactionsPerDay?: number;
};

export function seedMonthlyTransactions(
  trx: TrxBuilder,
  options: SeedOptions = {},
) {
  const {
    startDate = new Date(),
    days = 30,
    minPrice = 40000,
    maxPrice = 50000,
    minQty = 1,
    maxQty = 50,
    transactionsPerDay = 20,
  } = options;

  let currentPrice = Math.floor((minPrice + maxPrice) / 2);

  for (let d = 0; d < days; d++) {
    const baseDate = new Date(startDate);
    baseDate.setDate(baseDate.getDate() - d);

    for (let i = 0; i < transactionsPerDay; i++) {
      // random walk (biar realistis)
      const change = Math.floor(Math.random() * 2000 - 1000);
      currentPrice += change;

      // clamp biar tidak keluar range
      currentPrice = Math.max(minPrice, Math.min(maxPrice, currentPrice));

      // random waktu dalam 1 hari
      const hour = Math.floor(Math.random() * 24);
      const minute = Math.floor(Math.random() * 60);
      const second = Math.floor(Math.random() * 60);

      const created_at = new Date(baseDate);
      created_at.setHours(hour, minute, second, 0);

      trx.create({
        kode_pembeli: `B${Math.floor(Math.random() * 1000)}`,
        kode_penjual: `S${Math.floor(Math.random() * 1000)}`,
        nominal: currentPrice,
        jumlah_kilo: Math.floor(Math.random() * (maxQty - minQty + 1)) + minQty,
        created_at,
      });
    }
  }

  return trx; 
}
