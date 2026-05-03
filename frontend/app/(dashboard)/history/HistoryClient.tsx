"use client";

import { useEffect, useState } from "react";

type ResumeRow = {
  _id?: string;
  id?: string;
  originalName: string;
  mimeType: string;
  size: number;
  secureUrl: string;
  publicId: string;
  createdAt: string;
};

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export default function HistoryClient() {
  const [items, setItems] = useState<ResumeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/resume/list", { method: "GET" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to load history");
      setItems((data.resumes || []) as ResumeRow[]);
    } catch (e: any) {
      setError(e?.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  async function remove(resumeId: string) {
    try {
      const res = await fetch("/api/resume/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Delete failed");
      await load();
    } catch (e: any) {
      alert(e?.message || "Delete failed");
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold mb-2">Resume History</h1>
      <p className="text-sm text-gray-500 mb-6">Your uploaded resumes</p>

      {loading && <div className="text-sm">Loading...</div>}
      {error && <div className="text-sm text-red-600">{error}</div>}

      {!loading && !error && items.length === 0 && (
        <div className="text-sm text-gray-600">No resumes uploaded yet.</div>
      )}

      <div className="space-y-3">
        {items.map((r) => {
          const id = (r.id || r._id) as string;
          return (
            <div key={id} className="rounded-lg border p-4 flex items-center justify-between">
              <div>
                <div className="font-medium">{r.originalName}</div>
                <div className="text-xs text-gray-500">
                  {r.mimeType} • {formatBytes(r.size)} • {new Date(r.createdAt).toLocaleString()}
                </div>
                <div className="mt-2">
                  <a className="text-sm font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded inline-block mr-3 hover:bg-emerald-100 transition-colors" href={`/customize?id=${id}`}>
                    Customize & Edit ✨
                  </a>
                  <a className="text-sm text-blue-700 underline" href={r.secureUrl} target="_blank">
                    Open PDF
                  </a>
                </div>
              </div>

              <button
                onClick={() => remove(id)}
                className="text-sm rounded-lg border px-3 py-2 hover:bg-gray-50"
              >
                Delete
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}