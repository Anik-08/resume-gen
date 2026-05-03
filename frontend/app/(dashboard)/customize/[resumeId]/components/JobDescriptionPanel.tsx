"use client";

export default function JobDescriptionPanel({
  value,
  onChange,
  onTailor,
}: {
  value: string;
  onChange: (next: string) => void;
  onTailor: () => void;
}) {

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-sm font-semibold text-slate-900">Job Description</div>
      <p className="mt-1 text-xs text-slate-500">
        Paste a job description. Next step: AI tailors your template resume to match keywords.
      </p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste JD here..."
        className="mt-3 w-full min-h-[110px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C5FF41]"
      />
      <button
        disabled={!value.trim()}
        onClick={onTailor}
        className="mt-3 w-full inline-flex items-center justify-center px-4 py-3 rounded-lg bg-[#C5FF41] text-black text-sm font-semibold shadow hover:bg-[#A8D22F] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        Tailor Resume to JD
      </button>
    </div>
  );
}