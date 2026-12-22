import argparse
import json
import os
import sys
import time
import traceback
import subprocess
import shutil

os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"

# Import CUDA helper before ctranslate2 / faster-whisper
try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except ImportError:
    pass

from vram_detect import detect_device_and_model

def get_ffmpeg_path():
    """Finds ffmpeg executable from PATH or common dirs."""
    ff = shutil.which("ffmpeg")
    if ff:
        return ff
    root_bin = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "bin", "ffmpeg.exe")
    if os.path.exists(root_bin):
        return root_bin
    return "ffmpeg"

def sanitize_word_token(word_str: str) -> str:
    """Removes U+FFFD replacement characters from word."""
    if not word_str:
        return ""
    return word_str.replace("\ufffd", "").strip()

def run_gap_recovery_pass(model, audio_path, words, total_duration, lang_param, initial_prompt=None):
    """
    Finds gaps > 2.0s between consecutive words (or words spanning > 4s).
    Cuts the audio window with +/- 1.0s padding using ffmpeg,
    and re-transcribes with the most permissive settings.
    Merges recovered words in time order without touching other timings.
    Runs ONLY if gaps longer than 2.0s are found; otherwise skips with notification.
    """
    if not words or len(words) < 2:
        print(json.dumps({
            "type": "status",
            "stage": "gap_recovery",
            "message": "No word gaps to analyze. Skipping gap recovery pass."
        }), flush=True)
        return words, 0, "Skipped (no gaps > 2.0s)"

    sorted_words = sorted(words, key=lambda x: x["start"])
    gaps_to_recover = []

    # Check gap between consecutive words (> 2.0s)
    for i in range(len(sorted_words) - 1):
        g_start = sorted_words[i]["end"]
        g_end = sorted_words[i + 1]["start"]
        dur = round(g_end - g_start, 2)
        if dur > 2.0:
            gaps_to_recover.append((g_start, g_end))

    # Check words that span suspiciously long (> 4.0s)
    for w in sorted_words:
        w_dur = w["end"] - w["start"]
        if w_dur > 4.0:
            gaps_to_recover.append((w["start"], w["end"]))

    if not gaps_to_recover:
        print(json.dumps({
            "type": "status",
            "stage": "gap_recovery",
            "message": "No speech gaps > 2.0s found. Skipping gap recovery pass."
        }), flush=True)
        return sorted_words, 0, "Skipped (no gaps > 2.0s)"

    print(json.dumps({
        "type": "status",
        "stage": "gap_recovery",
        "message": f"Found {len(gaps_to_recover)} gap(s) > 2.0s. Running gap recovery pass..."
    }), flush=True)

    ffmpeg_bin = get_ffmpeg_path()
    temp_dir = os.path.join(os.path.dirname(audio_path), "gap_slices")
    os.makedirs(temp_dir, exist_ok=True)

    recovered_words = []
    recovered_gaps_count = 0

    for idx, (g_start, g_end) in enumerate(gaps_to_recover):
        pad = 1.0
        cut_start = max(0.0, g_start - pad)
        cut_end = min(total_duration, g_end + pad)
        slice_wav = os.path.join(temp_dir, f"gap_slice_{idx}_{int(cut_start*100)}.wav")

        try:
            cmd = [
                ffmpeg_bin, "-y",
                "-ss", str(cut_start),
                "-to", str(cut_end),
                "-i", audio_path,
                "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
                slice_wav
            ]
            subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)

            if os.path.exists(slice_wav):
                sub_segs, _ = model.transcribe(
                    slice_wav,
                    language=lang_param,
                    word_timestamps=True,
                    vad_filter=False,
                    condition_on_previous_text=False,
                    log_prob_threshold=None,
                    no_speech_threshold=None,
                    temperature=0.0,
                    initial_prompt=initial_prompt
                )
                slice_words = []
                for ss in sub_segs:
                    if ss.words:
                        for sw in ss.words:
                            cleaned = sanitize_word_token(sw.word)
                            if not cleaned:
                                continue
                            abs_start = round(cut_start + sw.start, 2)
                            abs_end = round(cut_start + sw.end, 2)
                            # Only include words that fall within the gap
                            if (abs_start >= g_start - 0.15) and (abs_end <= g_end + 0.15):
                                slice_words.append({
                                    "word": cleaned,
                                    "start": abs_start,
                                    "end": abs_end,
                                    "probability": round(sw.probability, 3)
                                })
                if slice_words:
                    recovered_words.extend(slice_words)
                    recovered_gaps_count += 1
        except Exception as e:
            print(json.dumps({"type": "debug", "gap_recovery_error": str(e)}), flush=True)

    shutil.rmtree(temp_dir, ignore_errors=True)

    if recovered_words:
        sorted_words.extend(recovered_words)
        sorted_words.sort(key=lambda x: x["start"])

    return sorted_words, recovered_gaps_count, f"Recovered {recovered_gaps_count} gap(s) across {len(gaps_to_recover)} window(s)"

def sanitize_words_list(words):
    """
    Sanitizes word list so that NO word ever contains U+FFFD ('\ufffd').
    If a solitary artifact token appears, discards it.
    If part of a word, strips it and flags low confidence.
    """
    sanitized = []
    ufffd_count = 0
    for w in words:
        raw_word = w.get("word", "")
        if "\ufffd" in raw_word:
            ufffd_count += 1
            cleaned = sanitize_word_token(raw_word)
            if not cleaned:
                # Solitary artifact byte fragment (e.g. 0.04s)
                continue
            w["word"] = cleaned
            w["probability"] = min(w.get("probability", 0.5), 0.3)
        if w["word"].strip():
            sanitized.append(w)
    return sanitized, ufffd_count

def format_timestamp(seconds: float) -> str:
    """Helper to format seconds into standard HH:MM:SS,mmm string"""
    m, s = divmod(seconds, 60)
    h, m = divmod(m, 60)
    ms = int(round((seconds - int(seconds)) * 1000))
    return f"{int(h):02d}:{int(m):02d}:{int(s):02d},{ms:03d}"

def transcribe_audio(
    audio_path: str,
    output_path: str,
    language: str = "auto",
    requested_model: str = "auto",
    requested_device: str = "auto",
    requested_compute_type: str = "auto",
    condition_on_previous_text: bool = False,
    custom_initial_prompt: str = None,
    use_glossary_prompt: bool = True
):
    if not os.path.exists(audio_path):
        err = {"type": "error", "error_code": "FILE_NOT_FOUND", "error": f"Audio file not found: {audio_path}"}
        print(json.dumps(err), flush=True)
        sys.exit(1)

    # 1. Determine model, device, and compute_type
    auto_specs = detect_device_and_model()

    # Rule: 'small' is only used if explicitly requested in requested_model
    model_name = requested_model if requested_model != "auto" else auto_specs["recommended_model"]
    device = requested_device if requested_device != "auto" else auto_specs["recommended_device"]
    compute_type = requested_compute_type if requested_compute_type != "auto" else auto_specs["recommended_compute_type"]

    # Special handling: if running on CPU, compute_type should be int8
    if device == "cpu" and compute_type in ["float16", "int8_float16"]:
        compute_type = "int8"

    lang_param = None
    if language and language.lower() not in ["auto", "none", ""]:
        # If Hindi, faster-whisper code is "hi"
        lang_param = language.lower()
        if lang_param.startswith("hin"):
            lang_param = "hi"
        elif lang_param.startswith("eng"):
            lang_param = "en"

    # Emit starting status
    print(json.dumps({
        "type": "status",
        "stage": "loading_model",
        "model": model_name,
        "device": device,
        "compute_type": compute_type,
        "language": lang_param or "auto",
        "hardware_info": auto_specs["message"]
    }), flush=True)

    # 2. Load model with CUDA OOM handling and fallback
    try:
        from faster_whisper import WhisperModel
    except Exception as e:
        err = {
            "type": "error",
            "error_code": "DEPENDENCY_ERROR",
            "error": f"Failed to import faster_whisper: {str(e)}. Make sure dependencies are installed."
        }
        print(json.dumps(err), flush=True)
        sys.exit(1)

    t_load_start = time.time()
    model = None
    actual_device = device
    actual_compute_type = compute_type
    device_reason = auto_specs.get("device_reason", "")
    
    # Model display text for status pill and results card
    short_model = "turbo" if "turbo" in model_name else model_name

    if device == "cuda":
        try:
            model = WhisperModel(
                model_name,
                device="cuda",
                compute_type=compute_type,
                cpu_threads=os.cpu_count() or 4
            )
            actual_device = "cuda"
            actual_compute_type = compute_type
            model_device_display = f"{short_model} on GPU"
            device_reason = auto_specs.get("device_reason", "GPU VRAM sufficient")
        except Exception as e:
            err_msg = str(e).lower()
            if "out of memory" in err_msg or "cuda" in err_msg or "memory" in err_msg:
                # Catch CUDA OOM at load time and fall back to CPU
                print(json.dumps({
                    "type": "status",
                    "stage": "fallback",
                    "message": f"GPU memory too low for {model_name} on CUDA ({err_msg}). Falling back to {model_name} (int8) on CPU..."
                }), flush=True)
                actual_device = "cpu"
                actual_compute_type = "int8"
                model_device_display = f"{short_model} on CPU: GPU memory too low"
                device_reason = "GPU memory too low: CUDA out-of-memory fallback"
                model = WhisperModel(
                    model_name,
                    device="cpu",
                    compute_type="int8",
                    cpu_threads=os.cpu_count() or 4
                )
            else:
                print(json.dumps({
                    "type": "error",
                    "error_code": "CUDA_ERROR",
                    "error": f"CUDA initialization failed: {str(e)}",
                    "details": str(e)
                }), flush=True)
                sys.exit(3)
    else:
        actual_device = "cpu"
        actual_compute_type = "int8" if compute_type in ["float16", "int8_float16"] else compute_type
        if requested_device == "cpu":
            model_device_display = f"{short_model} on CPU: manual choice"
            device_reason = "Manual CPU selection"
        else:
            model_device_display = f"{short_model} on CPU: GPU memory too low"
            device_reason = auto_specs.get("device_reason", "GPU memory too low (<1.2 GB free)")

        model = WhisperModel(
            model_name,
            device="cpu",
            compute_type=actual_compute_type,
            cpu_threads=os.cpu_count() or 4
        )

    timing_model_load = round(time.time() - t_load_start, 2)

    # Load glossary target words into initial_prompt if present, or use custom_initial_prompt
    initial_prompt = custom_initial_prompt
    if not initial_prompt and use_glossary_prompt:
        try:
            data_dir = os.environ.get("DATA_DIR") or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
            glossary_file = os.path.join(data_dir, "glossary.json")
            if os.path.exists(glossary_file):
                with open(glossary_file, "r", encoding="utf-8") as gf:
                    g_entries = json.load(gf)
                    if isinstance(g_entries, list):
                        target_words = []
                        seen = set()
                        for e in g_entries:
                            if not isinstance(e, dict):
                                continue
                            f_val = str(e.get("from") or "").strip()
                            t_val = str(e.get("to") or "").strip()
                            if not t_val or not f_val:
                                continue
                            # Exclude no-op rule (from === to)
                            if f_val.lower() == t_val.lower():
                                continue
                            # Exclude single character rules
                            if len(f_val) <= 1 or len(t_val) <= 1:
                                continue
                            # Dedupe case-insensitively while preserving target text
                            t_key = t_val.lower()
                            if t_key not in seen:
                                seen.add(t_key)
                                target_words.append(t_val)

                        if target_words:
                            target_words = target_words[:30]  # Cap at 30 terms
                            initial_prompt = ", ".join(target_words)
        except Exception:
            initial_prompt = None
    elif not use_glossary_prompt and not initial_prompt:
        initial_prompt = None

    # 3. VAD & Transcribe with word timestamps
    print(json.dumps({
        "type": "status",
        "stage": "transcribing",
        "message": f"Starting transcription with word_timestamps=True ({model_device_display})..."
    }), flush=True)

    t_vad_start = time.time()
    try:
        segments, info = model.transcribe(
            audio_path,
            language=lang_param,
            word_timestamps=True,
            vad_filter=True,
            vad_parameters=dict(
                threshold=0.3,
                min_silence_duration_ms=2000,
                speech_pad_ms=400
            ),
            condition_on_previous_text=condition_on_previous_text,
            initial_prompt=initial_prompt
        )
    except Exception as e:
        err_msg = str(e).lower()
        if actual_device == "cuda" and ("out of memory" in err_msg or "cuda" in err_msg):
            # Fall back to CPU during transcribe
            print(json.dumps({
                "type": "status",
                "stage": "fallback",
                "message": f"CUDA OOM during transcribe initialization. Falling back to {short_model} on CPU (int8)..."
            }), flush=True)
            actual_device = "cpu"
            actual_compute_type = "int8"
            model_device_display = f"{short_model} on CPU: GPU memory too low"
            device_reason = "GPU memory too low: CUDA out-of-memory fallback"
            model = WhisperModel(
                model_name,
                device="cpu",
                compute_type="int8",
                cpu_threads=os.cpu_count() or 4
            )
            t_vad_start = time.time()
            segments, info = model.transcribe(
                audio_path,
                language=lang_param,
                word_timestamps=True,
                vad_filter=True,
                vad_parameters=dict(
                    threshold=0.3,
                    min_silence_duration_ms=2000,
                    speech_pad_ms=400
                ),
                condition_on_previous_text=condition_on_previous_text,
                initial_prompt=initial_prompt
            )
        else:
            raise e

    timing_vad = round(time.time() - t_vad_start, 2)
    total_duration = max(info.duration, 0.001)

    print(json.dumps({
        "type": "audio_info",
        "duration": round(total_duration, 2),
        "detected_language": info.language,
        "language_probability": round(info.language_probability, 3)
    }), flush=True)

    # 4. Transcription decoding pass
    t_transcribe_start = time.time()
    all_segments = []
    all_words = []
    seg_id = 0

    try:
        for segment in segments:
            seg_words = []
            if segment.words:
                for w in segment.words:
                    word_obj = {
                        "word": w.word.strip(),
                        "start": round(w.start, 2),
                        "end": round(w.end, 2),
                        "probability": round(w.probability, 3)
                    }
                    if word_obj["word"]:  # Avoid empty tokens
                        seg_words.append(word_obj)
                        all_words.append(word_obj)

            seg_data = {
                "id": seg_id,
                "start": round(segment.start, 2),
                "end": round(segment.end, 2),
                "text": segment.text.strip(),
                "words": seg_words
            }
            all_segments.append(seg_data)
            seg_id += 1

            # Calculate and emit progress percentage (0 - 90%)
            progress_pct = min(90, int((segment.end / total_duration) * 90))
            print(json.dumps({
                "type": "progress",
                "percent": progress_pct,
                "current_time": round(segment.end, 2),
                "total_duration": round(total_duration, 2),
                "last_segment": seg_data["text"]
            }), flush=True)
    except Exception as e:
        err_msg = str(e).lower()
        if actual_device == "cuda" and ("out of memory" in err_msg or "cuda" in err_msg):
            print(json.dumps({
                "type": "status",
                "stage": "fallback",
                "message": f"CUDA OOM mid-decoding. Falling back to CPU mode (int8)..."
            }), flush=True)
            actual_device = "cpu"
            actual_compute_type = "int8"
            model_device_display = f"{short_model} on CPU: GPU memory too low"
            device_reason = "GPU memory too low: CUDA out-of-memory fallback"
            model = WhisperModel(
                model_name,
                device="cpu",
                compute_type="int8",
                cpu_threads=os.cpu_count() or 4
            )
            all_segments = []
            all_words = []
            seg_id = 0
            t_transcribe_start = time.time()
            segments_cpu, info = model.transcribe(
                audio_path,
                language=lang_param,
                word_timestamps=True,
                vad_filter=True,
                vad_parameters=dict(
                    threshold=0.3,
                    min_silence_duration_ms=2000,
                    speech_pad_ms=400
                ),
                condition_on_previous_text=False,
                initial_prompt=initial_prompt
            )
            for segment in segments_cpu:
                seg_words = []
                if segment.words:
                    for w in segment.words:
                        word_obj = {
                            "word": w.word.strip(),
                            "start": round(w.start, 2),
                            "end": round(w.end, 2),
                            "probability": round(w.probability, 3)
                        }
                        if word_obj["word"]:
                            seg_words.append(word_obj)
                            all_words.append(word_obj)
                seg_data = {
                    "id": seg_id,
                    "start": round(segment.start, 2),
                    "end": round(segment.end, 2),
                    "text": segment.text.strip(),
                    "words": seg_words
                }
                all_segments.append(seg_data)
                seg_id += 1
        else:
            raise e

    timing_transcription = round(time.time() - t_transcribe_start, 2)

    # 5. Gap Recovery Pass (runs ONLY if gaps > 2.0s are found)
    t_gap_start = time.time()
    all_words, recovered_gaps_count, gap_status = run_gap_recovery_pass(
        model=model,
        audio_path=audio_path,
        words=all_words,
        total_duration=total_duration,
        lang_param=lang_param,
        initial_prompt=initial_prompt
    )
    timing_gap_recovery = round(time.time() - t_gap_start, 2)

    # 6. Sanitizer Pass (Guarantee ZERO U+FFFD '\ufffd' in output)
    t_san_start = time.time()
    all_words, ufffd_count = sanitize_words_list(all_words)

    # Sanitize segments text as well
    cleaned_segments = []
    for seg in all_segments:
        cleaned_text = seg["text"].replace("\ufffd", "").strip()
        if cleaned_text:
            seg["text"] = cleaned_text
            seg["words"] = [w for w in seg.get("words", []) if "\ufffd" not in w["word"] and sanitize_word_token(w["word"])]
            cleaned_segments.append(seg)
    all_segments = cleaned_segments
    timing_sanitize = round(time.time() - t_san_start, 2)

    # Timing Breakdown computation
    timing_total = round(timing_model_load + timing_vad + timing_transcription + timing_gap_recovery + timing_sanitize, 2)
    timing_breakdown = {
        "model_load": timing_model_load,
        "vad": timing_vad,
        "transcription": timing_transcription,
        "gap_recovery": timing_gap_recovery,
        "sanitize": timing_sanitize,
        "total": timing_total
    }

    print(json.dumps({
        "type": "timing_breakdown",
        "timings": timing_breakdown,
        "gap_recovery_status": gap_status,
        "model_device_display": model_device_display,
        "device_reason": device_reason
    }), flush=True)

    # Find remaining potential gaps (> 2.0s) for user UI warning
    potential_gaps = []
    for i in range(len(all_words) - 1):
        g_s = all_words[i]["end"]
        g_e = all_words[i + 1]["start"]
        dur = round(g_e - g_s, 2)
        if dur > 2.0:
            potential_gaps.append({
                "start": g_s,
                "end": g_e,
                "duration": dur
            })

    # 7. Save JSON single source of truth
    transcript_result = {
        "version": "1.0",
        "metadata": {
            "source_audio": audio_path,
            "duration": round(total_duration, 2),
            "language": lang_param or info.language,
            "detected_language": info.language,
            "language_probability": round(info.language_probability, 3),
            "model": model_name,
            "device": actual_device,
            "compute_type": actual_compute_type,
            "model_device_display": model_device_display,
            "device_reason": device_reason,
            "elapsed_seconds": timing_total,
            "timing_breakdown": timing_breakdown,
            "gap_recovery_status": gap_status,
            "total_words": len(all_words),
            "total_segments": len(all_segments),
            "potential_gaps": potential_gaps,
            "recovered_gaps_count": recovered_gaps_count,
            "sanitized_ufffd_count": ufffd_count,
            "initial_prompt": initial_prompt,
            "use_glossary_prompt": use_glossary_prompt
        },
        "words": all_words,
        "segments": all_segments
    }

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(transcript_result, f, ensure_ascii=False, indent=2)

    print(json.dumps({
        "type": "complete",
        "output_path": output_path,
        "word_count": len(all_words),
        "segment_count": len(all_segments),
        "elapsed_seconds": timing_total,
        "duration": round(total_duration, 2),
        "model": model_name,
        "device": actual_device,
        "compute_type": actual_compute_type,
        "model_device_display": model_device_display,
        "device_reason": device_reason,
        "timing_breakdown": timing_breakdown,
        "gap_recovery_status": gap_status
    }), flush=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CaptionLab Faster-Whisper Transcription Worker")
    parser.add_argument("--audio", required=True, help="Path to input audio file (WAV)")
    parser.add_argument("--output", required=True, help="Path to save result JSON")
    parser.add_argument("--language", default="auto", help="Language code (e.g. hi, en, auto)")
    parser.add_argument("--model", default="auto", help="Model name (e.g. large-v3-turbo, small, auto)")
    parser.add_argument("--device", default="auto", help="Device (cuda, cpu, auto)")
    parser.add_argument("--compute_type", default="auto", help="Compute type (float16, int8_float16, int8, auto)")
    parser.add_argument("--condition_on_previous_text", default="false", help="Condition on previous text (true/false)")
    parser.add_argument("--initial_prompt", default=None, help="Custom initial prompt text")
    parser.add_argument("--use_glossary_prompt", default="true", help="Use glossary words to guide transcription (true/false)")

    args = parser.parse_args()
    cond_prev = str(args.condition_on_previous_text).strip().lower() in ["true", "1", "yes"]
    use_gloss_prompt = str(args.use_glossary_prompt).strip().lower() in ["true", "1", "yes"]
    transcribe_audio(
        audio_path=args.audio,
        output_path=args.output,
        language=args.language,
        requested_model=args.model,
        requested_device=args.device,
        requested_compute_type=args.compute_type,
        condition_on_previous_text=cond_prev,
        custom_initial_prompt=args.initial_prompt,
        use_glossary_prompt=use_gloss_prompt
    )
