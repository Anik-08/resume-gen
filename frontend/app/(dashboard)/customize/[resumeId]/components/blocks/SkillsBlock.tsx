"use client";

import type { ResumeJson } from "@/lib/resume/schema";

export default function SkillsBlock({
  value,
  onChange,
}: {
  value: ResumeJson;
  onChange: (next: ResumeJson) => void;
}) {
  const groups = value.skills.groups;

  const updateGroupName = (idx: number, name: string) => {
    const next = [...groups];
    next[idx] = { ...next[idx], name };
    onChange({ ...value, skills: { groups: next } });
  };

  const updateItems = (idx: number, itemsCsv: string) => {
    const items = itemsCsv
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const next = [...groups];
    next[idx] = { ...next[idx], items };
    onChange({ ...value, skills: { groups: next } });
  };

  const addGroup = () => {
    onChange({
      ...value,
      skills: { groups: [...groups, { name: "Skills", items: [] }] },
    });
  };

  const removeGroup = (idx: number) => {
    onChange({
      ...value,
      skills: { groups: groups.filter((_, i) => i !== idx) },
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-900">Skills</div>
        <button
          type="button"
          onClick={addGroup}
          className="text-xs font-semibold px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-black"
        >
          Add group
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {groups.map((g, idx) => (
          <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2">
              <input
                className="w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                value={g.name}
                onChange={(e) => updateGroupName(idx, e.target.value)}
              />
              <button
                type="button"
                onClick={() => removeGroup(idx)}
                className="ml-auto text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              >
                Remove
              </button>
            </div>
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              placeholder="Comma separated: React, Next.js, MongoDB..."
              value={g.items.join(", ")}
              onChange={(e) => updateItems(idx, e.target.value)}
            />
          </div>
        ))}
        {groups.length === 0 && (
          <div className="text-sm text-slate-600">Add a skills group (e.g., Languages, Frameworks).</div>
        )}
      </div>
    </div>
  );
}