"use client";

import { useEffect, useState } from "react";

type MeResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    photoUrl?: string;
    settings?: { defaultTemplateId?: string };
  };
};

type ApiError = { error: string; code?: string };

const TEMPLATE_OPTIONS = [
  { id: "ats_classic", label: "ATS Classic" },
  { id: "ats_modern", label: "ATS Modern" },
  { id: "ats_compact", label: "ATS Compact" },
] as const;

export default function SettingsClient() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [defaultTemplateId, setDefaultTemplateId] = useState("ats_classic");

  useEffect(() => {
    async function load() {
      setErr(null);
      setLoading(true);
      try {
        const res = await fetch("/api/user/me", { cache: "no-store" });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as ApiError | null;
          throw new Error(data?.error || "Failed to load");
        }
        const data = (await res.json()) as MeResponse;
        setDefaultTemplateId(
          data.user.settings?.defaultTemplateId || "ats_classic"
        );
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Failed to load settings");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  async function save() {
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch("/api/user/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultTemplateId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as ApiError | null;
        throw new Error(data?.error || "Save failed");
      }
      // Keep local state; response contains user.
      await res.json();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-sm">
        <div className="text-sm text-slate-600">Loading settings…</div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      <p className="mt-1 text-sm text-slate-600">App preferences.</p>

      {err ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {err}
        </div>
      ) : null}

      <div className="mt-6 max-w-xl">
        <label className="block text-sm font-medium text-slate-700">
          Default template
        </label>
        <select
          value={defaultTemplateId}
          onChange={(e) => setDefaultTemplateId(e.target.value)}
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C5FF41]"
        >
          {TEMPLATE_OPTIONS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs text-slate-500">
          Used as the initial selection when generating PDFs.
        </p>

        <div className="mt-5 flex items-center justify-end">
          <button
            onClick={() => void save()}
            disabled={saving}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-black text-white text-sm font-medium shadow hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
