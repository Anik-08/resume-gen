"use client";

import type { ResumeJson } from "@/lib/resume/schema";

export default function SummaryBlock({
  value,
  onChange,
}: {
  value: ResumeJson;
  onChange: (next: ResumeJson) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-sm font-semibold text-slate-900">Summary</div>
      <textarea
        className="mt-3 w-full min-h-[90px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
        placeholder="Write a 2–4 line summary..."
        value={value.summary || ""}
        onChange={(e) => onChange({ ...value, summary: e.target.value })}
      />
    </div>
  );
}