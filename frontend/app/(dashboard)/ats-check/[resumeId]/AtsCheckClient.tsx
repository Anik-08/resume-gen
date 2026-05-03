"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AtsBreakdown = {
  structure?: number;
  keywords?: number;
  readability?: number;
  formatting?: number;
};

type AtsResult = {
  // Back-compat
  ok?: boolean;
  score?: number;
  breakdown?: AtsBreakdown;
  issues?: string[];
  suggestions?: string[];

  // New structured output (preferred)
  ats_score?: number;
  keyword_match?: number;
  semantic_similarity?: number;
  skills_match?: number;
  section_completeness?: number;
  formatting_readability?: number;
  missing_keywords?: string[];
  matched_keywords?: string[];
  partially_matched_keywords?: string[];
  sections?: Record<string, string>;
};

type ResumeDoc = any;

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

export default function AtsCheckClient({ resumeId }: { resumeId: string }) {
  const router = useRouter();
  const [resume, setResume] = useState<ResumeDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ats, setAts] = useState<AtsResult | null>(null);
  const [atsLoading, setAtsLoading] = useState(false);
  const [jobDescription, setJobDescription] = useState("");

  const atsScore = ats?.ats_score ?? ats?.score ?? null;
  const keywordMatch = ats?.keyword_match ?? ats?.breakdown?.keywords ?? null;
  const semantic = typeof ats?.semantic_similarity === "number" ? ats?.semantic_similarity : null;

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

  async function switchToTemplate() {
    const res = await fetch("/api/resume/init-template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resumeId, templateId: "ats_classic" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data?.error || "Failed to switch");
      return;
    }
    router.push(`/customize?id=${encodeURIComponent(resumeId)}`);
  }

  async function runAts() {
    setAtsLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/resume/ats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, jobDescription: jobDescription || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "ATS check failed");
      setAts(data as AtsResult);
    } catch (e: any) {
      setErr(e?.message || "ATS check failed");
    } finally {
      setAtsLoading(false);
    }
  }

  useEffect(() => {
    load().then(() => {
      runAts();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId]);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <h1 className="text-2xl font-semibold text-slate-900">ATS Check</h1>
        <p className="mt-1 text-sm text-slate-600">
          We score your resume and recommend fixes. For best results, switch to our ATS templates.
        </p>

        {loading && <div className="mt-4 text-sm text-slate-600">Loading...</div>}
        {err && <div className="mt-4 text-sm text-red-600">{err}</div>}

        {!loading && !err && resume && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs text-slate-600">Overall ATS Score</div>
              <div className="mt-1 text-4xl font-semibold text-slate-900">{atsScore ?? "--"}</div>
              <div className="mt-2 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={cn(
                    "h-2 rounded-full",
                    (atsScore ?? 0) >= 80
                      ? "bg-emerald-500"
                      : (atsScore ?? 0) >= 60
                      ? "bg-yellow-500"
                      : "bg-red-500"
                  )}
                  style={{ width: `${atsScore ?? 0}%` }}
                />
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {(atsScore ?? 0) >= 80
                  ? "Strong"
                  : (atsScore ?? 0) >= 60
                  ? "Good, can improve"
                  : "Needs work"}
              </div>
            </div>

            <div className="md:col-span-2 rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-sm font-semibold text-slate-900">Breakdown</div>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-slate-600">Keyword match</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">
                    {keywordMatch ?? "--"}
                    {typeof keywordMatch === "number" ? "%" : ""}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-slate-600">Semantic similarity</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">
                    {semantic === null ? "--" : semantic.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-slate-600">Skills match</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">
                    {typeof ats?.skills_match === "number" ? `${ats.skills_match}%` : "--"}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-slate-600">Sections</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900">
                    {typeof ats?.section_completeness === "number" ? `${ats.section_completeness}%` : "--"}
                  </div>
                </div>
              </div>
            </div>

            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-sm font-semibold text-slate-900">Issues</div>
                <ul className="mt-3 space-y-2 text-sm text-slate-700 list-disc pl-5">
                  {(ats?.issues?.length
                    ? ats.issues
                    : ["Run ATS check to see issues and suggestions."]
                  ).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-sm font-semibold text-slate-900">Suggestions</div>
                <ul className="mt-3 space-y-2 text-sm text-slate-700 list-disc pl-5">
                  {(ats?.suggestions?.length
                    ? ats.suggestions
                    : ["Switch to an ATS template and tailor your resume for a job description."]
                  ).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-sm font-semibold text-slate-900">Missing keywords</div>
                <div className="mt-3 text-sm text-slate-700">
                  {ats?.missing_keywords?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {ats.missing_keywords.slice(0, 30).map((k) => (
                        <span
                          key={k}
                          className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-slate-500">No missing keywords detected.</div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-sm font-semibold text-slate-900">Section feedback</div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  {(
                    ats?.sections
                      ? Object.entries(ats.sections)
                      : ([
                          ["skills", "--"],
                          ["experience", "--"],
                          ["education", "--"],
                          ["projects", "--"],
                        ] as Array<[string, string]>)
                  ).map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-slate-600 capitalize">{k}</div>
                      <div className="mt-1 text-sm font-semibold text-slate-900 capitalize">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="md:col-span-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-sm font-semibold text-slate-900">Job Description (optional)</div>
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste JD here for keyword matching..."
                className="mt-2 w-full min-h-[110px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C5FF41]"
              />
              <div className="mt-3 flex flex-col md:flex-row gap-3">
                <button
                  onClick={runAts}
                  className="w-full md:w-auto inline-flex items-center justify-center px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50"
                  disabled={atsLoading}
                >
                  {atsLoading ? "Running ATS..." : "Run ATS Check"}
                </button>
              </div>
            </div>

            <div className="md:col-span-3 flex flex-col md:flex-row gap-3">
              <button
                onClick={switchToTemplate}
                className="w-full md:w-auto inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#C5FF41] text-black text-sm font-semibold shadow hover:bg-[#A8D22F]"
              >
                Switch to ATS Template
              </button>
              <button
                onClick={() => router.push(`/myresumes`)}
                className="w-full md:w-auto inline-flex items-center justify-center px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50"
              >
                Back to My Resumes
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}