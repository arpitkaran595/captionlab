import os
import sys
import subprocess
import shutil
import time
import webbrowser
import json

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
LOG_FILE = os.path.join(ROOT_DIR, "start_log.txt")

class TeeLogger:
    """Tees stdout and stderr to both the console and start_log.txt"""
    def __init__(self, file_path):
        self.terminal = sys.stdout
        self.file = open(file_path, "w", encoding="utf-8", buffering=1)

    def write(self, message):
        self.terminal.write(message)
        self.terminal.flush()
        try:
            self.file.write(message)
            self.file.flush()
        except Exception:
            pass

    def flush(self):
        self.terminal.flush()
        try:
            self.file.flush()
        except Exception:
            pass

logger = TeeLogger(LOG_FILE)
sys.stdout = logger
sys.stderr = logger

def log_step(step_num, total_steps, title):
    print(f"\n[{step_num}/{total_steps}] {title}...")

def log_ok(message):
    print(f"      OK: {message}")

def log_failed(message):
    print(f"      FAILED: {message}")

def find_executable(names, extra_dirs=None):
    """Finds an executable in PATH or specific common directories."""
    dirs = [ROOT_DIR]
    if extra_dirs:
        dirs.extend(extra_dirs)
    
    path_dirs = os.environ.get("PATH", "").split(os.pathsep)
    dirs.extend(path_dirs)

    for d in dirs:
        for name in names:
            full_path = os.path.join(d, name)
            if os.path.isfile(full_path):
                return full_path
    return None

def run_cmd(args, cwd=ROOT_DIR, timeout=None):
    """Runs a command and streams output to stdout/log."""
    try:
        proc = subprocess.run(
            args,
            cwd=cwd,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=timeout,
            check=False
        )
        return proc.returncode, proc.stdout.strip()
    except Exception as e:
        return 1, str(e)

def main():
    print("=" * 72)
    print("             CaptionLab - Local Windows Setup & Launcher")
    print("=" * 72)
    print(f"Working Directory: {ROOT_DIR}")
    print(f"Logging output to: {LOG_FILE}")
    print("Time: " + time.strftime("%Y-%m-%d %H:%M:%S"))

    TOTAL_STEPS = 8

    # -------------------------------------------------------------
    # Step 1: Check Node.js & npm
    # -------------------------------------------------------------
    log_step(1, TOTAL_STEPS, "Checking Node.js and npm")
    node_exe = find_executable(["node.exe", "node"], extra_dirs=[
        r"C:\Program Files\nodejs",
        os.path.expandvars(r"%LocalAppData%\Programs\node"),
    ])
    npm_cmd = find_executable(["npm.cmd", "npm.exe", "npm"], extra_dirs=[
        r"C:\Program Files\nodejs",
        os.path.expandvars(r"%LocalAppData%\Programs\node"),
    ])

    if not node_exe:
        log_failed("Node.js is not found in PATH or standard installation folders.")
        print("      Plain-language reason: CaptionLab server requires Node.js LTS (v18+).")
        print("      Please install Node.js from https://nodejs.org or run 'winget install OpenJS.NodeJS.LTS'.")
        sys.exit(1)

    code, node_ver = run_cmd([node_exe, "-v"])
    code, npm_ver = run_cmd([npm_cmd or "npm.cmd", "-v"])
    log_ok(f"Found Node.js ({node_ver}) and npm ({npm_ver}) at {node_exe}")

    # Ensure Node directory is in PATH for this session
    node_dir = os.path.dirname(node_exe)
    if node_dir not in os.environ.get("PATH", ""):
        os.environ["PATH"] = node_dir + os.pathsep + os.environ.get("PATH", "")

    # -------------------------------------------------------------
    # Step 2: Check FFmpeg and FFprobe
    # -------------------------------------------------------------
    log_step(2, TOTAL_STEPS, "Checking FFmpeg and FFprobe")
    bin_dir = os.path.join(ROOT_DIR, "bin")
    ffmpeg_exe = find_executable(["ffmpeg.exe", "ffmpeg"], extra_dirs=[
        bin_dir,
        r"C:\Program Files\ffmpeg\bin",
        os.path.expandvars(r"%LocalAppData%\Microsoft\WinGet\Packages")
    ])
    ffprobe_exe = find_executable(["ffprobe.exe", "ffprobe"], extra_dirs=[
        bin_dir,
        r"C:\Program Files\ffmpeg\bin"
    ])

    if not ffmpeg_exe or not ffprobe_exe:
        log_failed("FFmpeg/FFprobe executable not found in PATH.")
        print("      Plain-language reason: FFmpeg is required to extract audio from video files.")
        print("      Please install FFmpeg via 'winget install Gyan.FFmpeg' or put ffmpeg.exe into .\\bin.")
        sys.exit(1)

    log_ok(f"FFmpeg and FFprobe verified ({ffmpeg_exe})")
    ffmpeg_dir = os.path.dirname(ffmpeg_exe)
    if ffmpeg_dir not in os.environ.get("PATH", ""):
        os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")

    # -------------------------------------------------------------
    # Step 3: Setup Python Virtual Environment (venv)
    # -------------------------------------------------------------
    log_step(3, TOTAL_STEPS, "Checking Python virtual environment (venv)")
    venv_dir = os.path.join(ROOT_DIR, "venv")
    venv_python = os.path.join(venv_dir, "Scripts", "python.exe")

    if not os.path.isfile(venv_python):
        print("      Creating clean virtual environment in .\\venv...")
        code, out = run_cmd([sys.executable, "-m", "venv", venv_dir])
        if code != 0 or not os.path.isfile(venv_python):
            log_failed("Failed to create Python virtual environment.")
            print(f"      Plain-language reason: Python venv module returned code {code}. Details:\n{out}")
            sys.exit(1)
        log_ok("Virtual environment created successfully.")
    else:
        log_ok(f"Virtual environment already exists at {venv_dir}")

    # -------------------------------------------------------------
    # Step 4: Verify/Install Python packages (faster-whisper, CUDA)
    # -------------------------------------------------------------
    log_step(4, TOTAL_STEPS, "Verifying faster-whisper and CUDA runtime packages")
    verify_pkg_script = os.path.join(ROOT_DIR, "python", "verify_packages.py")
    code, out = run_cmd([venv_python, verify_pkg_script])

    if code != 0:
        print("      Installing faster-whisper and CUDA runtime packages from requirements.txt...")
        print("      (Note: First-time install downloads CUDA 12 DLL packages; please wait)...")
        req_file = os.path.join(ROOT_DIR, "python", "requirements.txt")
        pip_code, pip_out = run_cmd([venv_python, "-m", "pip", "install", "-r", req_file])
        if pip_code != 0:
            log_failed("pip install failed for required packages.")
            print(f"      Plain-language reason: pip returned code {pip_code}.\n{pip_out}")
            sys.exit(1)

        code, out = run_cmd([venv_python, verify_pkg_script])
        if code != 0:
            log_failed("Package verification failed after pip install.")
            print(f"      Plain-language reason: {out}")
            sys.exit(1)

    # Check CUDA status via separate script
    verify_cuda_script = os.path.join(ROOT_DIR, "python", "verify_cuda.py")
    cuda_code, cuda_out = run_cmd([venv_python, verify_cuda_script])
    log_ok("faster-whisper, ctranslate2, and CUDA packages loaded successfully.")
    print(f"      {cuda_out}")

    # -------------------------------------------------------------
    # Step 5: Hardware & VRAM Auto-Detection
    # -------------------------------------------------------------
    log_step(5, TOTAL_STEPS, "Detecting GPU and VRAM hardware configuration")
    vram_script = os.path.join(ROOT_DIR, "python", "vram_detect.py")
    code, vram_out = run_cmd([venv_python, vram_script])
    if code == 0:
        try:
            hw = json.loads(vram_out)
            log_ok(f"{hw.get('message', 'Hardware detection complete')}")
        except Exception:
            log_ok(vram_out)
    else:
        log_ok("Defaulting to CPU mode (nvidia-smi check skipped).")

    # -------------------------------------------------------------
    # Step 6: Verify Whisper Model Cache (large-v3-turbo)
    # -------------------------------------------------------------
    log_step(6, TOTAL_STEPS, "Verifying Whisper model cache (large-v3-turbo)")
    verify_model_script = os.path.join(ROOT_DIR, "python", "verify_model.py")
    code, model_out = run_cmd([venv_python, verify_model_script])
    if code != 0:
        print("      Downloading large-v3-turbo model weights (~1.6 GB)...")
        download_script = os.path.join(ROOT_DIR, "python", "download_model.py")
        dl_code, dl_out = run_cmd([venv_python, download_script])
        if dl_code != 0:
            log_failed("Failed to download Whisper model.")
            print(f"      Plain-language reason: {dl_out}")
            sys.exit(1)
        log_ok("large-v3-turbo downloaded and cached.")
    else:
        log_ok("Whisper model 'large-v3-turbo' is cached and ready for offline use.")

    # -------------------------------------------------------------
    # Step 7: Check Server and Client Build
    # -------------------------------------------------------------
    log_step(7, TOTAL_STEPS, "Preparing web application frontend & backend")
    server_dir = os.path.join(ROOT_DIR, "server")
    client_dir = os.path.join(ROOT_DIR, "client")

    # Ensure data directories exist
    for sub in ["uploads", "outputs", "temp"]:
        os.makedirs(os.path.join(ROOT_DIR, "data", sub), exist_ok=True)

    # Server dependencies
    if not os.path.isdir(os.path.join(server_dir, "node_modules")):
        print("      Installing server node_modules...")
        c, o = run_cmd([npm_cmd or "npm.cmd", "install"], cwd=server_dir)
        if c != 0:
            log_failed("Failed to install server node_modules.")
            print(f"      Plain-language reason: {o}")
            sys.exit(1)

    # Client build
    client_dist = os.path.join(client_dir, "dist", "index.html")
    needs_build = not os.path.isfile(client_dist)
    if not needs_build:
        try:
            dist_mtime = os.path.getmtime(client_dist)
            for search_dir in [os.path.join(client_dir, "src"), os.path.join(ROOT_DIR, "remotion")]:
                if os.path.isdir(search_dir):
                    for root, _, files in os.walk(search_dir):
                        for f in files:
                            if os.path.getmtime(os.path.join(root, f)) > dist_mtime:
                                needs_build = True
                                break
                        if needs_build:
                            break
                if needs_build:
                    break
        except Exception:
            pass

    if needs_build:
        print("      Building client frontend for production...")
        if not os.path.isdir(os.path.join(client_dir, "node_modules")):
            run_cmd([npm_cmd or "npm.cmd", "install"], cwd=client_dir)
        c, o = run_cmd([npm_cmd or "npm.cmd", "run", "build"], cwd=client_dir)
        if c != 0:
            log_failed("Failed to build client frontend.")
            print(f"      Plain-language reason: {o}")
            sys.exit(1)
        log_ok("Client frontend built successfully.")
    else:
        log_ok("Client production build and server modules are ready.")

    check_only = "--check-only" in sys.argv or "--dry-run" in sys.argv

    # -------------------------------------------------------------
    # Step 8: Start CaptionLab Server & Launch Browser
    # -------------------------------------------------------------
    if check_only:
        print("\n" + "=" * 72)
        print("CaptionLab Setup Check Complete! All verification steps passed.")
        print("Run start.bat without --check-only to launch the server.")
        print("=" * 72)
        sys.exit(0)

    log_step(8, TOTAL_STEPS, "Starting CaptionLab web server")
    print("=" * 72)
    print("CaptionLab is ready!")
    print("Access URL: http://localhost:3000")
    print("Press Ctrl+C in this window anytime to stop the server.")
    print("=" * 72)

    # Open browser
    try:
        webbrowser.open("http://localhost:3000")
    except Exception:
        pass

    # Start Node server in foreground
    server_entry = os.path.join(server_dir, "src", "index.js")
    try:
        proc = subprocess.Popen(
            [node_exe, server_entry],
            cwd=server_dir
        )
        proc.wait()
    except KeyboardInterrupt:
        print("\nStopping CaptionLab server...")
        try:
            proc.terminate()
            proc.wait(timeout=3)
        except Exception:
            pass
        print("Server stopped.")
    except Exception as e:
        log_failed(f"Server crashed: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
