import os
import sys
import json
import time
import subprocess

ROOT_DIR = r"d:\Documents\ALL Tools\CaptionLab"
sys.path.insert(0, os.path.join(ROOT_DIR, "python"))
sys.path.insert(0, os.path.join(ROOT_DIR, "tests", "golden"))

from run_golden_test import normalize_text, compute_wer_and_diff

ref_path = os.path.join(ROOT_DIR, "tests", "golden", "expected", "citrine_hindi.txt")
with open(ref_path, "r", encoding="utf-8") as f:
    ref_raw = f.read()
ref_tokens = normalize_text(ref_raw)
print("Ref tokens count:", len(ref_tokens))

video_path = os.path.join(ROOT_DIR, "data", "uploads", "1794918488906-a75f429f91c3.mp4")
transcribe_script = os.path.join(ROOT_DIR, "python", "transcribe.py")

for run_i in range(1, 4):
    out_json = os.path.join(ROOT_DIR, "data", "temp", f"citrine_run{run_i}.json")
    t0 = time.time()
    p = subprocess.run([
        sys.executable, transcribe_script,
        "--audio", video_path,
        "--output", out_json,
        "--language", "hi",
        "--model", "large-v3-turbo"
    ], capture_output=True, text=True, encoding="utf-8", errors="replace")
    elapsed = time.time() - t0
    if p.returncode != 0:
        print(f"Run {run_i} failed:", p.stderr)
        continue
    with open(out_json, "r", encoding="utf-8") as f:
        data = json.load(f)
    meta = data.get("metadata", {})
    words = data.get("words", [])
    segments = data.get("segments", [])
    wer_res = compute_wer_and_diff(ref_tokens, words)
    wer = wer_res["wer"] * 100
    sub = len(wer_res["substitutions"])
    ins = len(wer_res["insertions"])
    dlt = len(wer_res["deletions"])
    print(f"\n--- RUN {run_i} ---")
    print(f"  Wall Time: {elapsed:.2f}s | Meta Elapsed: {meta.get('elapsed_seconds')}s")
    print(f"  Words: {len(words)}")
    print(f"  Segments: {len(segments)}")
    print(f"  WER: {wer:.2f}% (Substitutions={sub}, Insertions={ins}, Deletions={dlt})")
    print(f"  Gap Recovery Count: {meta.get('recovered_gaps_count')}")
    print(f"  Gap Status: {meta.get('gap_recovery_status')}")
    print(f"  Device/Model: {meta.get('model_device_display')}")
    print(f"  Timing Breakdown: {json.dumps(meta.get('timing_breakdown'))}")
