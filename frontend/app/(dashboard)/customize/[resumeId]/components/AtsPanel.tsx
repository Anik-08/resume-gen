"use client";

import { useMemo, useState } from "react";
import type { ResumeJson } from "@/lib/resume/schema";

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

type AtsBreakdown = {
  structure?: number;
  keywords?: number;
  readability?: number;
  formatting?: number;
};

type AtsResult = {
  score: number;
  breakdown: AtsBreakdown;
  issues: string[];
  suggestions: string[];
};

export default function AtsPanel({
  resumeId,
  doc: _doc,
  jobDescription,
}: {
  resumeId: string;
  doc: ResumeJson;
  jobDescription: string;
}) {
  const [result, setResult] = useState<AtsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Local mock: basic structure-based hints
  const label = useMemo(() => {
    const score = result?.score ?? 0;
    if (score >= 80) return "Strong";
    if (score >= 60) return "Good";
    return "Needs work";
  }, [result?.score]);

  async function recalc() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/resume/ats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, jobDescription: jobDescription || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to score");
      setResult(data);
    } catch (e: any) {
      setError(e?.message || "Failed to score");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="text-xs text-slate-600">ATS Score</div>
      <div className="mt-1 flex items-end justify-between">
        <div className="text-2xl font-semibold text-slate-900">{result?.score ?? "--"}</div>
        <div className="text-xs text-slate-500">{label}</div>
      </div>
      <div className="mt-2 h-2 rounded-full bg-slate-200 overflow-hidden">
        <div
          className={cn(
            "h-2 rounded-full",
            (result?.score ?? 0) >= 80
              ? "bg-emerald-500"
              : (result?.score ?? 0) >= 60
              ? "bg-yellow-500"
              : "bg-red-500"
          )}
          style={{ width: `${result?.score ?? 0}%` }}
        />
      </div>
      {error ? <div className="mt-2 text-xs text-red-600">{error}</div> : null}
      <button
        className="mt-3 w-full inline-flex items-center justify-center px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold hover:bg-slate-50"
        onClick={recalc}
        disabled={loading}
      >
        {loading ? "Scoring..." : "Recalculate"}
      </button>
    </div>
  );
}