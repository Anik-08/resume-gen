"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

type ResumeItem = {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  secureUrl: string;
  publicId: string;
  createdAt: string;
};

type ListResponse = { ok: true; resumes: ResumeItem[] } | { error: string };

function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return "Failed to load";
}

function formatDate(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

export default function AtsToolsClient() {
  const searchParams = useSearchParams();
  const resumeId = searchParams?.get("resumeId") || "";

  const [items, setItems] = useState<ResumeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/resume/list");
      const data = (await res.json().catch(() => ({}))) as ListResponse;
      if (!res.ok) throw new Error("error" in data ? data.error : "Failed to load");
      if (!("resumes" in data) || !Array.isArray(data.resumes)) {
        throw new Error("Invalid response");
      }
      setItems(data.resumes);
    } catch (e: unknown) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const selected = useMemo(() => {
    if (!resumeId) return null;
    return items.find((x) => x._id === resumeId) || null;
  }, [items, resumeId]);

  if (loading) return <div className="text-sm text-slate-600">Loading...</div>;
  if (error) return <div className="text-sm text-red-600">{error}</div>;

  const visibleItems = selected ? [selected] : items;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">ATS Tools</h1>
          <p className="text-sm text-slate-600">
            Run ATS Audit or Tailor a resume for a job description.
          </p>
        </div>

        {selected && (
          <Link
            href="/ats-tools"
            className="text-sm text-slate-700 underline hover:text-slate-900"
          >
            Choose another resume
          </Link>
        )}
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No resumes yet. Upload one to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleItems.map((item) => (
            <div
              key={item._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {item.originalName}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {item.mimeType} • {Math.round(item.size / 1024)} KB
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Uploaded {formatDate(item.createdAt)}
                  </div>
                </div>
                <a
                  href={item.secureUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-slate-600 underline"
                >
                  View
                </a>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link
                  href={`/ats-audit/${encodeURIComponent(item._id)}`}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold px-3 py-2 hover:bg-slate-50"
                >
                  ATS Audit
                </Link>

                <Link
                  href={`/auto-tailor/${encodeURIComponent(item._id)}`}
                  className="inline-flex items-center justify-center rounded-lg bg-[#C5FF41] text-black text-xs font-semibold px-3 py-2 hover:bg-[#A8D22F]"
                >
                  ATS Tailor
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {resumeId && !selected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Selected resume not found. Showing all resumes.
        </div>
      )}
    </div>
  );
}
