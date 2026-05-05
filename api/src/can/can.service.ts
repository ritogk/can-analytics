import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { CanFrame, CanIdSummary, parseAsc, summarizeIds } from './asc-parser';

@Injectable()
export class CanService implements OnModuleInit {
  private readonly logger = new Logger(CanService.name);
  private frames: CanFrame[] = [];
  private summaries: CanIdSummary[] = [];
  private framesByCanId = new Map<number, CanFrame[]>();
  private traceInfo = { totalFrames: 0, durationSec: 0, uniqueIds: 0, fileName: '' };

  onModuleInit() {
    const tracePath =
      process.env.TRACE_FILE || join(__dirname, '..', '..', '..', 'trace.asc');
    this.logger.log(`Loading trace file: ${tracePath}`);
    const content = readFileSync(tracePath, 'utf-8');
    this.loadContent(content, tracePath);
  }

  loadContent(content: string, name: string = 'uploaded') {
    this.frames = parseAsc(content);
    this.summaries = summarizeIds(this.frames);
    this.framesByCanId = new Map();

    for (const f of this.frames) {
      let arr = this.framesByCanId.get(f.canId);
      if (!arr) {
        arr = [];
        this.framesByCanId.set(f.canId, arr);
      }
      arr.push(f);
    }

    const duration =
      this.frames.length > 1
        ? this.frames[this.frames.length - 1].timestamp - this.frames[0].timestamp
        : 0;

    this.traceInfo = {
      totalFrames: this.frames.length,
      durationSec: Math.round(duration * 100) / 100,
      uniqueIds: this.summaries.length,
      fileName: name,
    };

    this.logger.log(
      `Loaded ${this.frames.length} frames, ${this.summaries.length} unique IDs from ${name}`,
    );
  }

  getSummary(): CanIdSummary[] {
    return this.summaries;
  }

  getTraceInfo() {
    return this.traceInfo;
  }

  getFrames(canId: number, maxPoints?: number) {
    const frames = this.framesByCanId.get(canId) || [];
    return this.downsample(frames, maxPoints);
  }

  getByteTimeSeries(canId: number, maxPoints?: number) {
    const frames = this.framesByCanId.get(canId) || [];
    const sampled = this.downsample(frames, maxPoints);
    if (sampled.length === 0) return { dlc: 0, timestamps: [], bytes: [] };

    const dlc = sampled[0].dlc;
    const timestamps = sampled.map((f) => f.timestamp);
    const bytes: number[][] = [];
    for (let i = 0; i < dlc; i++) {
      bytes.push(sampled.map((f) => f.data[i] ?? 0));
    }

    return { dlc, timestamps, bytes };
  }

  /**
   * Returns decoded vehicle signals sampled at a fixed interval.
   * Signal definitions from OpenDBC Honda DBC files.
   */
  getPlaybackData(intervalMs: number = 50) {
    const duration = this.traceInfo.durationSec;
    const stepSec = intervalMs / 1000;
    const numSamples = Math.ceil(duration / stepSec);

    // Helper: read big-endian unsigned from DBC start-bit notation
    // DBC start_bit for big-endian: bit number of MSB in the "visual" layout
    function readBE(data: number[], startBit: number, length: number): number {
      // Convert DBC big-endian start bit to byte/bit position
      const startByte = Math.floor(startBit / 8);
      const startBitInByte = startBit % 8;

      // For signals that fit cleanly in bytes (8, 16 bit aligned at bit 7, 15, etc.)
      if (startBitInByte === 7 && length === 8) {
        return data[startByte] ?? 0;
      }
      if (startBitInByte === 7 && length === 16) {
        return ((data[startByte] ?? 0) << 8) | (data[startByte + 1] ?? 0);
      }
      if (startBitInByte === 7 && length === 15) {
        return (((data[startByte] ?? 0) & 0x7F) << 8) | (data[startByte + 1] ?? 0);
      }
      if (startBitInByte === 7 && length === 10) {
        return (((data[startByte] ?? 0) & 0x03) << 8) | (data[startByte + 1] ?? 0);
      }

      // Generic bit extraction for big-endian DBC signals
      let value = 0;
      let bitsRead = 0;
      let byteIdx = startByte;
      let bitIdx = startBitInByte;
      while (bitsRead < length) {
        if (bitIdx < 0) {
          byteIdx++;
          bitIdx = 7;
        }
        const bit = ((data[byteIdx] ?? 0) >> bitIdx) & 1;
        value = (value << 1) | bit;
        bitIdx--;
        bitsRead++;
      }
      return value;
    }

    function toSigned16(val: number): number {
      return val >= 32768 ? val - 65536 : val;
    }

    const ids = {
      x156: this.framesByCanId.get(0x156) || [], // STEERING_SENSORS
      x158: this.framesByCanId.get(0x158) || [], // ENGINE_DATA (speed, RPM)
      x17c: this.framesByCanId.get(0x17c) || [], // POWERTRAIN_DATA (gas pedal, RPM, brake)
      x1a4: this.framesByCanId.get(0x1a4) || [], // VSA_STATUS (user brake)
      x1ab: this.framesByCanId.get(0x1ab) || [], // STEER_MOTOR_TORQUE
      x1d0: this.framesByCanId.get(0x1d0) || [], // WHEEL_SPEEDS
      x1ea: this.framesByCanId.get(0x1ea) || [], // VEHICLE_DYNAMICS (accel)
      x324: this.framesByCanId.get(0x324) || [], // CRUISE (HUD speed)
      x130: this.framesByCanId.get(0x130) || [], // GAS_PEDAL_2 (engine torque)
    };

    const cursors: Record<string, number> = {};
    for (const k of Object.keys(ids)) cursors[k] = 0;

    const timestamps: number[] = [];
    const rpm: number[] = [];
    const throttle: number[] = [];     // PEDAL_GAS from 0x17C
    const speed: number[] = [];        // XMISSION_SPEED from 0x158
    const steeringAngle: number[] = []; // STEER_ANGLE from 0x156
    const steeringRate: number[] = []; // STEER_ANGLE_RATE from 0x156
    const brake: number[] = [];        // USER_BRAKE from 0x1A4
    const brakePressed: number[] = []; // BRAKE_PRESSED from 0x17C
    const gasPressed: number[] = [];   // GAS_PRESSED from 0x17C
    const latAccel: number[] = [];     // from 0x1EA
    const longAccel: number[] = [];    // from 0x1EA
    const batteryVoltage: number[] = [];
    const engineTorque: number[] = []; // ENGINE_TORQUE_ESTIMATE from 0x130
    const engineTorqueReq: number[] = []; // ENGINE_TORQUE_REQUEST from 0x130
    const steerTorque: number[] = [];  // MOTOR_TORQUE from 0x1AB
    const wheelFL: number[] = [];
    const wheelFR: number[] = [];
    const wheelRL: number[] = [];
    const wheelRR: number[] = [];

    for (let i = 0; i < numSamples; i++) {
      const t = i * stepSec;
      timestamps.push(Math.round(t * 1000) / 1000);

      // Advance all cursors
      for (const [k, frames] of Object.entries(ids)) {
        while (cursors[k] < frames.length - 1 && frames[cursors[k] + 1].timestamp <= t) {
          cursors[k]++;
        }
      }

      // 0x156 STEERING_SENSORS:
      //   STEER_ANGLE = startBit 7, 16 bits, signed, scale -0.1
      //   STEER_ANGLE_RATE = startBit 23, 16 bits, signed, scale -1 deg/s
      const f156 = ids.x156[cursors['x156']];
      if (f156) {
        const rawAngle = (f156.data[0] << 8) | f156.data[1];
        steeringAngle.push(toSigned16(rawAngle) * -0.1);
        const rawRate = (f156.data[2] << 8) | f156.data[3];
        steeringRate.push(toSigned16(rawRate) * -1);
      } else {
        steeringAngle.push(0);
        steeringRate.push(0);
      }

      // 0x158 ENGINE_DATA:
      //   XMISSION_SPEED = startBit 7, 16 bits, unsigned, scale 0.01 kph
      //   XMISSION_SPEED2 = startBit 39, 16 bits, unsigned, scale 0.01 kph
      //   Note: ENGINE_RPM at Byte2:3 is 0 on Fit GK — use 0x17C instead
      const f158 = ids.x158[cursors['x158']];
      if (f158) {
        const rawSpeed = (f158.data[0] << 8) | f158.data[1];
        speed.push(Math.round(rawSpeed * 0.01 * 10) / 10);
      } else {
        speed.push(0);
      }

      // 0x17C POWERTRAIN_DATA:
      //   PEDAL_GAS = startBit 7, 8 bits, unsigned (0-255)
      //   ENGINE_RPM = startBit 23, 16 bits, unsigned, scale 1 rpm
      //   GAS_PRESSED = startBit 39, 1 bit (byte4 bit7)
      //   BRAKE_SWITCH = startBit 32, 1 bit (byte4 bit0)
      //   BRAKE_PRESSED = startBit 53, 1 bit (byte6 bit5)
      const f17c = ids.x17c[cursors['x17c']];
      if (f17c) {
        throttle.push(Math.round(f17c.data[0] / 255 * 100));
        const rawRpm = (f17c.data[2] << 8) | f17c.data[3];
        rpm.push(rawRpm);
        gasPressed.push((f17c.data[4] >> 7) & 1);
        brakePressed.push((f17c.data[6] >> 5) & 1);
      } else {
        throttle.push(0);
        rpm.push(0);
        gasPressed.push(0);
        brakePressed.push(0);
      }

      // 0x1A4 VSA_STATUS:
      //   USER_BRAKE = startBit 7, 16 bits, unsigned, scale 0.015625, offset -1.609375
      const f1a4 = ids.x1a4[cursors['x1a4']];
      if (f1a4) {
        const raw = (f1a4.data[0] << 8) | f1a4.data[1];
        brake.push(Math.round((raw * 0.015625 - 1.609375) * 100) / 100);
      } else {
        brake.push(0);
      }

      // 0x1D0 WHEEL_SPEEDS:
      //   FL = startBit 7, 15 bits, scale 0.01 kph
      //   FR = startBit 8, 15 bits, scale 0.01 kph
      //   RL = startBit 25, 15 bits, scale 0.01 kph
      //   RR = startBit 42, 15 bits, scale 0.01 kph
      const f1d0 = ids.x1d0[cursors['x1d0']];
      if (f1d0) {
        // 15-bit values: mask off top bit of first byte
        const fl = ((f1d0.data[0] & 0x7F) << 8 | f1d0.data[1]) * 0.01;
        const fr = ((f1d0.data[2] & 0x7F) << 8 | f1d0.data[3]) * 0.01;
        const rl = ((f1d0.data[4] & 0x7F) << 8 | f1d0.data[5]) * 0.01;
        // RR: startBit 42 = byte5 bit2..byte6
        const rr = (((f1d0.data[5] & 0x03) << 8) | f1d0.data[6]) * 0.01;
        wheelFL.push(Math.round(fl * 10) / 10);
        wheelFR.push(Math.round(fr * 10) / 10);
        wheelRL.push(Math.round(rl * 10) / 10);
        wheelRR.push(Math.round(rr * 10) / 10);
      } else {
        wheelFL.push(0); wheelFR.push(0); wheelRL.push(0); wheelRR.push(0);
      }

      // 0x1EA VEHICLE_DYNAMICS:
      //   LAT_ACCEL = startBit 7, 16 bits, signed, scale 0.0015 m/s²
      //   LONG_ACCEL = startBit 23, 16 bits, signed, scale 0.0015 m/s²
      const f1ea = ids.x1ea[cursors['x1ea']];
      if (f1ea) {
        const rawLat = toSigned16((f1ea.data[0] << 8) | f1ea.data[1]);
        latAccel.push(Math.round(rawLat * 0.0015 * 1000) / 1000);
        const rawLong = toSigned16((f1ea.data[2] << 8) | f1ea.data[3]);
        longAccel.push(Math.round(rawLong * 0.0015 * 1000) / 1000);
      } else {
        latAccel.push(0);
        longAccel.push(0);
      }

      // 0x324: On Fit GK, Byte0 (114-123) is likely battery voltage * 10
      // Not HUD_SPEED_KPH as on Civic/CR-V
      const f324 = ids.x324[cursors['x324']];
      batteryVoltage.push(f324 ? Math.round(f324.data[0] * 0.1 * 10) / 10 : 0);

      // 0x130 GAS_PEDAL_2:
      //   ENGINE_TORQUE_ESTIMATE = startBit 7, 16 bits, signed, Nm
      //   ENGINE_TORQUE_REQUEST = startBit 23, 16 bits, signed, Nm
      const f130 = ids.x130[cursors['x130']];
      if (f130) {
        engineTorque.push(toSigned16((f130.data[0] << 8) | f130.data[1]));
        engineTorqueReq.push(toSigned16((f130.data[2] << 8) | f130.data[3]));
      } else {
        engineTorque.push(0);
        engineTorqueReq.push(0);
      }

      // 0x1AB STEER_MOTOR_TORQUE: MOTOR_TORQUE = startBit 1, 10 bits
      // (Byte0 bits 1:0 << 8) | Byte1
      const f1ab = ids.x1ab[cursors['x1ab']];
      steerTorque.push(f1ab ? ((f1ab.data[0] & 0x03) << 8) | f1ab.data[1] : 0);
    }

    // Compute data density: check if any frame exists within ±threshold of each sample time
    const dataPresent: number[] = [];
    {
      const mainFrames = ids.x17c;
      const threshold = stepSec * 2; // allow 2x the sample interval
      let cursor = 0;
      for (let i = 0; i < numSamples; i++) {
        const t = i * stepSec;
        // Advance cursor to nearest frame
        while (cursor < mainFrames.length - 1 && mainFrames[cursor + 1].timestamp <= t) {
          cursor++;
        }
        // Check if nearest frame is within threshold
        const nearest = mainFrames[cursor];
        const hasData = nearest && Math.abs(nearest.timestamp - t) < threshold;
        dataPresent.push(hasData ? 1 : 0);
      }
    }

    return {
      intervalMs,
      durationSec: duration,
      numSamples,
      timestamps,
      dataPresent,
      signals: {
        rpm,
        throttle,
        speed,
        steeringAngle,
        steeringRate,
        brake,
        brakePressed,
        gasPressed,
        latAccel,
        longAccel,
        batteryVoltage,
        engineTorque,
        engineTorqueReq,
        steerTorque,
        wheelFL,
        wheelFR,
        wheelRL,
        wheelRR,
      },
    };
  }

  private downsample<T>(arr: T[], maxPoints?: number): T[] {
    if (!maxPoints || arr.length <= maxPoints) return arr;
    const step = arr.length / maxPoints;
    const result: T[] = [];
    for (let i = 0; i < maxPoints; i++) {
      result.push(arr[Math.floor(i * step)]);
    }
    return result;
  }
}
