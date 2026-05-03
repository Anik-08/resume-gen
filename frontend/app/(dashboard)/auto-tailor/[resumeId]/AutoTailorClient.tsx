"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type TailorChange = {
  field: string;
  reason: string;
};

type TailorResponse = {
  ok?: boolean;
  tailoredJson?: any;
  changeLog?: TailorChange[];
  message?: string;
  error?: string;
};

type ResumeDoc = any;

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

function stripInternalKeys(obj: any): any {
  if (Array.isArray(obj)) return obj.map(stripInternalKeys);
  if (!obj || typeof obj !== "object") return obj;
  const out: any = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === "__meta" || k.startsWith("__")) continue;
    out[k] = stripInternalKeys(v);
  }
  return out;
}

function pickSnapshot(resumeJson: any) {
  const profile = resumeJson?.profile || {};
  return {
    name: String(profile.fullName || profile.name || ""),
    headline: String(profile.headline || profile.title || ""),
    summary: String(resumeJson?.summary || profile.summary || ""),
    skills: resumeJson?.skills,
  };
}

function normalizeSkillGroups(skills: any): Array<{ title: string; items: string[] }> {
  if (!skills) return [];

  if (Array.isArray(skills?.groups)) {
    return skills.groups
      .map((g: any) => {
        const title = String(g?.category || g?.title || "Skills").trim() || "Skills";
        const items = Array.isArray(g?.items)
          ? g.items.map((x: any) => String(x).trim()).filter(Boolean)
          : [];
        return { title, items };
      })
      .filter((g: { title: string; items: string[] }) => g.items.length);
  }

  if (skills && typeof skills === "object" && !Array.isArray(skills)) {
    return Object.entries(skills)
      .filter(([k]) => !String(k).startsWith("__"))
      .map(([k, v]) => {
        const title = String(k).trim() || "Skills";
        const items = Array.isArray(v)
          ? v.map((x: any) => String(x).trim()).filter(Boolean)
          : typeof v === "string"
            ? v.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
        return { title, items };
      })
      .filter((g) => g.items.length);
  }

  if (Array.isArray(skills)) {
    const items = skills.map((x: any) => String(x).trim()).filter(Boolean);
    return items.length ? [{ title: "Skills", items }] : [];
  }

  return [];
}

function flattenSkills(skills: any) {
  const groups = normalizeSkillGroups(skills);
  const items = groups.flatMap((g) => g.items);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items) {
    const key = it.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(it);
  }
  return out;
}

export default function AutoTailorClient({ resumeId }: { resumeId: string }) {
  const router = useRouter();

  const [resume, setResume] = useState<ResumeDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [jobDescription, setJobDescription] = useState("");
  const [tailoring, setTailoring] = useState(false);
  const [saving, setSaving] = useState(false);

  const [tailoredJson, setTailoredJson] = useState<any | null>(null);
  const [changeLog, setChangeLog] = useState<TailorChange[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  // Use parsedJson as "original / before" baseline; templateResumeJson is the edits
  const baseJson = useMemo(() => resume?.parsedJson || resume?.templateResumeJson || {}, [resume]);
  const base = useMemo(() => pickSnapshot(baseJson), [baseJson]);
  const tailored = useMemo(() => pickSnapshot(tailoredJson || {}), [tailoredJson]);

  const skillDiff = useMemo(() => {
    const before = flattenSkills(base.skills);
    const after = flattenSkills(tailored.skills);
    const beforeSet = new Set(before.map((s) => s.toLowerCase()));
    const afterSet = new Set(after.map((s) => s.toLowerCase()));
    const added = after.filter((s) => !beforeSet.has(s.toLowerCase()));
    const removed = before.filter((s) => !afterSet.has(s.toLowerCase()));
    return { added, removed, afterGroups: normalizeSkillGroups(tailored.skills) };
  }, [base.skills, tailored.skills]);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch(`/api/resume/get?resumeId=${encodeURIComponent(resumeId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to load resume");
      setResume(data.resume);
    } catch (e: any) {
      setErr(e?.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  async function generateTailored() {
    setTailoring(true);
    setErr(null);
    setMessage(null);
    try {
      const jd = jobDescription.trim();
      if (!jd) throw new Error("Job description is required");

      const res = await fetch("/api/resume/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, jobDescription: jd }),
      });
      const data = (await res.json().catch(() => ({}))) as TailorResponse;
      if (!res.ok) throw new Error(data?.error || "Tailoring failed");

      const cleaned = stripInternalKeys(data.tailoredJson);
      setTailoredJson(cleaned || null);
      setChangeLog(Array.isArray(data.changeLog) ? data.changeLog : []);
      setMessage(data.message || "Tailored successfully. Review changes before saving.");
    } catch (e: any) {
      setErr(e?.message || "Tailoring failed");
    } finally {
      setTailoring(false);
    }
  }

  async function applyAndSave() {
    if (!tailoredJson) return;
    setSaving(true);
    setErr(null);
    setMessage(null);
    try {
      // Save tailored result as a NEW resume document that references the original
      const res = await fetch("/api/resume/save-version", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentResumeId: resumeId,
          templateResumeJson: tailoredJson,
          resumeType: "tailored",
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // Fallback: update the existing document if the new endpoint doesn't exist yet
        const fallback = await fetch("/api/resume/update-template", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resumeId, templateResumeJson: tailoredJson }),
        });
        const fallbackData = await fallback.json().catch(() => ({}));
        if (!fallback.ok) throw new Error(fallbackData?.error || "Failed to save");
        setMessage("Saved to current resume. Opening editor…");
        router.push(`/customize?id=${encodeURIComponent(resumeId)}`);
        return;
      }

      const newId = data.resume?._id || data.resumeId || resumeId;
      setMessage("Saved as new tailored version. Opening editor…");
      router.push(`/customize?id=${encodeURIComponent(newId)}`);
    } catch (e: any) {
      setErr(e?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId]);

  if (loading) {
    return <div className="text-sm text-slate-600">Loading…</div>;
  }

  if (err) {
    return <div className="text-sm text-red-600">{err}</div>;
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Auto Tailor</h1>
            <p className="mt-1 text-sm text-slate-600">Paste a JD and generate an updated resume JSON.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50"
              onClick={() => router.push(`/ats-audit/${encodeURIComponent(resumeId)}`)}
            >
              ATS Audit
            </button>
            <button
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50"
              onClick={() => router.push(`/customize?id=${encodeURIComponent(resumeId)}`)}
            >
              Back to Editor
            </button>
          </div>
        </div>

        {message ? <div className="mt-4 text-sm text-emerald-700">{message}</div> : null}

        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-sm font-semibold text-slate-900">Job Description</div>
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job description here…"
            className="mt-2 w-full min-h-[160px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C5FF41]"
          />
          <div className="mt-3 flex gap-3">
            <button
              onClick={generateTailored}
              disabled={tailoring}
              className={cn(
                "inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#C5FF41] text-black text-sm font-semibold shadow hover:bg-[#A8D22F]",
                tailoring && "opacity-60 cursor-not-allowed"
              )}
            >
              {tailoring ? "Generating…" : "Generate Tailored"}
            </button>
            <button
              onClick={applyAndSave}
              disabled={!tailoredJson || saving}
              className={cn(
                "inline-flex items-center justify-center px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50",
                (!tailoredJson || saving) && "opacity-60 cursor-not-allowed"
              )}
            >
              {saving ? "Saving…" : "Apply & Save"}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="text-sm font-semibold text-slate-900">Before</div>
          <div className="mt-3 text-sm text-slate-700 space-y-2">
            <div><span className="font-semibold">Name:</span> {base.name || "--"}</div>
            <div><span className="font-semibold">Headline:</span> {base.headline || "--"}</div>
            <div className="text-xs text-slate-600">Summary</div>
            <div className="text-sm text-slate-800 whitespace-pre-wrap">{base.summary || "--"}</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm font-semibold text-slate-900">After</div>
            {tailoredJson ? (
              <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-900">
                Generated
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-50 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                Not generated
              </span>
            )}
          </div>
          <div className="mt-3 text-sm text-slate-700 space-y-2">
            <div><span className="font-semibold">Name:</span> {tailored.name || "--"}</div>
            <div><span className="font-semibold">Headline:</span> {tailored.headline || "--"}</div>
            <div className="text-xs text-slate-600">Summary</div>
            <div className="text-sm text-slate-800 whitespace-pre-wrap">{tailored.summary || "--"}</div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
        <div className="text-sm font-semibold text-slate-900">Change Log</div>
        {changeLog.length ? (
          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
            {changeLog.map((c, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs font-semibold text-slate-900">{c.field}</div>
                <div className="mt-1 text-xs text-slate-700">{c.reason}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-2 text-sm text-slate-600">Generate a tailored resume to see changes.</div>
        )}
      </div>

      {tailoredJson ? (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="text-sm font-semibold text-slate-900">What changed (Skills)</div>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold text-slate-900">Added</div>
              {skillDiff.added.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {skillDiff.added.slice(0, 30).map((s) => (
                    <span
                      key={`added:${s}`}
                      className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-900"
                    >
                      + {s}
                    </span>
                  ))}
                  {skillDiff.added.length > 30 ? (
                    <span className="text-xs text-slate-500">+{skillDiff.added.length - 30} more</span>
                  ) : null}
                </div>
              ) : (
                <div className="mt-2 text-sm text-slate-600">No new skills added.</div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold text-slate-900">Removed</div>
              {skillDiff.removed.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {skillDiff.removed.slice(0, 30).map((s) => (
                    <span
                      key={`removed:${s}`}
                      className="inline-flex items-center rounded-full bg-red-50 border border-red-200 px-3 py-1 text-xs font-semibold text-red-900"
                    >
                      − {s}
                    </span>
                  ))}
                  {skillDiff.removed.length > 30 ? (
                    <span className="text-xs text-slate-500">+{skillDiff.removed.length - 30} more</span>
                  ) : null}
                </div>
              ) : (
                <div className="mt-2 text-sm text-slate-600">No skills removed.</div>
              )}
            </div>
          </div>

          {skillDiff.afterGroups.length ? (
            <div className="mt-4">
              <div className="text-xs font-semibold text-slate-900">Skills (after)</div>
              <div className="mt-2 space-y-3">
                {skillDiff.afterGroups.map((g) => (
                  <div key={g.title} className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="text-xs font-semibold text-slate-900">{g.title}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {g.items.slice(0, 40).map((it) => (
                        <span
                          key={`${g.title}:${it}`}
                          className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700"
                        >
                          {it}
                        </span>
                      ))}
                      {g.items.length > 40 ? (
                        <span className="text-xs text-slate-500">+{g.items.length - 40} more</span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
