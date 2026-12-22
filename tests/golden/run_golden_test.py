import os
import sys
import glob
import json
import time
import shutil
import subprocess
import re

# Ensure UTF-8 output on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Auto re-exec inside project venv if invoked with system python
venv_python = os.path.join(ROOT_DIR, "venv", "Scripts", "python.exe")
if os.path.exists(venv_python) and os.path.abspath(sys.executable).lower() != os.path.abspath(venv_python).lower():
    rc = subprocess.call([venv_python] + sys.argv)
    sys.exit(rc)

sys.path.insert(0, os.path.join(ROOT_DIR, "python"))

try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except Exception:
    pass

BASELINES_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "baselines.json")
TEMP_DIR = os.path.join(ROOT_DIR, "data", "temp", "golden_tests")

def run_cmd(cmd):
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    return p.returncode, p.stdout, p.stderr

def probe_video(file_path):
    """
    Probes video metadata via ffprobe matching server/src/modules/audio/probe.js logic.
    """
    cmd = [
        "ffprobe", "-v", "error",
        "-show_streams",
        "-show_entries", "format=duration",
        "-of", "json",
        file_path
    ]
    rc, stdout, stderr = run_cmd(cmd)
    if rc != 0:
        return None, f"ffprobe error: {stderr}"

    try:
        data = json.loads(stdout)
        streams = data.get("streams", [])
        video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
        if not video_stream:
            return None, "No video stream found"

        raw_w = int(video_stream.get("width") or 0)
        raw_h = int(video_stream.get("height") or 0)

        # Rotation
        rotation = 0
        side_data = video_stream.get("side_data_list", [])
        for sd in side_data:
            if sd.get("side_data_type") == "Display Matrix" or "rotation" in sd:
                rotation = sd.get("rotation", 0)
                break
        if rotation == 0 and "tags" in video_stream and "rotate" in video_stream["tags"]:
            try:
                rotation = float(video_stream["tags"]["rotate"])
            except ValueError:
                pass
        rotation = ((int(round(rotation)) % 360) + 360) % 360

        # SAR
        sar_str = video_stream.get("sample_aspect_ratio", "1:1")
        sar = 1.0
        if sar_str and sar_str not in ("0:1", "1:1"):
            try:
                parts = [float(x) for x in sar_str.split(":")]
                if len(parts) == 2 and parts[1] > 0:
                    sar = parts[0] / parts[1]
            except Exception:
                sar = 1.0

        if rotation in (90, 270):
            eff_w = raw_h
            eff_h = int(round(raw_w * sar))
        else:
            eff_w = int(round(raw_w * sar))
            eff_h = raw_h

        is_portrait = eff_h > eff_w

        return {
            "rawWidth": raw_w,
            "rawHeight": raw_h,
            "rotation": rotation,
            "effectiveWidth": eff_w,
            "effectiveHeight": eff_h,
            "isPortrait": is_portrait
        }, None
    except Exception as e:
        return None, f"JSON parse error: {e}"

def extract_wav(input_path, out_wav):
    cmd = [
        "ffmpeg", "-y", "-i", input_path,
        "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
        out_wav
    ]
    rc, _, stderr = run_cmd(cmd)
    if rc != 0:
        raise RuntimeError(f"FFmpeg audio extraction failed: {stderr}")

def normalize_text(text):
    """
    Normalizes transcript text for Word Error Rate (WER) computation:
    - Lowercase Latin text
    - Strip punctuation including danda (।, ॥) and standard symbols
    - Ignore nukta differences (e.g. ज़ equals ज, फ़ equals फ)
    - Collapse whitespace
    """
    if not text:
        return []
    text = text.lower()
    # Replace precomposed nukta characters with base consonants
    nukta_map = {
        '\u0958': '\u0915',  # क़ -> क
        '\u0959': '\u0916',  # ख़ -> ख
        '\u095a': '\u0917',  # ग़ -> ग
        '\u095b': '\u091c',  # ज़ -> ज
        '\u095c': '\u0921',  # ड़ -> ड
        '\u095d': '\u0922',  # ढ़ -> ढ
        '\u095e': '\u092b',  # फ़ -> फ
        '\u095f': '\u092f',  # य़ -> य
    }
    for k, v in nukta_map.items():
        text = text.replace(k, v)
    # Remove combining nukta mark
    text = text.replace('\u093c', '')
    # Remove punctuation including danda, double danda, commas, dashes, quotes, etc.
    text = re.sub(r'[\u0964\u0965।,!?;:\"\'\(\)\[\]\{\}\-_–—`~@#$%^&*+=/\\\\<>|“”…‘]', ' ', text)
    return text.split()

def compute_wer_and_diff(ref_tokens, hyp_words):
    """
    Computes Word Error Rate (WER) and aligns reference tokens vs hypothesis words
    using Levenshtein dynamic programming.
    hyp_words is a list of {'word': ..., 'start': ..., 'end': ...}.
    """
    hyp_items = []
    for w in hyp_words:
        subwords = normalize_text(w.get("word", ""))
        if not subwords:
            continue
        st = float(w.get("start", 0.0))
        en = float(w.get("end", 0.0))
        dur = (en - st) / len(subwords)
        for idx, sw in enumerate(subwords):
            s = round(st + idx * dur, 2)
            e = round(s + dur, 2)
            hyp_items.append({"word": sw, "start": s, "end": e, "orig": w.get("word")})

    R = len(ref_tokens)
    H = len(hyp_items)
    if R == 0:
        return {
            "wer": 0.0 if H == 0 else 1.0,
            "substitutions": [],
            "deletions": [],
            "insertions": hyp_items,
            "ref_len": 0,
            "hyp_len": H
        }

    dp = [[0] * (H + 1) for _ in range(R + 1)]
    for i in range(R + 1):
        dp[i][0] = i
    for j in range(H + 1):
        dp[0][j] = j

    for i in range(1, R + 1):
        for j in range(1, H + 1):
            if ref_tokens[i - 1] == hyp_items[j - 1]["word"]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = min(dp[i - 1][j - 1] + 1, dp[i][j - 1] + 1, dp[i - 1][j] + 1)

    i, j = R, H
    ops = []
    while i > 0 or j > 0:
        if i > 0 and j > 0 and ref_tokens[i - 1] == hyp_items[j - 1]["word"]:
            ops.append(("MATCH", ref_tokens[i - 1], hyp_items[j - 1]["word"], hyp_items[j - 1]["start"], hyp_items[j - 1]["end"]))
            i -= 1
            j -= 1
        elif i > 0 and j > 0 and dp[i][j] == dp[i - 1][j - 1] + 1:
            ops.append(("SUB", ref_tokens[i - 1], hyp_items[j - 1]["word"], hyp_items[j - 1]["start"], hyp_items[j - 1]["end"]))
            i -= 1
            j -= 1
        elif j > 0 and dp[i][j] == dp[i][j - 1] + 1:
            ops.append(("INS", None, hyp_items[j - 1]["word"], hyp_items[j - 1]["start"], hyp_items[j - 1]["end"]))
            j -= 1
        else:
            near_t = hyp_items[j]["start"] if j < H else (hyp_items[j - 1]["end"] if j > 0 else 0.0)
            ops.append(("DEL", ref_tokens[i - 1], None, near_t, near_t))
            i -= 1

    ops.reverse()
    subs = [op for op in ops if op[0] == "SUB"]
    dels = [op for op in ops if op[0] == "DEL"]
    inss = [op for op in ops if op[0] == "INS"]
    wer = (len(subs) + len(dels) + len(inss)) / R

    return {
        "wer": wer,
        "substitutions": subs,
        "deletions": dels,
        "insertions": inss,
        "ref_len": R,
        "hyp_len": H
    }

def find_file(patterns):
    for pattern in patterns:
        full_pattern = os.path.join(ROOT_DIR, pattern)
        matches = glob.glob(full_pattern)
        if matches and os.path.exists(matches[0]):
            return matches[0]
    return None

def run_golden_suite():
    print("=" * 80)
    print("           CaptionLab: Golden Regression Test Suite (Phase 1.9)           ")
    print("=" * 80)

    if not os.path.exists(BASELINES_PATH):
        print(f"[FAIL] Baselines file not found at: {BASELINES_PATH}")
        sys.exit(1)

    with open(BASELINES_PATH, "r", encoding="utf-8") as f:
        config = json.load(f)

    cases = config.get("cases", [])
    if not cases:
        print("[FAIL] No test cases configured in baselines.json")
        sys.exit(1)

    os.makedirs(TEMP_DIR, exist_ok=True)
    overall_pass = True
    summary_results = []

    python_bin = sys.executable

    for idx, case in enumerate(cases, 1):
        cid = case["id"]
        cname = case["name"]
        print(f"\n[{idx}/{len(cases)}] Testing: {cname} (ID: {cid})")
        print("-" * 80)

        target_file = find_file(case.get("file_patterns", []))
        if not target_file:
            print(f"  [SKIPPED] Reference file not found for patterns: {case.get('file_patterns')}")
            summary_results.append({"name": cname, "status": "SKIPPED", "reason": "File not found"})
            continue

        print(f"  Source file: {os.path.relpath(target_file, ROOT_DIR)}")

        case_passed = True
        checks_log = []

        # 1. Metadata Check
        exp_meta = case.get("expected_metadata")
        if exp_meta and target_file.lower().endswith((".mp4", ".mov", ".webm", ".mkv")):
            meta, meta_err = probe_video(target_file)
            if meta_err or not meta:
                case_passed = False
                checks_log.append(f"  [FAIL] Video probe error: {meta_err}")
            else:
                meta_pass = True
                diffs = []
                for k, exp_val in exp_meta.items():
                    act_val = meta.get(k)
                    if act_val != exp_val:
                        meta_pass = False
                        diffs.append(f"{k}: expected {exp_val}, got {act_val}")

                if meta_pass:
                    checks_log.append(f"  [PASS] Video Metadata: {meta['effectiveWidth']}x{meta['effectiveHeight']} (isPortrait={meta['isPortrait']}, rotation={meta['rotation']})")
                else:
                    case_passed = False
                    checks_log.append(f"  [FAIL] Video Metadata mismatch: {', '.join(diffs)}")

        # 2. Audio extraction
        temp_wav = os.path.join(TEMP_DIR, f"{cid}.wav")
        out_json = os.path.join(TEMP_DIR, f"{cid}_out.json")

        if target_file.lower().endswith(".wav"):
            audio_for_transcribe = target_file
        else:
            extract_wav(target_file, temp_wav)
            audio_for_transcribe = temp_wav

        # 3. Run production transcription script
        transcribe_script = os.path.join(ROOT_DIR, "python", "transcribe.py")
        cmd = [
            python_bin, transcribe_script,
            "--audio", audio_for_transcribe,
            "--output", out_json,
            "--language", case.get("language", "en")
        ]
        if "model" in case:
            cmd.extend(["--model", case["model"]])

        t0 = time.time()
        rc, stdout, stderr = run_cmd(cmd)
        elapsed = time.time() - t0

        if rc != 0 or not os.path.exists(out_json):
            case_passed = False
            checks_log.append(f"  [FAIL] Transcription script failed (code {rc}): {stderr[:300]}")
            overall_pass = False
            summary_results.append({"name": cname, "status": "FAIL", "log": checks_log})
            for line in checks_log:
                print(line)
            continue

        with open(out_json, "r", encoding="utf-8") as f:
            tdata = json.load(f)

        words = tdata.get("words", [])
        segments = tdata.get("segments", [])
        word_count = len(words)

        checks_log.append(f"  [*] Transcribed in {elapsed:.2f}s | {word_count} words | {len(segments)} segments")

        # 4. Check: Zero U+FFFD characters
        if case.get("require_zero_ufffd", True):
            ufffd_in_words = sum(1 for w in words if "\ufffd" in w.get("word", ""))
            ufffd_in_segs = sum(1 for s in segments if "\ufffd" in s.get("text", ""))
            if ufffd_in_words == 0 and ufffd_in_segs == 0:
                checks_log.append("  [PASS] Zero U+FFFD characters: 0 found in words and segments")
            else:
                case_passed = False
                checks_log.append(f"  [FAIL] Found U+FFFD characters! ({ufffd_in_words} in words, {ufffd_in_segs} in segments)")

        # 5. Check: No gap > allowed limit (default 2.0s)
        max_gap_limit = case.get("max_allowed_word_gap_sec", 2.0)
        found_gaps = []
        max_gap_seen = 0.0

        for i in range(len(words) - 1):
            w_end = words[i].get("end", 0.0)
            next_start = words[i + 1].get("start", 0.0)
            gap = round(next_start - w_end, 2)
            if gap > max_gap_seen:
                max_gap_seen = gap
            if gap > max_gap_limit:
                found_gaps.append((words[i].get("word"), w_end, next_start, words[i + 1].get("word"), gap))

        if len(found_gaps) == 0:
            checks_log.append(f"  [PASS] No word gaps > {max_gap_limit}s: max gap = {max_gap_seen:.2f}s")
        else:
            case_passed = False
            checks_log.append(f"  [FAIL] Found {len(found_gaps)} gap(s) > {max_gap_limit}s (max gap = {max_gap_seen:.2f}s): {found_gaps[:2]}")

        # 6. Check: Word count within +-tolerance%
        exp_count = case.get("expected_word_count")
        tol_pct = case.get("word_count_tolerance_pct", 5)
        if exp_count is not None:
            min_allowed = int(round(exp_count * (1.0 - (tol_pct / 100.0))))
            max_allowed = int(round(exp_count * (1.0 + (tol_pct / 100.0))))
            pct_diff = round(((word_count - exp_count) / exp_count) * 100.0, 1) if exp_count > 0 else 0.0

            if min_allowed <= word_count <= max_allowed:
                checks_log.append(f"  [PASS] Word count: {word_count} (baseline: {exp_count}, allowed range: {min_allowed}-{max_allowed}, delta: {pct_diff:+.1f}%)")
            else:
                case_passed = False
                checks_log.append(f"  [FAIL] Word count {word_count} out of range! (baseline: {exp_count}, range: {min_allowed}-{max_allowed}, delta: {pct_diff:+.1f}%)")

        # 7. Check: Outro / Silence Anti-Hallucination
        max_last_word = case.get("max_last_word_timestamp")
        if max_last_word is not None:
            last_end = words[-1].get("end", 0.0) if words else 0.0
            if last_end <= max_last_word:
                checks_log.append(f"  [PASS] Anti-hallucination outro check: last word ended at {last_end:.2f}s (silence threshold: {max_last_word:.2f}s)")
            else:
                case_passed = False
                checks_log.append(f"  [FAIL] Potential hallucination in outro: last word ended at {last_end:.2f}s (> {max_last_word:.2f}s)")

        # 8. Check: Word Error Rate (WER) against expected ground truth
        exp_file_rel = case.get("expected_text_file")
        exp_file_path = None
        if exp_file_rel:
            candidate = os.path.join(ROOT_DIR, exp_file_rel)
            if os.path.exists(candidate):
                exp_file_path = candidate
        if not exp_file_path:
            candidate_default = os.path.join(os.path.dirname(os.path.abspath(__file__)), "expected", f"{cid}.txt")
            if os.path.exists(candidate_default):
                exp_file_path = candidate_default

        if exp_file_path and os.path.exists(exp_file_path):
            with open(exp_file_path, "r", encoding="utf-8") as ef:
                ref_raw = ef.read()
            ref_tokens = normalize_text(ref_raw)
            wer_res = compute_wer_and_diff(ref_tokens, words)
            wer_pct = wer_res["wer"] * 100.0
            subs = wer_res["substitutions"]
            dels = wer_res["deletions"]
            inss = wer_res["insertions"]

            max_wer = case.get("max_allowed_wer")
            status_tag = "[PASS]"
            if max_wer is not None and wer_res["wer"] > max_wer:
                case_passed = False
                status_tag = "[FAIL]"

            checks_log.append(f"  {status_tag} Word Error Rate (WER): {wer_pct:.2f}% (Ref={wer_res['ref_len']}, Hyp={wer_res['hyp_len']}, S={len(subs)}, D={len(dels)}, I={len(inss)}) against {os.path.basename(exp_file_path)}")

            if subs or dels or inss:
                checks_log.append("         --- Transcript Alignment Differences ---")
                for s in subs:
                    checks_log.append(f"         - [SUB at {s[3]:.2f}s]: expected '{s[1]}', got '{s[2]}'")
                for d in dels:
                    checks_log.append(f"         - [DEL near {d[3]:.2f}s]: missing '{d[1]}'")
                for ins in inss:
                    checks_log.append(f"         - [INS at {ins[3]:.2f}s]: extra '{ins[2]}'")

        for line in checks_log:
            print(line)

        if not case_passed:
            overall_pass = False
            summary_results.append({"name": cname, "status": "FAIL"})
        else:
            summary_results.append({"name": cname, "status": "PASS"})

    # Clean up temp golden dir
    try:
        shutil.rmtree(TEMP_DIR, ignore_errors=True)
    except Exception:
        pass

    print("\n" + "=" * 80)
    print("                         SUMMARY OF GOLDEN REGRESSION TESTS                      ")
    print("=" * 80)
    for res in summary_results:
        status_marker = f"[{res['status']}]"
        print(f"  {status_marker:<10} {res['name']}")

    print("=" * 80)
    if overall_pass:
        print(">>> ALL GOLDEN REGRESSION CHECKS PASSED SUCCESSFULLY (PASS) <<<")
        sys.exit(0)
    else:
        print(">>> ONE OR MORE GOLDEN REGRESSION CHECKS FAILED (FAIL) <<<")
        sys.exit(1)

if __name__ == "__main__":
    run_golden_suite()
