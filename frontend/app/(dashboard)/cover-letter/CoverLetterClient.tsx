"use client";

import { useEffect, useState } from "react";

type ResumeListItem = {
  _id: string;
  originalName?: string;
  createdAt?: string;
};

type Tone = "professional" | "enthusiastic" | "formal";

function cn(...cls: Array<string | false | undefined | null>) {
  return cls.filter(Boolean).join(" ");
}

export default function CoverLetterClient() {
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);
  const [loadingResumes, setLoadingResumes] = useState(true);
  const [resumeId, setResumeId] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [tone, setTone] = useState<Tone>("professional");
  const [generating, setGenerating] = useState(false);
  const [coverLetter, setCoverLetter] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  /* ── Load user resumes ──────────────────────────────────── */
  useEffect(() => {
    async function load() {
      setLoadingResumes(true);
      try {
        const res = await fetch("/api/resume/list", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Failed to load resumes");
        const items: ResumeListItem[] = Array.isArray(data?.resumes) ? data.resumes : [];
        setResumes(items);
        if (items.length > 0) setResumeId(items[0]._id);
      } catch (e: any) {
        setErr(e?.message || "Failed to load resumes");
      } finally {
        setLoadingResumes(false);
      }
    }
    load();
  }, []);

  /* ── Generate ───────────────────────────────────────────── */
  async function generate() {
    if (!resumeId || !jobDescription.trim()) {
      setErr("Please select a resume and paste a job description.");
      return;
    }

    setGenerating(true);
    setErr(null);
    setCoverLetter(null);

    try {
      const res = await fetch("/api/resume/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, jobDescription: jobDescription.trim(), tone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Generation failed");
      setCoverLetter(data.coverLetter || "");
    } catch (e: any) {
      setErr(e?.message || "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  /* ── Copy to clipboard ──────────────────────────────────── */
  async function copy() {
    if (!coverLetter) return;
    try {
      await navigator.clipboard.writeText(coverLetter);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  /* ── Download as .txt ────────────────────────────────────── */
  function download() {
    if (!coverLetter) return;
    const blob = new Blob([coverLetter], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cover-letter.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  /* ── UI ─────────────────────────────────────────────────── */
  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Cover Letter Generator</h1>
            <p className="mt-1 text-sm text-slate-600">
              Choose your resume, paste a job description, and get a tailored cover letter in seconds.
            </p>
          </div>
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: "rgba(197,255,65,0.15)", color: "#556b00", border: "1px solid #c5ff41" }}
          >
            ✨ AI-Powered
          </div>
        </div>
      </div>

      {/* Main two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: inputs */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 space-y-5">
          <div className="text-sm font-semibold text-slate-900">Step 1 — Select Your Resume</div>

          {loadingResumes ? (
            <div className="text-sm text-slate-500">Loading resumes…</div>
          ) : resumes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              No resumes found.{" "}
              <a href="/upload" className="font-semibold text-slate-900 underline">
                Upload one first.
              </a>
            </div>
          ) : (
            <select
              value={resumeId}
              onChange={(e) => setResumeId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:ring-2 focus:ring-[#C5FF41]"
            >
              {resumes.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.originalName || "Untitled resume"}
                </option>
              ))}
            </select>
          )}

          <div>
            <div className="text-sm font-semibold text-slate-900 mb-2">Step 2 — Tone</div>
            <div className="flex gap-2">
              {(["professional", "enthusiastic", "formal"] as Tone[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTone(t)}
                  className={cn(
                    "flex-1 rounded-xl border py-2 text-xs font-semibold capitalize transition-colors",
                    tone === t
                      ? "bg-[#C5FF41] border-[#a0c700] text-black"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold text-slate-900 mb-2">Step 3 — Paste Job Description</div>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description here…"
              className="w-full min-h-[200px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-[#C5FF41] resize-y"
            />
          </div>

          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {err}
            </div>
          )}

          <button
            onClick={generate}
            disabled={generating || loadingResumes || resumes.length === 0}
            className={cn(
              "w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold shadow transition-colors",
              "bg-[#C5FF41] text-black hover:bg-[#A8D22F]",
              (generating || loadingResumes || resumes.length === 0) && "opacity-60 cursor-not-allowed"
            )}
          >
            {generating ? (
              <>
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-black border-t-transparent" />
                Generating…
              </>
            ) : (
              "✨ Generate Cover Letter"
            )}
          </button>
        </div>

        {/* Right: output */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="text-sm font-semibold text-slate-900">Generated Cover Letter</div>
            {coverLetter && (
              <div className="flex items-center gap-2">
                <button
                  onClick={copy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  {copied ? "✓ Copied" : "Copy"}
                </button>
                <button
                  onClick={download}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  ↓ Download
                </button>
              </div>
            )}
          </div>

          {!coverLetter && !generating && (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 p-8 text-center">
              <div className="text-2xl mb-2">✉️</div>
              <div className="text-sm font-semibold text-slate-900">No letter yet</div>
              <div className="mt-1 text-xs text-slate-500">
                Fill in the form and click Generate.
              </div>
            </div>
          )}

          {generating && !coverLetter && (
            <div className="flex-1 flex flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#C5FF41]" />
              <div className="text-sm text-slate-600">Writing your cover letter…</div>
            </div>
          )}

          {coverLetter && (
            <div className="flex-1 flex flex-col gap-3">
              {/* Editable textarea so user can tweak directly */}
              <textarea
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                className="flex-1 min-h-[420px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 font-mono leading-relaxed outline-none focus:ring-2 focus:ring-[#C5FF41] resize-y"
              />
              <div className="text-xs text-slate-500">
                ✏️ You can edit the generated text above before copying or downloading.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tips */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <div className="text-sm font-semibold text-slate-900 mb-4">Tips for a Great Cover Letter</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: "🎯", title: "Mirror the JD", body: "Use keywords from the job description to pass ATS screening." },
            { icon: "📏", title: "Keep it concise", body: "Aim for 3–4 short paragraphs — under 400 words is ideal." },
            { icon: "✏️", title: "Personalise it", body: "Edit the output to add a specific detail about the company." },
          ].map((tip) => (
            <div key={tip.title} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xl mb-1">{tip.icon}</div>
              <div className="text-xs font-semibold text-slate-900">{tip.title}</div>
              <div className="mt-1 text-xs text-slate-600">{tip.body}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
