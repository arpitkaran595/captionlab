import sys
import os

os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"

try:
    from faster_whisper import download_model
    model_name = "large-v3-turbo"
    path = download_model(model_name)
    print(f"OK: Model '{model_name}' verified at {path}")
    sys.exit(0)
except Exception as e:
    print(f"FAILED: Failed to load or download Whisper model: {e}")
    sys.exit(1)
