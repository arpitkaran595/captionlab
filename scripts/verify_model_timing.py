import os
import sys
import json
import time
import subprocess
import difflib

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT_DIR, "python"))

try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except Exception:
    pass

CITRINE_WAV = os.path.join(ROOT_DIR, "data", "temp", "citrine_benchmark.wav")
TURBO_OUT = os.path.join(ROOT_DIR, "data", "temp", "citrine_bench_turbo.json")
SMALL_OUT = os.path.join(ROOT_DIR, "data", "temp", "citrine_bench_small.json")
PYTHON_EXE = os.path.join(ROOT_DIR, "venv", "Scripts", "python.exe")
TRANSCRIBE_PY = os.path.join(ROOT_DIR, "python", "transcribe.py")

def run_transcribe(model_choice, out_file):
    cmd = [
        PYTHON_EXE, TRANSCRIBE_PY,
        "--audio", CITRINE_WAV,
        "--output", out_file,
        "--language", "hi",
        "--model", model_choice,
        "--device", "auto"
    ]
    t0 = time.time()
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    elapsed = time.time() - t0
    if p.returncode != 0:
        print(f"Error running model={model_choice}: {p.stderr}")
        sys.exit(1)
    
    with open(out_file, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data, elapsed

print("================================================================================")
print("             CaptionLab: Model Benchmark & Word Diff (Citrine Hindi)            ")
print("================================================================================")

# 1. Benchmark Auto (large-v3-turbo)
print("\n[1/2] Running Auto (large-v3-turbo int8_float16)...")
turbo_data, turbo_wall = run_transcribe("auto", TURBO_OUT)
turbo_meta = turbo_data.get("metadata", {})
turbo_timings = turbo_meta.get("timing_breakdown", {})

print(f"  Model: {turbo_meta.get('model')}")
print(f"  Device: {turbo_meta.get('device')} ({turbo_meta.get('compute_type')})")
print(f"  Display: {turbo_meta.get('model_device_display')}")
print(f"  Reason: {turbo_meta.get('device_reason')}")
print(f"  Total Words: {len(turbo_data.get('words', []))}")
print(f"  Timing Split:")
print(f"    - Model Load:     {turbo_timings.get('model_load', 0):.2f}s")
print(f"    - VAD:            {turbo_timings.get('vad', 0):.2f}s")
print(f"    - Transcription:  {turbo_timings.get('transcription', 0):.2f}s")
print(f"    - Gap Recovery:   {turbo_timings.get('gap_recovery', 0):.2f}s ({turbo_meta.get('gap_recovery_status')})")
print(f"    - Sanitize:       {turbo_timings.get('sanitize', 0):.2f}s")
print(f"    - Total Pipeline: {turbo_timings.get('total', 0):.2f}s (wall clock: {turbo_wall:.2f}s)")

# 2. Benchmark Manual Small
print("\n[2/2] Running Manual 'small' (small int8_float16)...")
small_data, small_wall = run_transcribe("small", SMALL_OUT)
small_meta = small_data.get("metadata", {})
small_timings = small_meta.get("timing_breakdown", {})

print(f"  Model: {small_meta.get('model')}")
print(f"  Device: {small_meta.get('device')} ({small_meta.get('compute_type')})")
print(f"  Display: {small_meta.get('model_device_display')}")
print(f"  Reason: {small_meta.get('device_reason')}")
print(f"  Total Words: {len(small_data.get('words', []))}")
print(f"  Timing Split:")
print(f"    - Model Load:     {small_timings.get('model_load', 0):.2f}s")
print(f"    - VAD:            {small_timings.get('vad', 0):.2f}s")
print(f"    - Transcription:  {small_timings.get('transcription', 0):.2f}s")
print(f"    - Gap Recovery:   {small_timings.get('gap_recovery', 0):.2f}s ({small_meta.get('gap_recovery_status')})")
print(f"    - Sanitize:       {small_timings.get('sanitize', 0):.2f}s")
print(f"    - Total Pipeline: {small_timings.get('total', 0):.2f}s (wall clock: {small_wall:.2f}s)")

# 3. Word-level text diff
turbo_words = [w["word"] for w in turbo_data.get("words", [])]
small_words = [w["word"] for w in small_data.get("words", [])]

print("\n" + "=" * 80)
print("             Word-Level Text Diff: 'small' vs 'large-v3-turbo'                  ")
print("=" * 80)

matcher = difflib.SequenceMatcher(None, small_words, turbo_words)
diff_count = 0
differing_pairs = []

for tag, i1, i2, j1, j2 in matcher.get_opcodes():
    if tag == "replace":
        s_part = " ".join(small_words[i1:i2])
        t_part = " ".join(turbo_words[j1:j2])
        differing_pairs.append((f"[{i1}] '{s_part}'", f"[{j1}] '{t_part}'", "REPLACE"))
        diff_count += (i2 - i1) + (j2 - j1)
    elif tag == "delete":
        s_part = " ".join(small_words[i1:i2])
        differing_pairs.append((f"[{i1}] '{s_part}'", "(omitted)", "DELETE (only in small)"))
        diff_count += (i2 - i1)
    elif tag == "insert":
        t_part = " ".join(turbo_words[j1:j2])
        differing_pairs.append(("(omitted)", f"[{j1}] '{t_part}'", "INSERT (only in turbo)"))
        diff_count += (j2 - j1)

print(f"\nTotal Word Tokens: small={len(small_words)}, turbo={len(turbo_words)}")
print(f"Differences identified: {len(differing_pairs)} variation blocks\n")
print(f"{'Index / Small Model':<40} | {'Turbo Model (large-v3-turbo)':<40}")
print("-" * 83)
for s_str, t_str, kind in differing_pairs:
    print(f"{s_str:<40} | {t_str:<40}")

summary = {
    "turbo": {
        "model": turbo_meta.get("model"),
        "device": turbo_meta.get("device"),
        "compute_type": turbo_meta.get("compute_type"),
        "display": turbo_meta.get("model_device_display"),
        "reason": turbo_meta.get("device_reason"),
        "word_count": len(turbo_words),
        "timings": turbo_timings,
        "wall_clock": round(turbo_wall, 2)
    },
    "small": {
        "model": small_meta.get("model"),
        "device": small_meta.get("device"),
        "compute_type": small_meta.get("compute_type"),
        "display": small_meta.get("model_device_display"),
        "reason": small_meta.get("device_reason"),
        "word_count": len(small_words),
        "timings": small_timings,
        "wall_clock": round(small_wall, 2)
    },
    "diff_blocks": differing_pairs
}

with open(os.path.join(ROOT_DIR, "data", "temp", "citrine_comparison_summary.json"), "w", encoding="utf-8") as f:
    json.dump(summary, f, ensure_ascii=False, indent=2)

print("\nSummary saved to data/temp/citrine_comparison_summary.json")
