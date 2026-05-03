import os
import re
import sys

import requests
from bson import ObjectId  # noqa: F401
from dotenv import load_dotenv
from pymongo import MongoClient

# Ensure backend root (containing `app/`) is importable when running this script.
BACKEND_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_ROOT not in sys.path:
    sys.path.insert(0, BACKEND_ROOT)


def _pick_db(client: MongoClient, uri: str):
    try:
        db = client.get_default_database()
        if db is not None:
            return db
    except Exception:
        pass

    # Fallback: try to infer from URI, then try common names.
    inferred = re.sub(r"^.+/", "", uri)
    candidates = [inferred, "craftura", "Craftura", "test"]
    for name in candidates:
        if name and name in client.list_database_names():
            return client[name]
    # Last resort: just return inferred handle.
    return client[inferred]


def _pick_resumes_collection(db):
    for cname in ["resumes", "resume", "Resumes"]:
        if cname in db.list_collection_names():
            return db[cname]
    raise RuntimeError(f"No resumes collection found in db={db.name} collections={db.list_collection_names()}")


def main():
    load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))
    uri = os.getenv("MONGODB_URI")
    if not uri:
        raise SystemExit("MONGODB_URI missing")

    client = MongoClient(uri)
    db = _pick_db(client, uri)
    coll = _pick_resumes_collection(db)

    resume = coll.find_one({"parseStatus": "failed"}, sort=[("createdAt", -1)])
    if not resume:
        resume = coll.find_one(sort=[("createdAt", -1)])
    if not resume:
        raise SystemExit("No resume docs found")

    print("resume _id:", resume.get("_id"))
    print("originalName:", resume.get("originalName"))
    print("mimeType(stored):", resume.get("mimeType"))
    secure_url = resume.get("secureUrl") or ""
    print("secureUrl:", (secure_url[:140] + ("..." if len(secure_url) > 140 else "")))
    print("rawText len:", len(resume.get("rawText") or ""))
    print("parseWarnings:")
    for w in (resume.get("parseWarnings") or []):
        print(" -", w)

    if not secure_url:
        raise SystemExit("secureUrl missing")

    r = requests.get(secure_url, timeout=25)
    print("download status:", r.status_code)
    print("download content-type:", r.headers.get("Content-Type"))
    print("download content-length header:", r.headers.get("Content-Length"))
    blob = r.content
    print("download bytes:", len(blob))
    print("first 16 bytes:", blob[:16])

    from app.routes.parse import _detect_effective_mime_type, _extract_text

    eff, mime_warn = _detect_effective_mime_type(
        stored_mime_type=resume.get("mimeType", "application/pdf"),
        response_content_type=str(r.headers.get("Content-Type") or ""),
        blob=blob,
    )
    print("effective mime:", eff)
    if mime_warn:
        print("mime warnings:")
        for w in mime_warn:
            print(" -", w)

    text, warn = _extract_text(eff, blob)
    print("extracted text len:", len(text))
    print("text sample:", repr((text or "")[:300]))
    if warn:
        print("extract warnings (first 15):")
        for w in warn[:15]:
            print(" -", w)

    if eff == "application/pdf":
        try:
            import fitz

            doc = fitz.open(stream=blob, filetype="pdf")
            img_pages = 0
            for i in range(min(5, doc.page_count)):
                page = doc.load_page(i)
                imgs = page.get_images(full=True) or []
                if imgs:
                    img_pages += 1
            print("pages with images (first 5 pages):", img_pages, "/", min(5, doc.page_count))
        except Exception as e:
            print("image check failed:", e)


if __name__ == "__main__":
    main()
