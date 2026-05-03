"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { suggestSkillGroupsFromJD } from "@/lib/resume/skillsDictionary";

type AtsV2 = {
  candidate_info: {
    name: string;
    email: string;
    location_match: boolean;
  };
  ats_score: number;
  scoring_breakdown: {
    keyword_match: number;
    experience_relevance: number;
    impact_metrics: number;
    formatting_penalty: number;
  };
  skill_gap_analysis: {
    missing_critical_skills: string[];
    present_skills: string[];
    soft_skills_found: string[];
  };
  formatting_red_flags: string[];
  improvement_suggestions: string[];
};

type AtsApiResponse = {
  ok?: boolean;
  score?: number;
  analysis_v2?: AtsV2;
};

type ResumeDoc = {
  parsedJson?: unknown;
  templateResumeJson?: unknown;
  [key: string]: unknown;
};

type SectionKey = "profile" | "summary" | "experience" | "projects" | "skills" | "education" | "global";

type Finding = {
  section: SectionKey;
  title: string;
  details: string;
  suggestion?: string;
};

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

function safeString(v: any) {
  return typeof v === "string" ? v : "";
}

function normalizeSkillGroups(skills: any): Array<{ title: string; items: string[] }> {
  if (!skills) return [];

  // New ResumeJson shape: { groups: [{ category, items: [] }] }
  if (Array.isArray(skills?.groups)) {
    return skills.groups
      .map((g: any) => {
        const title = safeString(g?.category || g?.title || "Skills").trim() || "Skills";
        const items = Array.isArray(g?.items)
          ? g.items.map((x: any) => safeString(x).trim()).filter(Boolean)
          : [];
        return { title, items };
      })
      .filter((g: any) => g.items?.length);
  }

  // Legacy customize shape: Record<string, string[]>
  if (skills && typeof skills === "object" && !Array.isArray(skills)) {
    const entries = Object.entries(skills);
    // Some payloads include metadata keys
    return entries
      .filter(([k]) => !k.startsWith("__"))
      .map(([k, v]) => {
        const title = safeString(k).trim() || "Skills";
        const items = Array.isArray(v)
          ? v.map((x: any) => safeString(x).trim()).filter(Boolean)
          : typeof v === "string"
            ? v.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        return { title, items };
      })
      .filter((g) => g.items.length);
  }

  // Fallback: array of strings
  if (Array.isArray(skills)) {
    const items = skills.map((x: any) => safeString(x).trim()).filter(Boolean);
    return items.length ? [{ title: "Skills", items }] : [];
  }

  return [];
}

function flattenSkillsForCompare(skills: any) {
  const groups = normalizeSkillGroups(skills);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const g of groups) {
    for (const it of g.items) {
      const key = String(it).trim().toLowerCase();
      if (!key) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(String(it).trim());
    }
  }
  return out;
}

function addSkillGroupsToResumeJson(templateResumeJson: any, groupsToAdd: Array<{ name: string; items: string[] }>) {
  const base = templateResumeJson && typeof templateResumeJson === "object" && !Array.isArray(templateResumeJson)
    ? templateResumeJson
    : {};

  const skills = base.skills && typeof base.skills === "object" && !Array.isArray(base.skills)
    ? base.skills
    : { groups: [] };
  const existingGroups: Array<{ name: string; items: string[] }> = Array.isArray((skills as any).groups)
    ? (skills as any).groups.map((g: any) => ({
        name: safeString(g?.name || g?.category || g?.title || "Skills").trim() || "Skills",
        items: Array.isArray(g?.items) ? g.items.map((x: any) => safeString(x).trim()).filter(Boolean) : [],
      }))
    : [];

  const existingSet = new Set(flattenSkillsForCompare({ groups: existingGroups }).map((s) => s.toLowerCase()));

  const nextGroups = [...existingGroups];
  const added: Array<{ group: string; items: string[] }> = [];

  for (const g of groupsToAdd) {
    const groupName = safeString(g.name).trim();
    if (!groupName) continue;
    const idx = nextGroups.findIndex((x) => x.name.toLowerCase() === groupName.toLowerCase());
    const missing = (g.items || [])
      .map((x) => safeString(x).trim())
      .filter(Boolean)
      .filter((x) => !existingSet.has(x.toLowerCase()));

    if (missing.length === 0) continue;
    // Hard cap to avoid runaway auto-inserts
    const toInsert = missing.slice(0, 12);
    for (const it of toInsert) existingSet.add(it.toLowerCase());

    if (idx === -1) {
      nextGroups.push({ name: groupName.slice(0, 40), items: toInsert.map((s) => s.slice(0, 40)) });
    } else {
      const merged = [...nextGroups[idx].items, ...toInsert].slice(0, 40);
      nextGroups[idx] = { ...nextGroups[idx], items: merged.map((s) => s.slice(0, 40)) };
    }

    added.push({ group: groupName, items: toInsert });
  }

  const next = {
    ...base,
    skills: {
      groups: nextGroups.map((g) => ({
        name: String(g.name || "Skills").slice(0, 40),
        items: Array.isArray(g.items) ? g.items.map((s) => String(s).slice(0, 40)) : [],
      })),
    },
  };

  return { next, added };
}

function getSectionSnapshot(resumeJson: any) {
  // Supports both ResumeJson (new) and ResumeData (legacy customize).
  const profile = resumeJson?.profile || {};
  const profileName = safeString(profile.fullName || profile.name);
  const profileEmail = safeString(profile.email);
  const profilePhone = safeString(profile.phone);
  const profileLocation = safeString(profile.location);
  const summary = safeString(resumeJson?.summary || profile.summary);

  const experience = Array.isArray(resumeJson?.experience) ? resumeJson.experience : [];
  const projects = Array.isArray(resumeJson?.projects) ? resumeJson.projects : [];
  const education = Array.isArray(resumeJson?.education) ? resumeJson.education : [];

  const skills = resumeJson?.skills;

  return {
    profile: {
      name: profileName,
      email: profileEmail,
      phone: profilePhone,
      location: profileLocation,
      headline: safeString(profile.headline || profile.title),
    },
    summary,
    experience,
    projects,
    education,
    skills,
  };
}

function buildFindings(analysis: AtsV2 | null): Finding[] {
  if (!analysis) return [];

  const flags = new Set(analysis.formatting_red_flags || []);
  const missingSkills = analysis.skill_gap_analysis?.missing_critical_skills || [];

  const findings: Finding[] = [];

  // Profile/contact
  if (flags.has("missing_name")) {
    findings.push({
      section: "profile",
      title: "Missing name",
      details: "ATS systems expect a clear candidate name at the top.",
      suggestion: "Add your full name in the header.",
    });
  }
  if (flags.has("invalid_email")) {
    findings.push({
      section: "profile",
      title: "Invalid email format",
      details: "Your email doesn’t match standard formats (name@domain.com).",
      suggestion: "Fix the email format (no spaces, include TLD).",
    });
  }
  if (flags.has("invalid_phone")) {
    findings.push({
      section: "profile",
      title: "Invalid phone format",
      details: "ATS systems prefer international format like +91XXXXXXXXXX.",
      suggestion: "Use international format (e.g., +91XXXXXXXXXX).",
    });
  }

  // Section missing
  for (const f of flags) {
    if (!f.startsWith("missing_section:")) continue;
    const sec = f.split(":")[1] || "";
    const mapped: Record<string, SectionKey> = {
      summary: "summary",
      experience: "experience",
      skills: "skills",
      projects: "projects",
      education: "education",
    };
    const section = mapped[sec] || "global";
    findings.push({
      section,
      title: `Missing section: ${sec}`,
      details: "Standard section headings improve ATS parsing and recruiter scanning.",
      suggestion: `Add a clear ${sec} section with a standard heading.`,
    });
  }

  // Formatting issues
  if (flags.has("tables_detected")) {
    findings.push({
      section: "global",
      title: "Tables detected",
      details: "Tables often break ATS parsing and cause missing data.",
      suggestion: "Replace tables with simple headings + bullet lists.",
    });
  }
  if (flags.has("multi_column_suspected")) {
    findings.push({
      section: "global",
      title: "Multi-column suspected",
      details: "Multi-column layouts can scramble text order in ATS.",
      suggestion: "Use a single-column ATS-friendly layout.",
    });
  }
  if (flags.has("heavy_icons_or_special_symbols")) {
    findings.push({
      section: "global",
      title: "Heavy icons/special symbols",
      details: "Decorative symbols can reduce parse quality.",
      suggestion: "Use plain text bullets and standard punctuation.",
    });
  }

  // Skill gaps
  if (missingSkills.length) {
    findings.push({
      section: "skills",
      title: "Missing critical skills",
      details: `Missing: ${missingSkills.slice(0, 12).join(", ")}${missingSkills.length > 12 ? "…" : ""}`,
      suggestion: "If you truly have these skills, add them in Skills and also show them in Experience bullets.",
    });
  }

  // Impact signal
  if ((analysis.scoring_breakdown?.impact_metrics ?? 0) < 45) {
    findings.push({
      section: "experience",
      title: "Low quantified impact",
      details: "Bullets with metrics (%, $, ₹, time saved, scale) score higher.",
      suggestion: "Rewrite 2–4 bullets using Verb + Task + Metric (XYZ format).",
    });
  }

  // Keyword match
  if ((analysis.scoring_breakdown?.keyword_match ?? 0) < 55) {
    findings.push({
      section: "summary",
      title: "Low keyword alignment",
      details: "Your resume wording doesn’t closely mirror the JD’s key terms.",
      suggestion: "Update summary + top experience bullets to include JD keywords (truthfully).",
    });
  }

  // Also attach global improvement suggestions
  for (const s of analysis.improvement_suggestions || []) {
    const lowered = String(s).toLowerCase();
    const section: SectionKey = lowered.includes("bullet")
      ? "experience"
      : lowered.includes("skills")
      ? "skills"
      : lowered.includes("projects")
      ? "projects"
      : lowered.includes("education")
      ? "education"
      : "global";

    findings.push({
      section,
      title: "Suggestion",
      details: String(s),
    });
  }

  return findings;
}

export default function AtsAuditClient({ resumeId }: { resumeId: string }) {
  const router = useRouter();
  const [resume, setResume] = useState<ResumeDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [jobDescription, setJobDescription] = useState("");
  const [atsLoading, setAtsLoading] = useState(false);
  // Separate analysis objects for original vs edited
  const [analysis, setAnalysis] = useState<AtsV2 | null>(null);
  const [originalAnalysis, setOriginalAnalysis] = useState<AtsV2 | null>(null);
  const [activeView, setActiveView] = useState<"edited" | "original">("edited");

  const [applyingSkills, setApplyingSkills] = useState(false);
  const [appliedSkillsMsg, setAppliedSkillsMsg] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  async function ensureTemplateInitialized() {
    if (!resumeId) return null;
    if (resume?.templateResumeJson) return resume.templateResumeJson;

    const res = await fetch("/api/resume/init-template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resumeId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as any)?.error || "Failed to initialize template");

    const templateResumeJson = (data as any)?.templateResumeJson;
    const activeTemplateId = (data as any)?.activeTemplateId;
    setResume((prev: ResumeDoc | null) =>
      prev
        ? {
            ...prev,
            templateResumeJson,
            ...(activeTemplateId ? { activeTemplateId } : null),
          }
        : prev
    );

    return templateResumeJson;
  }

  // snapshot uses the appropriate data based on activeView
  const snapshot = useMemo(() => {
    if (activeView === "original") {
      return getSectionSnapshot(resume?.parsedJson || {});
    }
    return getSectionSnapshot(resume?.templateResumeJson || resume?.parsedJson || {});
  }, [resume, activeView]);

  const displayedAnalysis = activeView === "original" ? originalAnalysis : analysis;
  const findings = useMemo(() => buildFindings(displayedAnalysis), [displayedAnalysis]);

  const bySection = useMemo(() => {
    const map: Record<SectionKey, Finding[]> = {
      profile: [],
      summary: [],
      experience: [],
      projects: [],
      skills: [],
      education: [],
      global: [],
    };
    for (const f of findings) map[f.section].push(f);
    return map;
  }, [findings]);

  async function load(): Promise<boolean> {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch(`/api/resume/get?resumeId=${encodeURIComponent(resumeId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to load resume");
      setResume(data.resume);
      return true;
    } catch (e: any) {
      setErr(e?.message || "Failed to load");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function runAudit() {
    setAtsLoading(true);
    setErr(null);
    setAppliedSkillsMsg(null);
    try {
      // Run audit on the edited/template version
      const editedRes = await fetch("/api/resume/ats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, jobDescription: jobDescription || undefined }),
      });
      const editedData = (await editedRes.json().catch(() => ({}))) as AtsApiResponse;
      if (!editedRes.ok) throw new Error((editedData as any)?.error || "ATS audit failed");
      setAnalysis(editedData.analysis_v2 || null);

      // Also run audit on the original parsedJson – pass it explicitly
      if (resume?.parsedJson) {
        const origRes = await fetch("/api/resume/ats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resumeId,
            jobDescription: jobDescription || undefined,
            resumeData: resume.parsedJson,
          }),
        });
        const origData = (await origRes.json().catch(() => ({}))) as AtsApiResponse;
        if (origRes.ok) setOriginalAnalysis(origData.analysis_v2 || null);
      }

      // Auto-add missing relevant skills based on JD (edited/template only)
      const jd = jobDescription.trim();
      const baseJson = jd ? await ensureTemplateInitialized() : null;
      if (jd && baseJson && !applyingSkills) {
        const suggested = suggestSkillGroupsFromJD(jd);
        if (suggested.length) {
          const { next, added } = addSkillGroupsToResumeJson(baseJson, suggested);
          const totalAdded = added.reduce((n, g) => n + g.items.length, 0);
          if (totalAdded > 0) {
            setApplyingSkills(true);
            const saveRes = await fetch("/api/resume/update-template", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ resumeId, templateResumeJson: next }),
            });
            const saveData = await saveRes.json().catch(() => ({}));
            if (!saveRes.ok) throw new Error((saveData as any)?.error || "Failed to apply skills");

            // Update local resume snapshot so UI reflects saved skills immediately.
            setResume((prev: ResumeDoc | null) => (prev ? { ...prev, templateResumeJson: next } : prev));
            setAppliedSkillsMsg(
              `Added ${totalAdded} skill${totalAdded === 1 ? "" : "s"} to your resume from the JD (e.g., ${added[0]?.items?.[0] || ""}).`
            );
          }
        }
      }
    } catch (e: any) {
      setErr(e?.message || "ATS audit failed");
    } finally {
      setAtsLoading(false);
      setApplyingSkills(false);
    }
  }

  async function exportPdf() {
    setExporting(true);
    setExportMsg(null);
    setErr(null);
    try {
      await ensureTemplateInitialized();
      const res = await fetch("/api/resume/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any)?.error || "Export failed");
      const url = (data as any)?.pdfUrl;
      if (typeof url === "string" && url) {
        window.open(url, "_blank", "noopener,noreferrer");
        setExportMsg("Export ready. Opened PDF in a new tab.");
      } else {
        setExportMsg("Export completed.");
      }
    } catch (e: any) {
      setErr(e?.message || "Export failed");
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    (async () => {
      const ok = await load();
      if (ok) await runAudit();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId]);

  if (loading) {
    return <div className="text-sm text-slate-600">Loading ATS audit…</div>;
  }

  if (err) {
    return <div className="text-sm text-red-600">{err}</div>;
  }

  const editedScore = analysis?.ats_score ?? null;
  const originalScore = originalAnalysis?.ats_score ?? null;
  const delta = editedScore !== null && originalScore !== null ? editedScore - originalScore : null;

  return (
    <div className="max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">ATS Audit</h1>
            <p className="mt-1 text-sm text-slate-600">
              Section-by-section findings with fixes you can apply.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              className={cn(
                "inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#C5FF41] text-black text-sm font-semibold shadow hover:bg-[#A8D22F]",
                exporting && "opacity-60 cursor-not-allowed"
              )}
              onClick={exportPdf}
              disabled={exporting}
            >
              {exporting ? "Exporting…" : "Export PDF"}
            </button>
            <button
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50"
              onClick={() => router.push(`/customize?id=${encodeURIComponent(resumeId)}`)}
            >
              Back to Editor
            </button>
          </div>
        </div>

        {appliedSkillsMsg ? <div className="mt-4 text-sm text-emerald-700">{appliedSkillsMsg}</div> : null}
        {exportMsg ? <div className="mt-2 text-sm text-emerald-700">{exportMsg}</div> : null}

        {/* Dual score cards */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Edited score */}
          <div
            className={cn(
              "rounded-xl border p-4 cursor-pointer transition-colors",
              activeView === "edited"
                ? "border-[#C5FF41] bg-[#f8ffe8]"
                : "border-slate-200 bg-slate-50 hover:bg-white"
            )}
            onClick={() => setActiveView("edited")}
          >
            <div className="text-xs font-semibold text-slate-600 mb-1">✏️ Edited Resume</div>
            <div className="text-4xl font-semibold text-slate-900">{editedScore ?? "--"}</div>
            {delta !== null && (
              <div
                className={cn(
                  "mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold",
                  delta >= 0
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-red-100 text-red-800"
                )}
              >
                {delta >= 0 ? `▲ +${delta}` : `▼ ${delta}`} vs original
              </div>
            )}
            <div className="mt-3 text-xs text-slate-600">Breakdown</div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {[
                { label: "Keywords", val: analysis?.scoring_breakdown?.keyword_match },
                { label: "Experience", val: analysis?.scoring_breakdown?.experience_relevance },
                { label: "Impact", val: analysis?.scoring_breakdown?.impact_metrics },
                { label: "Penalty", val: analysis?.scoring_breakdown?.formatting_penalty, neg: true },
              ].map((b) => (
                <div key={b.label} className="rounded-lg border border-slate-200 bg-white p-2">
                  <div className="text-slate-500">{b.label}</div>
                  <div className="font-semibold text-slate-900">
                    {b.neg ? "-" : ""}{b.val ?? "--"}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Original score */}
          <div
            className={cn(
              "rounded-xl border p-4 cursor-pointer transition-colors",
              activeView === "original"
                ? "border-slate-400 bg-slate-100"
                : "border-slate-200 bg-slate-50 hover:bg-white"
            )}
            onClick={() => setActiveView("original")}
          >
            <div className="text-xs font-semibold text-slate-600 mb-1">📄 Original Upload</div>
            <div className="text-4xl font-semibold text-slate-900">{originalScore ?? "--"}</div>
            <div className="mt-1 text-xs text-slate-500">Parsed from uploaded file</div>
            <div className="mt-3 text-xs text-slate-600">Breakdown</div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {[
                { label: "Keywords", val: originalAnalysis?.scoring_breakdown?.keyword_match },
                { label: "Experience", val: originalAnalysis?.scoring_breakdown?.experience_relevance },
                { label: "Impact", val: originalAnalysis?.scoring_breakdown?.impact_metrics },
                { label: "Penalty", val: originalAnalysis?.scoring_breakdown?.formatting_penalty, neg: true },
              ].map((b) => (
                <div key={b.label} className="rounded-lg border border-slate-200 bg-white p-2">
                  <div className="text-slate-500">{b.label}</div>
                  <div className="font-semibold text-slate-900">
                    {b.neg ? "-" : ""}{b.val ?? "--"}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* JD + re-run audit */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-sm font-semibold text-slate-900">Job Description (optional)</div>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste JD here to audit against it…"
              className="mt-2 w-full min-h-[120px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C5FF41]"
            />
            <div className="mt-3 flex gap-3">
              <button
                onClick={runAudit}
                disabled={atsLoading}
                className={cn(
                  "inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#C5FF41] text-black text-sm font-semibold shadow hover:bg-[#A8D22F]",
                  atsLoading && "opacity-60 cursor-not-allowed"
                )}
              >
                {atsLoading ? "Auditing…" : "Run Audit"}
              </button>
              <button
                onClick={() => router.push(`/auto-tailor/${encodeURIComponent(resumeId)}`)}
                className="inline-flex items-center justify-center px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50"
              >
                Auto Tailor
              </button>
            </div>
          </div>
        </div>

        {/* View toggle label */}
        <div className="mt-4 text-xs text-slate-500 font-medium">
          Showing findings for: <span className="font-bold text-slate-900">{activeView === "edited" ? "✏️ Edited Resume" : "📄 Original Upload"}</span> — click a score card above to switch.
        </div>
      </div>


      {/* Global findings */}
      {(bySection.global.length > 0 || bySection.profile.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SectionCard title="Global" findings={bySection.global}>
            <div className="text-sm text-slate-700">
              Formatting + structure findings that affect the whole document.
            </div>
          </SectionCard>
          <SectionCard title="Profile" findings={bySection.profile}>
            <div className="text-sm text-slate-700 space-y-1">
              <div><span className="font-semibold">Name:</span> {snapshot.profile.name || "--"}</div>
              <div><span className="font-semibold">Email:</span> {snapshot.profile.email || "--"}</div>
              <div><span className="font-semibold">Phone:</span> {snapshot.profile.phone || "--"}</div>
              <div><span className="font-semibold">Location:</span> {snapshot.profile.location || "--"}</div>
            </div>
          </SectionCard>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SectionCard title="Summary" findings={bySection.summary}>
          <div className="text-sm text-slate-700 whitespace-pre-wrap">{snapshot.summary || "--"}</div>
        </SectionCard>

        <SectionCard title="Skills" findings={bySection.skills}>
          {(() => {
            const groups = normalizeSkillGroups(snapshot.skills);
            if (!groups.length) {
              return <div className="text-sm text-slate-700">--</div>;
            }
            return (
              <div className="space-y-3 text-sm text-slate-800">
                {groups.map((g) => (
                  <div key={g.title} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-xs font-semibold text-slate-900">{g.title}</div>
                    <ul className="mt-2 list-disc pl-5 space-y-1">
                      {g.items.slice(0, 30).map((it) => (
                        <li key={`${g.title}:${it}`}>{it}</li>
                      ))}
                    </ul>
                    {g.items.length > 30 ? (
                      <div className="mt-2 text-xs text-slate-500">+{g.items.length - 30} more</div>
                    ) : null}
                  </div>
                ))}
              </div>
            );
          })()}
        </SectionCard>

        <SectionCard title="Experience" findings={bySection.experience}>
          <div className="text-sm text-slate-700 space-y-3">
            {(snapshot.experience || []).slice(0, 3).map((e: any, idx: number) => (
              <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">{safeString(e.title || e.role) || "--"}</div>
                <div className="text-xs text-slate-600">{safeString(e.company) || "--"}</div>
                {Array.isArray(e.bullets) && e.bullets.length ? (
                  <ul className="mt-2 list-disc pl-5 text-sm text-slate-800 space-y-1">
                    {e.bullets.slice(0, 3).map((b: string, i: number) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Projects" findings={bySection.projects}>
          <div className="text-sm text-slate-700 space-y-3">
            {(snapshot.projects || []).slice(0, 3).map((p: any, idx: number) => (
              <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">{safeString(p.name) || "--"}</div>
                {Array.isArray(p.bullets) && p.bullets.length ? (
                  <ul className="mt-2 list-disc pl-5 text-sm text-slate-800 space-y-1">
                    {p.bullets.slice(0, 3).map((b: string, i: number) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Education" findings={bySection.education}>
          <div className="text-sm text-slate-700 space-y-3">
            {(snapshot.education || []).slice(0, 3).map((ed: any, idx: number) => (
              <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">{safeString(ed.school || ed.institution) || "--"}</div>
                <div className="text-xs text-slate-600">{[safeString(ed.degree), safeString(ed.field)].filter(Boolean).join(", ")}</div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

function SectionCard({
  title,
  findings,
  children,
}: {
  title: string;
  findings: Finding[];
  children: React.ReactNode;
}) {
  const hasFindings = findings.length > 0;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        {hasFindings ? (
          <span className="inline-flex items-center rounded-full bg-yellow-50 border border-yellow-200 px-3 py-1 text-xs font-semibold text-yellow-900">
            {findings.length} issue{findings.length === 1 ? "" : "s"}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-900">
            OK
          </span>
        )}
      </div>

      {hasFindings ? (
        <div className="mt-3 space-y-2">
          {findings.slice(0, 6).map((f, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-semibold text-slate-900">{f.title}</div>
              <div className="mt-1 text-xs text-slate-700">{f.details}</div>
              {f.suggestion ? <div className="mt-2 text-xs text-slate-700"><span className="font-semibold">Fix:</span> {f.suggestion}</div> : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-4">{children}</div>
    </div>
  );
}
