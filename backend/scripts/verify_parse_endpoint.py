import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient
from bson import ObjectId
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

    resume_id_arg = sys.argv[1] if len(sys.argv) > 1 else None

    if resume_id_arg:
        try:
            resume_obj_id = ObjectId(resume_id_arg)
        except Exception:
            raise SystemExit("resumeId must be a valid Mongo ObjectId")

        resume = db["resumes"].find_one({"_id": resume_obj_id})
        if not resume:
            raise SystemExit(f"Resume not found for id: {resume_id_arg}")
    else:
        resume = db["resumes"].find_one({}, sort=[("_id", -1)])
    if not resume:
        raise SystemExit("No resume doc found in 'resumes' collection")

    resume_id = str(resume["_id"])
    user_id = str(resume["userId"])

    token = jwt.encode({"sub": user_id, "scope": "parse"}, secret, algorithm="HS256")

    r = requests.post(
        f"{base_url}/v1/parse",
        headers={"Authorization": f"Bearer {token}"},
        json={"resumeId": resume_id},
        timeout=180,
    )

    print("resumeId:", resume_id)
    print("userId:", user_id)
    print("status:", r.status_code)
    print("body:", r.text[:2000])


if __name__ == "__main__":
    main()
