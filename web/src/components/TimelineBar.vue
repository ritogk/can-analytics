<script setup lang="ts">
import { ref, computed } from 'vue'

const props = defineProps<{
  progress: number
  duration: number
  dataPresent?: number[]
}>()

const emit = defineEmits<{
  seek: [ratio: number]
}>()

const trackRef = ref<HTMLDivElement>()
let dragging = false

// Compute gap regions as CSS gradient
const gapGradient = computed(() => {
  if (!props.dataPresent || props.dataPresent.length === 0) return ''
  const len = props.dataPresent.length
  const segments: string[] = []
  let inGap = false
  let gapStart = 0

  for (let i = 0; i <= len; i++) {
    const isGap = i < len ? props.dataPresent[i] === 0 : false
    if (isGap && !inGap) {
      gapStart = i / len * 100
      inGap = true
    } else if (!isGap && inGap) {
      const gapEnd = i / len * 100
      segments.push(`transparent ${gapStart}%, rgba(244,67,54,0.35) ${gapStart}%, rgba(244,67,54,0.35) ${gapEnd}%, transparent ${gapEnd}%`)
      inGap = false
    }
  }

  if (segments.length === 0) return ''
  return `linear-gradient(to right, ${segments.join(', ')})`
})

function handlePointer(e: MouseEvent) {
  if (!trackRef.value) return
  const rect = trackRef.value.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  emit('seek', ratio)
}

function onDown(e: MouseEvent) {
  dragging = true
  handlePointer(e)
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
}

function onMove(e: MouseEvent) {
  if (dragging) handlePointer(e)
}

function onUp() {
  dragging = false
  window.removeEventListener('mousemove', onMove)
  window.removeEventListener('mouseup', onUp)
}
</script>

<template>
  <div class="timeline" ref="trackRef" @mousedown="onDown">
    <div class="track">
      <div v-if="gapGradient" class="gap-layer" :style="{ background: gapGradient }"></div>
      <div class="fill" :style="{ width: progress * 100 + '%' }"></div>
      <div class="thumb" :style="{ left: progress * 100 + '%' }"></div>
    </div>
  </div>
</template>

<style scoped>
.timeline {
  flex: 1;
  cursor: pointer;
  padding: 8px 0;
  user-select: none;
}

.track {
  height: 6px;
  background: #2a2d3a;
  border-radius: 3px;
  position: relative;
}

.gap-layer {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: 3px;
  z-index: 0;
}

.fill {
  height: 100%;
  background: var(--accent);
  border-radius: 3px;
  transition: width 0.03s linear;
  position: relative;
  z-index: 1;
  opacity: 0.8;
}

.thumb {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  background: var(--accent);
  border: 2px solid var(--bg);
  border-radius: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 0 0 4px rgba(79, 143, 247, 0.5);
  z-index: 2;
}
</style>
