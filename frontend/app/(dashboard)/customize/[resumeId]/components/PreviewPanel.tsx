import type { ResumeJson } from "@/lib/resume/schema";

export default function PreviewPanel({
  resumeName,
  templateId,
  Template,
  doc,
}: {
  resumeName?: string;
  templateId: string;
  Template: any;
  doc: ResumeJson;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 truncate">
            Preview — {templateId}
          </div>
          <div className="text-xs text-slate-500 truncate">
            {resumeName || "Template resume"}
          </div>
        </div>
      </div>

      <div className="max-h-[640px] overflow-auto">
        <Template doc={doc} />
      </div>
    </div>
  );
}