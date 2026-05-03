import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient
from jose import jwt
import requests


def main() -> None:
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")

    uri = os.getenv("MONGODB_URI")
    secret = os.getenv("AI_SERVICE_JWT_SECRET")
    if not uri:
        raise SystemExit("MONGODB_URI not set")
    if not secret:
        raise SystemExit("AI_SERVICE_JWT_SECRET not set")

    base_url = (os.getenv("AI_SERVICE_URL") or "http://localhost:8000").rstrip("/")

    client = MongoClient(uri)
    db = client.get_default_database()

    resume = db["resumes"].find_one({})
    if not resume:
        raise SystemExit("No resume doc found in 'resumes' collection")

    resume_id = str(resume["_id"])
    user_id = str(resume["userId"])

    token = jwt.encode({"sub": user_id, "scope": "ats"}, secret, algorithm="HS256")

    r = requests.post(
        f"{base_url}/v1/ats",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "resumeId": resume_id,
            "jobDescription": "Software engineer Python FastAPI MongoDB",
        },
        timeout=90,
    )

    print("resumeId:", resume_id)
    print("userId:", user_id)
    print("status:", r.status_code)
    print("body:", r.text[:1000])


if __name__ == "__main__":
    main()
