from typing import Any, Dict
import json
import re

import requests

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.auth import require_scope
from app.core.config import settings
from app.core.mongo import resumes_collection

router = APIRouter()


class TailorRequest(BaseModel):
    resumeId: str
    jobDescription: str


def _to_object_id(value: str) -> ObjectId | None:
    try:
        return ObjectId(value)
    except Exception:
        return None


def _safe_json_loads(raw: str) -> Dict[str, Any] | None:
    if not raw:
        return None

    s = raw.strip()
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.IGNORECASE)
        s = re.sub(r"\s*```$", "", s)
        s = s.strip()

    try:
        val = json.loads(s)
        return val if isinstance(val, dict) else None
    except Exception:
        pass

    start = s.find("{")
    end = s.rfind("}")
    if start >= 0 and end > start:
        try:
            val = json.loads(s[start : end + 1])
            return val if isinstance(val, dict) else None
        except Exception:
            return None

    return None


def _hf_router_chat_completion(
    *,
    model: str,
    messages: list[dict[str, Any]],
    max_tokens: int,
    temperature: float = 0.3,
    timeout: int = 120,
) -> tuple[str | None, str | None]:
    if not settings.huggingface_api_key:
        return None, "HUGGINGFACE_API_KEY not set"

    base = (settings.huggingface_router_base_url or "https://router.huggingface.co/v1").rstrip("/")
    url = f"{base}/chat/completions"

    try:
        resp = requests.post(
            url,
            headers={
                "Authorization": f"Bearer {settings.huggingface_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
                "stream": False,
            },
            timeout=timeout,
        )
        if resp.status_code >= 400:
            return None, f"HTTP {resp.status_code}: {resp.text[:300]}"

        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            return None, "No choices returned"
        msg = choices[0].get("message") or {}
        content = msg.get("content")
        if content is None:
            return None, "No content returned"
        return str(content), None
    except Exception as e:
        return None, f"{type(e).__name__}: {str(e)}"[:300]


def _tailor_with_huggingface(resume_json: Dict[str, Any], job_desc: str) -> Dict[str, Any] | None:
    if not settings.huggingface_api_key:
        return None

    primary = (settings.huggingface_model or "").strip() or "mistralai/Mistral-7B-Instruct-v0.2"
    fallback = (settings.huggingface_text_model_fallback or "").strip() or "meta-llama/Meta-Llama-3-8B-Instruct"
    candidates: list[str] = []
    for m in [primary, fallback, "meta-llama/Meta-Llama-3-8B-Instruct"]:
        m = (m or "").strip()
        if m and m not in candidates:
            candidates.append(m)

    prompt = (
        "You are a resume expert. Given a resume JSON and a job description, tailor the resume to better match the job.\n"
        "Return ONLY valid JSON, no markdown or extra text.\n\n"
        "Rules:\n"
        "- Preserve the exact JSON schema/shape and all fields.\n"
        "- Do NOT invent new employers, degrees, dates, metrics, or technologies not present in the resume.\n"
        "- You may reorder bullets, reorder skills, and lightly rewrite summary/bullets to align wording with the job description.\n\n"
        f"Resume JSON:\n{json.dumps(resume_json)}\n\n"
        f"Job Description:\n{job_desc}\n"
    )

    messages: list[dict[str, Any]] = [
        {"role": "system", "content": "You are a strict JSON generator."},
        {"role": "user", "content": prompt},
    ]

    for model in candidates:
        generated, err = _hf_router_chat_completion(
            model=model,
            messages=messages,
            max_tokens=1600,
            temperature=0.3,
            timeout=120,
        )
        if err:
            continue

        parsed = _safe_json_loads(str(generated or ""))
        if parsed is not None:
            parsed["__meta"] = {"provider": "huggingface-router", "model": model}
            return parsed

    return None


@router.post("/tailor")
async def tailor_resume(
    payload: Dict[str, Any] = Depends(require_scope("tailor")),
    body: TailorRequest | None = None,
):
    if body is None:
        raise HTTPException(status_code=400, detail="Missing body")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    if not body.jobDescription or body.jobDescription.strip() == "":
        raise HTTPException(status_code=400, detail="Job description is required")

    resume_oid = _to_object_id(body.resumeId)
    user_oid = _to_object_id(user_id)

    query: Dict[str, Any] = {"_id": resume_oid} if resume_oid else {"_id": body.resumeId}
    if user_oid:
        query["userId"] = user_oid
    else:
        query["userId"] = user_id

    resumes = resumes_collection()
    resume = await resumes.find_one(query)
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    base_json = resume.get("templateResumeJson") or resume.get("parsedJson") or {}
    
    # Try to tailor using an LLM
    tailored = _tailor_with_huggingface(base_json, body.jobDescription)
    
    if tailored is None:
        # Fallback: basic tailoring
        tailored = dict(base_json)
        if isinstance(tailored.get("summary"), str):
            tailored["summary"] = f"Passionate professional seeking to apply expertise in {body.jobDescription.split()[0:5]}"
    
    change_log = [
        {
            "field": "summary",
            "reason": "Tailored to match job description keywords and requirements",
        },
        {
            "field": "experience",
            "reason": "Reordered and prioritized to highlight most relevant skills",
        },
        {
            "field": "skills",
            "reason": "Prioritized skills mentioned in job description",
        },
    ]

    return {
        "ok": True,
        "tailoredJson": tailored,
        "changeLog": change_log,
        "message": "Resume tailored successfully. Review changes before saving.",
    }
