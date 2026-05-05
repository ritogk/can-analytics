<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { api, type CanIdSummary, type TraceInfo, type SignalMapping } from '@/api'
import ByteChart from '@/components/ByteChart.vue'

const traceInfo = ref<TraceInfo | null>(null)
const summaries = ref<CanIdSummary[]>([])
const signalMap = ref<Record<string, SignalMapping>>({})
const selectedId = ref<number | null>(null)
const sortKey = ref<keyof CanIdSummary>('count')
const sortAsc = ref(false)
const loading = ref(true)
const categoryFilter = ref<string>('all')

const CATEGORY_COLORS: Record<string, string> = {
  powertrain: '#ff9800',
  chassis: '#4caf50',
  body: '#9c27b0',
  info: '#00bcd4',
  unknown: '#666',
}

const CONFIDENCE_LABEL: Record<string, string> = {
  high: 'HIGH',
  medium: 'MED',
  low: 'LOW',
}

function getMapping(canIdHex: string): SignalMapping | undefined {
  return signalMap.value[canIdHex]
}

const sortedSummaries = computed(() => {
  const key = sortKey.value
  const dir = sortAsc.value ? 1 : -1
  let list = [...summaries.value]

  if (categoryFilter.value !== 'all') {
    list = list.filter((s) => {
      const m = getMapping(s.canIdHex)
      return m?.category === categoryFilter.value
    })
  }

  return list.sort((a, b) => {
    const av = a[key] ?? 0
    const bv = b[key] ?? 0
    return av < bv ? -dir : av > bv ? dir : 0
  })
})

const categories = computed(() => {
  const cats = new Set<string>()
  for (const s of summaries.value) {
    const m = getMapping(s.canIdHex)
    if (m) cats.add(m.category)
  }
  return ['all', ...Array.from(cats).sort()]
})

function toggleSort(key: keyof CanIdSummary) {
  if (sortKey.value === key) {
    sortAsc.value = !sortAsc.value
  } else {
    sortKey.value = key
    sortAsc.value = false
  }
}

function selectId(canId: number) {
  selectedId.value = selectedId.value === canId ? null : canId
}

const selectedMapping = computed(() => {
  if (selectedId.value === null) return null
  const hex = '0x' + selectedId.value.toString(16).toUpperCase().padStart(3, '0')
  return getMapping(hex) ?? null
})

onMounted(async () => {
  const [info, summary, smap] = await Promise.all([
    api.getTraceInfo(),
    api.getSummary(),
    api.getSignalMap(),
  ])
  traceInfo.value = info
  summaries.value = summary
  signalMap.value = smap
  loading.value = false
})
</script>

<template>
  <div v-if="loading" class="loading">Loading trace data...</div>
  <div v-else>
    <div class="info-bar" v-if="traceInfo">
      <div class="info-item">
        <span class="label">Frames</span>
        <span class="value">{{ traceInfo.totalFrames.toLocaleString() }}</span>
      </div>
      <div class="info-item">
        <span class="label">Duration</span>
        <span class="value">{{ traceInfo.durationSec }}s ({{ (traceInfo.durationSec / 60).toFixed(1) }}min)</span>
      </div>
      <div class="info-item">
        <span class="label">Unique IDs</span>
        <span class="value">{{ traceInfo.uniqueIds }}</span>
      </div>
      <div class="info-item">
        <span class="label">Mapped</span>
        <span class="value">{{ Object.keys(signalMap).length }} / {{ traceInfo.uniqueIds }}</span>
      </div>
    </div>

    <div class="filter-bar">
      <button
        v-for="cat in categories"
        :key="cat"
        :class="['filter-btn', { active: categoryFilter === cat }]"
        :style="cat !== 'all' ? { borderColor: CATEGORY_COLORS[cat] } : {}"
        @click="categoryFilter = cat"
      >
        {{ cat === 'all' ? 'All' : cat }}
      </button>
    </div>

    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th @click="toggleSort('canIdHex')" class="sortable">ID</th>
            <th class="name-col">Name</th>
            <th>Category</th>
            <th>Confidence</th>
            <th @click="toggleSort('count')" class="sortable">Count</th>
            <th @click="toggleSort('dlc')" class="sortable">DLC</th>
            <th @click="toggleSort('rateHz')" class="sortable">Rate (Hz)</th>
            <th @click="toggleSort('variability')" class="sortable">Variability</th>
            <th>Signals</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="s in sortedSummaries"
            :key="s.canId"
            :class="{ selected: selectedId === s.canId }"
            @click="selectId(s.canId)"
          >
            <td class="id-cell">{{ s.canIdHex }}</td>
            <td class="name-cell">
              <template v-if="getMapping(s.canIdHex)">
                {{ getMapping(s.canIdHex)!.name }}
                <div class="desc">{{ getMapping(s.canIdHex)!.description }}</div>
              </template>
              <span v-else class="unmapped">—</span>
            </td>
            <td>
              <span
                v-if="getMapping(s.canIdHex)"
                class="category-badge"
                :style="{ background: CATEGORY_COLORS[getMapping(s.canIdHex)!.category] + '22', color: CATEGORY_COLORS[getMapping(s.canIdHex)!.category], borderColor: CATEGORY_COLORS[getMapping(s.canIdHex)!.category] + '55' }"
              >
                {{ getMapping(s.canIdHex)!.category }}
              </span>
            </td>
            <td>
              <span
                v-if="getMapping(s.canIdHex)"
                :class="['confidence', getMapping(s.canIdHex)!.confidence]"
              >
                {{ CONFIDENCE_LABEL[getMapping(s.canIdHex)!.confidence] }}
              </span>
            </td>
            <td>{{ s.count.toLocaleString() }}</td>
            <td>{{ s.dlc }}</td>
            <td>{{ s.rateHz?.toFixed(1) ?? '-' }}</td>
            <td>
              <div class="variability-bar">
                <div class="bar-fill" :style="{ width: Math.min(s.variability, 100) + '%' }"></div>
                <span>{{ s.variability.toFixed(1) }}%</span>
              </div>
            </td>
            <td class="signals-cell">
              <template v-if="getMapping(s.canIdHex)?.signals?.length">
                <span v-for="sig in getMapping(s.canIdHex)!.signals" :key="sig.label" class="signal-tag">
                  {{ sig.label }} <small>(B{{ sig.startByte }}, {{ sig.unit }})</small>
                </span>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="selectedId !== null" class="detail-panel">
      <div class="detail-header">
        <h2>{{ '0x' + selectedId.toString(16).toUpperCase().padStart(3, '0') }}
          <template v-if="selectedMapping"> — {{ selectedMapping.name }}</template>
        </h2>
      </div>

      <div v-if="selectedMapping" class="mapping-detail">
        <div class="detail-row">
          <span class="detail-label">Description</span>
          <span>{{ selectedMapping.description }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Category</span>
          <span
            class="category-badge"
            :style="{ background: CATEGORY_COLORS[selectedMapping.category] + '22', color: CATEGORY_COLORS[selectedMapping.category], borderColor: CATEGORY_COLORS[selectedMapping.category] + '55' }"
          >{{ selectedMapping.category }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Confidence</span>
          <span :class="['confidence', selectedMapping.confidence]">{{ selectedMapping.confidence }}</span>
        </div>
        <div class="detail-row" v-if="selectedMapping.signals.length">
          <span class="detail-label">Signals</span>
          <div class="signal-list">
            <div v-for="sig in selectedMapping.signals" :key="sig.label" class="signal-detail">
              <strong>{{ sig.label }}</strong>
              — Byte{{ sig.startByte }}:{{ sig.startByte + sig.lengthBytes - 1 }}
              ({{ sig.endian.toUpperCase() }})
              × {{ sig.scale }} + {{ sig.offset }} {{ sig.unit }}
            </div>
          </div>
        </div>
        <div class="detail-row">
          <span class="detail-label">Analysis Notes</span>
          <span class="notes">{{ selectedMapping.notes }}</span>
        </div>
      </div>

      <h3>Byte Time Series</h3>
      <ByteChart :can-id="selectedId" />
    </div>
  </div>
</template>

<style scoped>
.loading {
  text-align: center;
  padding: 48px;
  color: var(--text-muted);
}

.info-bar {
  display: flex;
  gap: 16px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.info-item {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 10px 16px;
}

.info-item .label {
  color: var(--text-muted);
  font-size: 12px;
  display: block;
}

.info-item .value {
  font-size: 16px;
  font-weight: 600;
}

.filter-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.filter-btn {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text-muted);
  padding: 4px 12px;
  font-size: 12px;
  cursor: pointer;
  text-transform: capitalize;
}

.filter-btn.active {
  color: var(--text);
  background: var(--accent-dim);
  border-color: var(--accent);
}

.table-container {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

th,
td {
  padding: 8px 12px;
  text-align: right;
  white-space: nowrap;
  border-bottom: 1px solid var(--border);
}

th {
  background: #12141c;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

th.sortable {
  cursor: pointer;
}
th.sortable:hover {
  color: var(--accent);
}

td:first-child,
th:first-child {
  text-align: left;
}

.id-cell {
  color: var(--accent);
  font-weight: 600;
}

.name-cell {
  text-align: left;
  max-width: 200px;
}

.name-cell .desc {
  font-size: 11px;
  color: var(--text-muted);
  white-space: normal;
}

.unmapped {
  color: var(--text-muted);
}

.name-col {
  text-align: left;
}

.category-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 3px;
  border: 1px solid;
  text-transform: capitalize;
}

.confidence {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 3px;
}
.confidence.high {
  color: #4caf50;
  background: rgba(76, 175, 80, 0.15);
}
.confidence.medium {
  color: #ff9800;
  background: rgba(255, 152, 0, 0.15);
}
.confidence.low {
  color: #f44336;
  background: rgba(244, 67, 54, 0.15);
}

.signals-cell {
  text-align: left;
  white-space: normal;
  max-width: 250px;
}

.signal-tag {
  display: inline-block;
  background: rgba(79, 143, 247, 0.1);
  border: 1px solid rgba(79, 143, 247, 0.3);
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 11px;
  margin: 1px 2px;
}

.signal-tag small {
  color: var(--text-muted);
}

tr {
  cursor: pointer;
  transition: background 0.1s;
}
tr:hover {
  background: rgba(79, 143, 247, 0.05);
}
tr.selected {
  background: rgba(79, 143, 247, 0.12);
}

.variability-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 100px;
}

.bar-fill {
  height: 4px;
  background: var(--accent);
  border-radius: 2px;
  min-width: 2px;
  flex-shrink: 0;
  width: 60px;
}

.variability-bar span {
  font-size: 12px;
}

.detail-panel {
  margin-top: 20px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 16px;
}

.detail-header h2 {
  font-size: 16px;
  font-weight: 600;
  color: var(--accent);
  margin-bottom: 12px;
}

.detail-panel h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  margin: 16px 0 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.mapping-detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.detail-row {
  display: flex;
  gap: 12px;
  align-items: baseline;
}

.detail-label {
  color: var(--text-muted);
  font-size: 12px;
  min-width: 120px;
  flex-shrink: 0;
}

.signal-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.signal-detail {
  font-size: 13px;
}

.notes {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.5;
  white-space: normal;
}
</style>
