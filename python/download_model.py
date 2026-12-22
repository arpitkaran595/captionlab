import os
import sys

# Suppress Windows symlink warning from huggingface_hub
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"

def main():
    print("=" * 60)
    print("CaptionLab - Model Setup")
    print("Pre-caching default Whisper model: large-v3-turbo")
    print("This will download the model weights (~1.6 GB).")
    print("Progress will be displayed below:")
    print("=" * 60)

    try:
        from faster_whisper import download_model
        model_name = "large-v3-turbo"
        model_path = download_model(model_name)
        print(f"\n[OK] Whisper model '{model_name}' successfully downloaded to:")
        print(f"     {model_path}")
    except Exception as e:
        print(f"\n[Warning] Could not pre-download model '{model_name}': {e}")
        print("It will be downloaded automatically on the first transcription request.")

if __name__ == "__main__":
    main()
