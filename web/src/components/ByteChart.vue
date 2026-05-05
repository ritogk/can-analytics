<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { api } from '@/api'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend)

const props = defineProps<{ canId: number }>()

const chartData = ref<any>(null)
const loading = ref(true)

const COLORS = [
  '#4f8ff7', '#ff6384', '#4caf50', '#ff9800',
  '#9c27b0', '#00bcd4', '#e91e63', '#cddc39',
]

async function load(canId: number) {
  loading.value = true
  const data = await api.getByteTimeSeries(`0x${canId.toString(16)}`, 2000)

  chartData.value = {
    labels: data.timestamps.map((t) => t.toFixed(2)),
    datasets: data.bytes.map((byteArr, i) => ({
      label: `Byte ${i}`,
      data: byteArr,
      borderColor: COLORS[i % COLORS.length],
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      pointRadius: 0,
      tension: 0.1,
    })),
  }
  loading.value = false
}

onMounted(() => load(props.canId))
watch(() => props.canId, load)
</script>

<template>
  <div v-if="loading" class="chart-loading">Loading chart...</div>
  <div v-else-if="chartData" class="chart-wrapper">
    <Line
      :data="chartData"
      :options="{
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: {
          x: {
            title: { display: true, text: 'Time (s)', color: '#8b8fa3' },
            ticks: { color: '#8b8fa3', maxTicksLimit: 20, font: { size: 10 } },
            grid: { color: '#2a2d3a' },
          },
          y: {
            title: { display: true, text: 'Value (0-255)', color: '#8b8fa3' },
            min: 0,
            max: 255,
            ticks: { color: '#8b8fa3', font: { size: 10 } },
            grid: { color: '#2a2d3a' },
          },
        },
        plugins: {
          legend: {
            labels: { color: '#e1e4ed', font: { size: 11 } },
          },
          tooltip: {
            mode: 'index',
            intersect: false,
          },
        },
        interaction: {
          mode: 'nearest',
          axis: 'x',
          intersect: false,
        },
      }"
    />
  </div>
</template>

<style scoped>
.chart-loading {
  text-align: center;
  padding: 32px;
  color: var(--text-muted);
}

.chart-wrapper {
  height: 350px;
}
</style>
