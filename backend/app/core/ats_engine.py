"""ATS Scoring Engine.

This module implements a realistic, production-style ATS scoring pipeline that
compares a resume against a job description.

Design goals:
- Deterministic, explainable scoring (not an LLM).
- Works with either raw resume text or the app's structured resume JSON.
- Uses: spaCy (preprocessing / noun phrases), scikit-learn (TF-IDF),
  sentence-transformers (embeddings) when available.

Example usage:

    from app.core.ats_engine import score_ats

    result = score_ats(
        resume_text="...",
        job_description="...",
        resume_json={...},
    )
    print(result["ats_score"], result["missing_keywords"])

Notes:
- This is a heuristic scoring engine; scores are best used comparatively.
- Embedding model download can take time on first run.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass
from functools import lru_cache
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple, TYPE_CHECKING
from datetime import date

import os
from pathlib import Path


# Optional imports with graceful fallbacks.
try:
    import spacy
except Exception:  # pragma: no cover
    spacy = None

if TYPE_CHECKING:  # pragma: no cover
    from spacy.language import Language as SpacyLanguage
else:
    SpacyLanguage = Any

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
except Exception:  # pragma: no cover
    TfidfVectorizer = None

try:
    from sentence_transformers import SentenceTransformer
except Exception:  # pragma: no cover
    SentenceTransformer = None


ACTION_VERBS: Set[str] = {
    "achieved",
    "accelerated",
    "analyzed",
    "architected",
    "automated",
    "built",
    "collaborated",
    "created",
    "debugged",
    "decreased",
    "delivered",
    "designed",
    "developed",
    "drove",
    "enhanced",
    "executed",
    "implemented",
    "improved",
    "increased",
    "launched",
    "led",
    "managed",
    "mentored",
    "optimized",
    "orchestrated",
    "owned",
    "reduced",
    "refactored",
    "shipped",
    "simplified",
    "streamlined",
    "supported",
    "tested",
}

TECH_KEYWORD_ALIASES: Dict[str, Sequence[str]] = {
    "node.js": ("node", "nodejs", "node.js"),
    "react": ("react", "react.js", "reactjs"),
    "next.js": ("next", "next.js", "nextjs"),
    "c#": ("c#", "csharp"),
    "c++": ("c++",),
    "postgresql": ("postgres", "postgresql"),
    "mongodb": ("mongo", "mongodb"),
    "kubernetes": ("k8s", "kubernetes"),
    "terraform": ("terraform",),
    "ci/cd": ("ci/cd", "cicd", "continuous integration", "continuous deployment"),
    "aws": ("aws", "amazon web services"),
    "gcp": ("gcp", "google cloud", "google cloud platform"),
    "azure": ("azure", "microsoft azure"),
}

SOFT_SKILLS: Set[str] = {
    "communication",
    "collaboration",
    "teamwork",
    "leadership",
    "ownership",
    "adaptability",
    "problem solving",
    "problem-solving",
    "stakeholder management",
    "time management",
    "mentoring",
}


ATS_V2_SCHEMA_VERSION = 2


@dataclass(frozen=True)
class AtsSubscores:
    keyword_match: int  # 0-100
    semantic_similarity: float  # 0-1
    skills_match: int  # 0-100
    section_completeness: int  # 0-100
    formatting_readability: int  # 0-100


def _clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


def _clamp_int(value: float, lo: int = 0, hi: int = 100) -> int:
    return int(max(lo, min(hi, round(value))))


def _normalize_ws(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


def _safe_lower(text: str) -> str:
    return (text or "").lower()


def _iter_strings(value: Any) -> Iterable[str]:
    """Yield all string-ish leaf values from a nested resume JSON."""

    if value is None:
        return
    if isinstance(value, str):
        yield value
        return
    if isinstance(value, (int, float, bool)):
        return
    if isinstance(value, dict):
        for v in value.values():
            yield from _iter_strings(v)
        return
    if isinstance(value, list):
        for item in value:
            yield from _iter_strings(item)
        return


@lru_cache(maxsize=1)
def _get_spacy_nlp() -> Optional[SpacyLanguage]:
    """Load spaCy pipeline if available.

    Tries `en_core_web_sm` first; falls back to a blank English pipeline.
    """

    if spacy is None:
        return None

    try:
        return spacy.load("en_core_web_sm")
    except Exception:
        # Minimal fallback: tokenizer + stop words only.
        try:
            nlp = spacy.blank("en")
            if "sentencizer" not in nlp.pipe_names:
                nlp.add_pipe("sentencizer")
            return nlp
        except Exception:
            return None


@lru_cache(maxsize=1)
def _get_embedding_model() -> Optional[Any]:
    """Load sentence-transformers model lazily.

    Uses a small, strong default model. If dependencies are missing, returns None.
    """

    """Return a loaded embedding model, or None.

    Important: in typical dev environments, the first-ever model load will
    trigger a download from Hugging Face. Doing that inside a request handler
    can cause timeouts.

    Default behavior:
    - Use embeddings only if the model is already present in the local HF cache.
    - If you *want* auto-download at runtime, set `ATS_ENABLE_EMBEDDINGS=1`.
    """

    if SentenceTransformer is None:
        return None

    model_id = os.getenv("ATS_EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
    enable_download = os.getenv("ATS_ENABLE_EMBEDDINGS", "").strip() in {"1", "true", "TRUE", "yes", "YES"}

    if not enable_download and not _is_hf_model_cached(model_id):
        return None

    try:
        return SentenceTransformer(model_id)
    except Exception:
        return None


def _is_hf_model_cached(model_id: str) -> bool:
    """Best-effort check if a HF model is already cached locally.

    This avoids triggering a download as part of an HTTP request.
    """

    model_id = (model_id or "").strip()
    if not model_id:
        return False

    # Common HF cache locations.
    # https://huggingface.co/docs/huggingface_hub/package_reference/environment_variables
    candidates: List[Path] = []
    for env in [
        "HUGGINGFACE_HUB_CACHE",
        "HF_HUB_CACHE",
        "TRANSFORMERS_CACHE",
        "HF_HOME",
    ]:
        v = os.getenv(env)
        if not v:
            continue
        p = Path(v)
        # HF_HOME points to a root that contains hub/.
        if env == "HF_HOME":
            candidates.append(p / "hub")
        else:
            candidates.append(p)

    # Default
    candidates.append(Path.home() / ".cache" / "huggingface" / "hub")

    # Translate repo id -> cache dir prefix used by huggingface_hub
    # e.g. sentence-transformers/all-MiniLM-L6-v2 -> models--sentence-transformers--all-MiniLM-L6-v2
    model_dir_name = "models--" + model_id.replace("/", "--")

    for base in candidates:
        try:
            d = base / model_dir_name
            snapshots = d / "snapshots"
            if snapshots.is_dir() and any(p.is_dir() for p in snapshots.iterdir()):
                return True
        except Exception:
            continue

    return False


def _tokenize_rough(text: str) -> List[str]:
    return [t for t in re.split(r"[^a-zA-Z0-9#+./]+", _safe_lower(text)) if len(t) >= 2]


def _is_valid_email(value: str) -> bool:
    value = (value or "").strip()
    return bool(re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", value))


def _is_valid_phone(value: str) -> bool:
    value = (value or "").strip()
    # Allow formats: +91XXXXXXXXXX, +1..., +44..., etc.
    if not value:
        return False
    value = value.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
    return bool(re.match(r"^\+\d{8,15}$", value))


def _extract_contact_info(resume_json: Dict[str, Any]) -> Dict[str, str]:
    profile = resume_json.get("profile") if isinstance(resume_json, dict) else None
    profile = profile if isinstance(profile, dict) else {}
    name = str(profile.get("fullName") or "").strip()
    email = str(profile.get("email") or "").strip()
    phone = str(profile.get("phone") or "").strip()
    return {"name": name, "email": email, "phone": phone}


def _extract_section_texts(resume_json: Dict[str, Any]) -> Dict[str, str]:
    profile = resume_json.get("profile") if isinstance(resume_json, dict) else None
    profile = profile if isinstance(profile, dict) else {}

    summary = str(resume_json.get("summary") or "")

    exp_lines: List[str] = []
    for e in resume_json.get("experience", []) or []:
        if not isinstance(e, dict):
            continue
        exp_lines.extend([str(e.get("title") or ""), str(e.get("company") or "")])
        exp_lines.extend([str(b) for b in (e.get("bullets") or []) if b])

    proj_lines: List[str] = []
    for p in resume_json.get("projects", []) or []:
        if not isinstance(p, dict):
            continue
        proj_lines.extend([str(p.get("name") or ""), str(p.get("link") or "")])
        proj_lines.extend([str(b) for b in (p.get("bullets") or []) if b])

    skills_lines: List[str] = []
    skills = resume_json.get("skills") if isinstance(resume_json, dict) else None
    if isinstance(skills, dict):
        for g in skills.get("groups") or []:
            if not isinstance(g, dict):
                continue
            skills_lines.append(str(g.get("name") or ""))
            for item in (g.get("items") or []):
                if isinstance(item, str):
                    skills_lines.append(item)

    education_lines: List[str] = []
    for ed in resume_json.get("education", []) or []:
        if not isinstance(ed, dict):
            continue
        education_lines.extend([str(ed.get("school") or ""), str(ed.get("degree") or ""), str(ed.get("field") or "")])

    return {
        "profile": " ".join([str(profile.get("fullName") or ""), str(profile.get("headline") or ""), str(profile.get("location") or "")]).strip(),
        "summary": _normalize_ws(summary),
        "experience": _normalize_ws(" ".join(exp_lines)),
        "projects": _normalize_ws(" ".join(proj_lines)),
        "skills": _normalize_ws(" ".join(skills_lines)),
        "education": _normalize_ws(" ".join(education_lines)),
    }


def _standard_sections_status(resume_json: Dict[str, Any]) -> Tuple[Dict[str, bool], List[str]]:
    missing: List[str] = []

    has_summary = bool(str(resume_json.get("summary") or "").strip())
    has_experience = isinstance(resume_json.get("experience"), list) and len(resume_json.get("experience") or []) > 0
    has_education = isinstance(resume_json.get("education"), list) and len(resume_json.get("education") or []) > 0
    has_projects = isinstance(resume_json.get("projects"), list) and len(resume_json.get("projects") or []) > 0

    has_skills = False
    skills = resume_json.get("skills") if isinstance(resume_json, dict) else None
    if isinstance(skills, dict):
        groups = skills.get("groups")
        if isinstance(groups, list):
            has_skills = any(isinstance(g, dict) and (g.get("items") or []) for g in groups)

    status = {
        "summary": has_summary,
        "experience": has_experience,
        "education": has_education,
        "skills": has_skills,
        "projects": has_projects,
    }
    for k, ok in status.items():
        if not ok:
            missing.append(k)
    return status, missing


def _detect_parsability_red_flags(*, resume_raw_text: str, resume_text: str) -> List[str]:
    blob = resume_raw_text.strip() or resume_text.strip() or ""
    if not blob:
        return ["empty_document"]

    flags: List[str] = []

    # Tables
    pipe_lines = sum(1 for line in blob.splitlines() if line.count("|") >= 2)
    if pipe_lines >= 2:
        flags.append("tables_detected")

    # Decorative bars / percentage charts often used in non-ATS templates.
    bar_glyphs = sum(ch in "▇▆▅▄▃▂█■●◼◾◽▮▰◉◎◆◇" for ch in blob)
    if bar_glyphs >= 8:
        flags.append("chart_like_bars")

    # Dense symbol rows often indicate skill meters or infographic-style layouts.
    symbol_lines = 0
    for line in blob.splitlines():
        if len(line) < 12:
            continue
        symbol_count = sum(ch in "▇▆▅▄▃▂█■●◼◾◽▮▰◉◎◆◇%=|[]()" for ch in line)
        if symbol_count / max(1, len(line)) >= 0.2:
            symbol_lines += 1
    if symbol_lines >= 4:
        flags.append("dense_symbol_layout")

    # Icons / special symbols (common in designer resumes)
    non_ascii = sum(1 for ch in blob if ord(ch) > 127)
    if non_ascii / max(1, len(blob)) > 0.03:
        flags.append("heavy_icons_or_special_symbols")

    if "�" in blob:
        flags.append("encoding_replacement_chars")

    # Multi-column heuristic: many lines with large runs of spaces and multiple text blocks.
    col_like = 0
    for line in blob.splitlines():
        if len(line) < 40:
            continue
        if re.search(r"\S\s{6,}\S", line):
            col_like += 1
    if col_like >= 8:
        flags.append("multi_column_suspected")

    return flags


def _extract_soft_skills(text: str) -> List[str]:
    t = _safe_lower(text)
    found: List[str] = []
    for s in SOFT_SKILLS:
        if s in t:
            found.append(s.replace("-", " "))
    # De-dupe
    out: List[str] = []
    seen: Set[str] = set()
    for x in found:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def _impact_xyz_score(resume_json: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
    bullets: List[str] = []
    for sec in ["experience", "projects"]:
        entries = resume_json.get(sec, []) or []
        if isinstance(entries, list):
            for item in entries:
                if isinstance(item, dict):
                    bullets.extend([str(b) for b in (item.get("bullets") or []) if b])

    if not bullets:
        return 0, {"high_impact": 0, "medium_impact": 0, "total": 0}

    high = 0
    medium = 0
    for b in bullets:
        b_clean = _normalize_ws(b)
        tokens = _lemmatize_and_filter(b_clean)
        first = tokens[0] if tokens else ""
        has_action = first in ACTION_VERBS
        has_metric = bool(re.search(r"\b\d+(?:\.\d+)?\b", b_clean) or re.search(r"[%$₹]", b_clean) or re.search(r"\b\dx\b", b_clean.lower()))

        if has_action and has_metric:
            high += 1
        elif has_action or has_metric:
            medium += 1

    total = len(bullets)

    # Score: high impact bullets dominate; medium is partial credit.
    density = (high + 0.5 * medium) / max(1, total)
    score = _clamp_int(density * 100)
    return score, {"high_impact": high, "medium_impact": medium, "total": total}


def _location_match(resume_location: str, jd: str) -> bool:
    r = _safe_lower(resume_location)
    j = _safe_lower(jd)
    if not r or not j:
        return False
    if "remote" in j:
        return True
    # Very simple containment checks.
    return (r in j) or any(part.strip() and part.strip() in j for part in re.split(r"[,/|]", r))


def _experience_recency_score(resume_json: Dict[str, Any]) -> int:
    exp = resume_json.get("experience") if isinstance(resume_json, dict) else None
    if not isinstance(exp, list) or not exp:
        return 0

    # If any current role, treat as highly recent.
    for e in exp:
        if isinstance(e, dict) and bool(e.get("isCurrent")):
            return 100

    # Find most recent end date.
    best_end: Optional[Tuple[int, int]] = None
    for e in exp:
        if not isinstance(e, dict):
            continue
        end = _parse_month_year(str(e.get("endDate", "")))
        if end is None:
            continue
        if best_end is None or end > best_end:
            best_end = end

    if best_end is None:
        return 60

    today = date.today()
    end_y, end_m = best_end
    months_since = max(0, (today.year - end_y) * 12 + (today.month - end_m))
    if months_since <= 6:
        return 90
    if months_since <= 12:
        return 80
    if months_since <= 24:
        return 65
    return 50


def analyze_ats_v2(
    *,
    resume_text: str,
    job_description: str,
    resume_json: Optional[Dict[str, Any]] = None,
    resume_raw_text: str = "",
) -> Dict[str, Any]:
    """Company-style ATS analysis output.

    Returns the strict JSON schema requested by the app prompt (v2).
    Scoring is deterministic and computed via the specified weighted formula.
    """

    resume_text = _normalize_ws(resume_text)
    job_description = _normalize_ws(job_description)
    resume_json = resume_json or {}
    resume_raw_text = resume_raw_text or ""

    contact = _extract_contact_info(resume_json)
    section_status, missing_sections = _standard_sections_status(resume_json)

    # Phase 1: parsability + formatting
    parsability_flags = _detect_parsability_red_flags(resume_raw_text=resume_raw_text, resume_text=resume_text)
    formatting_red_flags: List[str] = []
    formatting_red_flags.extend(parsability_flags)
    for s in missing_sections:
        formatting_red_flags.append(f"missing_section:{s}")

    # Contact validation flags
    if not contact["name"]:
        formatting_red_flags.append("missing_name")
    if contact["email"] and not _is_valid_email(contact["email"]):
        formatting_red_flags.append("invalid_email")
    if contact["phone"] and not _is_valid_phone(contact["phone"]):
        formatting_red_flags.append("invalid_phone")

    # Phase 2: skills + keywords
    subs, diag = compute_subscores(resume_text=resume_text, job_description=job_description, resume_json=resume_json)
    jd_skills = set((diag.get("skills") or {}).get("jd") or []) if isinstance(diag.get("skills"), dict) else set()
    resume_skills = set((diag.get("skills") or {}).get("resume") or []) if isinstance(diag.get("skills"), dict) else set()

    section_texts = _extract_section_texts(resume_json)
    exp_proj_text = (section_texts.get("experience", "") + " " + section_texts.get("projects", "")).lower()
    skills_list_text = section_texts.get("skills", "").lower()

    applied_matches: Set[str] = set()
    theoretical_matches: Set[str] = set()
    for s in jd_skills:
        s_l = s.lower()
        if s_l in exp_proj_text:
            applied_matches.add(s_l)
        elif s_l in skills_list_text or s_l in resume_text.lower():
            theoretical_matches.add(s_l)

    # Weighted skill coverage: applied = 1.0, theoretical = 0.6
    if jd_skills:
        weighted = (1.0 * len(applied_matches) + 0.6 * len(theoretical_matches))
        skills_weighted_match = _clamp_int(weighted / max(1, len(jd_skills)) * 100)
    else:
        skills_weighted_match = subs.skills_match

    keyword_match = subs.keyword_match
    # Blend keywords and skill coverage for a more recruiter-aligned Sk.
    Sk = _clamp_int(0.6 * keyword_match + 0.4 * skills_weighted_match)
    if not job_description:
        # Without a JD, rely more on resume-internal quality than keyword overlap.
        Sk = max(72, _clamp_int(0.25 * keyword_match + 0.75 * skills_weighted_match))

    missing_critical_skills = sorted({s for s in jd_skills if s.lower() not in applied_matches and s.lower() not in theoretical_matches})
    present_skills = sorted({s.lower() for s in (applied_matches | theoretical_matches)})

    # Phase 3: impact
    Si, impact_diag = _impact_xyz_score(resume_json)

    # Phase 4: experience relevance
    required_years = _parse_required_years(job_description) if job_description else None
    resume_years = _estimate_experience_years(resume_json)
    years_fit = 60
    if required_years is not None and required_years > 0:
        years_fit = _clamp_int(min(1.0, resume_years / required_years) * 100)
    role_fit = _role_match_score(resume_json, job_description) if job_description else 60
    recency = _experience_recency_score(resume_json)
    Se = _clamp_int(0.4 * years_fit + 0.4 * role_fit + 0.2 * recency)

    # Phase 4: formatting penalty
    formatting_penalty = 0
    if "multi_column_suspected" in formatting_red_flags:
        formatting_penalty += 6
    if "tables_detected" in formatting_red_flags:
        formatting_penalty += 18
    if "chart_like_bars" in formatting_red_flags:
        formatting_penalty += 14
    if "dense_symbol_layout" in formatting_red_flags:
        formatting_penalty += 10
    if "heavy_icons_or_special_symbols" in formatting_red_flags:
        formatting_penalty += 6
    if missing_sections:
        # Missing any standard section is a real ATS hit; cap to keep stable.
        formatting_penalty += min(18, 6 * len(missing_sections))
    formatting_penalty = min(30, formatting_penalty)

    quality_bonus = 0
    if len(missing_sections) == 0:
        quality_bonus += 8
    if impact_diag.get("total", 0) >= 6:
        quality_bonus += 4
    if contact.get("name") and contact.get("email"):
        quality_bonus += 2
    if formatting_penalty == 0:
        quality_bonus += 3
    quality_bonus = min(15, quality_bonus)

    raw_score = (0.40 * Sk) + (0.30 * Se) + (0.30 * Si) - formatting_penalty + quality_bonus
    ats_score = _clamp_int(raw_score)

    # Guardrail: a structurally strong resume without a JD should land in a realistic band.
    if not job_description:
        experience_entries = len(resume_json.get("experience") or []) if isinstance(resume_json.get("experience"), list) else 0
        project_entries = len(resume_json.get("projects") or []) if isinstance(resume_json.get("projects"), list) else 0
        has_complete_core = len(missing_sections) <= 1 and contact.get("name") and contact.get("email")
        heavy_design = any(
            flag in formatting_red_flags
            for flag in ("tables_detected", "chart_like_bars", "dense_symbol_layout", "multi_column_suspected")
        )
        strong_resume = has_complete_core and experience_entries >= 1 and impact_diag.get("total", 0) >= 1
        polished_resume = has_complete_core and experience_entries >= 2 and impact_diag.get("total", 0) >= 3
        exceptional_resume = polished_resume and project_entries >= 1 and Se >= 55

        if heavy_design:
            ats_score = min(72, max(45, ats_score))
        elif exceptional_resume:
            ats_score = min(98, max(92, ats_score))
        elif polished_resume:
            ats_score = min(98, max(90, ats_score))
        elif strong_resume:
            ats_score = min(95, max(80, ats_score))
        elif has_complete_core:
            ats_score = min(90, max(75, ats_score))
    else:
        # Preserve a modest floor for JD-driven scores so a strong resume doesn't collapse.
        if Se >= 70 and Sk >= 65 and len(missing_sections) <= 1:
            ats_score = max(62, ats_score)
        elif Se >= 60 and Sk >= 55 and len(missing_sections) <= 2:
            ats_score = max(55, ats_score)

        hostile_layout_flags = {
            flag
            for flag in (
                "tables_detected",
                "multi_column_suspected",
                "chart_like_bars",
                "dense_symbol_layout",
                "heavy_icons_or_special_symbols",
            )
            if flag in formatting_red_flags
        }
        if hostile_layout_flags:
            if "tables_detected" in hostile_layout_flags and "multi_column_suspected" in hostile_layout_flags:
                ats_score = min(74, max(68, ats_score))
            elif "tables_detected" in hostile_layout_flags or "multi_column_suspected" in hostile_layout_flags:
                ats_score = min(80, max(70, ats_score))
            else:
                ats_score = min(85, max(72, ats_score))

    # Suggestions
    improvement_suggestions: List[str] = []
    if impact_diag.get("total", 0) and Si < 45:
        improvement_suggestions.append("Add measurable outcomes to more bullets (%, time, cost, scale, users).")
    if missing_sections:
        improvement_suggestions.append("Add missing sections (Summary, Experience, Education, Skills, Projects) using standard headings.")
    if missing_critical_skills:
        improvement_suggestions.append("Include missing critical keywords/skills from the JD where truthful.")
    if "tables_detected" in formatting_red_flags or "multi_column_suspected" in formatting_red_flags:
        improvement_suggestions.append("Avoid tables and multi-column layouts; use simple headings and bullet lists.")
    if job_description and Sk < 60:
        improvement_suggestions.append("Mirror the JD phrasing for key skills/tools in your Experience bullets (where truthful).")

    # De-dupe suggestions
    dedup: List[str] = []
    seen: Set[str] = set()
    for s in improvement_suggestions:
        if s not in seen:
            seen.add(s)
            dedup.append(s)

    soft_skills_found = _extract_soft_skills(resume_text + " " + section_texts.get("summary", ""))
    location_match = _location_match(str((resume_json.get("profile") or {}).get("location") or ""), job_description)

    # NOTE: Must match strict schema expected by clients.
    return {
        "candidate_info": {
            "name": contact["name"] or "",
            "email": contact["email"] if _is_valid_email(contact["email"]) else "",
            "location_match": bool(location_match),
        },
        "ats_score": int(ats_score),
        "scoring_breakdown": {
            "keyword_match": int(Sk),
            "experience_relevance": int(Se),
            "impact_metrics": int(Si),
            "formatting_penalty": int(formatting_penalty),
        },
        "skill_gap_analysis": {
            "missing_critical_skills": missing_critical_skills,
            "present_skills": present_skills,
            "soft_skills_found": soft_skills_found,
        },
        "formatting_red_flags": formatting_red_flags,
        "improvement_suggestions": dedup,
    }


def _lemmatize_and_filter(text: str) -> List[str]:
    nlp = _get_spacy_nlp()
    if not text:
        return []

    if nlp is None:
        return [t for t in _tokenize_rough(text) if len(t) > 2]

    doc = nlp(text)
    out: List[str] = []
    stop_words = getattr(nlp.Defaults, "stop_words", set())

    for tok in doc:
        if tok.is_space or tok.is_punct:
            continue
        raw = (tok.lemma_ or tok.text).lower().strip()
        if not raw or len(raw) <= 2:
            continue
        if raw in stop_words:
            continue
        out.append(raw)

    return out


def _extract_job_keywords(jd: str, limit: int = 25) -> List[str]:
    """Extract important keywords/phrases from the job description.

    Strategy:
    - noun chunks (spaCy) when available
    - TF-IDF top terms (1-3 grams)
    - preserve technical tokens (C++, C#, Node.js, etc.)
    """

    jd = _normalize_ws(jd)
    if not jd:
        return []

    candidates: List[str] = []

    # 1) spaCy noun chunks
    nlp = _get_spacy_nlp()
    if nlp is not None:
        try:
            doc = nlp(jd)
            if hasattr(doc, "noun_chunks"):
                for chunk in doc.noun_chunks:
                    phrase = _normalize_ws(chunk.text).lower()
                    if 3 <= len(phrase) <= 60:
                        candidates.append(phrase)
        except Exception:
            pass

    # 2) TF-IDF (top ngrams)
    if TfidfVectorizer is not None:
        try:
            # Using sentences gives more realistic term weighting than a single doc.
            if nlp is not None:
                sents = [s.text.strip() for s in nlp(jd).sents if s.text.strip()]
            else:
                sents = re.split(r"[\n\r\t.!?]+", jd)
                sents = [s.strip() for s in sents if s.strip()]

            if len(sents) < 2:
                sents = [jd]

            vectorizer = TfidfVectorizer(
                stop_words="english",
                ngram_range=(1, 3),
                min_df=1,
                max_df=0.95,
                token_pattern=r"(?u)\b[a-zA-Z][a-zA-Z0-9#+./-]{1,}\b",
            )
            X = vectorizer.fit_transform(sents)
            feature_names = vectorizer.get_feature_names_out()
            # term importance: max tf-idf across sentences
            weights = X.max(axis=0).A1
            ranked = sorted(zip(feature_names, weights), key=lambda x: x[1], reverse=True)
            for term, _w in ranked[: max(50, limit * 2)]:
                t = _normalize_ws(term).lower()
                if 3 <= len(t) <= 60:
                    candidates.append(t)
        except Exception:
            pass

    # 3) technical aliases (ensure canonical names exist if any alias appears)
    jd_lower = jd.lower()
    for canonical, aliases in TECH_KEYWORD_ALIASES.items():
        if any(a in jd_lower for a in aliases):
            candidates.append(canonical)

    # Normalize + de-dup while preserving order.
    seen: Set[str] = set()
    cleaned: List[str] = []
    for c in candidates:
        c = re.sub(r"\s+", " ", c.strip().lower())
        c = c.strip("-–—•·*,:;()[]{}\"'")
        if len(c) < 3:
            continue
        if c in seen:
            continue
        # Remove phrases that are mostly stopwords.
        toks = [t for t in re.split(r"\s+", c) if t]
        if len(toks) >= 2 and sum(1 for t in toks if len(t) <= 2) >= len(toks) - 1:
            continue
        seen.add(c)
        cleaned.append(c)

    # Prefer multiword phrases + technical terms.
    cleaned.sort(key=lambda x: (" " not in x, len(x)))

    # Sort above can harm original signal; keep first `limit` after a stable re-rank.
    return cleaned[:limit]


def _match_keyword(resume_text_lower: str, resume_lemmas: Set[str], kw: str) -> Tuple[bool, bool]:
    """Return (exact_match, partial_match)."""

    kw_norm = _normalize_ws(kw).lower()
    if not kw_norm:
        return (False, False)

    # Exact phrase match (fast, strong signal)
    if kw_norm in resume_text_lower:
        return (True, True)

    # Alias matching
    for canonical, aliases in TECH_KEYWORD_ALIASES.items():
        if kw_norm == canonical and any(a in resume_text_lower for a in aliases):
            return (True, True)

    # Partial match: token-level containment
    kw_tokens = [t for t in re.split(r"[^a-zA-Z0-9#+./]+", kw_norm) if t]
    kw_tokens = [t for t in kw_tokens if len(t) > 1]
    if not kw_tokens:
        return (False, False)

    hits = sum(1 for t in kw_tokens if t in resume_lemmas)
    ratio = hits / max(1, len(kw_tokens))
    return (False, ratio >= 0.6)


def _extract_skills_from_resume_json(resume_json: Dict[str, Any]) -> Set[str]:
    skills: Set[str] = set()
    if not isinstance(resume_json, dict):
        return skills

    raw = resume_json.get("skills")
    if not isinstance(raw, dict):
        return skills

    groups = raw.get("groups") or []
    if not isinstance(groups, list):
        return skills

    for g in groups:
        if not isinstance(g, dict):
            continue
        items = g.get("items") or []
        if isinstance(items, list):
            for item in items:
                if isinstance(item, str) and item.strip():
                    skills.add(item.strip().lower())

    # Normalize known aliases
    normalized: Set[str] = set()
    for s in skills:
        s_clean = _normalize_ws(s)
        for canonical, aliases in TECH_KEYWORD_ALIASES.items():
            if s_clean in aliases:
                s_clean = canonical
                break
        normalized.add(s_clean)

    return normalized


def _extract_skills_from_jd(jd: str, keywords: Sequence[str]) -> Set[str]:
    """Extract skill-like terms from JD.

    Conservative: only keep terms that look like tools/tech or short noun phrases.
    """

    jd_lower = _safe_lower(jd)
    skills: Set[str] = set()

    # Pull in canonical tech aliases if JD mentions them.
    for canonical, aliases in TECH_KEYWORD_ALIASES.items():
        if any(a in jd_lower for a in aliases):
            skills.add(canonical)

    # Add short keywords as skills when they look technical.
    for kw in keywords:
        kw_l = kw.lower()
        if len(kw_l) <= 25 and re.search(r"[a-zA-Z]", kw_l):
            # Heuristic: treat as skill if it contains punctuation common in tech.
            if any(ch in kw_l for ch in ["#", "+", ".", "/", "-"]) or len(kw_l.split()) <= 2:
                skills.add(kw_l)

    # Add uppercase acronyms (SQL, AWS, ETL) from the original JD text.
    for m in re.findall(r"\b[A-Z]{2,6}\b", jd):
        skills.add(m.lower())

    return {s.strip() for s in skills if 2 <= len(s.strip()) <= 40}


def _parse_required_years(jd: str) -> Optional[float]:
    # Common patterns: "3+ years", "5 years of experience"
    m = re.search(r"\b(\d{1,2})\s*\+?\s*(?:years|yrs)\b", jd.lower())
    if not m:
        return None
    try:
        return float(m.group(1))
    except Exception:
        return None


_MONTHS = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "sept": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}


def _parse_month_year(s: str) -> Optional[Tuple[int, int]]:
    """Parse loose month/year strings like 'Jan 2022', '2021', '03/2020'."""

    s = (s or "").strip().lower()
    if not s:
        return None

    if "present" in s or "current" in s or "now" in s:
        return None

    # 03/2020, 3/2020
    m = re.search(r"\b(\d{1,2})\s*/\s*(\d{4})\b", s)
    if m:
        month = int(m.group(1))
        year = int(m.group(2))
        if 1 <= month <= 12:
            return (year, month)

    # Jan 2022
    m = re.search(r"\b([a-z]{3,4})\b\s*(\d{4})\b", s)
    if m:
        mon = m.group(1)[:3]
        if mon in _MONTHS:
            return (int(m.group(2)), _MONTHS[mon])

    # Year only
    m = re.search(r"\b(\d{4})\b", s)
    if m:
        return (int(m.group(1)), 1)

    return None


def _months_between(start: Tuple[int, int], end: Tuple[int, int]) -> int:
    (sy, sm), (ey, em) = start, end
    return max(0, (ey - sy) * 12 + (em - sm) + 1)


def _estimate_experience_years(resume_json: Dict[str, Any]) -> float:
    """Estimate total years of experience from structured experience entries."""

    experience = resume_json.get("experience") if isinstance(resume_json, dict) else None
    if not isinstance(experience, list) or not experience:
        return 0.0

    total_months = 0
    for item in experience:
        if not isinstance(item, dict):
            continue

        start = _parse_month_year(str(item.get("startDate", "")))
        end = _parse_month_year(str(item.get("endDate", "")))

        if start is None:
            continue

        if end is None:
            # Current role: assume up to current year-month (approx)
            # Keep deterministic without system clock: assume end == start + 18 months.
            # This avoids wildly inflating if dates are missing.
            end = (start[0] + 1, start[1])

        total_months += _months_between(start, end)

    return round(total_months / 12.0, 1)


def _extract_role_phrases(jd: str, limit: int = 5) -> List[str]:
    jd = jd or ""
    jd_lower = jd.lower()

    # Prefer the title-like first line.
    first_line = jd.splitlines()[0].strip().lower() if jd.strip() else ""
    candidates: List[str] = []
    if first_line and len(first_line) <= 80:
        candidates.append(first_line)

    # Common patterns.
    for pat in [
        r"looking for (?:an|a) ([^\n.]{3,80})",
        r"seeking (?:an|a) ([^\n.]{3,80})",
        r"role:?\s*([^\n.]{3,80})",
    ]:
        m = re.search(pat, jd_lower)
        if m:
            candidates.append(_normalize_ws(m.group(1)))

    # Generic role words inside the JD.
    role_words = (
        "engineer",
        "developer",
        "architect",
        "analyst",
        "scientist",
        "designer",
        "manager",
        "lead",
    )
    for w in role_words:
        if w in jd_lower:
            candidates.append(w)

    # Dedupe
    out: List[str] = []
    seen: Set[str] = set()
    for c in candidates:
        c = re.sub(r"[^a-z0-9+.#/\- ]+", " ", c)
        c = _normalize_ws(c)
        if not c or c in seen:
            continue
        seen.add(c)
        out.append(c)
        if len(out) >= limit:
            break
    return out


def _role_match_score(resume_json: Dict[str, Any], jd: str) -> int:
    titles: List[str] = []
    exp = resume_json.get("experience") if isinstance(resume_json, dict) else None
    if isinstance(exp, list):
        for item in exp:
            if isinstance(item, dict) and item.get("title"):
                titles.append(str(item.get("title")))

    if not titles:
        return 40

    jd_roles = _extract_role_phrases(jd)
    if not jd_roles:
        return 60

    resume_title_tokens = [set(_lemmatize_and_filter(t)) for t in titles if t]
    jd_tokens = [set(_lemmatize_and_filter(r)) for r in jd_roles if r]

    best = 0.0
    for rt in resume_title_tokens:
        for jt in jd_tokens:
            if not rt or not jt:
                continue
            jacc = len(rt & jt) / max(1, len(rt | jt))
            best = max(best, jacc)

    return _clamp_int(best * 100)


def _sections_feedback(resume_json: Dict[str, Any]) -> Tuple[Dict[str, str], int]:
    """Return (sections_status, section_completeness_score)."""

    if not isinstance(resume_json, dict):
        return ({"skills": "missing", "experience": "missing", "education": "missing", "projects": "missing"}, 0)

    # Skills
    skills_items = 0
    skills = resume_json.get("skills")
    if isinstance(skills, dict):
        for g in skills.get("groups") or []:
            if isinstance(g, dict):
                skills_items += len(g.get("items") or [])

    # Experience
    exp_entries = len(resume_json.get("experience") or []) if isinstance(resume_json.get("experience"), list) else 0
    exp_bullets = 0
    if isinstance(resume_json.get("experience"), list):
        for e in resume_json.get("experience"):
            if isinstance(e, dict):
                exp_bullets += len(e.get("bullets") or [])

    # Education / Projects
    edu_entries = len(resume_json.get("education") or []) if isinstance(resume_json.get("education"), list) else 0
    proj_entries = len(resume_json.get("projects") or []) if isinstance(resume_json.get("projects"), list) else 0

    sections: Dict[str, str] = {}
    sections["skills"] = "good" if skills_items >= 6 else ("needs improvement" if skills_items >= 1 else "missing")
    sections["experience"] = "good" if (exp_entries >= 1 and exp_bullets >= 6) else ("needs improvement" if exp_entries >= 1 else "missing")
    sections["education"] = "good" if edu_entries >= 1 else "missing"
    sections["projects"] = "good" if proj_entries >= 1 else "missing"

    completeness = 0
    completeness += 25 if sections["skills"] != "missing" else 0
    completeness += 35 if sections["experience"] != "missing" else 0
    completeness += 20 if sections["education"] != "missing" else 0
    completeness += 20 if sections["projects"] != "missing" else 0

    # Small boost if sections are more than minimally filled.
    if sections["skills"] == "good":
        completeness += 5
    if sections["experience"] == "good":
        completeness += 5

    return (sections, _clamp_int(completeness))


def _bullet_quality(resume_json: Dict[str, Any]) -> Tuple[int, int, List[str]]:
    """Return (action_verb_pct, quantified_pct, issues)."""

    bullets: List[str] = []
    exp = resume_json.get("experience") if isinstance(resume_json, dict) else None
    if isinstance(exp, list):
        for e in exp:
            if isinstance(e, dict):
                bullets.extend([str(b) for b in (e.get("bullets") or []) if b])

    if not bullets:
        return (0, 0, ["No experience bullets found."])

    action_hits = 0
    quant_hits = 0
    issues: List[str] = []

    for b in bullets:
        b_clean = _normalize_ws(b)
        tokens = _lemmatize_and_filter(b_clean)
        first = tokens[0] if tokens else ""
        if first in ACTION_VERBS:
            action_hits += 1
        if re.search(r"\b\d+(?:\.\d+)?\b", b_clean) or re.search(r"[%$]", b_clean) or re.search(r"\b\dx\b", b_clean.lower()):
            quant_hits += 1

    action_pct = _clamp_int(action_hits / max(1, len(bullets)) * 100)
    quant_pct = _clamp_int(quant_hits / max(1, len(bullets)) * 100)

    avg_len = sum(len(_normalize_ws(b)) for b in bullets) / max(1, len(bullets))
    if avg_len > 160:
        issues.append("Experience bullets are long; ATS scanners prefer concise impact bullets.")

    return (action_pct, quant_pct, issues)


def _formatting_score(resume_json: Dict[str, Any], resume_text: str) -> Tuple[int, List[str]]:
    """Detect potentially ATS-hostile formatting."""

    snippets = list(_iter_strings(resume_json)) if isinstance(resume_json, dict) else []
    blob = "\n".join([resume_text] + snippets)
    blob = blob or ""

    issues: List[str] = []
    score = 100

    # Table-like patterns
    pipe_lines = sum(1 for line in blob.splitlines() if line.count("|") >= 2)
    if pipe_lines >= 2:
        score -= 20
        issues.append("Detected table-like formatting (pipes '|') which may break ATS parsing.")

    # Unusual symbols ratio
    non_ascii = sum(1 for ch in blob if ord(ch) > 127)
    if blob and non_ascii / max(1, len(blob)) > 0.03:
        score -= 10
        issues.append("High usage of special/unusual symbols; simplify formatting where possible.")

    # Replacement char
    if "�" in blob:
        score -= 15
        issues.append("Detected encoding replacement characters (�); re-export resume as plain PDF/DOCX.")

    # Too many repeated separators
    if re.search(r"[-_=]{10,}", blob):
        score -= 5

    return (_clamp_int(score), issues)


def _semantic_similarity(resume_text: str, jd: str) -> float:
    resume_text = _normalize_ws(resume_text)
    jd = _normalize_ws(jd)
    if not resume_text or not jd:
        return 0.0

    model = _get_embedding_model()
    if model is None:
        # Fallback: TF-IDF cosine similarity
        if TfidfVectorizer is None:
            return 0.0
        try:
            vectorizer = TfidfVectorizer(stop_words="english")
            X = vectorizer.fit_transform([resume_text, jd])
            v0 = X[0].toarray()[0]
            v1 = X[1].toarray()[0]
            denom = (math.sqrt((v0 * v0).sum()) * math.sqrt((v1 * v1).sum()))
            if denom == 0:
                return 0.0
            return float((v0 * v1).sum() / denom)
        except Exception:
            return 0.0

    try:
        emb = model.encode([resume_text, jd], normalize_embeddings=True)
        # If normalized, dot product == cosine
        sim = float((emb[0] * emb[1]).sum())
        return _clamp01(sim)
    except Exception:
        return 0.0


def compute_subscores(
    *,
    resume_text: str,
    job_description: str,
    resume_json: Optional[Dict[str, Any]] = None,
) -> Tuple[AtsSubscores, Dict[str, Any]]:
    """Compute all ATS subscores plus intermediate diagnostics."""

    resume_text = _normalize_ws(resume_text)
    job_description = _normalize_ws(job_description)
    resume_json = resume_json or {}

    # Edge cases
    if not resume_text:
        subs = AtsSubscores(
            keyword_match=0,
            semantic_similarity=0.0,
            skills_match=0,
            section_completeness=0,
            formatting_readability=0,
        )
        return subs, {
            "keywords": {"matched": [], "missing": []},
            "skills": {"matched": [], "missing": []},
            "sections": {"skills": "missing", "experience": "missing", "education": "missing", "projects": "missing"},
            "issues": ["Resume text is empty."],
        }

    # Keyword extraction/matching
    keywords = _extract_job_keywords(job_description, limit=25) if job_description else []
    resume_text_lower = resume_text.lower()
    resume_lemmas = set(_lemmatize_and_filter(resume_text))

    matched_keywords: List[str] = []
    partially_matched_keywords: List[str] = []
    missing_keywords: List[str] = []

    for kw in keywords:
        exact, partial = _match_keyword(resume_text_lower, resume_lemmas, kw)
        if exact:
            matched_keywords.append(kw)
        elif partial:
            partially_matched_keywords.append(kw)
        else:
            missing_keywords.append(kw)

    if keywords:
        weighted_hits = len(matched_keywords) + 0.6 * len(partially_matched_keywords)
        keyword_match = _clamp_int(weighted_hits / max(1, len(keywords)) * 100)
    else:
        keyword_match = 60 if job_description else 50

    # Semantic similarity
    semantic = _semantic_similarity(resume_text, job_description) if job_description else 0.0

    # Skills match
    resume_skills = _extract_skills_from_resume_json(resume_json)
    jd_skills = _extract_skills_from_jd(job_description, keywords) if job_description else set()

    skills_matched = sorted({s for s in jd_skills if (s in resume_skills or s in resume_text_lower)})
    skills_missing = sorted({s for s in jd_skills if s not in set(skills_matched)})

    if jd_skills:
        skills_match = _clamp_int(len(skills_matched) / max(1, len(jd_skills)) * 100)
    else:
        skills_match = 70 if resume_skills else 50

    # Sections
    sections, section_score = _sections_feedback(resume_json)

    # Experience relevance folded into section completeness (real-world ATS does this)
    required_years = _parse_required_years(job_description) if job_description else None
    resume_years = _estimate_experience_years(resume_json)
    years_fit = 60
    if required_years is not None and required_years > 0:
        years_fit = _clamp_int(min(1.0, resume_years / required_years) * 100)

    role_fit = _role_match_score(resume_json, job_description) if job_description else 60
    exp_relevance = _clamp_int(0.6 * years_fit + 0.4 * role_fit)

    # Blend section completeness with experience relevance.
    section_completeness = _clamp_int(0.7 * section_score + 0.3 * exp_relevance)

    # Formatting/readability
    action_pct, quant_pct, bullet_issues = _bullet_quality(resume_json)
    fmt_score, fmt_issues = _formatting_score(resume_json, resume_text)

    # Reward good bullet style; penalize weak.
    bullet_score = _clamp_int(0.6 * action_pct + 0.4 * quant_pct)
    formatting_readability = _clamp_int(0.7 * fmt_score + 0.3 * bullet_score)

    subscores = AtsSubscores(
        keyword_match=keyword_match,
        semantic_similarity=_clamp01(semantic),
        skills_match=skills_match,
        section_completeness=section_completeness,
        formatting_readability=formatting_readability,
    )

    diagnostics: Dict[str, Any] = {
        "keywords": {
            "target": keywords,
            "matched": matched_keywords,
            "partial": partially_matched_keywords,
            "missing": missing_keywords,
        },
        "skills": {
            "jd": sorted(jd_skills),
            "resume": sorted(resume_skills),
            "matched": skills_matched,
            "missing": skills_missing,
        },
        "sections": sections,
        "experience": {
            "required_years": required_years,
            "resume_years": resume_years,
            "years_fit": years_fit,
            "role_fit": role_fit,
            "relevance": exp_relevance,
        },
        "bullets": {
            "action_verb_pct": action_pct,
            "quantified_pct": quant_pct,
        },
        "issues": [*bullet_issues, *fmt_issues],
    }

    return subscores, diagnostics


def score_ats(
    *,
    resume_text: str,
    job_description: str,
    resume_json: Optional[Dict[str, Any]] = None,
    resume_raw_text: str = "",
) -> Dict[str, Any]:
    """Public entry point: compute ATS score and return structured JSON.

    Back-compat notes:
    - The route returns `ok/score/breakdown` for older UI.
    - Newer UI should consume `analysis_v2`.
    """

    analysis_v2 = analyze_ats_v2(
        resume_text=resume_text,
        job_description=job_description,
        resume_json=resume_json,
        resume_raw_text=resume_raw_text,
    )

    subs, diag = compute_subscores(
        resume_text=resume_text,
        job_description=job_description,
        resume_json=resume_json,
    )

    # Weighted formula (matches required weight distribution)
    score = (
        0.40 * subs.keyword_match
        + 0.30 * (subs.semantic_similarity * 100)
        + 0.15 * subs.skills_match
        + 0.10 * subs.section_completeness
        + 0.05 * subs.formatting_readability
    )
    ats_score = int(analysis_v2.get("ats_score", _clamp_int(score)))

    suggestions: List[str] = []

    # Suggestions based on missing keywords
    missing_keywords = diag.get("keywords", {}).get("missing", []) if isinstance(diag.get("keywords"), dict) else []
    if missing_keywords:
        top_missing = ", ".join(missing_keywords[:8])
        suggestions.append(f"Include missing important keywords where truthful: {top_missing}.")

    # Section suggestions
    sections = diag.get("sections", {}) if isinstance(diag.get("sections"), dict) else {}
    if sections.get("projects") == "missing":
        suggestions.append("Add a dedicated Projects section with 1–3 relevant projects.")
    if sections.get("skills") == "missing":
        suggestions.append("Add a Skills section with grouped tools/technologies.")
    if sections.get("education") == "missing":
        suggestions.append("Add an Education section (degree, school, graduation year).")

    # Bullet quality suggestions
    bullets = diag.get("bullets", {}) if isinstance(diag.get("bullets"), dict) else {}
    if isinstance(bullets.get("quantified_pct"), int) and bullets.get("quantified_pct", 0) < 40:
        suggestions.append("Add more quantified achievements (%, $, time saved, latency reduced, users impacted).")
    if isinstance(bullets.get("action_verb_pct"), int) and bullets.get("action_verb_pct", 0) < 50:
        suggestions.append("Start more bullets with strong action verbs (Built, Led, Improved, Automated, Optimized).")

    # Formatting suggestions
    issues = diag.get("issues") or []
    if any("table" in str(x).lower() for x in issues):
        suggestions.append("Avoid tables/columns; use simple bullet lists and headings.")

    # De-dupe while preserving order
    seen_s: Set[str] = set()
    dedup_suggestions: List[str] = []
    for s in suggestions:
        if s not in seen_s:
            seen_s.add(s)
            dedup_suggestions.append(s)

    result: Dict[str, Any] = {
        "ats_score": ats_score,
        "keyword_match": subs.keyword_match,
        "semantic_similarity": round(subs.semantic_similarity, 4),
        "skills_match": subs.skills_match,
        "section_completeness": subs.section_completeness,
        "formatting_readability": subs.formatting_readability,
        "missing_keywords": missing_keywords,
        "matched_keywords": diag.get("keywords", {}).get("matched", []),
        "partially_matched_keywords": diag.get("keywords", {}).get("partial", []),
        "sections": diag.get("sections", {}),
        "suggestions": dedup_suggestions,
        "diagnostics": {
            # Useful for UI/QA but can be removed later if you want a smaller payload.
            "skills": diag.get("skills"),
            "experience": diag.get("experience"),
            "issues": issues,
            "bullets": diag.get("bullets"),
        },

        # Company-style schema (preferred)
        "analysis_v2": analysis_v2,
        "analysis_v2_debug": {
            "schema_version": ATS_V2_SCHEMA_VERSION,
            "diagnostics": {
                "subscores": {
                    "keyword_match_raw": subs.keyword_match,
                    "semantic_similarity_raw": round(subs.semantic_similarity, 4),
                    "skills_match_raw": subs.skills_match,
                    "section_completeness_raw": subs.section_completeness,
                    "formatting_readability_raw": subs.formatting_readability,
                },
                "compute": {
                    "keywords": diag.get("keywords"),
                    "skills": diag.get("skills"),
                    "issues": (diag.get("issues") if isinstance(diag.get("issues"), list) else []),
                    "experience": diag.get("experience"),
                    "bullets": diag.get("bullets"),
                },
            },
        },
    }

    return result
