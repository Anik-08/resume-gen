"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type ResumeItem = {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  secureUrl: string;
  publicId: string;
  createdAt: string;
};

type ListResponse =
  | { ok: true; resumes: ResumeItem[] }
  | { error: string };

function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return "Failed to load";
}

function formatDate(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

export default function MyResumesClient() {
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

  async function deleteResume(resumeId: string) {
    if (!confirm("Delete this resume?")) return;
    const res = await fetch("/api/resume/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resumeId }),
    });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x._id !== resumeId));
      return;
    }
    const data = await res.json().catch(() => ({}));
    alert(data?.error || "Delete failed");
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <div className="text-sm text-slate-600">Loading...</div>;
  if (error) return <div className="text-sm text-red-600">{error}</div>;

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No resumes yet. Upload one to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((item) => (
            <div key={item._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {item.originalName}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {item.mimeType} • {Math.round(item.size / 1024)} KB
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Uploaded {formatDate(item.createdAt)}</div>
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

              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
                <Link
                  href={`/customize?id=${encodeURIComponent(item._id)}`}
                  className="inline-flex items-center justify-center rounded-lg bg-[#C5FF41] text-black text-xs font-semibold px-3 py-2 hover:bg-[#A8D22F]"
                >
                  Customize
                </Link>

                <Link
                  href={`/ats-check/${encodeURIComponent(item._id)}`}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold px-3 py-2 hover:bg-slate-50"
                >
                  ATS Check
                </Link>

                <Link
                  href={`/customize?id=${encodeURIComponent(item._id)}`}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold px-3 py-2 hover:bg-slate-50"
                >
                  Open
                </Link>
                <button
                  onClick={() => deleteResume(item._id)}
                  className="inline-flex items-center justify-center rounded-lg border border-red-300 bg-white text-red-600 text-xs font-semibold px-3 py-2 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
