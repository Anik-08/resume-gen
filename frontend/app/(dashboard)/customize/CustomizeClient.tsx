"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ResumeData, SectionType, StyleConfig } from "./types";
import CustomizeLayout from "./components/CustomizeLayout";
import SidebarLeft from "./components/SidebarLeft";
import InteractivePreview from "./components/InteractivePreview";
import EditSectionModal from "./components/modals/EditSectionModal";
import TailorModal from "./components/modals/TailorModal";
import { HiOutlineDownload, HiOutlinePrinter, HiOutlineMail } from "react-icons/hi";
import { TEMPLATES } from "./components/templates";

const initialResumeData: ResumeData = {
  profile: {
    name: "Anik Chakraborty",
    title: "Full Stack Engineer",
    email: "anik@example.com",
    phone: "+91 98765 43210",
    location: "Bengaluru, Karnataka",
    linkedin: "linkedin.com/in/anik",
    github: "github.com/anik",
    summary:
      "Results-driven full-stack engineer with 2+ years building scalable web applications. Experienced in React, Next.js, FastAPI, and cloud-native architectures. Passionate about AI-powered products and developer tooling.",
  },
  experience: [
    {
      role: "Software Engineering Intern",
      company: "TechCorp India",
      location: "Bengaluru",
      start: "Jan 2025",
      end: "Present",
      bullets: [
        "Built a real-time dashboard reducing report generation time by 40% using React and WebSockets",
        "Designed and deployed 12 REST APIs with FastAPI, serving 10,000+ daily requests",
        "Optimised MongoDB queries cutting average response time from 800ms to 120ms",
      ],
    },
    {
      role: "Freelance Developer",
      company: "Self-Employed",
      location: "Remote",
      start: "Jun 2024",
      end: "Dec 2024",
      bullets: [
        "Delivered 5 full-stack web applications for SMB clients using Next.js and PostgreSQL",
        "Integrated Stripe payment gateway processing ₹50L+ in transactions",
      ],
    },
  ],
  education: [
    {
      degree: "B.Tech in Computer Science",
      institution: "PES University",
      location: "Bengaluru",
      start: "2022",
      end: "2026",
      gpa: "8.7 / 10",
      highlights: ["Probabilistic ML", "Digital Image Processing", "Cloud Computing"],
    },
  ],
  skills: {
    Languages: ["Python", "TypeScript", "JavaScript", "SQL", "Rust"],
    Frameworks: ["React", "Next.js", "FastAPI", "Node.js", "Tailwind CSS"],
    Databases: ["MongoDB", "PostgreSQL", "Redis"],
    Tools: ["Docker", "Git", "AWS", "Vercel", "Figma"],
  },
  projects: [
    {
      name: "Craftura",
      tech: "Next.js · FastAPI · MongoDB · Groq AI",
      githubUrl: "github.com/anik/craftura",
      liveUrl: "https://craftura.com",
      bullets: [
        "AI-powered resume assistant with ATS scoring, template engine, and job-tailoring",
        "Built NLP pipeline to extract structured data from PDF/DOCX resumes",
      ],
    },
    {
      name: "Clypr",
      tech: "Rust · FastAPI · PostgreSQL · Cloudflare R2",
      githubUrl: "github.com/anik/clypr",
      liveUrl: "",
      bullets: [
        "Block-level version control system for media files with NLE plugin architecture",
        "Designed CLI, API reference, and full system architecture from scratch",
      ],
    },
  ],
  certifications: [
    { name: "AWS Certified Cloud Practitioner", issuer: "AWS", date: "2024", link: "" },
    { name: "Professional ML Engineer", issuer: "Google", date: "2025", link: "" },
  ],
};

const emptyResumeData: ResumeData = {
  profile: {
    name: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    summary: "",
  },
  experience: [],
  education: [],
  skills: {},
  projects: [],
  certifications: [],
};

void initialResumeData;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

const isKnownDemoResumeJson = (raw: unknown): boolean => {
  let source: unknown = raw;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return false;
    }
  }
  if (!isRecord(source)) return false;
  const profile = isRecord(source.profile) ? source.profile : {};
  const fullName = String(profile.fullName || profile.name || "").trim();
  const email = String(profile.email || "").trim().toLowerCase();
  const links = Array.isArray(profile.links) ? profile.links : [];
  const hasJohnDoeLinkedIn = links.some((l) => {
    if (typeof l === "string") return l.toLowerCase().includes("linkedin.com/in/johndoe");
    if (isRecord(l)) return String(l.url || "").toLowerCase().includes("linkedin.com/in/johndoe");
    return false;
  });

  return (
    fullName.toLowerCase() === "john doe" ||
    email === "john.doe@example.com" ||
    hasJohnDoeLinkedIn
  );
};

const mapParsedJsonToResumeData = (raw: unknown, fallback: ResumeData): ResumeData => {
  let source: unknown = raw;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return fallback;
    }
  }

  if (!source || typeof source !== "object") return fallback;
  const parsed = source as Record<string, unknown>;
  const profile = isRecord(parsed.profile) ? parsed.profile : {};

  const rawLinks = Array.isArray(profile.links) ? profile.links : [];
  const linkUrls = rawLinks
    .map((l: unknown) => {
      if (typeof l === "string") return l;
      if (isRecord(l)) return String(l.url || "").trim();
      return "";
    })
    .filter(Boolean);

  const linkedinUrl = linkUrls.find((u) => u.toLowerCase().includes("linkedin"));
  const githubUrl = linkUrls.find((u) => u.toLowerCase().includes("github"));

  const mappedProfile = {
    name: String(profile.fullName || profile.name || fallback.profile.name || "").trim(),
    title: String(profile.headline || profile.title || fallback.profile.title || "").trim(),
    email: String(profile.email || fallback.profile.email || "").trim(),
    phone: String(profile.phone || fallback.profile.phone || "").trim(),
    location: String(profile.location || fallback.profile.location || "").trim(),
    linkedin: String(profile.linkedin || linkedinUrl || fallback.profile.linkedin || "").trim(),
    github: String(profile.github || githubUrl || fallback.profile.github || "").trim(),
    summary: String(parsed.summary || profile.summary || fallback.profile.summary || "").trim(),
  };

  const mapBullets = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
    if (typeof v === "string") return v.split(/\n+/g).map((s) => s.trim()).filter(Boolean);
    return [];
  };

  const getString = (obj: Record<string, unknown>, ...keys: string[]): string => {
    for (const k of keys) {
      const v = obj[k];
      if (typeof v === "string") return v;
    }
    return "";
  };

  const experience = Array.isArray(parsed.experience)
    ? parsed.experience
      .map((e: unknown) => {
        if (!isRecord(e)) return null;
        const role = getString(e, "role", "title", "position").trim();
        const company = getString(e, "company", "employer").trim();
        const location = getString(e, "location").trim();
        const start = getString(e, "start", "startDate", "from").trim();
        const endRaw = getString(e, "end", "endDate", "to").trim();
        const isCurrent = Boolean(e.isCurrent) || /present/i.test(endRaw);
        const end = endRaw || (isCurrent ? "Present" : "");
        const bullets = mapBullets(e.bullets ?? e.highlights ?? e.description ?? e.responsibilities);
        if (!role && !company && bullets.length === 0) return null;
        return { role, company, location, start, end, bullets };
      })
      .filter((x): x is { role: string; company: string; location: string; start: string; end: string; bullets: string[] } => x !== null)
    : fallback.experience;

  const education = Array.isArray(parsed.education)
    ? parsed.education
      .map((ed: unknown) => {
        if (!isRecord(ed)) return null;
        const institution = getString(ed, "institution", "school", "university").trim();
        const degree = getString(ed, "degree").trim();
        const field = getString(ed, "field", "major", "specialization").trim();
        const location = getString(ed, "location").trim();
        const start = getString(ed, "start", "startDate").trim();
        const end = getString(ed, "end", "endDate").trim();
        const gpa = getString(ed, "gpa", "grade").trim();
        const highlights = mapBullets(ed.highlights ?? ed.coursework);

        const degreeLine = [degree, field].filter(Boolean).join(", ");
        if (!institution && !degreeLine) return null;

        return {
          institution,
          degree: degreeLine,
          location,
          start,
          end,
          gpa,
          highlights,
        };
      })
      .filter((x): x is { institution: string; degree: string; location: string; start: string; end: string; gpa: string; highlights: string[] } => x !== null)
    : fallback.education;

  const skillsVal = parsed.skills;
  let skills: Record<string, string[]> = fallback.skills;
  if (skillsVal && typeof skillsVal === "object" && !Array.isArray(skillsVal)) {
    const groups = isRecord(skillsVal) ? (skillsVal as Record<string, unknown>).groups : undefined;
    if (Array.isArray(groups)) {
      const grouped = groups.reduce<Record<string, string[]>>((acc, group) => {
        if (!isRecord(group)) return acc;
        const name = String(group.name || "").trim() || "Skills";
        const items = Array.isArray(group.items) ? group.items.map((i) => String(i).trim()).filter(Boolean) : [];
        if (items.length) acc[name] = items;
        return acc;
      }, {});
      if (Object.keys(grouped).length) skills = grouped;
    } else {
      const recordLike = Object.entries(skillsVal as Record<string, unknown>).reduce<Record<string, string[]>>(
        (acc, [k, v]) => {
          if (!k) return acc;
          if (!Array.isArray(v)) return acc;
          const items = v.map((x) => String(x).trim()).filter(Boolean);
          if (items.length) acc[String(k)] = items;
          return acc;
        },
        {}
      );
      if (Object.keys(recordLike).length) skills = recordLike;
    }
  } else if (Array.isArray(skillsVal)) {
    const items = skillsVal.map((x) => String(x).trim()).filter(Boolean);
    if (items.length) skills = { Skills: items };
  }

  const projects = Array.isArray(parsed.projects)
    ? parsed.projects
      .map((p: unknown) => {
        if (!isRecord(p)) return null;
        const name = String(p.name || "").trim();
        const link = String(p.link || p.githubUrl || p.liveUrl || "").trim();

        const techString = (() => {
          const t = p.tech;
          if (typeof t === "string") return t.trim();
          if (Array.isArray(t)) return t.map((x) => String(x).trim()).filter(Boolean).join(" · ");
          return "";
        })();

        const githubUrl = link.toLowerCase().includes("github.com") ? link : String(p.githubUrl || "").trim();
        const liveUrl = !githubUrl ? link : String(p.liveUrl || "").trim();
        const bullets = mapBullets(p.bullets ?? p.highlights ?? p.description);

        if (!name) return null;
        return { name, tech: techString, githubUrl, liveUrl, bullets };
      })
      .filter((x): x is { name: string; tech: string; githubUrl: string; liveUrl: string; bullets: string[] } => x !== null)
    : fallback.projects;

  const certifications = Array.isArray(parsed.certifications)
    ? parsed.certifications
      .map((c: unknown) => {
        if (!c) return null;
        if (typeof c === "string") {
          const s = c.trim();
          if (!s) return null;
          return { name: s, issuer: "", date: "", link: "" };
        }
        if (!isRecord(c)) return null;
        const name = String(c.name || "").trim();
        if (!name) return null;
        return {
          name,
          issuer: String(c.issuer || "").trim(),
          date: String(c.date || "").trim(),
          link: String(c.link || "").trim(),
        };
      })
      .filter((x): x is { name: string; issuer: string; date: string; link: string } => x !== null)
    : fallback.certifications;

  return {
    profile: mappedProfile,
    experience: experience.length ? experience : fallback.experience,
    education: education.length ? education : fallback.education,
    skills: Object.keys(skills).length ? skills : fallback.skills,
    projects: projects.length ? projects : fallback.projects,
    certifications: certifications.length ? certifications : fallback.certifications,
  };
};

const hasMeaningfulResumeData = (d: ResumeData): boolean => {
  const p = d.profile;
  const hasProfile = Boolean(
    String(p.name || "").trim() ||
    String(p.email || "").trim() ||
    String(p.phone || "").trim() ||
    String(p.linkedin || "").trim() ||
    String(p.github || "").trim()
  );

  const hasSummary = Boolean(String(p.summary || "").trim());
  const hasSkills = Object.values(d.skills || {}).some((items) => Array.isArray(items) && items.length > 0);
  const hasExperience = Array.isArray(d.experience) && d.experience.length > 0;
  const hasEducation = Array.isArray(d.education) && d.education.length > 0;
  const hasProjects = Array.isArray(d.projects) && d.projects.length > 0;
  const hasCerts = Array.isArray(d.certifications) && d.certifications.length > 0;

  return hasProfile || hasSummary || hasSkills || hasExperience || hasEducation || hasProjects || hasCerts;
};

const normalizeKey = (v: string): string => String(v || "").trim().toLowerCase();

const uniqueStrings = (items: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const value = String(raw || "").trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
};

const mergeSkills = (
  base: Record<string, string[]>,
  incoming: Record<string, string[]>
): Record<string, string[]> => {
  const result: Record<string, string[]> = { ...base };

  for (const [group, items] of Object.entries(incoming || {})) {
    const groupName = String(group || "").trim();
    if (!groupName || !Array.isArray(items) || items.length === 0) continue;

    const existingGroup = Object.keys(result).find(
      (k) => normalizeKey(k) === normalizeKey(groupName)
    );
    const targetGroup = existingGroup || groupName;
    const merged = uniqueStrings([...(result[targetGroup] || []), ...items]);
    if (merged.length) result[targetGroup] = merged;
  }

  return result;
};

const applySelectiveTailor = (base: ResumeData, incoming: ResumeData): ResumeData => {
  const next: ResumeData = {
    ...base,
    profile: { ...base.profile },
    experience: base.experience.map((e) => ({ ...e, bullets: [...(e.bullets || [])] })),
    education: base.education.map((e) => ({ ...e, highlights: [...(e.highlights || [])] })),
    skills: { ...base.skills },
    projects: base.projects.map((p) => ({ ...p, bullets: [...(p.bullets || [])] })),
    certifications: base.certifications.map((c) => ({ ...c })),
  };

  // Keep contact and base structure stable; only apply targeted wording improvements.
  const incomingSummary = String(incoming.profile.summary || "").trim();
  if (incomingSummary.length >= 30) {
    next.profile.summary = incomingSummary;
  }

  const incomingTitle = String(incoming.profile.title || "").trim();
  if (incomingTitle && incomingTitle.length >= 3) {
    next.profile.title = incomingTitle;
  }

  next.skills = mergeSkills(next.skills, incoming.skills || {});

  const expIndexByKey = new Map<string, number>();
  next.experience.forEach((e, idx) => {
    expIndexByKey.set(`${normalizeKey(e.role)}|${normalizeKey(e.company)}`, idx);
  });

  for (const exp of incoming.experience || []) {
    const key = `${normalizeKey(exp.role)}|${normalizeKey(exp.company)}`;
    const idx = expIndexByKey.get(key);
    if (idx === undefined) continue;
    const incomingBullets = uniqueStrings(exp.bullets || []);
    if (incomingBullets.length) {
      next.experience[idx] = {
        ...next.experience[idx],
        bullets: incomingBullets,
      };
    }
  }

  const projIndexByName = new Map<string, number>();
  next.projects.forEach((p, idx) => {
    projIndexByName.set(normalizeKey(p.name), idx);
  });

  for (const proj of incoming.projects || []) {
    const idx = projIndexByName.get(normalizeKey(proj.name));
    if (idx === undefined) continue;

    const incomingBullets = uniqueStrings(proj.bullets || []);
    const incomingTech = String(proj.tech || "").trim();

    next.projects[idx] = {
      ...next.projects[idx],
      tech: incomingTech || next.projects[idx].tech,
      bullets: incomingBullets.length ? incomingBullets : next.projects[idx].bullets,
    };
  }

  return next;
};

const mapResumeDataToTemplateResumeJson = (d: ResumeData) => {
  const links: Array<{ label: string; url: string }> = [];
  if (String(d.profile.linkedin || "").trim()) links.push({ label: "LinkedIn", url: String(d.profile.linkedin).trim() });
  if (String(d.profile.github || "").trim()) links.push({ label: "GitHub", url: String(d.profile.github).trim() });

  const skillsGroups = Object.entries(d.skills || {})
    .map(([name, items]) => ({
      name: String(name || "").trim(),
      items: Array.isArray(items) ? items.map((x) => String(x).trim()).filter(Boolean) : [],
    }))
    .filter((g) => g.name && g.items.length);

  const experience = (d.experience || [])
    .map((e) => {
      const company = String(e.company || "").trim();
      const title = String(e.role || "").trim();
      const location = String(e.location || "").trim();
      const startDate = String(e.start || "").trim();
      const endDate = String(e.end || "").trim();
      const isCurrent = /present/i.test(endDate) || (!endDate && Boolean(startDate));
      const bullets = Array.isArray(e.bullets) ? e.bullets.map((b) => String(b).trim()).filter(Boolean) : [];
      if (!company || !title) return null;
      return { company, title, location, startDate, endDate: isCurrent ? "" : endDate, isCurrent, bullets };
    })
    .filter(Boolean);

  const projects = (d.projects || [])
    .map((p) => {
      const name = String(p.name || "").trim();
      if (!name) return null;
      const link = String(p.githubUrl || p.liveUrl || "").trim();
      const tech = String(p.tech || "")
        .split(/\s*[·|,]\s*/g)
        .map((t) => t.trim())
        .filter(Boolean);
      const bullets = Array.isArray(p.bullets) ? p.bullets.map((b) => String(b).trim()).filter(Boolean) : [];
      return { name, link, tech, bullets };
    })
    .filter(Boolean);

  const education = (d.education || [])
    .map((e) => {
      const school = String(e.institution || "").trim();
      if (!school) return null;
      const degree = String(e.degree || "").trim();
      const startDate = String(e.start || "").trim();
      const endDate = String(e.end || "").trim();
      const grade = String(e.gpa || "").trim();
      return { school, degree, field: "", startDate, endDate, grade };
    })
    .filter(Boolean);

  const certifications = (d.certifications || [])
    .map((c) => {
      const name = String(c.name || "").trim();
      if (!name) return null;
      return { name, issuer: String(c.issuer || "").trim(), date: String(c.date || "").trim() };
    })
    .filter(Boolean);

  return {
    profile: {
      fullName: String(d.profile.name || "").trim(),
      headline: String(d.profile.title || "").trim(),
      email: String(d.profile.email || "").trim(),
      phone: String(d.profile.phone || "").trim(),
      location: String(d.profile.location || "").trim(),
      links,
    },
    summary: String(d.profile.summary || "").trim(),
    skills: { groups: skillsGroups },
    experience,
    projects,
    education,
    certifications,
    achievements: [],
  };
};

export default function CustomizeClient() {
  const searchParams = useSearchParams();
  const resumeId = searchParams?.get("id");

  const [data, setData] = useState<ResumeData>(emptyResumeData);
  // Track original parsed data for ATS comparison
  const [originalData, setOriginalData] = useState<ResumeData | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<number>(1);
  const [styleConfig, setStyleConfig] = useState<StyleConfig>({
    primaryColor: "#111111",
    fontFamily: "Inter, sans-serif",
    spacing: "normal",
    typography: {
      nameSize: 32,
      headingSize: 18.5,
      subHeadingSize: 15,
      bodySize: 13,
    },
  });
  const [editModal, setEditModal] = useState<{
    isOpen: boolean;
    section: SectionType | null;
    itemIndex?: number;
  }>({
    isOpen: false,
    section: null,
  });

  const [isTailorModalOpen, setIsTailorModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // Dual ATS scores
  const [atsScore, setAtsScore] = useState<number | null>(null);         // edited/live
  const [originalAtsScore, setOriginalAtsScore] = useState<number | null>(null); // original
  const mounted = useRef(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const atsDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize Data — always prefer parsedJson; only use demo as last resort
  useEffect(() => {
    if (!resumeId) return;
    fetch(`/api/resume/get?resumeId=${resumeId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.resume) {
          // Map parsedJson (the AI-extracted original) as the primary source
          const fromParsed = mapParsedJsonToResumeData(d.resume.parsedJson, emptyResumeData);
          // Ignore demo/placeholder template docs so they don't mask parsed sections.
          const templateIsDemo = Boolean(d.resume.templateIsDemo) || isKnownDemoResumeJson(d.resume.templateResumeJson);
          const templateSource = templateIsDemo ? null : d.resume.templateResumeJson;
          // Map templateResumeJson on top if it has been edited and contains real data
          const fromTemplate = templateSource
            ? mapParsedJsonToResumeData(templateSource, fromParsed)
            : fromParsed;

          // Use template data if it is meaningful; otherwise fall back to parsedJson;
          // only use demo data if neither has real content
          const resolved = hasMeaningfulResumeData(fromTemplate)
            ? fromTemplate
            : hasMeaningfulResumeData(fromParsed)
              ? fromParsed
              : emptyResumeData;

          setData(resolved);

          // Always keep a copy of the original for comparison
          const origResolved = hasMeaningfulResumeData(fromParsed) ? fromParsed : resolved;
          setOriginalData(origResolved);

          if (d.resume.activeTemplateId) {
            const tId = parseInt(d.resume.activeTemplateId, 10);
            const allowed = new Set(TEMPLATES.map((t) => t.id));
            if (!isNaN(tId) && allowed.has(tId)) {
              setSelectedTemplate(tId);
            } else {
              setSelectedTemplate(TEMPLATES[0]?.id ?? 1);
            }
          }
        }
      })
      .catch(console.error);
  }, [resumeId]);

  // Auto-Save
  const triggerAutoSave = useCallback((newData: ResumeData, newTemplateId: number) => {
    if (!resumeId) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      setSaving(true);
      fetch("/api/resume/update-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeId,
          templateResumeJson: mapResumeDataToTemplateResumeJson(newData),
          activeTemplateId: String(newTemplateId)
        }),
      })
        .then()
        .catch(console.error)
        .finally(() => setSaving(false));
    }, 1000);
  }, [resumeId]);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    triggerAutoSave(data, selectedTemplate);
  }, [data, selectedTemplate, triggerAutoSave]);

  // Live ATS Scoring — score both the edited resume and the original
  useEffect(() => {
    if (!resumeId) return;
    if (!mounted.current) return;

    if (atsDebounceRef.current) clearTimeout(atsDebounceRef.current);
    atsDebounceRef.current = setTimeout(() => {
      // Score the current edited/template version
      fetch("/api/resume/ats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, resumeData: data, scoreContext: "edited" }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.ok && typeof d.score === "number") setAtsScore(d.score);
        })
        .catch(console.error);

      // Score the original uploaded resume (only if different from current data)
      if (originalData) {
        fetch("/api/resume/ats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resumeId, scoreContext: "original" }),
        })
          .then((r) => r.json())
          .then((d) => {
            if (d.ok && typeof d.score === "number") setOriginalAtsScore(d.score);
          })
          .catch(console.error);
      }
    }, 2000);
  }, [data, originalData, resumeId]);

  const handleSectionClick = (section: SectionType, index?: number) => {
    const idx = typeof index === "number" && index >= 0 ? index : 0;

    if (section === "experience") {
      setData((prev) => {
        const existing = prev.experience ?? [];
        if (existing.length > idx) return prev;
        const next = { ...prev };
        const filled = [...existing];
        while (filled.length <= idx) {
          filled.push({ role: "", company: "", location: "", start: "", end: "", bullets: [] });
        }
        next.experience = filled;
        return next;
      });
      setEditModal({ isOpen: true, section, itemIndex: idx });
      return;
    }

    if (section === "education") {
      setData((prev) => {
        const existing = prev.education ?? [];
        if (existing.length > idx) return prev;
        const next = { ...prev };
        const filled = [...existing];
        while (filled.length <= idx) {
          filled.push({ degree: "", institution: "", location: "", start: "", end: "", gpa: "", highlights: [] });
        }
        next.education = filled;
        return next;
      });
      setEditModal({ isOpen: true, section, itemIndex: idx });
      return;
    }

    if (section === "projects") {
      setData((prev) => {
        const existing = prev.projects ?? [];
        if (existing.length > idx) return prev;
        const next = { ...prev };
        const filled = [...existing];
        while (filled.length <= idx) {
          filled.push({ name: "", tech: "", githubUrl: "", liveUrl: "", bullets: [] });
        }
        next.projects = filled;
        return next;
      });
      setEditModal({ isOpen: true, section, itemIndex: idx });
      return;
    }

    if (section === "certifications") {
      setData((prev) => {
        const existing = prev.certifications ?? [];
        if (existing.length > idx) return prev;
        const next = { ...prev };
        const filled = [...existing];
        while (filled.length <= idx) {
          filled.push({ name: "", issuer: "", date: "", link: "" });
        }
        next.certifications = filled;
        return next;
      });
      setEditModal({ isOpen: true, section, itemIndex: idx });
      return;
    }

    setEditModal({ isOpen: true, section, itemIndex: index });
  };

  const handleMoveItem = (section: string, index: number, direction: "up" | "down") => {
    setData((prev) => {
      const next = { ...prev };
      // @ts-expect-error - dynamic section key (handled at runtime)
      const array = [...next[section]];
      if (direction === "up" && index > 0) {
        const temp = array[index - 1];
        array[index - 1] = array[index];
        array[index] = temp;
      } else if (direction === "down" && index < array.length - 1) {
        const temp = array[index + 1];
        array[index + 1] = array[index];
        array[index] = temp;
      }
      // @ts-expect-error - dynamic section key (handled at runtime)
      next[section] = array;
      return next;
    });
  };

  const handleDeleteItem = (section: string, index: number) => {
    if (confirm("Are you sure you want to delete this item?")) {
      setData((prev) => {
        const next = { ...prev };
        // @ts-expect-error - dynamic section key (handled at runtime)
        const array = [...next[section]];
        array.splice(index, 1);
        // @ts-expect-error - dynamic section key (handled at runtime)
        next[section] = array;
        return next;
      });
    }
  };

  const handleSaveModal = (updatedData: ResumeData) => {
    setData(updatedData);
  };

  const handlePrintA4 = () => {
    const resumeEl = document.querySelector<HTMLElement>(".resume-print-area");
    if (!resumeEl) {
      window.print();
      return;
    }

    const w = window.open("", "_blank", "noopener,noreferrer,width=1024,height=768");
    if (!w) {
      window.print();
      return;
    }

    const headNodes = Array.from(
      document.querySelectorAll('style, link[rel="stylesheet"], link[rel="preconnect"], link[rel="dns-prefetch"]')
    ) as HTMLElement[];
    const headHtml = headNodes.map((n) => n.outerHTML).join("\n");

    // Force A4-only output and strip app chrome.
    const printCss = `
      @page { size: A4; margin: 0; }
      html, body { margin: 0; padding: 0; background: #fff; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .hide-on-print { display: none !important; }
      .resume-print-area { box-shadow: none !important; border: none !important; max-width: none !important; width: 210mm !important; overflow: visible !important; }
    `;

    w.document.open();
    w.document.write(`<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Resume</title>
          ${headHtml}
          <style>${printCss}</style>
        </head>
        <body>
          ${resumeEl.outerHTML}
        </body>
      </html>`);
    w.document.close();

    // Give fonts/styles a moment to apply before printing.
    w.focus();
    w.setTimeout(() => {
      try {
        w.print();
      } finally {
        w.close();
      }
    }, 350);
  };

  return (
    <CustomizeLayout>
      <div style={{ display: "flex", flex: 1 }}>
        <SidebarLeft
          selectedTemplate={selectedTemplate}
          onTemplateSelect={setSelectedTemplate}
          onSectionClick={handleSectionClick}
          styleConfig={styleConfig}
          onStyleChange={(updates) => setStyleConfig({ ...styleConfig, ...updates })}
          atsScore={atsScore}
          originalAtsScore={originalAtsScore}
          currentData={data}
          resumeId={resumeId}
        />

        {/* WORKSPACE AREA */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            position: "relative",
            marginLeft: 72,
          }}
        >

          {/* UNIFIED WORKSPACE HEADER */}
          <div
            className="hide-on-print"
            style={{
              height: 64,
              background: "#fff",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              padding: "0 24px",
              justifyContent: "space-between",
              zIndex: 10,
              position: "sticky",
              top: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ fontWeight: "800", fontSize: 16, color: "#0f172a" }}>Workspace</div>
              <div style={{ fontSize: 12, color: "#64748b", fontWeight: "600", display: "flex", alignItems: "center", paddingLeft: 16, borderLeft: "2px solid #f1f5f9" }}>
                {saving ? (
                  <span style={{ color: "#3b82f6" }}>🔄 Syncing...</span>
                ) : (
                  <span style={{ color: "#10b981" }}>✓ Automatically saved</span>
                )}
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button onClick={handlePrintA4} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", background: "#f8fafc", color: "#334155", border: "1px solid #e2e8f0", borderRadius: 8, cursor: "pointer", fontWeight: "600", fontSize: 12, transition: "all 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.background = "#f1f5f9"} onMouseLeave={(e) => e.currentTarget.style.background = "#f8fafc"}>
                <HiOutlineDownload size={16} /> Download
              </button>
              <button onClick={handlePrintA4} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", background: "#f8fafc", color: "#334155", border: "1px solid #e2e8f0", borderRadius: 8, cursor: "pointer", fontWeight: "600", fontSize: 12, transition: "all 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.background = "#f1f5f9"} onMouseLeave={(e) => e.currentTarget.style.background = "#f8fafc"}>
                <HiOutlinePrinter size={16} /> Print
              </button>
              <button onClick={() => alert("Email output coming soon")} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", background: "#f8fafc", color: "#334155", border: "1px solid #e2e8f0", borderRadius: 8, cursor: "pointer", fontWeight: "600", fontSize: 12, transition: "all 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.background = "#f1f5f9"} onMouseLeave={(e) => e.currentTarget.style.background = "#f8fafc"}>
                <HiOutlineMail size={16} /> Email
              </button>
              <button onClick={() => setIsTailorModalOpen(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", background: "linear-gradient(135deg, #3b82f6, #8b5cf6)", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: "700", fontSize: 12, boxShadow: "0 2px 8px rgba(59,130,246,0.3)" }}>
                ✨ AI Tailor
              </button>
              <button onClick={() => window.location.href = "/myresumes"} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 20px", background: "#0d9488", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: "700", fontSize: 12, boxShadow: "0 2px 8px rgba(13,148,136,0.3)" }}>
                Finish
              </button>
            </div>
          </div>

          <InteractivePreview
            data={data}
            selectedTemplate={selectedTemplate}
            styleConfig={styleConfig}
            onSectionClick={handleSectionClick}
            onMoveItem={handleMoveItem}
            onDeleteItem={handleDeleteItem}
          />

          {/* FLOATING DUAL ATS SCORE WIDGET */}
          <div className="hide-on-print" style={{ position: "absolute", bottom: 40, right: 40, padding: 18, background: "#fff", borderRadius: 16, boxShadow: "0 10px 40px rgba(0,0,0,0.08)", width: 168, display: "flex", flexDirection: "column", alignItems: "center", border: "1px solid #f1f5f9", zIndex: 50 }}>
            <div style={{ fontSize: 10, fontWeight: "800", color: "#475569", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.5px" }}>ATS Score</div>

            {/* Edited / current score */}
            <div style={{ width: "100%", marginBottom: 10 }}>
              <div style={{ fontSize: 9, fontWeight: "700", color: "#64748b", textAlign: "center", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.4px" }}>✏️ Edited</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 60, height: 60, borderRadius: "50%", border: `4px solid ${atsScore && atsScore >= 80 ? "#10b981" : atsScore && atsScore >= 60 ? "#f59e0b" : "#ef4444"}`, display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", boxShadow: "inset 0 2px 4px rgba(0,0,0,0.05)" }}>
                  <span style={{ fontSize: 20, fontWeight: "900", color: "#0f172a" }}>{atsScore ?? "--"}</span>
                </div>
              </div>
            </div>

            {/* Divider */}
            <div style={{ width: "100%", height: 1, background: "#f1f5f9", marginBottom: 10 }} />

            {/* Original score */}
            <div style={{ width: "100%" }}>
              <div style={{ fontSize: 9, fontWeight: "700", color: "#64748b", textAlign: "center", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.4px" }}>📄 Original</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 52, height: 52, borderRadius: "50%", border: `3px solid ${originalAtsScore && originalAtsScore >= 80 ? "#10b981" : originalAtsScore && originalAtsScore >= 60 ? "#f59e0b" : "#94a3b8"}`, display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc" }}>
                  <span style={{ fontSize: 16, fontWeight: "800", color: "#475569" }}>{originalAtsScore ?? "--"}</span>
                </div>
              </div>
            </div>

            {/* Delta label */}
            {atsScore !== null && originalAtsScore !== null && (
              <div style={{ marginTop: 10, fontSize: 10, fontWeight: "700", color: atsScore >= originalAtsScore ? "#10b981" : "#ef4444" }}>
                {atsScore >= originalAtsScore ? `▲ +${atsScore - originalAtsScore}` : `▼ ${atsScore - originalAtsScore}`} pts
              </div>
            )}
          </div>
        </div>
      </div>

      <EditSectionModal
        isOpen={editModal.isOpen}
        section={editModal.section}
        data={data}
        itemIndex={editModal.itemIndex}
        onClose={() => setEditModal({ isOpen: false, section: null })}
        onSave={handleSaveModal}
      />

      {resumeId && (
        <TailorModal
          isOpen={isTailorModalOpen}
          resumeId={resumeId}
          data={data}
          onClose={() => setIsTailorModalOpen(false)}
          onApply={(tailored) => {
            // tailored is in templateResumeJson format from the AI;
            // map it back to ResumeData before applying
            const mapped = mapParsedJsonToResumeData(tailored, data);
            const selective = applySelectiveTailor(data, mapped);
            setData(hasMeaningfulResumeData(selective) ? selective : data);
          }}
        />
      )}
    </CustomizeLayout>
  );
}
