"use client";

import type { ResumeJson } from "@/lib/resume/schema";

export default function EducationBlock({
  value,
  onChange,
}: {
  value: ResumeJson;
  onChange: (next: ResumeJson) => void;
}) {
  const items = value.education;

  const add = () => {
    onChange({
      ...value,
      education: [...items, { school: "", degree: "", field: "", startDate: "", endDate: "", grade: "" }],
    });
  };

  const remove = (idx: number) => {
    onChange({ ...value, education: items.filter((_, i) => i !== idx) });
  };

  const update = (idx: number, patch: any) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...value, education: next });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-900">Education</div>
        <button
          type="button"
          onClick={add}
          className="text-xs font-semibold px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-black"
        >
          Add
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {items.map((x, idx) => (
          <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input
                className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="School"
                value={x.school}
                onChange={(e) => update(idx, { school: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Degree"
                value={x.degree || ""}
                onChange={(e) => update(idx, { degree: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Field"
                value={x.field || ""}
                onChange={(e) => update(idx, { field: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Start date"
                value={x.startDate || ""}
                onChange={(e) => update(idx, { startDate: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="End date"
                value={x.endDate || ""}
                onChange={(e) => update(idx, { endDate: e.target.value })}
              />
              <input
                className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Grade (optional)"
                value={x.grade || ""}
                onChange={(e) => update(idx, { grade: e.target.value })}
              />
            </div>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => remove(idx)}
                className="text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        {items.length === 0 && <div className="text-sm text-slate-600">Add your education details.</div>}
      </div>
    </div>
  );
}