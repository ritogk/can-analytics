#!/usr/bin/env python3
"""Honda Fit GK F-CAN trace analyzer - CAN ID analysis tool."""

import re
from collections import Counter, defaultdict
from pathlib import Path

import pandas as pd

ASC_FILE = Path("trace.asc")


def parse_asc(filepath: Path) -> list[dict]:
    """Parse Vector ASC file and extract CAN frames."""
    frames = []
    pattern = re.compile(
        r"\s+([\d.]+)\s+\d+\s+([0-9a-fA-F]+)\s+Rx\s+d\s+(\d+)\s+((?:[0-9a-fA-F]{2}\s*)+)"
    )
    with open(filepath, "r") as f:
        for line in f:
            m = pattern.match(line)
            if m:
                timestamp = float(m.group(1))
                can_id = int(m.group(2), 16)
                dlc = int(m.group(3))
                data_bytes = bytes.fromhex(m.group(4).replace(" ", "").strip())
                frames.append(
                    {
                        "timestamp": timestamp,
                        "can_id": can_id,
                        "can_id_hex": f"0x{can_id:03X}",
                        "dlc": dlc,
                        "data": data_bytes,
                        "data_hex": " ".join(f"{b:02X}" for b in data_bytes),
                    }
                )
    return frames


def analyze_ids(frames: list[dict]) -> None:
    """Analyze and display CAN ID statistics."""
    df = pd.DataFrame(frames)
    total = len(df)
    duration = df["timestamp"].max() - df["timestamp"].min()

    print("=" * 70)
    print(f"  Honda Fit GK F-CAN Trace Analysis")
    print(f"  File: {ASC_FILE}")
    print(f"  Total frames: {total:,}")
    print(f"  Duration: {duration:.2f} sec ({duration/60:.1f} min)")
    print(f"  Unique CAN IDs: {df['can_id'].nunique()}")
    print("=" * 70)

    # ID frequency table
    id_stats = (
        df.groupby(["can_id_hex", "can_id"])
        .agg(
            count=("timestamp", "size"),
            dlc=("dlc", "first"),
            avg_interval_ms=("timestamp", lambda x: x.diff().mean() * 1000 if len(x) > 1 else None),
            first_data=("data_hex", "first"),
        )
        .sort_values("count", ascending=False)
        .reset_index()
    )

    print(f"\n{'ID':<10} {'Dec':<6} {'Count':>8} {'DLC':>4} {'Avg ms':>9} {'Rate Hz':>9}  {'First Data Sample'}")
    print("-" * 90)
    for _, row in id_stats.iterrows():
        rate = (1000 / row["avg_interval_ms"]) if row["avg_interval_ms"] and row["avg_interval_ms"] > 0 else 0
        print(
            f"{row['can_id_hex']:<10} {row['can_id']:<6} {row['count']:>8,} {row['dlc']:>4} "
            f"{row['avg_interval_ms']:>8.2f}ms {rate:>8.1f}Hz  {row['first_data']}"
        )

    # Data variability per ID (how many unique data payloads)
    print(f"\n{'ID':<10} {'Unique Payloads':>16} {'Total':>8} {'Variability':>12}")
    print("-" * 55)
    for _, row in id_stats.iterrows():
        subset = df[df["can_id"] == row["can_id"]]
        unique_payloads = subset["data_hex"].nunique()
        variability = unique_payloads / len(subset) * 100
        print(
            f"{row['can_id_hex']:<10} {unique_payloads:>16,} {len(subset):>8,} {variability:>10.1f}%"
        )

    # Known Honda Fit GK CAN IDs (common ones)
    known_ids = {
        0x091: "Engine RPM / Speed (ECU)",
        0x130: "Throttle / Accelerator",
        0x156: "Vehicle Speed",
        0x158: "Steering Angle",
        0x17C: "Engine Coolant / Temp",
        0x1A4: "Brake Pedal",
        0x1A6: "Transmission / Gear",
        0x1B0: "ABS / Wheel Speed",
        0x1D0: "Climate / HVAC",
        0x294: "Odometer / Trip",
    }

    print("\n\n--- Possible ID Mapping (Honda Fit GK F-CAN reference) ---")
    print(f"{'ID':<10} {'Known/Guessed Function':<40} {'In Trace?'}")
    print("-" * 60)
    all_ids = set(df["can_id"].unique())
    for cid, desc in sorted(known_ids.items()):
        present = "YES" if cid in all_ids else "no"
        print(f"0x{cid:03X}      {desc:<40} {present}")

    # Export CSV for further analysis
    csv_path = Path("can_id_summary.csv")
    id_stats.to_csv(csv_path, index=False)
    print(f"\nSummary exported to: {csv_path}")

    # Export raw frames
    raw_csv = Path("can_frames.csv")
    df.drop(columns=["data"]).to_csv(raw_csv, index=False)
    print(f"Raw frames exported to: {raw_csv}")


if __name__ == "__main__":
    print("Parsing ASC file...")
    frames = parse_asc(ASC_FILE)
    print(f"Parsed {len(frames):,} frames.")
    analyze_ids(frames)
