from __future__ import annotations

from typing import Any, Dict, List

from pydantic import BaseModel, Field


class ResumeLink(BaseModel):
    label: str = Field(default="", max_length=40)
    url: str = Field(default="")


class ResumeContact(BaseModel):
    fullName: str = Field(default="", max_length=80)
    headline: str = Field(default="", max_length=120)
    email: str = Field(default="", max_length=120)
    phone: str = Field(default="", max_length=40)
    location: str = Field(default="", max_length=120)
    links: List[ResumeLink] = Field(default_factory=list)


class ResumeSkillsGroup(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    items: List[str] = Field(default_factory=list)


class ResumeSkills(BaseModel):
    groups: List[ResumeSkillsGroup] = Field(default_factory=list)


class ResumeExperience(BaseModel):
    company: str = Field(min_length=1, max_length=120)
    title: str = Field(min_length=1, max_length=120)
    location: str = Field(default="", max_length=120)
    startDate: str = Field(default="", max_length=40)
    endDate: str = Field(default="", max_length=40)
    isCurrent: bool = Field(default=False)
    bullets: List[str] = Field(default_factory=list)


class ResumeProject(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    link: str = Field(default="")
    tech: List[str] = Field(default_factory=list)
    bullets: List[str] = Field(default_factory=list)


class ResumeEducation(BaseModel):
    school: str = Field(min_length=1, max_length=140)
    degree: str = Field(default="", max_length=140)
    field: str = Field(default="", max_length=140)
    startDate: str = Field(default="", max_length=40)
    endDate: str = Field(default="", max_length=40)
    grade: str = Field(default="", max_length=40)


class ResumeCertification(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    issuer: str = Field(default="", max_length=120)
    date: str = Field(default="", max_length=40)


class TemplateResumeJson(BaseModel):
    """Canonical editable resume JSON for templates.

    The current frontend uses `profile` as the contact section.
    This schema includes `contact` as a compatibility alias, but keeps `profile`
    so existing documents/UI remain valid.
    """

    profile: ResumeContact

    # Optional alias for the same data. If present, it should match `profile`.
    contact: ResumeContact | None = None

    summary: str = Field(default="", max_length=1200)
    experience: List[ResumeExperience] = Field(default_factory=list)
    education: List[ResumeEducation] = Field(default_factory=list)
    skills: ResumeSkills = Field(default_factory=ResumeSkills)
    projects: List[ResumeProject] = Field(default_factory=list)
    certifications: List[ResumeCertification] = Field(default_factory=list)

    @classmethod
    def json_schema(cls) -> Dict[str, Any]:
        """Return JSON Schema for the template resume model (Pydantic v1/v2)."""

        # Pydantic v2
        if hasattr(cls, "model_json_schema"):
            return cls.model_json_schema()  # type: ignore[attr-defined]

        # Pydantic v1 fallback
        return cls.schema()  # type: ignore[no-any-return]
