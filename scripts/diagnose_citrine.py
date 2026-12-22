import os
import sys
import time
import json

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT_DIR, "python"))

try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except Exception:
    pass

from faster_whisper import WhisperModel

AUDIO_PATH = os.path.join(ROOT_DIR, "data", "temp", "citrine_test.wav")

def run_diagnostics():
    print(f"Loading WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')...")
    load_start = time.time()
    model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)
    print(f"Loaded in {time.time() - load_start:.2f}s\n")

    configs = [
        (
            "1. current settings",
            dict(language="hi", word_timestamps=True, vad_filter=True, vad_parameters=dict(min_silence_duration_ms=500))
        ),
        (
            "2. vad_filter=False",
            dict(language="hi", word_timestamps=True, vad_filter=False)
        ),
        (
            "3. vad_filter=True (threshold=0.3, min_silence=2000ms, pad=400ms)",
            dict(language="hi", word_timestamps=True, vad_filter=True, vad_parameters=dict(threshold=0.3, min_silence_duration_ms=2000, speech_pad_ms=400))
        ),
        (
            "4. condition_on_previous_text=False",
            dict(language="hi", word_timestamps=True, vad_filter=True, vad_parameters=dict(min_silence_duration_ms=500), condition_on_previous_text=False)
        ),
        (
            "5. log_prob_threshold=None and no_speech_threshold=None",
            dict(language="hi", word_timestamps=True, vad_filter=True, vad_parameters=dict(min_silence_duration_ms=500), log_prob_threshold=None, no_speech_threshold=None)
        ),
        (
            "6. 3, 4, and 5 combined",
            dict(
                language="hi",
                word_timestamps=True,
                vad_filter=True,
                vad_parameters=dict(threshold=0.3, min_silence_duration_ms=2000, speech_pad_ms=400),
                condition_on_previous_text=False,
                log_prob_threshold=None,
                no_speech_threshold=None
            )
        )
    ]

    results = {}

    for idx, (name, kwargs) in enumerate(configs):
        print("=" * 80)
        print(f"CONFIG {name}")
        print("=" * 80)
        t0 = time.time()
        segments_gen, info = model.transcribe(AUDIO_PATH, **kwargs)
        segments = list(segments_gen)
        elapsed = time.time() - t0
        print(f"Time: {elapsed:.2f}s | Total segments: {len(segments)}")

        # Collect raw segment info
        seg_data = []
        words_in_15_32 = []
        words_in_45_50 = []
        all_words = []
        ufffd_count = 0

        for s_idx, s in enumerate(segments):
            s_dict = {
                "id": s_idx,
                "start": round(s.start, 2),
                "end": round(s.end, 2),
                "text": s.text,
                "avg_logprob": round(s.avg_logprob, 3) if s.avg_logprob is not None else None,
                "no_speech_prob": round(s.no_speech_prob, 3) if s.no_speech_prob is not None else None,
                "compression_ratio": round(s.compression_ratio, 3) if s.compression_ratio is not None else None,
                "words": []
            }
            if s.words:
                for w in s.words:
                    word_str = w.word.strip()
                    if "\ufffd" in word_str:
                        ufffd_count += 1
                    w_dict = {
                        "word": word_str,
                        "start": round(w.start, 2),
                        "end": round(w.end, 2),
                        "probability": round(w.probability, 3)
                    }
                    s_dict["words"].append(w_dict)
                    all_words.append(w_dict)
                    if 15.0 <= w.start <= 32.0 or 15.0 <= w.end <= 32.0:
                        words_in_15_32.append(w_dict)
                    if 45.0 <= w.start <= 50.5 or 45.0 <= w.end <= 50.5:
                        words_in_45_50.append(w_dict)
            seg_data.append(s_dict)

        results[name] = {
            "elapsed": round(elapsed, 2),
            "ufffd_count": ufffd_count,
            "total_words": len(all_words),
            "segments": seg_data,
            "words_15_32": words_in_15_32,
            "words_45_50": words_in_45_50
        }

        # Print RAW Segments and words for config 1 or all
        print(f"U+FFFD count: {ufffd_count} | Words between 15s-32s: {len(words_in_15_32)}")
        print("\nSegments overlapping 15s-32s and 45s-50s:")
        for s in seg_data:
            if (s["start"] <= 32.0 and s["end"] >= 15.0) or (s["start"] <= 50.5 and s["end"] >= 45.0):
                print(f"  Segment [{s['start']}s - {s['end']}s]: avg_logprob={s['avg_logprob']}, no_speech_prob={s['no_speech_prob']}, compression={s['compression_ratio']}")
                print(f"    Text: {s['text']}")

        print("\nWords in 15s-32s:")
        w_text = " ".join([f"{w['word']}[{w['start']}-{w['end']}]" for w in words_in_15_32])
        print(f"  {w_text}")

        print("\nWords in 45s-50s:")
        w45_text = " ".join([f"{w['word']}[{w['start']}-{w['end']}]" for w in words_in_45_50])
        print(f"  {w45_text}\n")

    # Save full results json for inspection
    out_json = os.path.join(ROOT_DIR, "data", "temp", "diagnostics_result.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print(f"\nAll diagnostics completed and saved to {out_json}")

if __name__ == "__main__":
    run_diagnostics()
