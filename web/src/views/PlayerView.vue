<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { api, type PlaybackData } from '@/api'
import GaugeSvg from '@/components/GaugeSvg.vue'
import SteeringWheel from '@/components/SteeringWheel.vue'
import PedalBar from '@/components/PedalBar.vue'
import GForceBall from '@/components/GForceBall.vue'
import TimelineBar from '@/components/TimelineBar.vue'

const data = ref<PlaybackData | null>(null)
const loading = ref(true)
const playbackPos = ref(0) // float position (fractional sample index)
const playing = ref(false)
const playbackSpeed = ref(1)
let animFrame = 0
let lastTime = 0

const speeds = [0.25, 0.5, 1, 2, 4, 8]

const currentIndex = computed(() => Math.floor(playbackPos.value))

const current = computed(() => {
  if (!data.value) return null
  const i = currentIndex.value
  const s = data.value.signals
  return {
    time: data.value.timestamps[i] ?? 0,
    rpm: s.rpm[i] ?? 0,
    throttle: s.throttle[i] ?? 0,
    speed: s.speed[i] ?? 0,
    steeringAngle: s.steeringAngle[i] ?? 0,
    steeringRate: s.steeringRate[i] ?? 0,
    brake: s.brake[i] ?? 0,
    brakePressed: s.brakePressed[i] ?? 0,
    gasPressed: s.gasPressed[i] ?? 0,
    latAccel: s.latAccel[i] ?? 0,
    longAccel: s.longAccel[i] ?? 0,
    batteryVoltage: s.batteryVoltage[i] ?? 0,
    engineTorque: s.engineTorque[i] ?? 0,
    engineTorqueReq: s.engineTorqueReq[i] ?? 0,
    steerTorque: s.steerTorque[i] ?? 0,
    wheelFL: s.wheelFL[i] ?? 0,
    wheelFR: s.wheelFR[i] ?? 0,
    wheelRL: s.wheelRL[i] ?? 0,
    wheelRR: s.wheelRR[i] ?? 0,
    hasData: !!(data.value.dataPresent?.[i]),
  }
})

const progress = computed(() => {
  if (!data.value) return 0
  return playbackPos.value / (data.value.numSamples - 1)
})

function togglePlay() {
  cancelAnimationFrame(animFrame)
  playing.value = !playing.value
  if (playing.value) {
    lastTime = 0
    animFrame = requestAnimationFrame(tick)
  }
}

function tick(now: number) {
  if (!playing.value || !data.value) return
  if (lastTime === 0) {
    lastTime = now
    animFrame = requestAnimationFrame(tick)
    return
  }
  const elapsed = (now - lastTime) * playbackSpeed.value
  lastTime = now
  const stepsToAdvance = Math.min(elapsed / data.value.intervalMs, 10)
  const newPos = playbackPos.value + stepsToAdvance
  if (newPos >= data.value.numSamples - 1) {
    playbackPos.value = data.value.numSamples - 1
    playing.value = false
    return
  }
  playbackPos.value = newPos
  animFrame = requestAnimationFrame(tick)
}

function seek(ratio: number) {
  if (!data.value) return
  playbackPos.value = ratio * (data.value.numSamples - 1)
}

function restart() {
  playbackPos.value = 0
  playing.value = false
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  const ms = Math.floor((sec % 1) * 10)
  return `${m}:${s.toString().padStart(2, '0')}.${ms}`
}

function cycleSpeed() {
  const idx = speeds.indexOf(playbackSpeed.value)
  playbackSpeed.value = speeds[(idx + 1) % speeds.length]
}

onMounted(async () => {
  data.value = await api.getPlayback(50)
  loading.value = false
})

onUnmounted(() => {
  cancelAnimationFrame(animFrame)
})
</script>

<template>
  <div v-if="loading" class="loading">Loading playback data...</div>
  <div v-else-if="current" class="player">
    <!-- Source info -->
    <div class="source-info">Signal definitions from OpenDBC (honda_civic/crv DBC files)</div>

    <!-- Data gap overlay -->
    <div v-if="!current.hasData" class="gap-overlay">
      <div class="gap-message">NO DATA — recording gap</div>
    </div>

    <div class="instruments" :class="{ dimmed: !current.hasData }">
      <!-- Row 1: Gauges + Steering + Pedals -->
      <div class="row-main">
        <!-- Left: Gauges -->
        <div class="gauge-column">
          <GaugeSvg label="RPM" :value="current.rpm" :min="0" :max="8000" unit="rpm" :ticks="9" color="#ff6384" />
          <GaugeSvg label="SPEED" :value="current.speed" :min="0" :max="200" unit="km/h" :ticks="11" color="#4f8ff7" />
        </div>

        <!-- Center: Steering + indicators -->
        <div class="center-column">
          <SteeringWheel :angle="current.steeringAngle" />
          <div class="indicator-row">
            <div :class="['indicator', { active: current.gasPressed }]" style="--ind-color: #4caf50">GAS</div>
            <div :class="['indicator', { active: current.brakePressed }]" style="--ind-color: #f44336">BRAKE</div>
          </div>
        </div>

        <!-- G-Force ball -->
        <GForceBall :lat-g="current.latAccel" :long-g="current.longAccel" />

        <!-- Right: Pedals -->
        <div class="pedal-column">
          <PedalBar label="GAS" :value="current.throttle" :max="100" color="#4caf50" />
          <PedalBar label="BRAKE" :value="Math.min(current.brake * 30, 100)" :max="100" color="#f44336" />
        </div>
      </div>

      <!-- Row 2: Info boxes -->
      <div class="info-row">
        <div class="info-box">
          <span class="info-label">Torque Est</span>
          <span class="info-value" :style="{ color: current.engineTorque > 0 ? '#4caf50' : '#f44336' }">{{ current.engineTorque }}<small>Nm</small></span>
        </div>
        <div class="info-box">
          <span class="info-label">Torque Req</span>
          <span class="info-value">{{ current.engineTorqueReq }}<small>Nm</small></span>
        </div>
        <div class="info-box">
          <span class="info-label">Steer Rate</span>
          <span class="info-value">{{ current.steeringRate }}<small>°/s</small></span>
        </div>
        <div class="info-box">
          <span class="info-label">EPS Torque</span>
          <span class="info-value">{{ current.steerTorque }}</span>
        </div>
        <div class="info-box">
          <span class="info-label">Battery</span>
          <span class="info-value">{{ current.batteryVoltage }}<small>V</small></span>
        </div>
        <div class="info-box">
          <span class="info-label">Time</span>
          <span class="info-value time-val">{{ formatTime(current.time) }}</span>
        </div>
      </div>

      <!-- Row 3: Wheel speeds -->
      <div class="wheel-speeds">
        <div class="wheel-row">
          <div class="wheel-box">FL: {{ current.wheelFL.toFixed(1) }}</div>
          <div class="wheel-box">FR: {{ current.wheelFR.toFixed(1) }}</div>
        </div>
        <div class="wheel-row">
          <div class="wheel-box">RL: {{ current.wheelRL.toFixed(1) }}</div>
          <div class="wheel-box">RR: {{ current.wheelRR.toFixed(1) }}</div>
        </div>
      </div>
    </div>

    <!-- Timeline -->
    <div class="controls">
      <button class="ctrl-btn" @click="restart" title="Restart">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" transform="scale(-1,1) translate(-24,0)"/></svg>
      </button>
      <button class="ctrl-btn play-btn" @click="togglePlay">
        <svg v-if="!playing" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
      </button>
      <button class="ctrl-btn speed-btn" @click="cycleSpeed" :title="`Speed: ${playbackSpeed}x`">
        {{ playbackSpeed }}x
      </button>
      <TimelineBar :progress="progress" :duration="data!.durationSec" :data-present="data!.dataPresent" @seek="seek" />
      <span class="time-display">{{ formatTime(current.time) }} / {{ formatTime(data!.durationSec) }}</span>
    </div>
  </div>
</template>

<style scoped>
.loading {
  text-align: center;
  padding: 48px;
  color: var(--text-muted);
}

.gap-overlay {
  text-align: center;
  padding: 8px;
}

.gap-message {
  display: inline-block;
  background: rgba(244, 67, 54, 0.15);
  border: 1px solid rgba(244, 67, 54, 0.4);
  color: #f44336;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 20px;
  border-radius: 4px;
  letter-spacing: 1px;
}

.instruments.dimmed {
  opacity: 0.3;
  transition: opacity 0.2s;
}

.source-info {
  font-size: 11px;
  color: var(--text-muted);
  text-align: center;
  margin-bottom: 8px;
  opacity: 0.6;
}

.player {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1000px;
  margin: 0 auto;
}

.instruments {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.row-main {
  display: flex;
  gap: 20px;
  justify-content: center;
  align-items: flex-start;
}

.gauge-column {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
}

.center-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.info-row {
  display: flex;
  gap: 8px;
  justify-content: center;
  flex-wrap: wrap;
}

.info-box {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 12px;
  text-align: center;
  min-width: 75px;
}

.info-label {
  display: block;
  font-size: 9px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.info-value {
  font-size: 16px;
  font-weight: 700;
}

.info-value small {
  font-size: 10px;
  color: var(--text-muted);
  margin-left: 2px;
}

.time-val {
  font-size: 13px;
}

.indicator-row {
  display: flex;
  gap: 10px;
}

.indicator {
  font-size: 11px;
  font-weight: 700;
  padding: 4px 14px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text-muted);
  transition: all 0.1s;
}

.indicator.active {
  background: color-mix(in srgb, var(--ind-color) 25%, transparent);
  color: var(--ind-color);
  border-color: var(--ind-color);
  box-shadow: 0 0 8px color-mix(in srgb, var(--ind-color) 30%, transparent);
}

.pedal-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: center;
}

.accel-value {
  font-size: 12px;
  font-family: monospace;
  min-width: 100px;
  text-align: right;
}

.wheel-speeds {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
}

.wheel-row {
  display: flex;
  gap: 40px;
}

.wheel-box {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 4px 12px;
  font-size: 12px;
  color: var(--text-muted);
  min-width: 120px;
  text-align: center;
}

.controls {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 16px;
}

.ctrl-btn {
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  cursor: pointer;
  padding: 6px 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ctrl-btn:hover {
  background: var(--accent-dim);
  border-color: var(--accent);
}

.play-btn {
  width: 40px;
  height: 40px;
}

.speed-btn {
  font-size: 12px;
  font-weight: 600;
  min-width: 40px;
  font-family: inherit;
}

.time-display {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  margin-left: auto;
}
</style>
