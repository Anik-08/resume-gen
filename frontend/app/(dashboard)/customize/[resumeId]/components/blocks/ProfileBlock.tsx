"use client";

import type { ResumeJson } from "@/lib/resume/schema";

export default function ProfileBlock({
  value,
  onChange,
}: {
  value: ResumeJson;
  onChange: (next: ResumeJson) => void;
}) {
  const p = value.profile;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-sm font-semibold text-slate-900">Profile</div>

      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Full name"
          value={p.fullName}
          onChange={(e) => onChange({ ...value, profile: { ...p, fullName: e.target.value } })}
        />
        <input
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Headline (optional)"
          value={p.headline || ""}
          onChange={(e) => onChange({ ...value, profile: { ...p, headline: e.target.value } })}
        />

        <input
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Email"
          value={p.email || ""}
          onChange={(e) => onChange({ ...value, profile: { ...p, email: e.target.value } })}
        />
        <input
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Phone"
          value={p.phone || ""}
          onChange={(e) => onChange({ ...value, profile: { ...p, phone: e.target.value } })}
        />

        <input
          className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Location"
          value={p.location || ""}
          onChange={(e) => onChange({ ...value, profile: { ...p, location: e.target.value } })}
        />
      </div>
    </div>
  );
}