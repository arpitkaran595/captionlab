import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    from cuda_helper import setup_cuda_dlls
    setup_cuda_dlls()
except Exception:
    pass

try:
    import ctranslate2
    count = 0
    try:
        count = ctranslate2.get_cuda_device_count()
    except Exception:
        count = 0

    if count > 0:
        print(f"OK: CUDA acceleration available ({count} device detected).")
    else:
        print("INFO: No NVIDIA GPU or driver detected. CaptionLab will run on CPU (int8) automatically.")
    sys.exit(0)
except Exception as e:
    print(f"INFO: CTranslate2 loaded in CPU mode: {e}")
    sys.exit(0)
