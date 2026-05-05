<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  latG: number   // m/s² (positive = right)
  longG: number  // m/s² (positive = accel, negative = brake)
}>()

const SIZE = 200
const CX = SIZE / 2
const CY = SIZE / 2
const R = 85 // max radius in pixels
const MAX_G = 10 // m/s² for full scale (~1G)

const ballX = computed(() => {
  const clamped = Math.max(-MAX_G, Math.min(MAX_G, props.latG))
  return CX + (clamped / MAX_G) * R
})

const ballY = computed(() => {
  // Invert: positive longG (accel) = up, negative (brake) = down
  const clamped = Math.max(-MAX_G, Math.min(MAX_G, props.longG))
  return CY - (clamped / MAX_G) * R
})

const gMagnitude = computed(() => {
  return Math.sqrt(props.latG ** 2 + props.longG ** 2) / 9.81
})
</script>

<template>
  <div class="gforce-container">
    <span class="label">G-FORCE</span>
    <svg :width="SIZE" :height="SIZE" :viewBox="`0 0 ${SIZE} ${SIZE}`">
      <!-- Background circles -->
      <circle :cx="CX" :cy="CY" :r="R" fill="none" stroke="#2a2d3a" stroke-width="1" />
      <circle :cx="CX" :cy="CY" :r="R * 0.66" fill="none" stroke="#222430" stroke-width="1" stroke-dasharray="3 3" />
      <circle :cx="CX" :cy="CY" :r="R * 0.33" fill="none" stroke="#222430" stroke-width="1" stroke-dasharray="3 3" />

      <!-- Crosshair -->
      <line :x1="CX - R" :y1="CY" :x2="CX + R" :y2="CY" stroke="#2a2d3a" stroke-width="1" />
      <line :x1="CX" :y1="CY - R" :x2="CX" :y2="CY + R" stroke="#2a2d3a" stroke-width="1" />

      <!-- Labels -->
      <text :x="CX + R + 4" :y="CY + 4" fill="#555" font-size="9" font-family="monospace">R</text>
      <text :x="CX - R - 10" :y="CY + 4" fill="#555" font-size="9" font-family="monospace">L</text>
      <text :x="CX - 3" :y="CY - R - 4" fill="#555" font-size="9" font-family="monospace" text-anchor="middle">A</text>
      <text :x="CX - 3" :y="CY + R + 12" fill="#555" font-size="9" font-family="monospace" text-anchor="middle">B</text>

      <!-- Trail (fading dot) -->
      <circle :cx="ballX" :cy="ballY" r="12" :fill="`rgba(255, 152, 0, 0.15)`" />

      <!-- Ball -->
      <circle :cx="ballX" :cy="ballY" r="6" fill="#ff9800" />

      <!-- Center dot -->
      <circle :cx="CX" :cy="CY" r="2" fill="#555" />
    </svg>
    <div class="g-values">
      <span class="g-total">{{ gMagnitude.toFixed(2) }}G</span>
      <span class="g-detail">Lat {{ latG.toFixed(2) }} | Long {{ longG.toFixed(2) }} m/s²</span>
    </div>
  </div>
</template>

<style scoped>
.gforce-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.label {
  font-size: 10px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 1px;
  font-weight: 600;
}

.g-values {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.g-total {
  font-size: 18px;
  font-weight: 700;
  color: #ff9800;
  font-family: monospace;
}

.g-detail {
  font-size: 10px;
  color: var(--text-muted);
  font-family: monospace;
}
</style>
