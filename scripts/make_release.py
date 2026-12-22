import os
import sys
import zipfile
import shutil

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_ZIP = os.path.join(ROOT_DIR, "CaptionLab_release.zip")

EXCLUDE_DIRS = {
    ".git",
    ".github",
    ".gemini",
    "venv",
    "node_modules",
    "data",
    "models",
    "__pycache__",
    ".cache",
    ".vscode",
    ".idea"
}

EXCLUDE_FILE_EXTS = {
    ".mp4",
    ".mov",
    ".webm",
    ".avi",
    ".mkv",
    ".wav",
    ".zip",
    ".log"
}

EXCLUDE_EXACT_FILES = {
    "start_log.txt",
    "CaptionLab_release.zip",
    ".DS_Store",
    "Thumbs.db"
}

def should_exclude(rel_path):
    parts = rel_path.replace("\\", "/").split("/")
    for part in parts:
        if part in EXCLUDE_DIRS:
            return True
        if part == "node_modules":
            return True
    
    basename = os.path.basename(rel_path)
    if basename in EXCLUDE_EXACT_FILES:
        return True
    
    _, ext = os.path.splitext(basename)
    if ext.lower() in EXCLUDE_FILE_EXTS:
        return True
        
    return False

def make_release():
    print("=" * 72)
    print("         CaptionLab: Building Standalone Release Archive")
    print("=" * 72)
    print(f"Source Directory: {ROOT_DIR}")
    print(f"Output Archive:   {OUTPUT_ZIP}")
    
    if os.path.exists(OUTPUT_ZIP):
        try:
            os.remove(OUTPUT_ZIP)
            print("  [*] Removed existing CaptionLab_release.zip")
        except Exception as e:
            print(f"  [!] Note: could not remove existing zip: {e}")

    added_files = 0
    total_uncompressed_bytes = 0

    with zipfile.ZipFile(OUTPUT_ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
        # Walk directory
        for root, dirs, files in os.walk(ROOT_DIR):
            # Prune excluded directories in-place so os.walk does not descend
            dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS and d != "node_modules"]

            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, ROOT_DIR)

                if should_exclude(rel_path):
                    continue

                zf.write(full_path, rel_path)
                added_files += 1
                total_uncompressed_bytes += os.path.getsize(full_path)

        # Include an empty data folder structure with a clean default glossary.json
        empty_glossary = "[]\n".encode("utf-8")
        zf.writestr("data/glossary.json", empty_glossary)
        zf.writestr("data/uploads/.gitkeep", b"")
        zf.writestr("data/outputs/.gitkeep", b"")
        zf.writestr("data/temp/.gitkeep", b"")
        zf.writestr("data/backups/.gitkeep", b"")
        added_files += 5

    zip_size_mb = os.path.getsize(OUTPUT_ZIP) / (1024 * 1024)
    raw_size_mb = total_uncompressed_bytes / (1024 * 1024)
    print(f"  [SUCCESS] Archive created: {OUTPUT_ZIP}")
    print(f"  [*] Total files packaged: {added_files}")
    print(f"  [*] Uncompressed size:    {raw_size_mb:.2f} MB")
    print(f"  [*] Compressed zip size:   {zip_size_mb:.2f} MB")
    print("=" * 72)

if __name__ == "__main__":
    make_release()
