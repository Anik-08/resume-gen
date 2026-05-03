import base64
import html
from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.auth import require_scope
from app.core.config import settings

router = APIRouter()


class RenderRequest(BaseModel):
    templateResumeJson: Dict[str, Any]
    activeTemplateId: str
    resumeId: str | None = None


def _err(*, error: str, code: str) -> Dict[str, str]:
    return {"error": error, "code": code}


def _line(parts: list[str]) -> str:
    parts = [p.strip() for p in parts if p and p.strip()]
    return " · ".join(parts)


def _render_html(*, doc: Dict[str, Any], template_id: str) -> str:
    profile = doc.get("profile") if isinstance(doc.get("profile"), dict) else {}
    # Back-compat if a caller uses "contact" instead of "profile".
    if not profile and isinstance(doc.get("contact"), dict):
        profile = doc.get("contact")

    full_name = html.escape(str(profile.get("fullName") or "").strip())
    headline = html.escape(str(profile.get("headline") or "").strip())
    email = html.escape(str(profile.get("email") or "").strip())
    phone = html.escape(str(profile.get("phone") or "").strip())
    location = html.escape(str(profile.get("location") or "").strip())

    links = profile.get("links") if isinstance(profile.get("links"), list) else []
    link_bits: list[str] = []
    for l in links:
        if not isinstance(l, dict):
            continue
        url = str(l.get("url") or "").strip()
        if not url:
            continue
        label = str(l.get("label") or "").strip() or url
        link_bits.append(f"<a href='{html.escape(url)}'>{html.escape(label)}</a>")

    summary = html.escape(str(doc.get("summary") or "").strip())

    skills_groups: list[dict[str, Any]] = []
    skills = doc.get("skills")
    if isinstance(skills, dict) and isinstance(skills.get("groups"), list):
        skills_groups = [g for g in skills.get("groups") if isinstance(g, dict)]
    elif isinstance(skills, list):
        items = [str(x).strip() for x in skills if str(x).strip()]
        if items:
            skills_groups = [{"name": "Skills", "items": items}]

    def section(title: str, inner: str) -> str:
        if not inner.strip():
            return ""
        return f"""
          <section class='section'>
            <h2 class='section-title'>{html.escape(title)}</h2>
            <div class='section-body'>{inner}</div>
          </section>
        """

    def bullets(items: list[str]) -> str:
        lis = "".join([f"<li>{html.escape(str(b))}</li>" for b in items if str(b).strip()])
        return f"<ul class='bullets'>{lis}</ul>" if lis else ""

    exp_html = ""
    for exp in doc.get("experience") or []:
        if not isinstance(exp, dict):
            continue
        company = html.escape(str(exp.get("company") or "").strip())
        title = html.escape(str(exp.get("title") or "").strip())
        exp_loc = html.escape(str(exp.get("location") or "").strip())
        start = html.escape(str(exp.get("startDate") or "").strip())
        end = html.escape(str(exp.get("endDate") or "").strip())
        is_current = bool(exp.get("isCurrent"))
        date_line = _line([start, ("Present" if is_current and not end else end)])
        header_left = _line([title, company])
        header_right = _line([date_line, exp_loc])
        b = exp.get("bullets") if isinstance(exp.get("bullets"), list) else []
        exp_html += (
            "<div class='item'>"
            f"<div class='item-head'><div class='item-left'>{header_left}</div><div class='item-right'>{header_right}</div></div>"
            f"{bullets([str(x) for x in b])}"
            "</div>"
        )

    proj_html = ""
    for p in doc.get("projects") or []:
        if not isinstance(p, dict):
            continue
        name = html.escape(str(p.get("name") or "").strip())
        link = str(p.get("link") or "").strip()
        tech = p.get("tech") if isinstance(p.get("tech"), list) else []
        tech_s = ", ".join([html.escape(str(t)) for t in tech if str(t).strip()])
        link_html = f"<a href='{html.escape(link)}'>{html.escape(link)}</a>" if link else ""
        b = p.get("bullets") if isinstance(p.get("bullets"), list) else []
        proj_html += (
            "<div class='item'>"
            f"<div class='item-head'><div class='item-left'>{name}</div><div class='item-right'>{link_html}</div></div>"
            + (f"<div class='muted'>{tech_s}</div>" if tech_s else "")
            + f"{bullets([str(x) for x in b])}"
            "</div>"
        )

    edu_html = ""
    for e in doc.get("education") or []:
        if not isinstance(e, dict):
            continue
        school = html.escape(str(e.get("school") or "").strip())
        degree = html.escape(str(e.get("degree") or "").strip())
        field = html.escape(str(e.get("field") or "").strip())
        start = html.escape(str(e.get("startDate") or "").strip())
        end = html.escape(str(e.get("endDate") or "").strip())
        date_line = _line([start, end])
        left = _line([school, _line([degree, field])])
        edu_html += (
            "<div class='item'>"
            f"<div class='item-head'><div class='item-left'>{left}</div><div class='item-right'>{date_line}</div></div>"
            "</div>"
        )

    cert_html = ""
    for c in doc.get("certifications") or []:
        if isinstance(c, str):
            cert_html += f"<div class='item'>{html.escape(c.strip())}</div>"
            continue
        if not isinstance(c, dict):
            continue
        name = html.escape(str(c.get("name") or "").strip())
        issuer = html.escape(str(c.get("issuer") or "").strip())
        date = html.escape(str(c.get("date") or "").strip())
        cert_html += (
            "<div class='item'>"
            f"<div class='item-head'><div class='item-left'>{_line([name, issuer])}</div><div class='item-right'>{date}</div></div>"
            "</div>"
        )

    skills_html = ""
    for g in skills_groups:
        name = html.escape(str(g.get("name") or "").strip())
        items = g.get("items") if isinstance(g.get("items"), list) else []
        items_s = ", ".join([html.escape(str(x)) for x in items if str(x).strip()])
        if name and items_s:
            skills_html += f"<div class='skill-row'><span class='skill-name'>{name}:</span> <span>{items_s}</span></div>"

    contact_line = _line([email, phone, location])
    if link_bits:
        contact_line = _line([contact_line, " ".join(link_bits)]) if contact_line else " ".join(link_bits)

    if template_id not in {"ats_classic", "ats_modern", "ats_compact"}:
        template_id = "ats_classic"

    # Template variants (simple but distinct)
    base_font = "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    if template_id == "ats_classic":
        accent = "#111"
        body_bg = "#fff"
        text = "#111"
        muted = "#555"
        maxw = "820px"
        # Slightly larger overall scale to better match common ATS resume sizing.
        font_size = "13.5px"
        title_size = "24px"
    elif template_id == "ats_modern":
        accent = "#0b57d0"
        body_bg = "#fff"
        text = "#111"
        muted = "#666"
        maxw = "820px"
        # Slightly larger overall scale to better match common ATS resume sizing.
        font_size = "13.5px"
        title_size = "24px"
    else:
        accent = "#111"
        body_bg = "#fff"
        text = "#111"
        muted = "#666"
        maxw = "760px"
        # Compact stays smaller, but still bump slightly for readability.
        font_size = "12.5px"
        title_size = "22px"

    return f"""<!doctype html>
<html>
  <head>
    <meta charset='utf-8' />
    <meta name='viewport' content='width=device-width, initial-scale=1' />
    <title>Resume</title>
    <style>
      @page {{ size: A4; margin: 0.6in; }}
      html, body {{ background: {body_bg}; color: {text}; font-family: {base_font}; font-size: {font_size}; }}
      a {{ color: {accent}; text-decoration: none; }}
      .page {{ max-width: {maxw}; margin: 0 auto; }}
      .header {{ margin-bottom: 14px; }}
      .name {{ font-size: {title_size}; font-weight: 700; letter-spacing: -0.2px; }}
      .headline {{ color: {muted}; margin-top: 2px; }}
            .contact {{ color: {muted}; margin-top: 6px; font-size: 12.5px; line-height: 1.4; }}
      .divider {{ height: 2px; background: {accent}; margin-top: 10px; opacity: 0.85; }}
      .section {{ margin-top: 14px; }}
            .section-title {{ font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 6px; color: {accent}; }}
      .item {{ margin-top: 8px; }}
      .item-head {{ display: flex; gap: 10px; justify-content: space-between; align-items: baseline; }}
      .item-left {{ font-weight: 600; }}
            .item-right {{ color: {muted}; font-size: 12px; white-space: nowrap; }}
      .muted {{ color: {muted}; margin-top: 2px; }}
      .bullets {{ margin: 6px 0 0 18px; padding: 0; }}
      .bullets li {{ margin: 2px 0; }}
      .skill-row {{ margin: 2px 0; }}
      .skill-name {{ font-weight: 600; color: {text}; }}
    </style>
  </head>
  <body>
    <div class='page'>
      <header class='header'>
        <div class='name'>{full_name}</div>
        {f"<div class='headline'>{headline}</div>" if headline else ""}
        {f"<div class='contact'>{contact_line}</div>" if contact_line else ""}
        <div class='divider'></div>
      </header>

      {section("Summary", f"<div>{summary}</div>" if summary else "")}
      {section("Skills", skills_html)}
      {section("Experience", exp_html)}
      {section("Projects", proj_html)}
      {section("Education", edu_html)}
      {section("Certifications", cert_html)}
    </div>
  </body>
</html>"""


async def _html_to_pdf_bytes(html_content: str) -> bytes:
    try:
        from playwright.async_api import async_playwright
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=_err(
                error="Playwright is not installed on the AI service. Install 'playwright' and Chromium dependencies.",
                code="RENDER_PLAYWRIGHT_MISSING",
            ),
        ) from exc

    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()
        await page.set_content(html_content, wait_until="networkidle")
        pdf = await page.pdf(
            format="A4",
            print_background=True,
            prefer_css_page_size=True,
            margin={"top": "0", "bottom": "0", "left": "0", "right": "0"},
        )
        await browser.close()
        return pdf


def _upload_pdf_to_cloudinary(*, pdf_bytes: bytes, resume_id: str | None) -> str:
    if not (settings.cloudinary_cloud_name and settings.cloudinary_api_key and settings.cloudinary_api_secret):
        raise HTTPException(
            status_code=500,
            detail=_err(error="Cloudinary credentials are not configured", code="CLOUDINARY_NOT_CONFIGURED"),
        )

    try:
        import cloudinary
        import cloudinary.uploader
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=_err(error="Cloudinary SDK not installed", code="CLOUDINARY_SDK_MISSING"),
        ) from exc

    cloudinary.config(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )

    folder = (settings.cloudinary_resume_folder or "craftura/resumes").rstrip("/")
    export_folder = f"{folder}/exports"
    public_id = f"{resume_id}_export" if resume_id else f"export_{int(datetime.now(tz=timezone.utc).timestamp())}"

    data_uri = "data:application/pdf;base64," + base64.b64encode(pdf_bytes).decode("utf-8")
    result = cloudinary.uploader.upload(
        data_uri,
        resource_type="raw",
        folder=export_folder,
        public_id=public_id,
        overwrite=True,
    )
    url = str(result.get("secure_url") or result.get("url") or "").strip()
    if not url:
        raise HTTPException(
            status_code=500,
            detail=_err(error="Cloudinary upload failed", code="CLOUDINARY_UPLOAD_FAILED"),
        )
    return url


@router.post("/render/pdf")
async def render_pdf(
    _: Dict[str, Any] = Depends(require_scope("render")),
    body: RenderRequest | None = None,
):
    if body is None:
        raise HTTPException(status_code=400, detail=_err(error="Missing body", code="RENDER_MISSING_BODY"))

    if not isinstance(body.templateResumeJson, dict):
        raise HTTPException(
            status_code=422,
            detail=_err(error="templateResumeJson must be an object", code="RENDER_INVALID_JSON"),
        )

    html_content = _render_html(doc=body.templateResumeJson, template_id=body.activeTemplateId)
    pdf_bytes = await _html_to_pdf_bytes(html_content)
    pdf_url = _upload_pdf_to_cloudinary(pdf_bytes=pdf_bytes, resume_id=body.resumeId)

    expires_at = (datetime.now(tz=timezone.utc) + timedelta(days=7)).isoformat().replace("+00:00", "Z")
    return {"pdfUrl": pdf_url, "expiresAt": expires_at}
