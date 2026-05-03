"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type ResumeListItem = {
  _id: string;
  originalName?: string;
  mimeType?: string;
  size?: number;
  createdAt?: string;
  secureUrl?: string;
};

function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return "Failed to load";
}

function formatBytes(bytes?: number) {
  if (!bytes || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  const digits = idx === 0 ? 0 : idx === 1 ? 0 : 1;
  return `${value.toFixed(digits)} ${units[idx]}`;
}

function formatDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function CustomizeLandingClient() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setErr(null);
      try {
        const res = await fetch("/api/resume/list", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Failed to load resumes");
        if (!cancelled) setResumes(Array.isArray(data?.resumes) ? data.resumes : []);
      } catch (e: unknown) {
        if (!cancelled) setErr(getErrorMessage(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const top = useMemo(() => resumes.slice(0, 8), [resumes]);

  return (
    <div className="max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Customize</h1>
            <p className="mt-1 text-sm text-slate-600">
              Pick a resume to edit, improve ATS score, and export.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/upload"
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Upload a resume
            </Link>
            <Link
              href="/myresumes"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              View all resumes
            </Link>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold text-slate-700">1. Choose a resume</div>
            <div className="mt-1 text-xs text-slate-600">Start from your upload or a template.</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold text-slate-700">2. Edit + tailor</div>
            <div className="mt-1 text-xs text-slate-600">Update sections and tailor to a job post.</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold text-slate-700">3. Export</div>
            <div className="mt-1 text-xs text-slate-600">Download a clean PDF when you’re done.</div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent resumes</h2>
          <div className="text-xs text-slate-500">Open to start editing</div>
        </div>

        {loading && <div className="mt-4 text-sm text-slate-600">Loading…</div>}
        {err && <div className="mt-4 text-sm text-red-600">{err}</div>}

        {!loading && !err && top.length === 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm font-semibold text-slate-900">No resumes yet</div>
            <div className="mt-1 text-sm text-slate-600">
              Upload your resume to start customizing.
            </div>
            <div className="mt-3">
              <Link
                href="/upload"
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Upload a resume
              </Link>
            </div>
          </div>
        )}

        {!loading && !err && top.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {top.map((r) => (
              <div
                key={r._id}
                className="rounded-xl border border-slate-200 bg-white p-4 hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {r.originalName || "Untitled resume"}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      {[formatBytes(r.size), formatDate(r.createdAt)].filter(Boolean).join(" • ")}
                    </div>
                  </div>
                  <Link
                    href={`/customize?id=${encodeURIComponent(r._id)}`}
                    className="shrink-0 inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !err && resumes.length > top.length && (
          <div className="mt-4">
            <Link
              href="/myresumes"
              className="text-sm font-semibold text-slate-900 hover:underline"
            >
              View all resumes
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
