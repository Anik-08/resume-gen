import os
from dataclasses import dataclass
from dotenv import load_dotenv
from pathlib import Path

# Load .env files
# - Prefer a shared repo-root `.env` (same folder as `.env.example`)
# - Allow `backend/.env` to override for backend-specific settings
BASE_DIR = Path(__file__).resolve().parent.parent.parent  # .../backend
REPO_ROOT = BASE_DIR.parent

load_dotenv(REPO_ROOT / ".env")
load_dotenv(BASE_DIR / ".env", override=True)

@dataclass(frozen=True)
class Settings:
    mongodb_uri: str = os.getenv("MONGODB_URI", "")
    ai_service_jwt_secret: str = os.getenv("AI_SERVICE_JWT_SECRET", "")

    huggingface_api_key: str = os.getenv("HUGGINGFACE_API_KEY", "")
    # Inference Providers routing mode. Use "hf-inference" to stay on HF infra, or "auto".
    huggingface_provider: str = os.getenv("HUGGINGFACE_PROVIDER", "hf-inference")
    huggingface_model: str = os.getenv(
        "HUGGINGFACE_MODEL", "mistralai/Mistral-7B-Instruct-v0.2"
    )
    # OpenAI-compatible router endpoint for chat completions.
    huggingface_router_base_url: str = os.getenv(
        "HUGGINGFACE_ROUTER_BASE_URL", "https://router.huggingface.co/v1"
    )
    # If the configured HUGGINGFACE_MODEL isn't available on the router, fall back to this.
    huggingface_text_model_fallback: str = os.getenv(
        "HUGGINGFACE_TEXT_MODEL_FALLBACK", "meta-llama/Meta-Llama-3-8B-Instruct"
    )
    # Vision-capable chat model for image-only/scanned PDFs (used in the Donut/vision step).
    huggingface_vision_model: str = os.getenv(
        "HUGGINGFACE_VISION_MODEL", "Qwen/Qwen3-VL-8B-Instruct"
    )
    huggingface_inference_base_url: str = os.getenv(
        "HUGGINGFACE_INFERENCE_BASE_URL", "https://router.huggingface.co/hf-inference/models"
    )

    # OCR-free document vision extraction (Donut / vision models via Hugging Face)
    enable_donut: bool = os.getenv("ENABLE_DONUT", "true").strip().lower() in {"1", "true", "yes", "y"}
    huggingface_donut_model: str = os.getenv(
        # Note: despite the name, this can be any HF image-to-text model available via Inference API.
        "HUGGINGFACE_DONUT_MODEL", "microsoft/trocr-base-printed"
    )

    # Optional OCR support (Tesseract). Disabled by default.
    enable_ocr: bool = os.getenv("ENABLE_OCR", "false").strip().lower() in {"1", "true", "yes", "y"}

    cloudinary_cloud_name: str = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    cloudinary_api_key: str = os.getenv("CLOUDINARY_API_KEY", "")
    cloudinary_api_secret: str = os.getenv("CLOUDINARY_API_SECRET", "")
    cloudinary_resume_folder: str = os.getenv("CLOUDINARY_RESUME_FOLDER", "craftura/resumes")

    # Optional OCR support for scanned PDFs.
    # If Tesseract is installed, either ensure `tesseract` is on PATH or set TESSERACT_CMD.
    tesseract_cmd: str = os.getenv("TESSERACT_CMD", "")


settings = Settings()

if not settings.mongodb_uri:
    raise RuntimeError("MONGODB_URI is not set")

if not settings.ai_service_jwt_secret:
    raise RuntimeError("AI_SERVICE_JWT_SECRET is not set")