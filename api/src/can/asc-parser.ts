export interface CanFrame {
  timestamp: number;
  canId: number;
  canIdHex: string;
  dlc: number;
  data: number[];
  dataHex: string;
}

export interface CanIdSummary {
  canId: number;
  canIdHex: string;
  count: number;
  dlc: number;
  avgIntervalMs: number | null;
  rateHz: number | null;
  uniquePayloads: number;
  variability: number;
  firstDataSample: string;
}

const FRAME_RE =
  /\s+([\d.]+)\s+\d+\s+([0-9a-fA-F]+)\s+Rx\s+d\s+(\d+)\s+((?:[0-9a-fA-F]{2}\s*)+)/;

export function parseAsc(content: string): CanFrame[] {
  const frames: CanFrame[] = [];
  for (const line of content.split('\n')) {
    const m = FRAME_RE.exec(line);
    if (!m) continue;
    const data = m[4]
      .trim()
      .split(/\s+/)
      .map((b) => parseInt(b, 16));
    frames.push({
      timestamp: parseFloat(m[1]),
      canId: parseInt(m[2], 16),
      canIdHex: `0x${parseInt(m[2], 16).toString(16).toUpperCase().padStart(3, '0')}`,
      dlc: parseInt(m[3]),
      data,
      dataHex: data.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' '),
    });
  }
  return frames;
}

export function summarizeIds(frames: CanFrame[]): CanIdSummary[] {
  const grouped = new Map<number, CanFrame[]>();
  for (const f of frames) {
    let arr = grouped.get(f.canId);
    if (!arr) {
      arr = [];
      grouped.set(f.canId, arr);
    }
    arr.push(f);
  }

  const summaries: CanIdSummary[] = [];
  for (const [canId, group] of grouped) {
    let avgIntervalMs: number | null = null;
    if (group.length > 1) {
      let sum = 0;
      for (let i = 1; i < group.length; i++) {
        sum += group[i].timestamp - group[i - 1].timestamp;
      }
      avgIntervalMs = (sum / (group.length - 1)) * 1000;
    }

    const uniquePayloads = new Set(group.map((f) => f.dataHex)).size;

    summaries.push({
      canId,
      canIdHex: `0x${canId.toString(16).toUpperCase().padStart(3, '0')}`,
      count: group.length,
      dlc: group[0].dlc,
      avgIntervalMs,
      rateHz: avgIntervalMs ? 1000 / avgIntervalMs : null,
      uniquePayloads,
      variability: (uniquePayloads / group.length) * 100,
      firstDataSample: group[0].dataHex,
    });
  }

  return summaries.sort((a, b) => b.count - a.count);
}
