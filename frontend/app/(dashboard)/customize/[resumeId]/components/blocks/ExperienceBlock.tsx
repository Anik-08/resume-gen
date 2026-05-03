"use client";

import type { ResumeJson } from "@/lib/resume/schema";

export default function ExperienceBlock({
  value,
  onChange,
}: {
  value: ResumeJson;
  onChange: (next: ResumeJson) => void;
}) {
  const items = value.experience;

  const add = () => {
    onChange({
      ...value,
      experience: [
        ...items,
        { company: "", title: "", location: "", startDate: "", endDate: "", isCurrent: false, bullets: [""] },
      ],
    });
  };

  const remove = (idx: number) => {
    onChange({ ...value, experience: items.filter((_, i) => i !== idx) });
  };

  const update = (idx: number, patch: any) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...value, experience: next });
  };

  const updateBullet = (idx: number, bIdx: number, text: string) => {
    const next = [...items];
    const bullets = [...(next[idx].bullets || [])];
    bullets[bIdx] = text;
    next[idx] = { ...next[idx], bullets };
    onChange({ ...value, experience: next });
  };

  const addBullet = (idx: number) => {
    const next = [...items];
    next[idx] = { ...next[idx], bullets: [...(next[idx].bullets || []), ""] };
    onChange({ ...value, experience: next });
  };

  const removeBullet = (idx: number, bIdx: number) => {
    const next = [...items];
    next[idx] = { ...next[idx], bullets: (next[idx].bullets || []).filter((_, i) => i !== bIdx) };
    onChange({ ...value, experience: next });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-900">Experience</div>
        <button
          type="button"
          onClick={add}
          className="text-xs font-semibold px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-black"
        >
          Add role
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {items.map((x, idx) => (
          <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Title"
                value={x.title}
                onChange={(e) => update(idx, { title: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Company"
                value={x.company}
                onChange={(e) => update(idx, { company: e.target.value })}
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
                disabled={!!x.isCurrent}
              />
              <input
                className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Location"
                value={x.location || ""}
                onChange={(e) => update(idx, { location: e.target.value })}
              />
            </div>

            <label className="mt-2 flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={!!x.isCurrent}
                onChange={(e) => update(idx, { isCurrent: e.target.checked, endDate: e.target.checked ? "" : x.endDate })}
              />
              Current role
            </label>

            <div className="mt-3">
              <div className="text-xs font-semibold text-slate-800">Bullets</div>
              <div className="mt-2 space-y-2">
                {(x.bullets || []).map((b, bIdx) => (
                  <div key={bIdx} className="flex gap-2">
                    <input
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                      placeholder="Achievement bullet (use metrics where possible)"
                      value={b}
                      onChange={(e) => updateBullet(idx, bIdx, e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => removeBullet(idx, bIdx)}
                      className="shrink-0 text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    >
                      Del
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addBullet(idx)}
                  className="text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
                >
                  Add bullet
                </button>
              </div>
            </div>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => remove(idx)}
                className="text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              >
                Remove role
              </button>
            </div>
          </div>
        ))}

        {items.length === 0 && (
          <div className="text-sm text-slate-600">Add your work experience roles.</div>
        )}
      </div>
    </div>
  );
}