import re
from typing import Any, Dict, List

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.auth import require_scope
from app.core.mongo import resumes_collection
from app.core.ats_engine import score_ats

router = APIRouter()


class AtsRequest(BaseModel):
    resumeId: str
    jobDescription: str | None = None
    resumeData: Dict[str, Any] | None = None
    scoreContext: str | None = None


def _to_object_id(value: str) -> ObjectId | None:
    try:
        return ObjectId(value)
    except Exception:
        return None


def _flatten_resume(resume_json: Dict[str, Any]) -> str:
    parts: List[str] = []
    profile = resume_json.get("profile", {}) if isinstance(resume_json, dict) else {}
    for key in ["fullName", "headline", "email", "phone", "location"]:
        if profile.get(key):
            parts.append(str(profile.get(key)))

    if resume_json.get("summary"):
        parts.append(str(resume_json.get("summary")))

    skills = resume_json.get("skills", {}) if isinstance(resume_json.get("skills"), dict) else {}
    for group in skills.get("groups", []) or []:
        if isinstance(group, dict):
            parts.append(str(group.get("name", "")))
            parts.extend(group.get("items", []) or [])

    for section in ["experience", "projects", "education", "certifications", "achievements"]:
        entries = resume_json.get(section, []) or []
        for item in entries:
            if isinstance(item, dict):
                parts.extend([str(v) for v in item.values() if isinstance(v, (str, int, float))])
                parts.extend([str(b) for b in (item.get("bullets", []) or []) if b])
            elif isinstance(item, str):
                parts.append(str(item))

    return " ".join([str(p) for p in parts if p]).strip()


def _tokenize(text: str) -> List[str]:
    return [t for t in re.split(r"[^a-zA-Z0-9]+", text.lower()) if len(t) > 2]


def _score_structure(resume_json: Dict[str, Any]) -> int:
    score = 0
    if resume_json.get("profile"):
        score += 20
    if resume_json.get("summary"):
        score += 15
    if resume_json.get("skills"):
        score += 20
    if (resume_json.get("experience") or []):
        score += 25
    if (resume_json.get("education") or []):
        score += 20
    return min(score, 100)


def _score_readability(resume_json: Dict[str, Any]) -> int:
    bullets: List[str] = []
    for exp in resume_json.get("experience", []) or []:
        if isinstance(exp, dict):
            bullets.extend([str(b) for b in (exp.get("bullets", []) or []) if b])
    if not bullets:
        return 40
    avg_len = sum(len(b) for b in bullets) / max(1, len(bullets))
    if avg_len < 60:
        return 90
    if avg_len < 120:
        return 75
    return 55


def _score_formatting(resume_json: Dict[str, Any]) -> int:
    bullets = 0
    for exp in resume_json.get("experience", []) or []:
        if isinstance(exp, dict):
            bullets += len(exp.get("bullets", []) or [])
    if bullets >= 8:
        return 85
    if bullets >= 4:
        return 70
    return 50


def _score_keywords(resume_text: str, jd: str | None) -> int:
    if not jd:
        return 60
    jd_tokens = _tokenize(jd)
    if not jd_tokens:
        return 60
    resume_tokens = set(_tokenize(resume_text))
    matches = len([t for t in jd_tokens if t in resume_tokens])
    ratio = matches / max(1, len(set(jd_tokens)))
    return min(100, int(ratio * 100))


@router.post("/ats")
async def ats_score(
    payload: Dict[str, Any] = Depends(require_scope("ats")),
    body: AtsRequest | None = None,
):
    if body is None:
        raise HTTPException(status_code=400, detail="Missing body")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    resume_oid = _to_object_id(body.resumeId)
    user_oid = _to_object_id(user_id)
    score_context = (body.scoreContext or "edited").strip().lower()

    raw_text_fallback: str = ""
    stored_resume: Dict[str, Any] | None = None

    if score_context == "original" or not body.resumeData:
        resume_json = body.resumeData
        query: Dict[str, Any] = {"_id": resume_oid} if resume_oid else {"_id": body.resumeId}
        if user_oid:
            query["userId"] = user_oid
        else:
            query["userId"] = user_id

        resumes = resumes_collection()
        resume = await resumes.find_one(query)
        if not resume:
            raise HTTPException(status_code=404, detail="Resume not found")
        stored_resume = resume
        resume_json = resume.get("parsedJson") or resume.get("templateResumeJson") or {}
        if isinstance(resume.get("rawText"), str):
            raw_text_fallback = resume.get("rawText") or ""
    else:
        query: Dict[str, Any] = {"_id": resume_oid} if resume_oid else {"_id": body.resumeId}
        if user_oid:
            query["userId"] = user_oid
        else:
            query["userId"] = user_id

        resumes = resumes_collection()
        resume = await resumes.find_one(query)
        if not resume:
            raise HTTPException(status_code=404, detail="Resume not found")
        resume_json = resume.get("templateResumeJson") or resume.get("parsedJson") or {}
        if isinstance(resume.get("rawText"), str):
            raw_text_fallback = resume.get("rawText") or ""

    if isinstance(resume_json, str):
        import json
        try:
            resume_json = json.loads(resume_json)
        except Exception:
            resume_json = {}
            
    if not isinstance(resume_json, dict):
        resume_json = {}

    resume_text = _flatten_resume(resume_json)
    if not resume_text and raw_text_fallback.strip():
        resume_text = raw_text_fallback.strip()

    # Keep request latency predictable: scoring can become slow for extremely
    # large inputs (e.g., noisy OCR). The ATS engine is heuristic anyway, so a
    # prefix cap is a pragmatic trade-off.
    max_chars = 20_000
    if len(resume_text) > max_chars:
        resume_text = resume_text[:max_chars]
    if body.jobDescription and len(body.jobDescription) > max_chars:
        body.jobDescription = body.jobDescription[:max_chars]

    # Production-style ATS scoring. Keep backward-compatible fields (`ok`, `score`, etc.)
    # because some UI panels still consume them.
    result = score_ats(
        resume_text=resume_text,
        job_description=body.jobDescription or "",
        resume_json=resume_json,
        resume_raw_text=raw_text_fallback or "",
    )

    # Back-compat breakdown mapping used by existing UI.
    analysis_v2 = result.get("analysis_v2") if isinstance(result.get("analysis_v2"), dict) else {}
    scoring_breakdown = (
        analysis_v2.get("scoring_breakdown") if isinstance(analysis_v2.get("scoring_breakdown"), dict) else {}
    )

    breakdown = {
        "structure": int(result.get("section_completeness", 0)),
        "keywords": int(scoring_breakdown.get("keyword_match", result.get("keyword_match", 0))),
        "readability": int(result.get("formatting_readability", 0)),
        "formatting": int(scoring_breakdown.get("formatting_penalty", 0)),
        "impact": int(scoring_breakdown.get("impact_metrics", 0)),
        "experience": int(scoring_breakdown.get("experience_relevance", 0)),
    }

    issues: List[str] = []
    diag = result.get("diagnostics") or {}
    if isinstance(diag, dict) and isinstance(diag.get("issues"), list):
        issues.extend([str(x) for x in diag.get("issues") if x])
    if result.get("missing_keywords"):
        issues.append("Missing important job keywords.")

    return {
        # Backward compatible envelope
        "ok": True,
        "score": int(analysis_v2.get("ats_score", result.get("ats_score", 0))),
        "breakdown": breakdown,
        "issues": issues,

        # New structured output (preferred)
        **result,
    }
