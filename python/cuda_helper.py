import os
import sys

def setup_cuda_dlls():
    """
    On Windows, Python 3.8+ does not automatically search PATH for loaded DLLs.
    Ensure nvidia-cublas and nvidia-cudnn DLL directories from site-packages
    are added via os.add_dll_directory and prepended to PATH.
    """
    if sys.platform != "win32":
        return

    added_paths = []

    # 1. Check site-packages under sys.prefix / virtualenv
    site_packages_dirs = [p for p in sys.path if "site-packages" in p]
    for sp in site_packages_dirs:
        nvidia_dir = os.path.join(sp, "nvidia")
        if os.path.isdir(nvidia_dir):
            for sub in ["cublas", "cudnn", "cuda_runtime", "cufft", "curand"]:
                bin_dir = os.path.join(nvidia_dir, sub, "bin")
                if os.path.isdir(bin_dir):
                    try:
                        os.add_dll_directory(bin_dir)
                        added_paths.append(bin_dir)
                    except Exception:
                        pass

        # Also check torch\lib if installed
        torch_lib = os.path.join(sp, "torch", "lib")
        if os.path.isdir(torch_lib):
            try:
                os.add_dll_directory(torch_lib)
                added_paths.append(torch_lib)
            except Exception:
                pass

    # Prepend to PATH as well
    if added_paths:
        current_path = os.environ.get("PATH", "")
        new_path = ";".join(added_paths) + ";" + current_path
        os.environ["PATH"] = new_path

if __name__ == "__main__":
    setup_cuda_dlls()
    print("CUDA DLL setup completed.")
