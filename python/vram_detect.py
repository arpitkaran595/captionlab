import json
import subprocess
import sys
import shutil

def query_nvidia_smi():
    """Queries nvidia-smi for GPU name and memory details."""
    nvidia_smi = shutil.which("nvidia-smi")
    if not nvidia_smi:
        return None

    try:
        cmd = [
            nvidia_smi,
            "--query-gpu=name,memory.total,memory.free,memory.used",
            "--format=csv,noheader,nounits"
        ]
        result = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            timeout=5,
            check=True
        )
        lines = result.stdout.strip().split("\n")
        if not lines or not lines[0]:
            return None

        # Take first GPU (or primary)
        parts = [p.strip() for p in lines[0].split(",")]
        if len(parts) >= 4:
            name = parts[0]
            total_mb = float(parts[1])
            free_mb = float(parts[2])
            used_mb = float(parts[3])
            return {
                "name": name,
                "total_mb": total_mb,
                "free_mb": free_mb,
                "used_mb": used_mb,
                "total_gb": round(total_mb / 1024, 2),
                "free_gb": round(free_mb / 1024, 2),
                "used_gb": round(used_mb / 1024, 2),
            }
    except Exception:
        pass
    return None

def detect_device_and_model():
    """
    Auto-detects GPU VRAM and chooses the best model and compute type:
    Auto Order:
    - >= 5.5 GB free VRAM: large-v3-turbo on GPU (float16)
    - >= 1.2 GB free VRAM: large-v3-turbo on GPU (int8_float16)
    - < 1.2 GB free VRAM or no GPU: large-v3-turbo on CPU (int8)
    Note: 'small' is never chosen by Auto; it is only used if manually selected in the Model dropdown.
    """
    gpu_info = query_nvidia_smi()

    if not gpu_info:
        return {
            "has_gpu": False,
            "gpu_name": None,
            "total_vram_gb": 0,
            "free_vram_gb": 0,
            "recommended_device": "cpu",
            "recommended_model": "large-v3-turbo",
            "recommended_compute_type": "int8",
            "message": "No NVIDIA GPU detected. Using turbo on CPU (int8).",
            "model_device_display": "turbo on CPU: no GPU detected",
            "device_reason": "No GPU detected",
            "tier": "cpu"
        }

    free_gb = gpu_info["free_gb"]
    total_gb = gpu_info["total_gb"]
    gpu_name = gpu_info["name"]

    if free_gb >= 5.5:
        device = "cuda"
        model = "large-v3-turbo"
        compute_type = "float16"
        tier = "gpu_high"
        message = f"Optimal GPU VRAM ({free_gb:.1f} GB free of {total_gb:.1f} GB on {gpu_name}). Using turbo on GPU (float16)."
        display = "turbo on GPU"
        reason = f"Optimal VRAM ({free_gb:.1f} GB free)"
    elif free_gb >= 1.2:
        device = "cuda"
        model = "large-v3-turbo"
        compute_type = "int8_float16"
        tier = "gpu_medium"
        message = f"GPU VRAM sufficient ({free_gb:.1f} GB free of {total_gb:.1f} GB on {gpu_name}). Using turbo on GPU (int8_float16)."
        display = "turbo on GPU"
        reason = f"VRAM sufficient ({free_gb:.1f} GB free)"
    else:
        device = "cpu"
        model = "large-v3-turbo"
        compute_type = "int8"
        tier = "cpu_fallback"
        message = f"GPU memory too low ({free_gb:.1f} GB free < 1.2 GB on {gpu_name}). Falling back to CPU mode (int8)."
        display = "turbo on CPU: GPU memory too low"
        reason = f"GPU memory too low ({free_gb:.1f} GB free < 1.2 GB)"

    return {
        "has_gpu": True,
        "gpu_name": gpu_name,
        "total_vram_gb": total_gb,
        "free_vram_gb": free_gb,
        "recommended_device": device,
        "recommended_model": model,
        "recommended_compute_type": compute_type,
        "message": message,
        "model_device_display": display,
        "device_reason": reason,
        "tier": tier
    }

if __name__ == "__main__":
    info = detect_device_and_model()
    print(json.dumps(info, indent=2))
