// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: !true },
  runtimeConfig: {
    tvUsername: process.env.TV_USERNAME || "",
    tvPassword: process.env.TV_PASSWORD || "",
  },
  vite: {
    optimizeDeps: {
      include: ["@vue/devtools-core", "@vue/devtools-kit", "vue3-apexcharts", "lightweight-charts"],
      exclude: ["@mathieuc/tradingview"],
    },
    ssr: {
      noExternal: ["recharts"],
    },
  },
  nitro: {
    experimental: {
      websocket: true,
    },
    externals: {
      inline: [],
    },
  },
  modules: ["@nuxt/ui", "@nuxthub/core", "@vueuse/nuxt" ,  'nuxt-tradingview'],
  css: ["~/assets/css/main.css"],
});
