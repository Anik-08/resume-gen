import io
import json
import os
import base64
import re
from typing import Any, Dict, List, Tuple

import pdfplumber
import requests
from bson import ObjectId
from docx import Document
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.auth import require_scope
from app.core.config import settings
from app.core.mongo import resumes_collection

router = APIRouter()


class ParseRequest(BaseModel):
    resumeId: str


def _hf_router_chat_completion(
    *,
    model: str,
    messages: List[Dict[str, Any]],
    max_tokens: int,
    temperature: float = 0.0,
    timeout: int = 120,
) -> Tuple[str | None, str | None]:
    """Call Hugging Face router (OpenAI-compatible) chat completions."""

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


def _to_object_id(value: str) -> ObjectId | None:
    try:
        return ObjectId(value)
    except Exception:
        return None


def _empty_resume_json() -> Dict[str, Any]:
    return {
        "profile": {
            "fullName": "",
            "headline": "",
            "email": "",
            "phone": "",
            "location": "",
            "links": [],
        },
        "summary": "",
        "skills": {"groups": []},
        "experience": [],
        "projects": [],
        "education": [],
        "certifications": [],
        "achievements": [],
    }


def _normalize_resume_json(data: Dict[str, Any]) -> Dict[str, Any]:
    base = _empty_resume_json()
    if not isinstance(data, dict):
        return base

    profile = data.get("profile") if isinstance(data.get("profile"), dict) else {}
    base["profile"].update(
        {
            "fullName": profile.get("fullName", "") or "",
            "headline": profile.get("headline", "") or "",
            "email": profile.get("email", "") or "",
            "phone": profile.get("phone", "") or "",
            "location": profile.get("location", "") or "",
            "links": profile.get("links", []) or [],
        }
    )

    base["summary"] = data.get("summary", "") or ""

    skills = data.get("skills")
    if isinstance(skills, dict):
        groups = skills.get("groups")
        if isinstance(groups, list):
            normalized_groups: List[Dict[str, Any]] = []
            for g in groups:
                if not isinstance(g, dict):
                    continue
                name = str(g.get("name") or "").strip()
                items = g.get("items")
                if not isinstance(items, list):
                    items = []
                items = [str(x).strip() for x in items if str(x).strip()]
                if name and items is not None:
                    normalized_groups.append({"name": name, "items": items})
            base["skills"] = {"groups": normalized_groups}
        else:
            base["skills"] = {"groups": []}
    elif isinstance(skills, list):
        # Back-compat if an LLM returns skills as a flat list.
        items = [str(x).strip() for x in skills if str(x).strip()]
        base["skills"] = {"groups": [{"name": "Skills", "items": items}]} if items else {"groups": []}
    else:
        base["skills"] = {"groups": []}

    base["experience"] = data.get("experience", []) or []
    base["projects"] = data.get("projects", []) or []
    base["education"] = data.get("education", []) or []
    base["certifications"] = data.get("certifications", []) or []
    base["achievements"] = data.get("achievements", []) or []

    return base


def _safe_json_loads(raw: str) -> Dict[str, Any] | None:
    if not raw:
        return None

    s = raw.strip()

    # Strip common Markdown code fences
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.IGNORECASE)
        s = re.sub(r"\s*```$", "", s)
        s = s.strip()

    # Try direct parse first
    try:
        val = json.loads(s)
        return val if isinstance(val, dict) else None
    except Exception:
        pass

    # Fallback: extract the first JSON object substring
    start = s.find("{")
    end = s.rfind("}")
    if start >= 0 and end > start:
        candidate = s[start : end + 1]
        try:
            val = json.loads(candidate)
            return val if isinstance(val, dict) else None
        except Exception:
            return None

    return None


def _extract_text(mime_type: str, blob: bytes) -> Tuple[str, List[str]]:
    warnings: List[str] = []
    text = ""

    if mime_type == "application/pdf":
        # Primary: pdfplumber
        try:
            with pdfplumber.open(io.BytesIO(blob)) as pdf:
                pages = [page.extract_text() or "" for page in pdf.pages]
                text = "\n".join(pages).strip()
        except Exception as e:
            warnings.append(f"pdfplumber failed to extract text: {e}")
            text = ""

        # Fallback: PyMuPDF (often better for some PDF producers)
        if not text or len(text.strip()) < 50:
            try:
                import fitz  # PyMuPDF

                doc = fitz.open(stream=blob, filetype="pdf")
                pages2 = [page.get_text("text") or "" for page in doc]
                text2 = "\n".join(pages2).strip()
                if text2 and len(text2) > len(text):
                    text = text2
                    warnings.append("Used PyMuPDF fallback for PDF text extraction")
            except Exception as e:
                warnings.append(f"PyMuPDF fallback failed: {e}")

        # Additional fallback: PyMuPDF blocks/words extraction.
        # Some PDFs yield empty get_text("text") but still expose words/blocks.
        if not text or len(text.strip()) < 50:
            try:
                import fitz  # PyMuPDF

                doc = fitz.open(stream=blob, filetype="pdf")
                block_texts: List[str] = []
                for page in doc:
                    try:
                        blocks = page.get_text("blocks") or []
                        for b in blocks:
                            # block tuple: (x0, y0, x1, y1, text, block_no, block_type)
                            if isinstance(b, (list, tuple)) and len(b) >= 5:
                                t = str(b[4] or "").strip()
                                if t:
                                    block_texts.append(t)
                    except Exception:
                        continue
                text_blocks = "\n".join(block_texts).strip()
                if text_blocks and len(text_blocks) > len(text):
                    text = text_blocks
                    warnings.append("Used PyMuPDF blocks fallback for PDF text extraction")
            except Exception as e:
                warnings.append(f"PyMuPDF blocks fallback failed: {e}")

        if not text or len(text.strip()) < 50:
            try:
                import fitz  # PyMuPDF

                doc = fitz.open(stream=blob, filetype="pdf")
                words_all: List[str] = []
                for page in doc:
                    try:
                        words = page.get_text("words") or []
                        for w in words:
                            # word tuple: (x0, y0, x1, y1, word, block_no, line_no, word_no)
                            if isinstance(w, (list, tuple)) and len(w) >= 5:
                                token = str(w[4] or "").strip()
                                if token:
                                    words_all.append(token)
                    except Exception:
                        continue
                text_words = " ".join(words_all).strip()
                if text_words and len(text_words) > len(text):
                    text = text_words
                    warnings.append("Used PyMuPDF words fallback for PDF text extraction")
            except Exception as e:
                warnings.append(f"PyMuPDF words fallback failed: {e}")

        # Additional fallback: PDFium text extraction via pypdfium2.
        # This is NOT OCR; it extracts the PDF's text layer and can succeed where
        # pdfminer/PyMuPDF heuristics return empty.
        if not text or len(text.strip()) < 50:
            try:
                import pypdfium2 as pdfium

                doc = pdfium.PdfDocument(blob)
                max_pages = min(10, len(doc))
                parts: List[str] = []
                for i in range(max_pages):
                    try:
                        page = doc[i]
                        textpage = page.get_textpage()
                        page_text = textpage.get_text_range() or ""
                        if page_text.strip():
                            parts.append(page_text)
                    except Exception:
                        continue
                text_pdfium = "\n".join(parts).strip()
                if text_pdfium and len(text_pdfium) > len(text):
                    text = text_pdfium
                    warnings.append("Used PDFium (pypdfium2) fallback for PDF text extraction")
            except Exception as e:
                warnings.append(f"PDFium fallback failed: {e}")

        # If we still have no text, check whether the PDF looks image-only.
        # Many resume builders export PDFs as embedded images, which renders fine
        # but has no text layer to extract without OCR.
        if not text or len(text.strip()) < 50:
            try:
                import fitz  # PyMuPDF

                doc = fitz.open(stream=blob, filetype="pdf")
                max_pages = min(3, doc.page_count)
                pages_with_images = 0
                for i in range(max_pages):
                    page = doc.load_page(i)
                    if page.get_images(full=True):
                        pages_with_images += 1
                if pages_with_images > 0:
                    warnings.append(
                        f"PDF appears to be image-only (images detected on {pages_with_images}/{max_pages} checked pages). Text extraction will be empty without OCR."
                    )
            except Exception:
                pass

    elif mime_type in [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
    ]:
        if mime_type == "application/msword":
            warnings.append(".doc format not fully supported in v1; text extraction may be incomplete.")
        try:
            doc = Document(io.BytesIO(blob))
            text = "\n".join([p.text for p in doc.paragraphs]).strip()
        except Exception:
            warnings.append("Failed to parse DOC/DOCX content; returning raw text only.")
            text = ""
    elif mime_type == "text/plain":
        try:
            text = blob.decode("utf-8").strip()
        except UnicodeDecodeError:
            text = blob.decode("latin-1", errors="ignore").strip()
    else:
        warnings.append("Unsupported file type for parsing.")

    return text, warnings


def _extract_text_with_tesseract_ocr_from_pdf(blob: bytes) -> Tuple[str, List[str]]:
    """Optional OCR fallback for image-only PDFs (Tesseract).

    This is intentionally separate so the caller can enforce the pipeline order:
    text-layer extraction -> Donut/vision -> OCR.
    """

    warnings: List[str] = []
    if not settings.enable_ocr:
        return "", warnings

    def _resolve_tesseract_cmd() -> str:
        """Return a usable path to tesseract.exe (or empty string)."""
        try:
            import shutil

            configured = (getattr(settings, "tesseract_cmd", "") or "").strip()
            if configured:
                if os.path.isfile(configured):
                    return configured
                # Keep going; maybe user put just 'tesseract' here.

            on_path = shutil.which("tesseract")
            if on_path:
                return on_path

            if os.name == "nt":
                candidates = [
                    r"C:\\Program Files\\Tesseract-OCR\\tesseract.exe",
                    r"C:\\Program Files (x86)\\Tesseract-OCR\\tesseract.exe",
                    os.path.expandvars(r"%LOCALAPPDATA%\\Programs\\Tesseract-OCR\\tesseract.exe"),
                    os.path.expandvars(r"%ProgramData%\\chocolatey\\bin\\tesseract.exe"),
                ]
                for p in candidates:
                    if p and os.path.isfile(p):
                        return p
        except Exception:
            return ""
        return ""

    try:
        tesseract_cmd = _resolve_tesseract_cmd()
        if not tesseract_cmd:
            warnings.append(
                "OCR fallback not available (Tesseract not found). To enable OCR, install Tesseract and add it to PATH (or set TESSERACT_CMD to the full path of tesseract.exe)."
            )
            return "", warnings

        import fitz  # PyMuPDF
        import pytesseract
        from PIL import Image

        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

        doc = fitz.open(stream=blob, filetype="pdf")
        ocr_pages: List[str] = []
        max_pages = min(3, doc.page_count)  # keep it bounded
        for i in range(max_pages):
            page = doc.load_page(i)
            pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))  # higher DPI helps OCR
            img_bytes = pix.tobytes("png")
            img = Image.open(io.BytesIO(img_bytes))
            ocr_text = pytesseract.image_to_string(img) or ""
            if ocr_text.strip():
                ocr_pages.append(ocr_text)

        text = "\n".join(ocr_pages).strip()
        if text:
            warnings.append(f"Used OCR fallback (Tesseract) for PDF text extraction (pages: {max_pages})")
        return text, warnings
    except Exception as e:
        warnings.append(f"OCR fallback failed: {e}")
        return "", warnings


def _extract_text_with_donut_from_pdf(blob: bytes) -> Tuple[str, List[str]]:
    """OCR-free extraction for image-only PDFs.

    This step is intended to handle resumes that are image-only (no text layer).

    Preferred path ("Donut"):
    - Use Hugging Face Inference Providers task APIs via `huggingface_hub.InferenceClient`.
    - First try `image_to_text()` if the selected model supports OCR-like extraction.
    - If that fails (common for DocVQA-only models), fall back to `document_question_answering()`.

    Fallback path:
    - Use a vision-capable chat model through the HF router OpenAI-compatible endpoint.
      (This is more general but depends on router model availability.)
    """

    warnings: List[str] = []
    if not settings.enable_donut:
        return "", warnings

    if not settings.huggingface_api_key:
        warnings.append("Donut extraction skipped: HUGGINGFACE_API_KEY not set")
        return "", warnings

    donut_model_candidates: List[str] = []
    for m in [
        (settings.huggingface_donut_model or "").strip(),
        "naver-clova-ix/donut-base-finetuned-docvqa",
    ]:
        m = (m or "").strip()
        if m and m not in donut_model_candidates:
            donut_model_candidates.append(m)

    router_vision_model_candidates: List[str] = []
    for m in [
        (settings.huggingface_vision_model or "").strip(),
        "meta-llama/Llama-3.2-11B-Vision-Instruct",
    ]:
        m = (m or "").strip()
        if m and m not in router_vision_model_candidates:
            router_vision_model_candidates.append(m)

    try:
        import fitz  # PyMuPDF

        doc = fitz.open(stream=blob, filetype="pdf")
        max_pages = min(2, doc.page_count)
        page_pngs: List[bytes] = []
        for i in range(max_pages):
            page = doc.load_page(i)
            pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
            page_pngs.append(pix.tobytes("png"))
    except Exception as e:
        warnings.append(f"Donut extraction failed to render PDF pages: {e}")
        return "", warnings

    def _normalize_image_to_text_output(output: Any) -> str:
        if output is None:
            return ""
        if isinstance(output, str):
            return output
        if isinstance(output, dict):
            return str(output.get("generated_text") or output.get("text") or "")
        if isinstance(output, list):
            parts: List[str] = []
            for item in output:
                if isinstance(item, str) and item.strip():
                    parts.append(item.strip())
                elif isinstance(item, dict):
                    t = str(item.get("generated_text") or item.get("text") or "").strip()
                    if t:
                        parts.append(t)
                else:
                    t = str(getattr(item, "generated_text", "") or getattr(item, "text", "") or "").strip()
                    if t:
                        parts.append(t)
            return "\n".join(parts).strip()
        return str(getattr(output, "generated_text", "") or getattr(output, "text", "") or "").strip()

    def _extract_with_inference_tasks(model_id: str) -> Tuple[str, List[str]]:
        local_warnings: List[str] = []

        try:
            from huggingface_hub import InferenceClient

            client = InferenceClient(
                provider=(settings.huggingface_provider or "hf-inference"),
                api_key=settings.huggingface_api_key,
                timeout=120,
            )
        except Exception as e:
            local_warnings.append(f"Failed to initialize Hugging Face InferenceClient: {e}")
            return "", local_warnings

        # First: attempt OCR-like extraction using image_to_text on each page.
        extracted_pages: List[str] = []
        image_to_text_failed: str | None = None
        for idx, png in enumerate(page_pngs):
            try:
                out = client.image_to_text(image=png, model=model_id)
                page_text = _normalize_image_to_text_output(out)
                if page_text and page_text.strip():
                    extracted_pages.append(page_text.strip())
                else:
                    image_to_text_failed = f"image_to_text returned empty for page {idx+1}"
                    extracted_pages = []
                    break
            except Exception as e:
                image_to_text_failed = f"image_to_text failed for page {idx+1}: {e}"
                extracted_pages = []
                break

        combined_img2text = "\n\n".join(extracted_pages).strip() if extracted_pages else ""
        if combined_img2text and len(combined_img2text) >= 120:
            local_warnings.append(f"Used Hugging Face image_to_text() with model '{model_id}'")
            return combined_img2text, local_warnings

        if image_to_text_failed:
            local_warnings.append(f"Hugging Face image_to_text() not usable: {image_to_text_failed}")

        # Second: DocVQA fallback. This is best-effort for DocVQA-only Donut models.
        # Limit to first page to keep the number of requests bounded.
        try:
            png0 = page_pngs[0]
        except Exception:
            return "", local_warnings

        def _dqa(question: str) -> str:
            try:
                answers = client.document_question_answering(
                    image=png0,
                    question=question,
                    model=model_id,
                    top_k=1,
                )
                if not answers:
                    return ""
                a0 = answers[0]
                if isinstance(a0, dict):
                    return str(a0.get("answer") or "").strip()
                return str(getattr(a0, "answer", "") or "").strip()
            except Exception:
                return ""

        # Try a single "transcribe" style question first.
        transcribed = _dqa("Transcribe all the text in this document page. Reply with plain text only.")
        if transcribed and len(transcribed) >= 120:
            local_warnings.append(f"Used Hugging Face document_question_answering() with model '{model_id}'")
            return transcribed.strip(), local_warnings

        # Otherwise, ask targeted questions to reconstruct a usable resume-like text.
        q_pairs = [
            ("Full Name", "What is the candidate's full name?"),
            ("Email", "What is the email address?"),
            ("Phone", "What is the phone number?"),
            ("Location", "What is the location (city, state, country)?"),
            ("LinkedIn", "What is the LinkedIn profile URL?"),
            ("GitHub", "What is the GitHub profile URL?"),
            ("Headline", "What is the job title or headline?"),
            ("Skills", "List the skills separated by commas."),
        ]

        lines: List[str] = []
        for label, q in q_pairs:
            ans = _dqa(q)
            if ans:
                lines.append(f"{label}: {ans}")

        combined_dqa = "\n".join(lines).strip()
        if combined_dqa:
            local_warnings.append(
                f"Used Hugging Face document_question_answering() (targeted) with model '{model_id}'"
            )
            return combined_dqa, local_warnings

        local_warnings.append("Donut task extraction returned empty")
        return "", local_warnings

    def _extract_with_router_vision_chat(model_id: str) -> Tuple[str, List[str]]:
        local_warnings: List[str] = []
        extracted_parts: List[str] = []

        for idx, png in enumerate(page_pngs):
            b64 = base64.b64encode(png).decode("ascii")
            messages: List[Dict[str, Any]] = [
                {
                    "role": "system",
                    "content": "You are a precise OCR engine. Extract text exactly as it appears.",
                },
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "Extract all readable text from this resume page. Reply with ONLY the extracted text.",
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{b64}"},
                        },
                    ],
                },
            ]

            page_text, err = _hf_router_chat_completion(
                model=model_id,
                messages=messages,
                max_tokens=4000,
                temperature=0.0,
                timeout=120,
            )

            if err or not (page_text or "").strip():
                local_warnings.append(
                    f"Router vision extraction returned empty for page {idx+1}"
                    + (f" ({err})" if err else "")
                )
                return "", local_warnings

            extracted_parts.append(page_text.strip())

        combined = "\n\n".join(extracted_parts).strip()
        if combined:
            local_warnings.append(f"Used router vision chat extraction via model '{model_id}'")
        return combined, local_warnings

    # 1) Try Donut/task models first.
    last_attempt_warnings: List[str] = []
    for model_id in donut_model_candidates:
        combined, local_warnings = _extract_with_inference_tasks(model_id)
        if combined:
            warnings.extend(local_warnings)
            return combined, warnings
        last_attempt_warnings = local_warnings

    # 2) Fall back to router vision chat.
    for model_id in router_vision_model_candidates:
        combined, local_warnings = _extract_with_router_vision_chat(model_id)
        if combined:
            warnings.extend(local_warnings)
            return combined, warnings
        last_attempt_warnings = local_warnings

    warnings.extend(last_attempt_warnings)
    return "", warnings


def _detect_effective_mime_type(stored_mime_type: str, response_content_type: str, blob: bytes) -> Tuple[str, List[str]]:
    """Detect the best mime type to use for extraction.

    Some uploads store an incorrect mimeType, or the download URL may return HTML/JSON while still being HTTP 200.
    """

    warnings: List[str] = []
    stored = (stored_mime_type or "").split(";")[0].strip().lower() or "application/pdf"
    header_ct = (response_content_type or "").split(";")[0].strip().lower()

    head = blob[:1024] if blob else b""
    head_str = ""
    try:
        head_str = head.decode("utf-8", errors="ignore").lstrip().lower()
    except Exception:
        head_str = ""

    # Strong byte signatures
    if head.startswith(b"%PDF"):
        effective = "application/pdf"
    elif head.startswith(b"PK\x03\x04"):
        # Likely a DOCX (zip container). We'll treat it as DOCX for extraction.
        effective = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    elif head_str.startswith("<!doctype html") or head_str.startswith("<html"):
        effective = "text/html"
    else:
        effective = stored

    # Use Content-Type header to refine if it strongly disagrees with stored
    if header_ct in {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
        "text/plain",
        "text/html",
    }:
        if effective != header_ct and header_ct != stored:
            warnings.append(f"Download Content-Type was '{header_ct}' (stored mimeType: '{stored}')")
        # Prefer byte signature over header, but header over stored.
        if effective == stored:
            effective = header_ct

    if effective != stored and effective != "text/html":
        warnings.append(f"Using detected file type '{effective}' instead of stored mimeType '{stored}'")

    if effective == "text/html":
        warnings.append(
            "Downloaded content looks like HTML, not a resume file. The secureUrl may be expired/blocked or returning an error page."
        )

    return effective, warnings


def _clean_lines(text: str) -> List[str]:
    lines = [ln.strip() for ln in (text or "").replace("\r", "").split("\n")]
    # Preserve blank lines for section splitting, but collapse excessive blanks.
    out: List[str] = []
    blank = 0
    for ln in lines:
        if not ln:
            blank += 1
            if blank <= 1:
                out.append("")
            continue
        blank = 0
        out.append(ln)
    # Trim leading/trailing blanks
    while out and out[0] == "":
        out.pop(0)
    while out and out[-1] == "":
        out.pop()
    return out


def _is_heading(line: str) -> bool:
    if not line:
        return False
    if len(line) > 40:
        return False
    # Common resume headings are uppercase (or near-uppercase) short phrases.
    candidate = re.sub(r"[^A-Za-z&/ ]+", "", line).strip()
    if not candidate:
        return False
    upper_ratio = sum(1 for c in candidate if c.isupper()) / max(1, sum(1 for c in candidate if c.isalpha()))
    if upper_ratio < 0.8:
        return False
    return True


def _heading_key(line: str) -> str | None:
    v = re.sub(r"\s+", " ", re.sub(r"[^A-Za-z ]+", " ", line)).strip().lower()
    mapping = {
        "summary": "summary",
        "professional summary": "summary",
        "profile": "summary",
        "about": "summary",
        "experience": "experience",
        "work experience": "experience",
        "employment": "experience",
        "education": "education",
        "skills": "skills",
        "core competencies": "skills",
        "technical skills": "skills",
        "projects": "projects",
        "certifications": "certifications",
        "certification": "certifications",
        "achievements": "achievements",
        "key achievements": "achievements",
        "awards": "achievements",
    }
    return mapping.get(v)


def _extract_email(text: str) -> str:
    m = re.search(r"([A-Za-z0-9._%+\-']+)@([A-Za-z0-9\-]+\.)+[A-Za-z]{2,}", text)
    return m.group(0) if m else ""


def _extract_phone(text: str) -> str:
    # Very permissive; keeps common US/international formats.
    m = re.search(r"(\+?\d{1,3}[\s\-\.]*)?(\(\d{3}\)|\d{3})[\s\-\.]*\d{3}[\s\-\.]*\d{4}", text)
    return m.group(0).strip() if m else ""


def _extract_links(text: str) -> List[Dict[str, str]]:
    links: List[Dict[str, str]] = []
    seen: set[str] = set()
    for m in re.finditer(r"https?://\S+", text):
        url = m.group(0).rstrip(")].,;")
        if url in seen:
            continue
        seen.add(url)
        label = "Link"
        low = url.lower()
        if "linkedin.com" in low:
            label = "LinkedIn"
        elif "github.com" in low:
            label = "GitHub"
        links.append({"label": label, "url": url})

    # Handle bare linkedin/github without scheme
    for m in re.finditer(r"(linkedin\.com/in/\S+|github\.com/\S+)", text, re.IGNORECASE):
        url = m.group(0).rstrip(")].,;")
        url = "https://" + url if not url.lower().startswith("http") else url
        if url in seen:
            continue
        seen.add(url)
        label = "LinkedIn" if "linkedin" in url.lower() else "GitHub"
        links.append({"label": label, "url": url})

    return links[:6]


def _split_sections(lines: List[str]) -> Dict[str, List[str]]:
    sections: Dict[str, List[str]] = {"__top__": []}
    current = "__top__"
    for ln in lines:
        if _is_heading(ln):
            key = _heading_key(ln)
            if key:
                current = key
                sections.setdefault(current, [])
                continue
        sections.setdefault(current, []).append(ln)
    return sections


def _parse_skills(lines: List[str]) -> Dict[str, Any]:
    text = "\n".join([ln for ln in lines if ln])
    if not text:
        return {"groups": []}
    # Split by commas or bullets; keep short tokens.
    raw_items = re.split(r"\n|,|\u2022|\*|\-|\u25CF", text)
    items = [it.strip() for it in raw_items if it.strip()]
    # Deduplicate while preserving order.
    seen: set[str] = set()
    uniq: List[str] = []
    for it in items:
        if it.lower() in seen:
            continue
        seen.add(it.lower())
        uniq.append(it[:40])
    if not uniq:
        return {"groups": []}
    return {"groups": [{"name": "Skills", "items": uniq[:24]}]}


def _parse_bullets(lines: List[str]) -> List[str]:
    bullets: List[str] = []
    for ln in lines:
        if not ln:
            continue
        m = re.match(r"^(?:[\u2022\*\-\u25CF]|\d+\.)\s+(.*)$", ln)
        if m:
            bullets.append(m.group(1).strip())
    # If no explicit bullets, fall back to short sentences.
    if not bullets:
        for ln in lines:
            if len(ln) >= 25 and len(ln) <= 180:
                bullets.append(ln)
    # Trim and cap
    out: List[str] = []
    for b in bullets:
        b = re.sub(r"\s+", " ", b).strip()
        if not b:
            continue
        out.append(b[:220])
    return out[:12]


def _parse_experience(lines: List[str]) -> List[Dict[str, Any]]:
    # Split blocks on blank lines.
    blocks: List[List[str]] = []
    buf: List[str] = []
    for ln in lines:
        if ln == "":
            if buf:
                blocks.append(buf)
                buf = []
            continue
        buf.append(ln)
    if buf:
        blocks.append(buf)

    entries: List[Dict[str, Any]] = []
    for block in blocks:
        if not block:
            continue
        header = block[0]
        title = ""
        company = ""
        # Try "Title — Company" or "Company — Title"
        if "—" in header:
            left, right = [p.strip() for p in header.split("—", 1)]
            # Heuristic: title tends to have fewer words like Manager/Engineer.
            if len(left.split()) <= len(right.split()):
                title, company = left, right
            else:
                company, title = left, right
        elif "-" in header and len(header.split("-")) == 2:
            left, right = [p.strip() for p in header.split("-", 1)]
            title, company = left, right
        else:
            # fallback: first line title, second company
            title = header
            company = block[1] if len(block) > 1 else ""

        date_text = " ".join(block[:3])
        year = re.search(r"\b(19\d{2}|20\d{2})\b", date_text)
        start_date = year.group(0) if year else ""

        bullets = _parse_bullets(block)
        entries.append(
            {
                "company": (company or "Company")[:120],
                "title": (title or "Role")[:120],
                "location": "",
                "startDate": start_date,
                "endDate": "",
                "isCurrent": False,
                "bullets": bullets,
            }
        )
        if len(entries) >= 4:
            break

    return entries


def _parse_education(lines: List[str]) -> List[Dict[str, Any]]:
    # Split blocks on blank lines.
    blocks: List[List[str]] = []
    buf: List[str] = []
    for ln in lines:
        if ln == "":
            if buf:
                blocks.append(buf)
                buf = []
            continue
        buf.append(ln)
    if buf:
        blocks.append(buf)

    out: List[Dict[str, Any]] = []
    for block in blocks:
        if not block:
            continue
        school = block[0]
        degree_field = block[1] if len(block) > 1 else ""
        degree = degree_field
        field = ""
        if "," in degree_field:
            parts = [p.strip() for p in degree_field.split(",", 1)]
            degree = parts[0]
            field = parts[1]
        out.append(
            {
                "school": (school or "School")[:140],
                "degree": (degree or "")[:140],
                "field": (field or "")[:140],
                "startDate": "",
                "endDate": "",
                "grade": "",
            }
        )
        if len(out) >= 3:
            break
    return out


def _parse_certifications(lines: List[str]) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for ln in lines:
        if not ln:
            continue
        m = re.match(r"^(?:[\u2022\*\-\u25CF]|\d+\.)\s+(.*)$", ln)
        ln2 = (m.group(1) if m else ln).strip()
        if not ln2:
            continue

        # Attempt to split: "Cert Name — Issuer (2023)" or "Cert Name - Issuer - 2023"
        year = ""
        ym = re.search(r"\b(19\d{2}|20\d{2})\b", ln2)
        if ym:
            year = ym.group(0)
        parts = [p.strip() for p in re.split(r"\s+[\-\u2013\u2014\|]\s+", ln2) if p.strip()]

        name = parts[0][:140] if parts else ln2[:140]
        issuer = parts[1][:120] if len(parts) > 1 else ""
        date = (parts[2][:30] if len(parts) > 2 else year)[:30]

        items.append({"name": name, "issuer": issuer, "date": date})
        if len(items) >= 6:
            break
    return items


def _parse_achievements(lines: List[str]) -> List[str]:
    return _parse_bullets(lines)[:10]


def _parse_projects(lines: List[str]) -> List[Dict[str, Any]]:
    blocks: List[List[str]] = []
    buf: List[str] = []
    for ln in lines:
        if ln == "":
            if buf:
                blocks.append(buf)
                buf = []
            continue
        buf.append(ln)
    if buf:
        blocks.append(buf)

    out: List[Dict[str, Any]] = []
    for block in blocks:
        if not block:
            continue
        header = block[0].strip()
        name = header
        link = ""

        # Extract URL if present anywhere in block
        murl = re.search(r"https?://\S+", " ".join(block))
        if murl:
            link = murl.group(0).rstrip(")].,;")

        # Clean name by removing trailing URLs
        name = re.sub(r"https?://\S+", "", name).strip()
        name = re.sub(r"\s+\(.*\)$", "", name).strip() or header

        tech: List[str] = []
        for ln in block[:3]:
            mtech = re.search(r"\b(?:tech|stack|tools)\s*:\s*(.+)$", ln, re.IGNORECASE)
            if mtech:
                tech = [t.strip()[:40] for t in re.split(r",|\u2022|\|", mtech.group(1)) if t.strip()]
                break

        bullets = _parse_bullets(block)
        out.append(
            {
                "name": (name or "Project")[:120],
                "link": link[:240],
                "tech": tech[:12],
                "bullets": bullets,
            }
        )
        if len(out) >= 4:
            break
    return out


def _heuristic_parse(raw_text: str) -> Dict[str, Any]:
    lines = _clean_lines(raw_text)
    sections = _split_sections(lines)

    top_text = "\n".join(sections.get("__top__", [])).strip()
    top_lines = [ln for ln in sections.get("__top__", []) if ln]

    email = _extract_email(raw_text)
    phone = _extract_phone(raw_text)
    links = _extract_links(raw_text)

    full_name = ""
    headline = ""
    location = ""

    for ln in top_lines[:6]:
        if "@" in ln or "http" in ln.lower():
            continue
        if re.search(r"[A-Za-z]", ln):
            full_name = ln[:80]
            break
    if full_name and len(top_lines) > 1:
        maybe = top_lines[1]
        if maybe and "@" not in maybe and len(maybe) <= 120:
            headline = maybe[:120]

    for ln in top_lines[:10]:
        if "," in ln and "@" not in ln and len(ln) <= 80:
            location = ln[:80]
            break

    summary_lines = [ln for ln in sections.get("summary", []) if ln]
    summary = "\n".join(summary_lines[:6]).strip()[:1200]

    skills = _parse_skills(sections.get("skills", []))
    experience = _parse_experience(sections.get("experience", []))
    education = _parse_education(sections.get("education", []))
    projects = _parse_projects(sections.get("projects", []))
    certifications = _parse_certifications(sections.get("certifications", []))
    achievements = _parse_achievements(sections.get("achievements", []))

    return {
        "profile": {
            "fullName": full_name,
            "headline": headline,
            "email": email,
            "phone": phone,
            "location": location,
            "links": links,
        },
        "summary": summary,
        "skills": skills,
        "experience": experience,
        "projects": projects,
        "education": education,
        "certifications": certifications,
        "achievements": achievements,
    }


def _llm_prompt(text: str) -> str:
    return (
        "Normalize this resume into the provided JSON schema. "
        "Return ONLY valid JSON, no markdown or extra text.\n\n"
        "Schema: {"
        "profile:{fullName,headline,email,phone,location,links:[{label,url}]},"
        "summary,skills:{groups:[{name,items}]},experience:[{company,title,location,startDate,endDate,isCurrent,bullets}],"
        "projects:[{name,link,tech,bullets}],education:[{school,degree,field,startDate,endDate,grade}],"
        "certifications:[{name,issuer,date}],achievements:[string]"
        "}\n\nResume:\n"
        f"{text}"
    )


def _llm_prompt_for_file() -> str:
    return (
        "You are given a candidate resume document (PDF/DOCX). "
        "Extract and normalize it into the provided JSON schema. "
        "Return ONLY valid JSON, no markdown or extra text.\n\n"
        "Schema: {"
        "profile:{fullName,headline,email,phone,location,links:[{label,url}]},"
        "summary,skills:{groups:[{name,items}]},experience:[{company,title,location,startDate,endDate,isCurrent,bullets}],"
        "projects:[{name,link,tech,bullets}],education:[{school,degree,field,startDate,endDate,grade}],"
        "certifications:[{name,issuer,date}],achievements:[string]"
        "}\n\n"
        "Rules:\n"
        "- Always include the main sections if present (skills, experience, education, projects).\n"
        "- If a section exists but is empty in the document, return an empty array for it.\n"
        "- Prefer bullets as concise action statements (<= 220 chars).\n"
        "- Deduplicate skills and keep them short.\n"
        "- If links are present, put them in profile.links (label+url).\n"
    )


def _looks_like_failed_text_extraction(raw_text: str) -> bool:
    # Heuristic: when PDF text extraction fails, we often get tiny strings,
    # or lots of control characters, or no section-like cues at all.
    if not raw_text or len(raw_text.strip()) < 300:
        return True

    # Too many non-printable characters relative to length
    non_printable = sum(1 for ch in raw_text if ord(ch) < 9 or (13 < ord(ch) < 32))
    if non_printable / max(1, len(raw_text)) > 0.02:
        return True

    low = raw_text.lower()
    cues = [
        "experience",
        "education",
        "skills",
        "projects",
        "certifications",
        "work experience",
        "technical skills",
    ]
    if not any(c in low for c in cues):
        # Still might be OK, but treat as suspicious.
        return True

    return False


def _is_effectively_empty_resume_json(resume_json: Dict[str, Any]) -> bool:
    """Best-effort emptiness check.

    Used to avoid marking parsing as successful when we only produced an empty shell
    (e.g., scanned PDF + OCR not available + LLM quota exceeded).
    """

    try:
        profile = resume_json.get("profile") or {}
        name = str(profile.get("fullName") or "").strip()
        email = str(profile.get("email") or "").strip()
        phone = str(profile.get("phone") or "").strip()
        location = str(profile.get("location") or "").strip()
        headline = str(profile.get("headline") or "").strip()

        summary = str(resume_json.get("summary") or "").strip()
        links = profile.get("links") or []

        def _count_list(key: str) -> int:
            val = resume_json.get(key)
            return len(val) if isinstance(val, list) else 0

        # skills is an object: { groups: [{name, items: []}] }
        skills_present = False
        try:
            skills = resume_json.get("skills") or {}
            if isinstance(skills, dict):
                groups = skills.get("groups") or []
                if isinstance(groups, list):
                    for g in groups:
                        if not isinstance(g, dict):
                            continue
                        items = g.get("items") or []
                        if isinstance(items, list) and len([x for x in items if str(x).strip()]) > 0:
                            skills_present = True
                            break
            elif isinstance(skills, list) and len(skills) > 0:
                skills_present = True
        except Exception:
            skills_present = False

        section_total = (
            _count_list("experience")
            + _count_list("projects")
            + _count_list("education")
            + _count_list("certifications")
            + _count_list("achievements")
        )

        contact_present = bool(name or email or phone or location or headline)
        links_present = bool(isinstance(links, list) and len(links) > 0)

        return not (contact_present or links_present or summary or skills_present or section_total)
    except Exception:
        # If something is off-shape, treat as empty to be safe.
        return True


def _truncate_for_llm(text: str, max_chars: int = 12000) -> str:
    if not text:
        return ""
    s = text.strip()
    if len(s) <= max_chars:
        return s
    return s[:max_chars]


def _parse_with_huggingface_debug(text: str) -> Tuple[Dict[str, Any] | None, str | None]:
    if not settings.huggingface_api_key:
        return None, "HUGGINGFACE_API_KEY not set"

    primary = (settings.huggingface_model or "").strip() or "mistralai/Mistral-7B-Instruct-v0.2"
    fallback = (settings.huggingface_text_model_fallback or "").strip() or "meta-llama/Meta-Llama-3-8B-Instruct"
    candidates: List[str] = []
    for m in [primary, fallback, "meta-llama/Meta-Llama-3-8B-Instruct"]:
        m = (m or "").strip()
        if m and m not in candidates:
            candidates.append(m)

    prompt = _llm_prompt(_truncate_for_llm(text))
    messages: List[Dict[str, Any]] = [
        {
            "role": "system",
            "content": "You are a strict JSON generator.",
        },
        {
            "role": "user",
            "content": prompt,
        },
    ]

    last_err: str | None = None
    for model in candidates:
        generated, err = _hf_router_chat_completion(
            model=model,
            messages=messages,
            max_tokens=4000,
            temperature=0.2,
            timeout=120,
        )
        if err:
            last_err = err
            continue

        parsed = _safe_json_loads(str(generated or ""))
        if parsed is None:
            last_err = "Model did not return valid JSON"
            continue

        parsed["__meta"] = {"provider": "huggingface-router", "model": model}
        return parsed, None

    return None, (last_err or "Unknown error")[:300]


@router.post("/parse")
async def parse_resume(
    payload: Dict[str, Any] = Depends(require_scope("parse")),
    body: ParseRequest | None = None,
):
    if body is None:
        raise HTTPException(
            status_code=400,
            detail={"error": "Missing body", "code": "PARSE_MISSING_BODY"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=401,
            detail={"error": "Invalid token", "code": "AUTH_INVALID_TOKEN"},
        )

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
        raise HTTPException(
            status_code=404,
            detail={"error": "Resume not found", "code": "RESUME_NOT_FOUND"},
        )

    existing_parsed_json = resume.get("parsedJson")

    await resumes.update_one(query, {"$set": {"parseStatus": "processing"}})

    warnings: List[str] = []
    try:
        url = resume.get("secureUrl")
        mime_type = resume.get("mimeType", "application/pdf")
        if not url:
            raise HTTPException(
                status_code=400,
                detail={"error": "Missing resume URL", "code": "RESUME_MISSING_URL"},
            )

        resp = requests.get(url, timeout=25)
        if resp.status_code >= 400:
            raise HTTPException(
                status_code=400,
                detail={"error": "Failed to download resume", "code": "RESUME_DOWNLOAD_FAILED"},
            )

        effective_mime, mime_warnings = _detect_effective_mime_type(
            stored_mime_type=mime_type,
            response_content_type=str(resp.headers.get("Content-Type") or ""),
            blob=resp.content,
        )
        warnings.extend(mime_warnings)

        allowed_mimes = {
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "text/plain",
        }
        if effective_mime not in allowed_mimes:
            msg = (
                f"Unsupported file type '{effective_mime}'. "
                "Allowed: application/pdf, application/vnd.openxmlformats-officedocument.wordprocessingml.document, text/plain."
            )
            warnings.append(msg)
            await resumes.update_one(
                query,
                {
                    "$set": {
                        "rawText": "",
                        "parsedJson": existing_parsed_json or _empty_resume_json(),
                        "parseWarnings": warnings,
                        "parseConfidence": 0.0,
                        "parseStatus": "failed",
                    }
                },
            )
            raise HTTPException(
                status_code=422,
                detail={"error": msg, "code": "PARSE_UNSUPPORTED_MIME"},
            )

        if effective_mime == "text/html":
            # Avoid silently treating an HTML error page as a resume file.
            await resumes.update_one(
                query,
                {
                    "$set": {
                        "rawText": "",
                        "parsedJson": existing_parsed_json or _empty_resume_json(),
                        "parseWarnings": warnings,
                        "parseConfidence": 0.0,
                        "parseStatus": "failed",
                    }
                },
            )
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "Downloaded content was HTML (not a resume file). Check that secureUrl is a direct, accessible file URL.",
                    "code": "RESUME_DOWNLOADED_HTML",
                },
            )

        raw_text, w = _extract_text(effective_mime, resp.content)
        warnings.extend(w)

        # If PDF text extraction is empty, try OCR-free Donut/vision extraction.
        if effective_mime == "application/pdf" and (not raw_text or not raw_text.strip()):
            donut_text, donut_w = _extract_text_with_donut_from_pdf(resp.content)
            warnings.extend(donut_w)
            if donut_text and donut_text.strip():
                raw_text = donut_text

        # If still empty and OCR is explicitly enabled, try Tesseract OCR as last resort.
        if effective_mime == "application/pdf" and (not raw_text or not raw_text.strip()):
            ocr_text, ocr_w = _extract_text_with_tesseract_ocr_from_pdf(resp.content)
            warnings.extend(ocr_w)
            if ocr_text and ocr_text.strip():
                raw_text = ocr_text

        if not raw_text or not raw_text.strip():
            warnings.append(
                "Text extraction returned empty. If this PDF is image-only (no selectable text), enable Donut/vision extraction or OCR (or upload a DOCX/text-based PDF)."
            )

        parsed_json = None
        parse_used: str | None = None

        if raw_text and raw_text.strip():
            parsed_json, hf_err = _parse_with_huggingface_debug(raw_text)
            if parsed_json is not None:
                parse_used = f"huggingface:{settings.huggingface_model or 'mistralai/Mistral-7B-Instruct-v0.2'}"
                if _looks_like_failed_text_extraction(raw_text):
                    warnings.append(
                        "Text extraction looked unreliable (multi-column/scanned). Results may improve with OCR or a text-based PDF/DOCX upload."
                    )
            else:
                if hf_err:
                    warnings.append(f"Hugging Face parse failed: {hf_err}")

        if parsed_json is None:
            warnings.append("LLM parsing unavailable; using heuristic parser.")
            parsed_json = _heuristic_parse(raw_text) if raw_text else _empty_resume_json()
        else:
            if parse_used:
                warnings.append(f"Parser used: {parse_used}")

        normalized = _normalize_resume_json(parsed_json)

        effectively_empty = _is_effectively_empty_resume_json(normalized)
        if effectively_empty:
            warnings.append(
                "Parsed resume JSON is effectively empty (no profile/sections). Treating parse as failed so the app can retry once OCR/LLM is available."
            )

            # If we already have a previous non-empty parsedJson, keep it so the UI
            # doesn't suddenly go blank due to a transient LLM quota/OCR failure.
            try:
                if isinstance(existing_parsed_json, dict):
                    existing_normalized = _normalize_resume_json(existing_parsed_json)
                    if not _is_effectively_empty_resume_json(existing_normalized):
                        normalized = existing_normalized
                        effectively_empty = False
                        warnings.append(
                            "Preserved previous parsedJson because the latest parse attempt produced empty output."
                        )
            except Exception:
                pass

        if any("heuristic parser" in w.lower() for w in warnings):
            # Heuristic parsing is best-effort; still useful for autofill.
            confidence = 0.35
        else:
            confidence = 0.8

        await resumes.update_one(
            query,
            {
                "$set": {
                    "rawText": raw_text,
                    "parsedJson": normalized,
                    "parseWarnings": warnings,
                    "parseConfidence": confidence,
                    "parseStatus": "failed" if effectively_empty else "done",
                }
            },
        )

        return {
            "ok": True,
            "resumeId": str(resume.get("_id")),
            "parseStatus": "failed" if effectively_empty else "done",
            "parseWarnings": warnings,
            "parseConfidence": confidence,
        }
    except HTTPException:
        await resumes.update_one(query, {"$set": {"parseStatus": "failed"}})
        raise
    except Exception as exc:
        await resumes.update_one(query, {"$set": {"parseStatus": "failed"}})
        raise HTTPException(status_code=500, detail=f"Parse failed: {exc}")


@router.post("/resume/list")
async def list_resumes(
    payload: Dict[str, Any] = Depends(require_scope("parse")),
):
    """List all resumes for the authenticated user."""
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    user_oid = _to_object_id(user_id)
    query = {"userId": user_oid} if user_oid else {"userId": user_id}

    resumes = resumes_collection()
    cursor = resumes.find(query).sort("createdAt", -1)
    items = []
    
    async for doc in cursor:
        items.append({
            "id": str(doc.get("_id")),
            "originalName": doc.get("originalName", ""),
            "mimeType": doc.get("mimeType", ""),
            "createdAt": doc.get("createdAt", "").isoformat() if hasattr(doc.get("createdAt"), "isoformat") else str(doc.get("createdAt")),
            "parseStatus": doc.get("parseStatus", "pending"),
            "parseConfidence": doc.get("parseConfidence", 0),
        })

    return {
        "ok": True,
        "resumes": items,
        "count": len(items),
    }


@router.post("/resume/get")
async def get_resume(
    payload: Dict[str, Any] = Depends(require_scope("parse")),
    body: ParseRequest | None = None,
):
    """Get a single resume with full details."""
    if body is None:
        raise HTTPException(status_code=400, detail="Missing body")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")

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

    return {
        "ok": True,
        "resume": {
            "id": str(resume.get("_id")),
            "originalName": resume.get("originalName", ""),
            "mimeType": resume.get("mimeType", ""),
            "size": resume.get("size", 0),
            "createdAt": resume.get("createdAt", "").isoformat() if hasattr(resume.get("createdAt"), "isoformat") else str(resume.get("createdAt")),
            "parseStatus": resume.get("parseStatus", "pending"),
            "parseConfidence": resume.get("parseConfidence", 0),
            "rawText": resume.get("rawText", ""),
            "parsedJson": resume.get("parsedJson") or {},
            "parseWarnings": resume.get("parseWarnings", []),
            "secureUrl": resume.get("secureUrl", ""),
            "activeTemplateId": resume.get("activeTemplateId", "ats_classic"),
        },
    }


class DeleteRequest(BaseModel):
    resumeId: str


@router.post("/resume/delete")
async def delete_resume(
    payload: Dict[str, Any] = Depends(require_scope("parse")),
    body: DeleteRequest | None = None,
):
    """Delete a resume."""
    if body is None:
        raise HTTPException(status_code=400, detail="Missing body")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")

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

    # Delete from database
    result = await resumes.delete_one(query)
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=500, detail="Failed to delete resume")

    # TODO: Delete from Cloudinary if needed
    # public_id = resume.get("publicId")
    # if public_id:
    #     cloudinary.uploader.destroy(public_id, resource_type="raw")

    return {
        "ok": True,
        "message": "Resume deleted successfully",
        "resumeId": str(resume.get("_id")),
    }
