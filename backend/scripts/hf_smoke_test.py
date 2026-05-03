from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from huggingface_hub import InferenceClient


def main() -> None:
    repo_root = Path(__file__).resolve().parents[2]
    load_dotenv(repo_root / ".env")

    token = os.getenv("HUGGINGFACE_API_KEY")
    if not token:
        raise SystemExit("HUGGINGFACE_API_KEY not set")

    client = InferenceClient(provider="hf-inference", api_key=token, timeout=60)

    out = client.text_generation(
        'Say "ok" and nothing else.',
        model="mistralai/Mistral-7B-Instruct-v0.2",
        max_new_tokens=10,
        temperature=0.0,
        return_full_text=False,
    )

    print("text_generation output:")
    print(out)


if __name__ == "__main__":
    main()
