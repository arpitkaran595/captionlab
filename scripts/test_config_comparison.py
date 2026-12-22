import os
import sys
import time
import json
import difflib
import subprocess

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT_DIR, "python"))

try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except Exception:
    pass

from faster_whisper import WhisperModel

CITRINE_WAV = os.path.join(ROOT_DIR, "data", "temp", "citrine_test.wav")

def extract_wav(video_path, out_wav):
    cmd = [
        "ffmpeg", "-y", "-i", video_path,
        "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
        out_wav
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

def transcribe_with_config(model, audio_path, config_name, kwargs):
    t0 = time.time()
    segments_gen, info = model.transcribe(audio_path, **kwargs)
    segments = list(segments_gen)
    elapsed = time.time() - t0

    all_words = []
    text_segments = []

    for s in segments:
        text_segments.append({
            "start": round(s.start, 2),
            "end": round(s.end, 2),
            "text": s.text.strip(),
            "avg_logprob": round(s.avg_logprob, 3) if s.avg_logprob is not None else None,
            "no_speech_prob": round(s.no_speech_prob, 3) if s.no_speech_prob is not None else None
        })
        if s.words:
            for w in s.words:
                w_text = w.word.strip()
                if w_text:
                    all_words.append({
                        "word": w_text,
                        "start": round(w.start, 2),
                        "end": round(w.end, 2),
                        "probability": round(w.probability, 3)
                    })

    full_text = " ".join(s["text"] for s in text_segments)
    return {
        "name": config_name,
        "elapsed": elapsed,
        "segments": text_segments,
        "words": all_words,
        "word_count": len(all_words),
        "full_text": full_text
    }

def run_tests():
    print("=" * 80)
    print("      CaptionLab: Config 6 vs Config 3+4 Comparison Suite       ")
    print("=" * 80)

    # 1. Initialize model
    print("\n[*] Loading WhisperModel ('large-v3-turbo', device='cuda', compute_type='int8_float16')...")
    try:
        model = WhisperModel("large-v3-turbo", device="cuda", compute_type="int8_float16")
        device_used = "cuda (int8_float16)"
    except Exception as e:
        print(f"CUDA failed ({e}), falling back to CPU...")
        model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)
        device_used = "cpu (int8)"

    print(f"[OK] Model loaded on {device_used}")

    config_6 = {
        "language": "hi",
        "word_timestamps": True,
        "vad_filter": True,
        "vad_parameters": dict(threshold=0.3, min_silence_duration_ms=2000, speech_pad_ms=400),
        "condition_on_previous_text": False,
        "log_prob_threshold": None,
        "no_speech_threshold": None
    }

    config_3_4_default = {
        "language": "hi",
        "word_timestamps": True,
        "vad_filter": True,
        "vad_parameters": dict(threshold=0.3, min_silence_duration_ms=2000, speech_pad_ms=400),
        "condition_on_previous_text": False
        # faster-whisper defaults: log_prob_threshold=-1.0, no_speech_threshold=0.6
    }

    # ============================================================
    # PART 1: TEST ON CITRINE VIDEO
    # ============================================================
    print("\n" + "=" * 80)
    print("PART 1: CITRINE HINDI VIDEO (50.08s)")
    print("=" * 80)

    print("\n--> Running Config 6 on Citrine...")
    res_c6 = transcribe_with_config(model, CITRINE_WAV, "Config 6 (Thresholds=None)", config_6)
    print(f"    Elapsed: {res_c6['elapsed']:.2f}s | Words: {res_c6['word_count']} | Segments: {len(res_c6['segments'])}")

    print("\n--> Running Config 3+4 (with Defaults) on Citrine...")
    res_c34 = transcribe_with_config(model, CITRINE_WAV, "Config 3+4 (Default Thresholds)", config_3_4_default)
    print(f"    Elapsed: {res_c34['elapsed']:.2f}s | Words: {res_c34['word_count']} | Segments: {len(res_c34['segments'])}")

    # Check words in critical region 18s - 32s
    c6_crit_words = [w for w in res_c6["words"] if 17.5 <= w["start"] <= 32.5]
    c34_crit_words = [w for w in res_c34["words"] if 17.5 <= w["start"] <= 32.5]

    print("\n[Critical Window 18s - 32s Speech Recovery Check]:")
    print(f"  Config 6 words in 18s-32s: {len(c6_crit_words)}")
    print("   -> " + " ".join(w["word"] for w in c6_crit_words))
    print(f"  Config 3+4 words in 18s-32s: {len(c34_crit_words)}")
    print("   -> " + " ".join(w["word"] for w in c34_crit_words))

    diff_count = res_c34["word_count"] - res_c6["word_count"]
    print(f"\nWord count difference (Config 3+4 vs Config 6): {diff_count:+d} words")
    print(f"Within +-3 threshold? {'YES' if abs(diff_count) <= 3 else 'NO'}")
    print(f"Speed comparison: Config 6 = {res_c6['elapsed']:.2f}s, Config 3+4 = {res_c34['elapsed']:.2f}s")

    # Text Diff
    c6_tokens = [w["word"] for w in res_c6["words"]]
    c34_tokens = [w["word"] for w in res_c34["words"]]
    diff = list(difflib.unified_diff(c6_tokens, c34_tokens, fromfile="Config 6", tofile="Config 3+4", lineterm=""))
    print("\nWord-level diff:")
    if diff:
        print("\n".join(diff[:40]))
    else:
        print("  Identical word-level output!")

    # ============================================================
    # PART 2: TEST ON VIDEOS WITH SILENCE OR MUSIC-ONLY PARTS
    # ============================================================
    print("\n" + "=" * 80)
    print("PART 2: TEST ON UPLOADED VIDEOS (Outro silence / music check)")
    print("=" * 80)

    other_vids = [
        ("1794912773521-6c0e53f3d0de.mp4", "en", "Has 2.56s outro silence (45.2s-47.8s)"),
        ("1794909234736-59abd3ab24ec.mp4", "en", "48.4s video"),
        ("1794912273564-c09c8cd05008.mp4", "hi", "52.88s gemstone video")
    ]

    other_results = []

    for v_name, lang, desc in other_vids:
        v_path = os.path.join(ROOT_DIR, "data", "uploads", v_name)
        if not os.path.exists(v_path):
            continue

        temp_wav = os.path.join(ROOT_DIR, "data", "temp", f"test_{v_name}.wav")
        extract_wav(v_path, temp_wav)

        print(f"\nTesting: {v_name} ({desc}) [Language: {lang}]")

        cfg6_other = dict(config_6, language=lang)
        cfg34_other = dict(config_3_4_default, language=lang)

        r6 = transcribe_with_config(model, temp_wav, "Config 6", cfg6_other)
        r34 = transcribe_with_config(model, temp_wav, "Config 3+4", cfg34_other)

        print(f"  Config 6:   {r6['elapsed']:.2f}s | {r6['word_count']} words | Last word end: {r6['words'][-1]['end'] if r6['words'] else 0:.2f}s")
        print(f"  Config 3+4: {r34['elapsed']:.2f}s | {r34['word_count']} words | Last word end: {r34['words'][-1]['end'] if r34['words'] else 0:.2f}s")

        # Check for hallucinated segments at tail/outro
        c6_last_segs = r6["segments"][-2:] if len(r6["segments"]) >= 2 else r6["segments"]
        c34_last_segs = r34["segments"][-2:] if len(r34["segments"]) >= 2 else r34["segments"]

        print("  Config 6 last segment(s):")
        for s in c6_last_segs:
            print(f"    [{s['start']}s - {s['end']}s] {s['text']} (no_speech_prob: {s['no_speech_prob']}, avg_logprob: {s['avg_logprob']})")

        print("  Config 3+4 last segment(s):")
        for s in c34_last_segs:
            print(f"    [{s['start']}s - {s['end']}s] {s['text']} (no_speech_prob: {s['no_speech_prob']}, avg_logprob: {s['avg_logprob']})")

        # Compare diffs
        d = list(difflib.unified_diff(
            [w["word"] for w in r6["words"]],
            [w["word"] for w in r34["words"]],
            fromfile="Config 6", tofile="Config 3+4", lineterm=""
        ))
        if d:
            print("  Differences found:")
            print("  " + "\n  ".join(d[:20]))
        else:
            print("  No text differences.")

        other_results.append({
            "video": v_name,
            "desc": desc,
            "c6_words": r6["word_count"],
            "c34_words": r34["word_count"],
            "c6_time": r6["elapsed"],
            "c34_time": r34["elapsed"],
            "c6_tail": c6_last_segs,
            "c34_tail": c34_last_segs
        })

        if os.path.exists(temp_wav):
            os.remove(temp_wav)

    # Save complete test output to artifact dir
    artifact_summary = {
        "citrine": {
            "c6": {"word_count": res_c6["word_count"], "time": res_c6["elapsed"], "text": res_c6["full_text"]},
            "c34": {"word_count": res_c34["word_count"], "time": res_c34["elapsed"], "text": res_c34["full_text"]},
            "word_diff": diff_count,
            "c6_crit_18_32": [w["word"] for w in c6_crit_words],
            "c34_crit_18_32": [w["word"] for w in c34_crit_words]
        },
        "other_videos": other_results
    }

    out_json = os.path.join(ROOT_DIR, "data", "temp", "comparison_c6_vs_c34.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(artifact_summary, f, indent=2, ensure_ascii=False)

    print("\n" + "=" * 80)
    print(f"Saved full comparison data to: {out_json}")
    print("=" * 80)

if __name__ == "__main__":
    run_tests()
