import os
import sys
import json
import time
import subprocess

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
venv_python = os.path.join(ROOT_DIR, "venv", "Scripts", "python.exe")
if os.path.exists(venv_python) and os.path.abspath(sys.executable).lower() != os.path.abspath(venv_python).lower():
    rc = subprocess.call([venv_python] + sys.argv)
    sys.exit(rc)

sys.path.insert(0, os.path.join(ROOT_DIR, "python"))
sys.path.insert(0, os.path.join(ROOT_DIR, "tests", "golden"))

from run_golden_test import normalize_text, compute_wer_and_diff

AUDIO_PATH = os.path.join(ROOT_DIR, "data", "temp", "citrine_benchmark.wav")
EXPECTED_PATH = os.path.join(ROOT_DIR, "tests", "golden", "expected", "citrine_hindi.txt")
TEMP_OUT_DIR = os.path.join(ROOT_DIR, "data", "temp", "ab_experiments")
os.makedirs(TEMP_OUT_DIR, exist_ok=True)

HINGLISH_PROMPT = "Mere business me profit aur expenses ko lekar meri wife ne Anytime Astro ke astrologer se poochkar ek Citrine ring di."

EXPERIMENTS = [
    {
        "id": "A",
        "name": "a) Current Default (turbo, condition_on_prev=False, relaxed VAD, gap recovery on)",
        "condition_on_prev": False,
        "initial_prompt": None,
    },
    {
        "id": "B",
        "name": "b) condition_on_previous_text=True (relaxed VAD, gap recovery on)",
        "condition_on_prev": True,
        "initial_prompt": None,
    },
    {
        "id": "C",
        "name": "c) Current Default + Hinglish Initial Prompt",
        "condition_on_prev": False,
        "initial_prompt": HINGLISH_PROMPT,
    },
    {
        "id": "D",
        "name": "d) B + C together (condition_on_prev=True + Hinglish Initial Prompt)",
        "condition_on_prev": True,
        "initial_prompt": HINGLISH_PROMPT,
    }
]

def check_nvidia_smi():
    try:
        p = subprocess.run(["nvidia-smi"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        return p.stdout
    except Exception as e:
        return str(e)

def run_experiment(exp):
    exp_id = exp["id"]
    out_json = os.path.join(TEMP_OUT_DIR, f"citrine_exp_{exp_id}.json")
    transcribe_script = os.path.join(ROOT_DIR, "python", "transcribe.py")

    cmd = [
        sys.executable, transcribe_script,
        "--audio", AUDIO_PATH,
        "--output", out_json,
        "--language", "hi",
        "--model", "large-v3-turbo",
        "--device", "cuda",
        "--compute_type", "int8_float16",
        "--condition_on_previous_text", "true" if exp["condition_on_prev"] else "false"
    ]
    if exp["initial_prompt"]:
        cmd.extend(["--initial_prompt", exp["initial_prompt"]])

    t0 = time.time()
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    elapsed = time.time() - t0

    if p.returncode != 0 or not os.path.exists(out_json):
        return {
            "error": f"Transcription failed (code {p.returncode}): {p.stderr[:300]}",
            "elapsed": elapsed
        }

    with open(out_json, "r", encoding="utf-8") as f:
        data = json.load(f)

    meta = data.get("metadata", {})
    words = data.get("words", [])

    with open(EXPECTED_PATH, "r", encoding="utf-8") as ef:
        ref_raw = ef.read()
    ref_tokens = normalize_text(ref_raw)

    wer_res = compute_wer_and_diff(ref_tokens, words)

    return {
        "exp_id": exp_id,
        "name": exp["name"],
        "elapsed_seconds": round(elapsed, 2),
        "pipeline_total": meta.get("elapsed_seconds"),
        "timings": meta.get("timing_breakdown", {}),
        "gap_recovery_status": meta.get("gap_recovery_status"),
        "recovered_gaps_count": meta.get("recovered_gaps_count", 0),
        "word_count": len(words),
        "wer_pct": round(wer_res["wer"] * 100.0, 2),
        "wer_res": wer_res,
        "metadata": meta,
        "words": words,
        "out_json": out_json
    }

def main():
    print("=" * 80)
    print("         CaptionLab: A/B Accuracy & WER Benchmark on Citrine Hindi        ")
    print("=" * 80)

    print("\n[GPU Status Check]")
    smi_out = check_nvidia_smi()
    lines = smi_out.splitlines()
    for l in lines[:20]:
        print("  " + l)
    if "blender.exe" in smi_out.lower():
        print("  [WARNING] Blender is currently running in background!")
    else:
        print("  [OK] No Blender or external heavy compute processes detected.")

    results = []
    for idx, exp in enumerate(EXPERIMENTS, 1):
        print(f"\n[{idx}/{len(EXPERIMENTS)}] Running {exp['name']}...")
        res = run_experiment(exp)
        if "error" in res:
            print(f"  [ERROR] {res['error']}")
            results.append({"exp_id": exp["id"], "error": res["error"]})
            continue

        print(f"  WER: {res['wer_pct']}% | Total Time: {res['elapsed_seconds']}s (Pipeline: {res['pipeline_total']}s)")
        print(f"  Timings: Load={res['timings'].get('model_load')}s | VAD={res['timings'].get('vad')}s | Transcribe={res['timings'].get('transcription')}s | Gap={res['timings'].get('gap_recovery')}s | Sanitize={res['timings'].get('sanitize')}s")
        print(f"  Words: {res['word_count']} | Gaps: {res['gap_recovery_status']}")
        print(f"  Errors: S={len(res['wer_res']['substitutions'])}, D={len(res['wer_res']['deletions'])}, I={len(res['wer_res']['insertions'])}")
        results.append(res)

    print("\n" + "=" * 80)
    print("                              A/B RESULTS TABLE                               ")
    print("=" * 80)
    print(f"{'Exp':<5} | {'WER (%)':<8} | {'Total Time':<10} | {'Transcribe':<10} | {'Gap Rec':<10} | {'Words':<6} | {'S/D/I':<12}")
    print("-" * 80)
    for r in results:
        if "error" in r:
            print(f"{r['exp_id']:<5} | {'ERROR':<8} | {r['error']}")
        else:
            s_d_i = f"{len(r['wer_res']['substitutions'])}/{len(r['wer_res']['deletions'])}/{len(r['wer_res']['insertions'])}"
            t_trans = f"{r['timings'].get('transcription', 0)}s"
            t_gap = f"{r['timings'].get('gap_recovery', 0)}s"
            print(f"{r['exp_id']:<5} | {r['wer_pct']:<8.2f} | {r['elapsed_seconds']:<10.2f} | {t_trans:<10} | {t_gap:<10} | {r['word_count']:<6} | {s_d_i:<12}")
    print("=" * 80)

    # Save summary JSON
    summary_path = os.path.join(TEMP_OUT_DIR, "ab_summary.json")
    serializable = []
    for r in results:
        if "error" in r:
            serializable.append(r)
        else:
            sr = dict(r)
            sr.pop("words", None)
            sr["wer_res"] = {
                "wer": r["wer_res"]["wer"],
                "substitutions": [[s[1], s[2], s[3]] for s in r["wer_res"]["substitutions"]],
                "deletions": [[d[1], d[3]] for d in r["wer_res"]["deletions"]],
                "insertions": [[i[2], i[3]] for i in r["wer_res"]["insertions"]],
                "ref_len": r["wer_res"]["ref_len"],
                "hyp_len": r["wer_res"]["hyp_len"]
            }
            serializable.append(sr)

    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump(serializable, f, indent=2, ensure_ascii=False)
    print(f"\nSummary report saved to: {summary_path}")

if __name__ == "__main__":
    main()
