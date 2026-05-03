"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ResumeJson } from "@/lib/resume/schema";
import { ResumeJsonSchema, makeEmptyResumeJson } from "@/lib/resume/schema";
import type { TemplateId } from "./components/templates/templateRegistry";
import InteractiveResumeCanvas, {
  type CanvasSectionId,
  defaultCanvasSectionOrder,
} from "./components/InteractiveResumeCanvas";

type ResumeDoc = any;

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return "Something went wrong";
}

export default function CustomizeEditorClient({ resumeId }: { resumeId: string }) {
  const [resume, setResume] = useState<ResumeDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [activeTemplateId, setActiveTemplateId] = useState<TemplateId>("ats_modern");
  const [doc, setDoc] = useState<ResumeJson>(makeEmptyResumeJson());
  const [sectionOrder, setSectionOrder] = useState<CanvasSectionId[]>(defaultCanvasSectionOrder);
  const [dirty, setDirty] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const [applyStatus, setApplyStatus] = useState<string | null>(null);

  const templateOrder: TemplateId[] = useMemo(
    () => ["ats_classic", "ats_modern", "ats_compact"],
    []
  );

  const templateLabel = useMemo(() => {
    const labels: Record<TemplateId, string> = {
      ats_classic: "Classic",
      ats_modern: "Modern",
      ats_compact: "Compact",
    };
    return labels[activeTemplateId] || "Template";
  }, [activeTemplateId]);

  async function ensureTemplateInitialized() {
    const init = await fetch("/api/resume/init-template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resumeId, templateId: activeTemplateId }),
    });
    const initData = await init.json().catch(() => ({}));
    if (!init.ok) throw new Error(initData?.error || "Failed to init template");
    return initData;
  }

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      await ensureTemplateInitialized();

      const res = await fetch(`/api/resume/get?resumeId=${encodeURIComponent(resumeId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to load resume");

      setResume(data.resume);

      const tplId = (data.resume?.activeTemplateId || "ats_classic") as TemplateId;
      setActiveTemplateId(tplId);

      const json =
        (data.resume?.templateIsDemo ? data.resume?.parsedJson : data.resume?.templateResumeJson) ||
        data.resume?.templateResumeJson ||
        data.resume?.parsedJson ||
        makeEmptyResumeJson();
      setDoc(ResumeJsonSchema.parse(json));
      setSectionOrder(defaultCanvasSectionOrder);
      setDirty(false);
    } catch (e: unknown) {
      setErr(getErrorMessage(e) || "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  async function save(nextDoc: ResumeJson, nextTemplateId?: TemplateId) {
    const payload = {
      resumeId,
      templateResumeJson: nextDoc,
      activeTemplateId: nextTemplateId || activeTemplateId,
    };

    const res = await fetch("/api/resume/update-template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || "Failed to save");
  }

  function scheduleSave(nextDoc: ResumeJson, nextTemplateId?: TemplateId) {
    setDirty(true);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);

    saveTimer.current = window.setTimeout(async () => {
      try {
        await save(nextDoc, nextTemplateId);
        setDirty(false);
      } catch (e: unknown) {
        // keep dirty; show error via console for now
        console.error(e);
      }
    }, 650);
  }

  async function applyChangesAndPreview() {
    setApplyStatus("Applying...");
    try {
      await save(doc);
      setDirty(false);
      setApplyStatus("Applied");
    } catch (e: unknown) {
      setApplyStatus(getErrorMessage(e) || "Failed to apply");
    } finally {
      window.setTimeout(() => setApplyStatus(null), 1600);
    }
  }

  useEffect(() => {
    load();
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId]);

  if (loading) {
    return <div className="text-sm text-slate-600">Loading...</div>;
  }
  if (err) {
    return <div className="text-sm text-red-600">{err}</div>;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-slate-900">Customize Your Resume</h1>
            <p className="mt-1 text-sm text-slate-600 truncate">
              “Let’s interview as a chance to tell your story”
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
              onClick={() => {
                const idx = templateOrder.indexOf(activeTemplateId);
                const next = templateOrder[(idx + 1) % templateOrder.length] || "ats_classic";
                setActiveTemplateId(next);
                scheduleSave(doc, next);
              }}
            >
              Change Template
            </button>
            <div className="text-xs text-slate-600">
              {dirty ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-yellow-50 border border-yellow-200 px-3 py-1">
                  Saving…
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1">
                  Saved
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="text-center text-sm font-semibold text-slate-900">{templateLabel}</div>

        <div className="mt-4">
          <InteractiveResumeCanvas
            doc={doc}
            templateId={activeTemplateId}
            sectionOrder={sectionOrder}
            onSectionOrderChange={(next) => setSectionOrder(next)}
            onChange={(next) => {
              const parsed = ResumeJsonSchema.parse(next);
              setDoc(parsed);
              scheduleSave(parsed);
            }}
          />
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500 truncate">
            {resume?.originalName ? `Editing: ${resume.originalName}` : null}
          </div>
          <div className="flex items-center gap-3">
            {applyStatus ? <div className="text-xs text-slate-600">{applyStatus}</div> : null}
            <button
              type="button"
              className={cn(
                "inline-flex items-center justify-center px-6 py-3 rounded-xl text-black text-sm font-semibold shadow",
                "bg-[#C5FF41] hover:bg-[#A8D22F]"
              )}
              onClick={applyChangesAndPreview}
            >
              Apply Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}