import sys
import os

# Add root directory to sys.path so cuda_helper can be imported
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except Exception as e:
    print(f"Warning: cuda_helper failed: {e}")

try:
    import faster_whisper
    import ctranslate2
    print("OK: faster-whisper and ctranslate2 are installed.")
    sys.exit(0)
except ImportError as e:
    print(f"FAILED: Missing Python package: {e}")
    sys.exit(1)
except Exception as e:
    print(f"FAILED: Error importing packages: {e}")
    sys.exit(1)
