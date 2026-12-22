import os
import sys
import time
import json
import subprocess
import shutil

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT_DIR, "python"))

try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except Exception:
    pass

from faster_whisper import WhisperModel

AUDIO_PATH = os.path.join(ROOT_DIR, "data", "temp", "citrine_test.wav")
FFMPEG_EXE = shutil.which("ffmpeg") or "ffmpeg"

def sanitize_word(word_str):
    """Sanitize word string removing U+FFFD characters."""
    if not word_str:
        return ""
    # Strip U+FFFD
    cleaned = word_str.replace("\ufffd", "").strip()
    return cleaned

def run_transcription_with_fix():
    print(f"Loading WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')...")
    model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)

    # 1. Primary transcription with winning config (Config 6)
    print("\n[*] Running primary transcription with winning config...")
    t0 = time.time()
    segments_gen, info = model.transcribe(
        AUDIO_PATH,
        language="hi",
        word_timestamps=True,
        vad_filter=True,
        vad_parameters=dict(threshold=0.3, min_silence_duration_ms=2000, speech_pad_ms=400),
        condition_on_previous_text=False,
        log_prob_threshold=None,
        no_speech_threshold=None
    )
    segments = list(segments_gen)
    total_duration = info.duration
    print(f"[OK] Primary transcription done in {time.time() - t0:.2f}s ({len(segments)} segments)")

    raw_words = []
    for s in segments:
        if s.words:
            for w in s.words:
                raw_words.append({
                    "word": w.word.strip(),
                    "start": round(w.start, 2),
                    "end": round(w.end, 2),
                    "probability": round(w.probability, 3)
                })

    print(f"[*] Initial word count: {len(raw_words)}")
    initial_ufffd = sum(1 for w in raw_words if "\ufffd" in w["word"])
    print(f"[*] Initial U+FFFD count: {initial_ufffd}")

    # 2. Gap Detection & Recovery Pass
    print("\n[*] Running Gap Recovery Pass (gaps > 2.0s)...")
    recovered_gaps_count = 0
    words = sorted(raw_words, key=lambda x: x["start"])

    # Find gaps
    gaps_to_check = []
    for i in range(len(words) - 1):
        g_start = words[i]["end"]
        g_end = words[i + 1]["start"]
        if (g_end - g_start) > 2.0:
            gaps_to_check.append((g_start, g_end, i))

    print(f"[*] Found {len(gaps_to_check)} gaps > 2.0s in primary pass:")
    for g_start, g_end, idx in gaps_to_check:
        print(f"    Gap: [{g_start:.2f}s - {g_end:.2f}s] (Duration: {g_end - g_start:.2f}s)")

    temp_dir = os.path.join(ROOT_DIR, "data", "temp", "gap_recovery")
    os.makedirs(temp_dir, exist_ok=True)

    recovered_words = []

    for g_idx, (g_start, g_end, idx) in enumerate(gaps_to_check):
        pad = 1.0
        cut_start = max(0.0, g_start - pad)
        cut_end = min(total_duration, g_end + pad)
        slice_wav = os.path.join(temp_dir, f"gap_{g_idx}.wav")

        # ffmpeg slice
        cmd = [
            FFMPEG_EXE, "-y",
            "-ss", str(cut_start),
            "-to", str(cut_end),
            "-i", AUDIO_PATH,
            "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
            slice_wav
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        if os.path.exists(slice_wav):
            # Transcribe with most permissive settings
            sub_segs, _ = model.transcribe(
                slice_wav,
                language="hi",
                word_timestamps=True,
                vad_filter=False,
                condition_on_previous_text=False,
                log_prob_threshold=None,
                no_speech_threshold=None,
                temperature=0.0
            )
            slice_recovered = []
            for ss in sub_segs:
                if ss.words:
                    for sw in ss.words:
                        abs_start = round(cut_start + sw.start, 2)
                        abs_end = round(cut_start + sw.end, 2)
                        cleaned_word = sanitize_word(sw.word)
                        # Check if inside gap window (avoid duplicate boundary words)
                        if cleaned_word and (abs_start >= g_start - 0.1) and (abs_end <= g_end + 0.1):
                            slice_recovered.append({
                                "word": cleaned_word,
                                "start": abs_start,
                                "end": abs_end,
                                "probability": round(sw.probability, 3)
                            })
            if slice_recovered:
                print(f"    [RECOVERED] Gap {g_idx} [{g_start:.2f}s - {g_end:.2f}s]: recovered {len(slice_recovered)} words!")
                recovered_words.extend(slice_recovered)
                recovered_gaps_count += 1
            else:
                print(f"    [CHECKED] Gap {g_idx} [{g_start:.2f}s - {g_end:.2f}s]: true silence / no additional speech.")

    # Merge recovered words into list
    if recovered_words:
        words.extend(recovered_words)
        words.sort(key=lambda x: x["start"])

    # 3. Sanitizer Pass
    print("\n[*] Running Sanitizer Pass...")
    sanitized_words = []
    removed_count = 0
    cleaned_count = 0

    for w in words:
        raw_w = w["word"]
        if "\ufffd" in raw_w:
            cleaned = sanitize_word(raw_w)
            if not cleaned:
                # Solitary U+FFFD artifact token (e.g. 0.04s trailing fragment)
                removed_count += 1
                continue
            else:
                cleaned_count += 1
                w["word"] = cleaned
                w["probability"] = min(w.get("probability", 0.5), 0.3)
        sanitized_words.append(w)

    final_ufffd = sum(1 for w in sanitized_words if "\ufffd" in w["word"])
    print(f"[*] Sanitizer summary: Removed {removed_count} solitary U+FFFD tokens, cleaned {cleaned_count} partial tokens.")
    print(f"[*] Final U+FFFD count in words: {final_ufffd}")

    # Check remaining gaps > 2s for UI warning list
    remaining_gaps = []
    for i in range(len(sanitized_words) - 1):
        g_s = sanitized_words[i]["end"]
        g_e = sanitized_words[i + 1]["start"]
        dur = round(g_e - g_s, 2)
        if dur > 2.0:
            remaining_gaps.append({
                "start": g_s,
                "end": g_e,
                "duration": dur
            })

    print(f"[*] Remaining gaps > 2.0s: {len(remaining_gaps)}")
    for g in remaining_gaps:
        print(f"    Gap: [{g['start']:.2f}s - {g['end']:.2f}s] ({g['duration']}s)")

    # 4. Show 15s-32s text comparison
    words_15_32 = [w for w in sanitized_words if 15.0 <= w["start"] <= 32.0 or 15.0 <= w["end"] <= 32.0]
    print("\n" + "=" * 80)
    print("FINAL SANITIZED TEXT (15s - 32s):")
    print("=" * 80)
    print(" ".join([f"{w['word']}[{w['start']}-{w['end']}]" for w in words_15_32]))
    print(f"\nTotal words in 15s-32s: {len(words_15_32)}")

    # 5. Test Minimum Caption Duration (0.8s)
    print("\n" + "=" * 80)
    print("TESTING MINIMUM CAPTION DURATION (0.8s) WITH GROUPING (maxWords=3)")
    print("=" * 80)

    # Simple grouping
    captions = []
    cur_words = []
    for w in sanitized_words:
        cur_words.append(w)
        if len(cur_words) >= 3 or any(w["word"].endswith(p) for p in [".", "?", "!", "।"]):
            c_start = cur_words[0]["start"]
            c_end = cur_words[-1]["end"]
            captions.append({
                "start": c_start,
                "end": c_end,
                "text": " ".join([cw["word"] for cw in cur_words]),
                "words": cur_words
            })
            cur_words = []
    if cur_words:
        captions.append({
            "start": cur_words[0]["start"],
            "end": cur_words[-1]["end"],
            "text": " ".join([cw["word"] for cw in cur_words]),
            "words": cur_words
        })

    # Apply min duration 0.8s without overlap
    min_dur = 0.8
    for i in range(len(captions)):
        c = captions[i]
        dur = c["end"] - c["start"]
        if dur < min_dur:
            next_start = captions[i + 1]["start"] if i + 1 < len(captions) else total_duration
            max_end = next_start - 0.02
            new_end = round(min(c["start"] + min_dur, max_end), 2)
            if new_end > c["end"]:
                c["end"] = new_end

    print(f"Generated {len(captions)} caption cues. First 10 cues with min duration:")
    for c in captions[:10]:
        dur = round(c["end"] - c["start"], 2)
        print(f"  [{c['start']:.2f}s - {c['end']:.2f}s] ({dur}s): {c['text']}")

    # Clean up temp
    shutil.rmtree(temp_dir, ignore_errors=True)

if __name__ == "__main__":
    run_transcription_with_fix()
