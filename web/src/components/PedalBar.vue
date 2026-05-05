<script setup lang="ts">
const props = defineProps<{
  label: string
  value: number
  max: number
  color: string
}>()
</script>

<template>
  <div class="pedal">
    <span class="label">{{ label }}</span>
    <div class="bar-track">
      <div
        class="bar-fill"
        :style="{ height: Math.min(value / max * 100, 100) + '%', background: color }"
      ></div>
    </div>
    <span class="value" :style="{ color }">{{ Math.round(value) }}%</span>
  </div>
</template>

<style scoped>
.pedal {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.label {
  font-size: 10px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-weight: 600;
}

.bar-track {
  width: 36px;
  height: 140px;
  background: #1a1d27;
  border: 1px solid var(--border);
  border-radius: 4px;
  position: relative;
  overflow: hidden;
}

.bar-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  border-radius: 3px 3px 0 0;
  transition: height 0.05s linear;
}

.value {
  font-size: 14px;
  font-weight: 700;
  font-family: monospace;
}
</style>
