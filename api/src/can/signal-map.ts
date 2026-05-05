export interface SignalDefinition {
  name: string;
  description: string;
  category: 'powertrain' | 'chassis' | 'body' | 'info' | 'unknown';
  signals: {
    label: string;
    startByte: number;
    lengthBytes: number;
    endian: 'big' | 'little';
    scale: number;
    offset: number;
    unit: string;
    min?: number;
    max?: number;
  }[];
  confidence: 'high' | 'medium' | 'low';
  notes: string;
}

/**
 * Honda Fit GK F-CAN signal map.
 *
 * These mappings are derived from analyzing actual data patterns in the trace file:
 * - Byte value ranges, unique value counts, and change patterns
 * - Correlation between related IDs
 * - Typical Honda CAN conventions
 *
 * Confidence levels:
 * - high: strong data pattern match + consistent with known Honda conventions
 * - medium: data pattern is plausible but not fully verified
 * - low: educated guess based on limited data variation
 */
export const SIGNAL_MAP: Record<number, SignalDefinition> = {
  0x091: {
    name: 'Engine',
    description: 'Engine RPM and related data from ECU',
    category: 'powertrain',
    signals: [
      {
        label: 'Engine RPM (est.)',
        startByte: 2,
        lengthBytes: 2,
        endian: 'big',
        scale: 1,
        offset: 0,
        unit: 'raw',
        notes: 'Word[2:3] range=49571, likely RPM * some factor',
      } as any,
    ],
    confidence: 'medium',
    notes:
      'Byte0-1: slow-changing status flags. Byte2-4: rapidly changing — likely RPM/engine load. Byte5-6: always 0. Byte7: rolling counter (0-63).',
  },
  0x130: {
    name: 'Throttle / Accelerator',
    description: 'Throttle position and accelerator pedal',
    category: 'powertrain',
    signals: [
      {
        label: 'Accelerator Position',
        startByte: 1,
        lengthBytes: 1,
        endian: 'big',
        scale: 0.392,
        offset: 0,
        unit: '%',
      },
    ],
    confidence: 'medium',
    notes:
      'Byte1: 220 unique values (0-255), highest variability among single bytes — strong candidate for accelerator pedal position. Byte0: mode flags (0x00/0xFF). Byte3: intermittent changes. Byte7: rolling counter.',
  },
  0x156: {
    name: 'Vehicle Speed',
    description: 'Vehicle speed sensor data',
    category: 'chassis',
    signals: [
      {
        label: 'Speed (est.)',
        startByte: 0,
        lengthBytes: 2,
        endian: 'big',
        scale: 0.01,
        offset: 0,
        unit: 'km/h (raw)',
      },
    ],
    confidence: 'medium',
    notes:
      'Word[0:1] range=3735 (61792-65527). High value near 0xFFFF when stationary suggests inverted or offset encoding. Byte3: 26 unique values, may be secondary speed. Byte4: constant 0x07. Byte5: rolling counter.',
  },
  0x158: {
    name: 'Steering Angle',
    description: 'Steering wheel angle sensor',
    category: 'chassis',
    signals: [
      {
        label: 'Steering Angle',
        startByte: 0,
        lengthBytes: 2,
        endian: 'big',
        scale: 0.1,
        offset: -32768,
        unit: 'deg',
      },
    ],
    confidence: 'medium',
    notes:
      'Word[0:1] range=1446. Symmetric structure: Byte0-1 mirrors Byte4-5 (same range). Typical pattern for steering angle with redundant signal. Byte6: flags. Byte7: rolling counter.',
  },
  0x17c: {
    name: 'Engine Temperature',
    description: 'Engine coolant and oil temperature',
    category: 'powertrain',
    signals: [
      {
        label: 'Coolant Temp (est.)',
        startByte: 2,
        lengthBytes: 2,
        endian: 'big',
        scale: 0.1,
        offset: -40,
        unit: '\u00b0C',
      },
    ],
    confidence: 'medium',
    notes:
      'Word[2:3] range=1177 (645-1822). Byte2: slow change (4 unique), Byte3: 120 unique — consistent with gradually changing temperature. Byte4: flag (0x30/0x31). Byte7: rolling counter.',
  },
  0x1a4: {
    name: 'Brake',
    description: 'Brake pedal and brake system status',
    category: 'chassis',
    signals: [
      {
        label: 'Brake Pedal',
        startByte: 1,
        lengthBytes: 1,
        endian: 'big',
        scale: 1,
        offset: 0,
        unit: 'raw',
      },
    ],
    confidence: 'medium',
    notes:
      'Byte1: range 0x66-0x9A (102-154), 6 unique values — consistent with discrete brake pressure levels. All other bytes constant except Byte7 (counter).',
  },
  0x1a6: {
    name: 'Transmission',
    description: 'Gear position and CVT/AT status',
    category: 'powertrain',
    signals: [
      {
        label: 'Gear Position',
        startByte: 3,
        lengthBytes: 1,
        endian: 'big',
        scale: 1,
        offset: 0,
        unit: 'raw',
      },
    ],
    confidence: 'medium',
    notes:
      'Byte0: 0xC0/0xC4 (status). Byte2: 0x00/0x40 (flag). Byte3: range 0x50-0x55 (6 unique) — discrete values typical for gear selector. Byte4: 7 unique. Byte7: counter.',
  },
  0x1ab: {
    name: 'Cruise / Speed Control',
    description: 'Cruise control or speed limiter status',
    category: 'chassis',
    signals: [],
    confidence: 'low',
    notes:
      'Byte0: 3 unique (0-9), Byte1: 14 unique (0-251). Low DLC (3). Intermittent data suggest control system status.',
  },
  0x1ac: {
    name: 'VSA / Stability',
    description: 'Vehicle stability assist status',
    category: 'chassis',
    signals: [],
    confidence: 'low',
    notes:
      'Byte0-1: constant 0x7FFF. All other bytes constant except Byte7 (counter). Very static — likely status/flag message.',
  },
  0x1b0: {
    name: 'ABS / Wheel Speed',
    description: 'ABS module and wheel speed data',
    category: 'chassis',
    signals: [
      {
        label: 'ABS Status',
        startByte: 1,
        lengthBytes: 1,
        endian: 'big',
        scale: 1,
        offset: 0,
        unit: 'flag',
      },
    ],
    confidence: 'low',
    notes:
      'Mostly static. Byte0: constant 0x80. Byte1: 2 values (0x0F, 0x1F) — binary flag. Byte5: constant 0x01. Byte6: counter-like.',
  },
  0x1d0: {
    name: 'Wheel Speeds (individual)',
    description: 'Individual wheel speed sensors',
    category: 'chassis',
    signals: [
      {
        label: 'FL Wheel (est.)',
        startByte: 0,
        lengthBytes: 2,
        endian: 'big',
        scale: 0.01,
        offset: 0,
        unit: 'km/h',
      },
      {
        label: 'FR Wheel (est.)',
        startByte: 2,
        lengthBytes: 2,
        endian: 'big',
        scale: 0.01,
        offset: 0,
        unit: 'km/h',
      },
      {
        label: 'RL Wheel (est.)',
        startByte: 4,
        lengthBytes: 2,
        endian: 'big',
        scale: 0.01,
        offset: 0,
        unit: 'km/h',
      },
    ],
    confidence: 'medium',
    notes:
      '4 pairs of 2-byte values, each with similar ranges (Word pairs: 2610, 6032, 9464, 23224). Classic layout for 4 individual wheel speeds. Byte7 may include the 4th wheel + counter.',
  },
  0x1dc: {
    name: 'Engine Temp (mirror)',
    description: 'Engine temperature — mirrors 0x17C data',
    category: 'powertrain',
    signals: [],
    confidence: 'medium',
    notes:
      'Byte1-2 match 0x17C Byte2-3 pattern (same Word range 1177). Byte0: constant 0x02. Likely redundant temp broadcast from different ECU.',
  },
  0x1ea: {
    name: 'Brake Pressure',
    description: 'Brake master cylinder pressure or pedal force',
    category: 'chassis',
    signals: [
      {
        label: 'Brake Pressure (est.)',
        startByte: 0,
        lengthBytes: 2,
        endian: 'big',
        scale: 1,
        offset: 0,
        unit: 'raw',
      },
    ],
    confidence: 'low',
    notes:
      'Word[0:1] range=1965, Word[2:3] range=65383. Multiple variable bytes — may contain pressure + force. Byte4-6: always 0. Byte7: counter.',
  },
  0x221: {
    name: 'Meter / Instrument',
    description: 'Instrument cluster display data',
    category: 'body',
    signals: [
      {
        label: 'Display Value',
        startByte: 0,
        lengthBytes: 1,
        endian: 'big',
        scale: 1,
        offset: 0,
        unit: 'raw',
      },
    ],
    confidence: 'low',
    notes:
      'Byte0: 9 unique (0x1F-0x27). Byte2: constant 0x20. Low rate (7.1Hz). Typical for display/gauge update.',
  },
  0x255: {
    name: 'Clock / Timer',
    description: 'Time or date broadcast',
    category: 'info',
    signals: [],
    confidence: 'low',
    notes:
      'Byte0-3: small ranges (0-13), 4-5 unique each — look like time fields (hour/min/sec/day). Byte4-5: constant 0x55. Byte6-7: free-running counter (256 unique each).',
  },
  0x294: {
    name: 'Odometer',
    description: 'Odometer and trip meter',
    category: 'info',
    signals: [
      {
        label: 'Odometer (est.)',
        startByte: 3,
        lengthBytes: 3,
        endian: 'big',
        scale: 1,
        offset: 0,
        unit: 'km (raw)',
      },
    ],
    confidence: 'medium',
    notes:
      'Very static data. Byte1: constant 0x16. Word[4:5]=54385/54386 — large constant suggests mileage. Byte0: flag (0x00/0x20). Rate: 7.1Hz.',
  },
  0x324: {
    name: 'Battery / Electrical',
    description: 'Battery voltage and electrical system',
    category: 'powertrain',
    signals: [
      {
        label: 'Battery Voltage (est.)',
        startByte: 0,
        lengthBytes: 2,
        endian: 'big',
        scale: 0.01,
        offset: 0,
        unit: 'V (raw)',
      },
    ],
    confidence: 'low',
    notes:
      'Highest variability (86.8%). Byte0: 10 unique (0x72-0x7B ~114-123 → 11.4-12.3V @ 0.1 scale). Byte3: 242 unique. Byte7: counter.',
  },
  0x374: {
    name: 'Outside Temperature',
    description: 'Ambient/outside air temperature',
    category: 'body',
    signals: [
      {
        label: 'Outside Temp (est.)',
        startByte: 0,
        lengthBytes: 1,
        endian: 'big',
        scale: 0.5,
        offset: -40,
        unit: '\u00b0C',
      },
    ],
    confidence: 'low',
    notes:
      'Byte0: 3 unique (0x3F-0x45 → 63-69, at 0.5 scale - 40 = ~-8 to -3°C or raw value). All other bytes nearly constant. Rate: 2.9Hz.',
  },
  0x396: {
    name: 'A/C / Climate',
    description: 'Air conditioning and climate control',
    category: 'body',
    signals: [],
    confidence: 'low',
    notes:
      'Byte2: 6 unique (50-57), Byte3: 3 unique (63-69, mirrors 0x374). Byte4: constant 0x02. Rate: 2.9Hz.',
  },
  0x40c: {
    name: 'VIN / Identification',
    description: 'Vehicle identification broadcast',
    category: 'info',
    signals: [],
    confidence: 'medium',
    notes:
      'Byte1-6 contain ASCII-range values (0x30-0x39 = digits). First sample: 82 30 31 32 30 36 → "01206". Very likely VIN segment or part number broadcast.',
  },
};

export function getSignalMap(): Record<
  string,
  SignalDefinition & { canId: number; canIdHex: string }
> {
  const result: Record<
    string,
    SignalDefinition & { canId: number; canIdHex: string }
  > = {};
  for (const [idStr, def] of Object.entries(SIGNAL_MAP)) {
    const canId = Number(idStr);
    const hex = `0x${canId.toString(16).toUpperCase().padStart(3, '0')}`;
    result[hex] = { ...def, canId, canIdHex: hex };
  }
  return result;
}
