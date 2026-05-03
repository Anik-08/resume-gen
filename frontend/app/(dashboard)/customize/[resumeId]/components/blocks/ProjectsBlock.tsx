"use client";

import type { ResumeJson } from "@/lib/resume/schema";

export default function ProjectsBlock({
  value,
  onChange,
}: {
  value: ResumeJson;
  onChange: (next: ResumeJson) => void;
}) {
  const items = value.projects;

  const add = () => {
    onChange({
      ...value,
      projects: [...items, { name: "", link: "", tech: [], bullets: [""] }],
    });
  };

  const remove = (idx: number) => {
    onChange({ ...value, projects: items.filter((_, i) => i !== idx) });
  };

  const update = (idx: number, patch: any) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...value, projects: next });
  };

  const updateBullet = (idx: number, bIdx: number, text: string) => {
    const next = [...items];
    const bullets = [...(next[idx].bullets || [])];
    bullets[bIdx] = text;
    next[idx] = { ...next[idx], bullets };
    onChange({ ...value, projects: next });
  };

  const addBullet = (idx: number) => {
    const next = [...items];
    next[idx] = { ...next[idx], bullets: [...(next[idx].bullets || []), ""] };
    onChange({ ...value, projects: next });
  };

  const removeBullet = (idx: number, bIdx: number) => {
    const next = [...items];
    next[idx] = { ...next[idx], bullets: (next[idx].bullets || []).filter((_, i) => i !== bIdx) };
    onChange({ ...value, projects: next });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-900">Projects</div>
        <button
          type="button"
          onClick={add}
          className="text-xs font-semibold px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-black"
        >
          Add project
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {items.map((x, idx) => (
          <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Project name"
                value={x.name}
                onChange={(e) => update(idx, { name: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                placeholder="Project link (optional)"
                value={x.link || ""}
                onChange={(e) => update(idx, { link: e.target.value })}
              />
            </div>

            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              placeholder="Tech (comma separated): Next.js, MongoDB..."
              value={(x.tech || []).join(", ")}
              onChange={(e) =>
                update(idx, {
                  tech: e.target.value
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                })
              }
            />

            <div className="mt-3">
              <div className="text-xs font-semibold text-slate-800">Bullets</div>
              <div className="mt-2 space-y-2">
                {(x.bullets || []).map((b, bIdx) => (
                  <div key={bIdx} className="flex gap-2">
                    <input
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                      placeholder="What did you build/impact?"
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
                Remove project
              </button>
            </div>
          </div>
        ))}

        {items.length === 0 && <div className="text-sm text-slate-600">Add your best projects.</div>}
      </div>
    </div>
  );
}