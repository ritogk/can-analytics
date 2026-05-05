import axios from 'axios'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
})

export interface CanIdSummary {
  canId: number
  canIdHex: string
  count: number
  dlc: number
  avgIntervalMs: number | null
  rateHz: number | null
  uniquePayloads: number
  variability: number
  firstDataSample: string
}

export interface TraceInfo {
  totalFrames: number
  durationSec: number
  uniqueIds: number
  fileName: string
}

export interface ByteTimeSeries {
  dlc: number
  timestamps: number[]
  bytes: number[][]
}

export interface SignalDef {
  label: string
  startByte: number
  lengthBytes: number
  endian: 'big' | 'little'
  scale: number
  offset: number
  unit: string
}

export interface SignalMapping {
  canId: number
  canIdHex: string
  name: string
  description: string
  category: 'powertrain' | 'chassis' | 'body' | 'info' | 'unknown'
  signals: SignalDef[]
  confidence: 'high' | 'medium' | 'low'
  notes: string
}

export interface PlaybackData {
  intervalMs: number
  durationSec: number
  numSamples: number
  timestamps: number[]
  dataPresent: number[]
  signals: {
    rpm: number[]
    throttle: number[]
    speed: number[]
    steeringAngle: number[]
    steeringRate: number[]
    brake: number[]
    brakePressed: number[]
    gasPressed: number[]
    latAccel: number[]
    longAccel: number[]
    batteryVoltage: number[]
    engineTorque: number[]
    engineTorqueReq: number[]
    steerTorque: number[]
    wheelFL: number[]
    wheelFR: number[]
    wheelRL: number[]
    wheelRR: number[]
  }
}

export const api = {
  getTraceInfo: () => client.get<TraceInfo>('/can/trace-info').then((r) => r.data),
  getSummary: () => client.get<CanIdSummary[]>('/can/summary').then((r) => r.data),
  getSignalMap: () =>
    client.get<Record<string, SignalMapping>>('/can/signal-map').then((r) => r.data),
  getPlayback: (intervalMs = 50) =>
    client.get<PlaybackData>('/can/playback', { params: { interval: intervalMs } }).then((r) => r.data),
  getByteTimeSeries: (canId: string, downsample = 2000) =>
    client
      .get<ByteTimeSeries>(`/can/ids/${canId}/bytes`, { params: { downsample } })
      .then((r) => r.data),
  uploadTrace: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return client.post<TraceInfo>('/can/upload', form).then((r) => r.data)
  },
}
