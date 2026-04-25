<template>
    <div ref="chartContainer" class="chart"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import type { IChartApi, ISeriesApi } from 'lightweight-charts'

const props = defineProps<{
    data: {
        time: string,
        open: number,
        high: number,
        low: number,
        close: number,
    }[]
}>()

const chartContainer = ref<HTMLElement | null>(null)

let chart: IChartApi | null = null
let series: ISeriesApi<'Candlestick'> | null = null

const initChart = async () => {
    const { createChart, CandlestickSeries } = await import('lightweight-charts')

    if (!chartContainer.value) return

    chart = createChart(chartContainer.value,)
    chart.applyOptions({
        localization: {
            priceFormatter: Intl.NumberFormat("id-ID", {
                style: "currency",
                currency: "IDR",
            }).format,
            timeFormatter: Intl.DateTimeFormat("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
            })


        }
    })


    series = chart.addSeries(CandlestickSeries, {
        upColor: '#26a69a',
        downColor: '#ef5350',
        borderVisible: false,
        wickUpColor: '#26a69a',
        wickDownColor: '#ef5350',

    })


    if (props.data?.length) {
        series.setData(props.data)
        const min = Math.min(...props.data.map((d) => d.low));
        const max = Math.max(...props.data.map((d) => d.high));
        const avg = (min + max) / 2;

        series.createPriceLine({
            price: min,
            color: '#3179F5',
            lineWidth: 2,
            lineStyle: 2,
            axisLabelVisible: true,
            title: 'min',
        })
        series.createPriceLine({
            price: max,
            color: '#3179F5',
            lineWidth: 2,
            lineStyle: 2,
            axisLabelVisible: true,
            title: 'max',
        })
        series.createPriceLine({
            price: avg,
            color: '#3179F5',
            lineWidth: 2,
            lineStyle: 2,
            axisLabelVisible: true,
            title: 'avg',
        })
    }
}

const resizeChart = () => {
    if (!chart || !chartContainer.value) return

    chart.applyOptions({
        width: chartContainer.value.clientWidth,
    })
}

onMounted(async () => {
    await initChart()
    window.addEventListener('resize', resizeChart)
})

onBeforeUnmount(() => {
    window.removeEventListener('resize', resizeChart)
    chart?.remove()
})

/**
 * 🔥 Reactive updates
 */
watch(
    () => props.data,
    (newData, oldData) => {
        if (!series || !newData) return

        // smarter update strategy
        if (!oldData || newData.length < oldData.length) {
            // full reset
            series.setData(newData)
        } else {
            // incremental update (last point)
            const last = newData[newData.length - 1] as any
            series.update(last)
        }
    },
    { deep: true }
)
</script>

<style scoped>
.chart {
    width: 100%;
    height: 400px;
}
</style>