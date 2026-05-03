"use client";

import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ResumeJson } from "@/lib/resume/schema";
import { HiMenu, HiPencil, HiTrash } from "react-icons/hi";
import type { TemplateId } from "./templates/templateRegistry";

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

export type CanvasSectionId =
  | "profile"
  | "summary"
  | "experience"
  | "projects"
  | "education"
  | "skills"
  | "certifications"
  | "achievements";

export const defaultCanvasSectionOrder: CanvasSectionId[] = [
  "profile",
  "summary",
  "experience",
  "projects",
  "education",
  "skills",
  "certifications",
  "achievements",
];

type EditingState =
  | null
  | {
      sectionId: CanvasSectionId;
      top: number;
    };

type Props = {
  doc: ResumeJson;
  templateId: TemplateId;
  sectionOrder: CanvasSectionId[];
  onSectionOrderChange: (next: CanvasSectionId[]) => void;
  onChange: (next: ResumeJson) => void;
};

export default function InteractiveResumeCanvas({
  doc,
  templateId,
  sectionOrder,
  onSectionOrderChange,
  onChange,
}: Props) {
  const [activeId, setActiveId] = useState<CanvasSectionId | null>(null);
  const [editing, setEditing] = useState<EditingState>(null);
  const [editNonce, setEditNonce] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    // Ensure only known sections exist (defensive against stale persisted state)
    const valid = sectionOrder.filter((s) => defaultCanvasSectionOrder.includes(s));
    if (valid.length !== sectionOrder.length) {
      const merged = [...valid];
      for (const s of defaultCanvasSectionOrder) if (!merged.includes(s)) merged.push(s);
      onSectionOrderChange(merged);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function renderSection(sectionId: CanvasSectionId) {
    switch (sectionId) {
      case "profile":
        return <ProfileSection doc={doc} templateId={templateId} />;
      case "summary":
        return <SummarySection doc={doc} templateId={templateId} />;
      case "experience":
        return <ExperienceSection doc={doc} templateId={templateId} />;
      case "projects":
        return <ProjectsSection doc={doc} templateId={templateId} />;
      case "education":
        return <EducationSection doc={doc} templateId={templateId} />;
      case "skills":
        return <SkillsSection doc={doc} templateId={templateId} />;
      case "certifications":
        return <CertificationsSection doc={doc} templateId={templateId} />;
      case "achievements":
        return <AchievementsSection doc={doc} templateId={templateId} />;
    }
  }

  function openEdit(sectionId: CanvasSectionId, anchorEl: HTMLElement) {
    const container = scrollRef.current;
    if (!container) {
      setEditNonce((n) => n + 1);
      setEditing({ sectionId, top: 16 });
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    const top = anchorRect.top - containerRect.top + container.scrollTop;
    setEditNonce((n) => n + 1);
    setEditing({ sectionId, top: Math.max(12, top - 8) });
  }

  function deleteSection(sectionId: CanvasSectionId) {
    const ok = window.confirm("Delete this section? This will clear its content.");
    if (!ok) return;

    const next: ResumeJson = {
      ...doc,
      profile:
        sectionId === "profile"
          ? { ...doc.profile, headline: "", email: "", phone: "", location: "", links: [] }
          : doc.profile,
      summary: sectionId === "summary" ? "" : doc.summary,
      experience: sectionId === "experience" ? [] : doc.experience,
      projects: sectionId === "projects" ? [] : doc.projects,
      education: sectionId === "education" ? [] : doc.education,
      skills: sectionId === "skills" ? { groups: [] } : doc.skills,
      certifications: sectionId === "certifications" ? [] : doc.certifications,
      achievements: sectionId === "achievements" ? [] : doc.achievements,
    };

    onChange(next);
  }

  return (
    <div
      ref={scrollRef}
      className="rounded-2xl border border-slate-200 bg-slate-50"
    >
      <div className="p-8">
        <div className="mx-auto w-[210mm]">
          {/* Paper */}
          <div className="relative rounded-2xl border border-slate-200 bg-white shadow-sm min-h-[297mm]">
            {templateId === "ats_classic" ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={(evt) => setActiveId(evt.active.id as CanvasSectionId)}
                onDragCancel={() => setActiveId(null)}
                onDragEnd={(evt) => {
                  const { active, over } = evt;
                  setActiveId(null);
                  if (!over || active.id === over.id) return;
                  const oldIndex = sectionOrder.indexOf(active.id as CanvasSectionId);
                  const newIndex = sectionOrder.indexOf(over.id as CanvasSectionId);
                  if (oldIndex < 0 || newIndex < 0) return;
                  onSectionOrderChange(arrayMove(sectionOrder, oldIndex, newIndex));
                }}
              >
                <SortableContext items={sectionOrder} strategy={verticalListSortingStrategy}>
                  <div className="bg-white text-slate-900 p-8 font-sans space-y-5">
                    {sectionOrder.map((sectionId) => (
                      <SortableSection
                        key={sectionId}
                        id={sectionId}
                        onEdit={openEdit}
                        onDelete={deleteSection}
                        isEditing={editing?.sectionId === sectionId}
                      >
                        {renderSection(sectionId)}
                      </SortableSection>
                    ))}
                  </div>
                </SortableContext>

                <DragOverlay>
                  {activeId ? (
                    <div className="rounded-xl border border-slate-200 bg-white shadow-sm opacity-70">
                      <div className="p-6">{renderSection(activeId)}</div>
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>
            ) : (
              <div className="bg-white text-slate-900 p-8 font-sans">
                <EditableSection
                  id="profile"
                  onEdit={openEdit}
                  onDelete={deleteSection}
                  isEditing={editing?.sectionId === "profile"}
                >
                  {renderSection("profile")}
                </EditableSection>

                <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="md:col-span-2 space-y-5">
                    <EditableSection
                      id="summary"
                      onEdit={openEdit}
                      onDelete={deleteSection}
                      isEditing={editing?.sectionId === "summary"}
                    >
                      {renderSection("summary")}
                    </EditableSection>
                    <EditableSection
                      id="experience"
                      onEdit={openEdit}
                      onDelete={deleteSection}
                      isEditing={editing?.sectionId === "experience"}
                    >
                      {renderSection("experience")}
                    </EditableSection>
                    <EditableSection
                      id="projects"
                      onEdit={openEdit}
                      onDelete={deleteSection}
                      isEditing={editing?.sectionId === "projects"}
                    >
                      {renderSection("projects")}
                    </EditableSection>
                  </div>
                  <aside className="md:col-span-1 space-y-5">
                    <EditableSection
                      id="skills"
                      onEdit={openEdit}
                      onDelete={deleteSection}
                      isEditing={editing?.sectionId === "skills"}
                    >
                      {renderSection("skills")}
                    </EditableSection>
                    <EditableSection
                      id="education"
                      onEdit={openEdit}
                      onDelete={deleteSection}
                      isEditing={editing?.sectionId === "education"}
                    >
                      {renderSection("education")}
                    </EditableSection>
                    <EditableSection
                      id="certifications"
                      onEdit={openEdit}
                      onDelete={deleteSection}
                      isEditing={editing?.sectionId === "certifications"}
                    >
                      {renderSection("certifications")}
                    </EditableSection>
                    <EditableSection
                      id="achievements"
                      onEdit={openEdit}
                      onDelete={deleteSection}
                      isEditing={editing?.sectionId === "achievements"}
                    >
                      {renderSection("achievements")}
                    </EditableSection>
                  </aside>
                </div>
              </div>
            )}

            <EditModal
              key={editNonce}
              editing={editing}
              doc={doc}
              onClose={() => setEditing(null)}
              onSave={(next) => {
                onChange(next);
                setEditing(null);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function EditableSection({
  id,
  children,
  onEdit,
  onDelete,
  isEditing,
}: {
  id: CanvasSectionId;
  children: React.ReactNode;
  onEdit: (sectionId: CanvasSectionId, anchorEl: HTMLElement) => void;
  onDelete: (sectionId: CanvasSectionId) => void;
  isEditing: boolean;
}) {
  return (
    <section
      className={cn(
        "group relative rounded-xl border border-transparent p-2",
        "hover:border-[#C5FF41] hover:shadow-[0_0_0_3px_rgba(197,255,65,0.25)]",
        isEditing ? "border-[#C5FF41]" : null
      )}
    >
      {/* Toolbar */}
      <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto transition">
        <div className="flex items-center gap-2 rounded-xl bg-slate-800 text-slate-100 px-3 py-2 shadow-lg border border-slate-700">
          <button
            type="button"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-700"
            onClick={(e) => onEdit(id, e.currentTarget)}
          >
            <HiPencil className="h-4 w-4" />
            <span className="text-xs font-semibold">Edit</span>
          </button>
          <button
            type="button"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-700"
            onClick={() => onDelete(id)}
          >
            <HiTrash className="h-4 w-4" />
            <span className="text-xs font-semibold">Delete</span>
          </button>
        </div>
      </div>

      <div className="px-3 py-2">{children}</div>
    </section>
  );
}

function SortableSection({
  id,
  children,
  onEdit,
  onDelete,
  isEditing,
}: {
  id: CanvasSectionId;
  children: React.ReactNode;
  onEdit: (sectionId: CanvasSectionId, anchorEl: HTMLElement) => void;
  onDelete: (sectionId: CanvasSectionId) => void;
  isEditing: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <section
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative overflow-visible rounded-xl border border-transparent p-2",
        "transition-all duration-200 hover:border-[#C5FF41] hover:shadow-[0_0_0_3px_rgba(197,255,65,0.25)]",
        isOver && !isDragging ? "border-[#C5FF41]" : null,
        isDragging ? "opacity-40" : null,
        isEditing ? "border-[#C5FF41]" : null
      )}
    >
      {/* Toolbar */}
      <div className="pointer-events-none absolute right-2 top-2 z-20 opacity-0 translate-y-[-2px] transition duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto">
        <div className="flex items-center gap-2 rounded-xl bg-slate-900/95 text-slate-100 px-2.5 py-2 shadow-xl border border-slate-700 backdrop-blur">
          <button
            type="button"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-slate-700"
            {...attributes}
            {...listeners}
          >
            <HiMenu className="h-4 w-4" />
            <span className="text-xs font-semibold">Move</span>
          </button>
          <button
            type="button"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-slate-700"
            onClick={(e) => onEdit(id, e.currentTarget)}
          >
            <HiPencil className="h-4 w-4" />
            <span className="text-xs font-semibold">Edit</span>
          </button>
          <button
            type="button"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-slate-700"
            onClick={() => onDelete(id)}
          >
            <HiTrash className="h-4 w-4" />
            <span className="text-xs font-semibold">Delete</span>
          </button>
        </div>
      </div>

      <div className="px-3 py-2">{children}</div>
    </section>
  );
}

function SectionTitle({ children, templateId }: { children: string; templateId: TemplateId }) {
  const cls =
    templateId === "ats_compact"
      ? "text-[12px] font-bold tracking-wider text-slate-700"
      : "text-[13px] font-bold tracking-wider text-slate-700";
  return <div className={cls}>{children}</div>;
}

function ProfileSection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  const p = doc.profile;

  if (templateId === "ats_modern") {
    return (
      <div className="flex items-start justify-between gap-6 border-b pb-4">
        <div>
          <div className="text-[26px] font-bold">{p.fullName || "Your Name"}</div>
          {!!p.headline && <div className="text-[15px] text-slate-700 mt-1">{p.headline}</div>}
        </div>
        <div className="text-[13px] text-slate-600 text-right">
          <div>{p.email}</div>
          <div>{p.phone}</div>
          <div>{p.location}</div>
        </div>
      </div>
    );
  }

  if (templateId === "ats_compact") {
    return (
      <header className="border-b border-slate-200 pb-4">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-[26px] font-extrabold tracking-tight">{p.fullName || "Your Name"}</div>
            {p.headline ? <div className="mt-1 text-[15px] text-slate-700">{p.headline}</div> : null}
          </div>
          <div className="text-[13px] text-slate-600 text-right leading-5">
            {p.email ? <div>{p.email}</div> : null}
            {p.phone ? <div>{p.phone}</div> : null}
            {p.location ? <div>{p.location}</div> : null}
            {p.links?.length ? (
              <div className="mt-1">
                {p.links
                  .slice(0, 2)
                  .map((l) => l.url)
                  .filter(Boolean)
                  .join(" • ")}
              </div>
            ) : null}
          </div>
        </div>
      </header>
    );
  }

  return (
    <div className="border-b pb-3">
      <div className="text-[26px] font-bold">{p.fullName || "Your Name"}</div>
      <div className="text-[15px] text-slate-600">
        {[p.email, p.phone, p.location].filter(Boolean).join(" • ")}
      </div>
      {p.links?.length ? (
        <div className="text-[15px] text-slate-600">{p.links.map((l) => l.url).join(" • ")}</div>
      ) : null}
    </div>
  );
}

function SummarySection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  if (!doc.summary) return <div className="text-sm text-slate-500">Add a summary.</div>;
  return (
    <div>
      <SectionTitle templateId={templateId}>SUMMARY</SectionTitle>
      <p className="mt-2 text-[15px] leading-6 text-slate-800 whitespace-pre-wrap">{doc.summary}</p>
    </div>
  );
}

function ExperienceSection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  return (
    <div>
      <SectionTitle templateId={templateId}>EXPERIENCE</SectionTitle>
      {doc.experience.length ? (
        <div className="mt-3 space-y-4">
          {doc.experience.map((x, idx) => (
            <div key={`${x.company}-${idx}`}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-semibold text-[15px] text-slate-900">
                  {templateId === "ats_compact" ? `${x.title} • ${x.company}` : `${x.title} — ${x.company}`}
                </div>
                <div className="text-[13px] text-slate-500">
                  {[x.startDate, x.isCurrent ? "Present" : x.endDate].filter(Boolean).join(" – ")}
                </div>
              </div>
              {templateId === "ats_compact" && x.location ? (
                <div className="text-[12px] text-slate-500">{x.location}</div>
              ) : null}
              {x.bullets.length ? (
                <ul className="mt-2 list-disc pl-5 text-[15px] space-y-1 text-slate-800">
                  {x.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-2 text-sm text-slate-500">Add your work experience.</div>
      )}
    </div>
  );
}

function ProjectsSection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  return (
    <div>
      <SectionTitle templateId={templateId}>PROJECTS</SectionTitle>
      {doc.projects.length ? (
        <div className="mt-3 space-y-4">
          {doc.projects.map((x, idx) => (
            <div key={`${x.name}-${idx}`}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-semibold text-[15px] text-slate-900">{x.name}</div>
                {x.link ? <div className="text-[13px] text-slate-500 truncate">{x.link}</div> : null}
              </div>
              {x.tech?.length ? (
                <div className={templateId === "ats_compact" ? "text-[12px] text-slate-500" : "mt-1 text-[13px] text-slate-600"}>
                  {x.tech.join(", ")}
                </div>
              ) : null}
              {x.bullets.length ? (
                <ul className="mt-2 list-disc pl-5 text-[15px] space-y-1 text-slate-800">
                  {x.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-2 text-sm text-slate-500">Add your projects.</div>
      )}
    </div>
  );
}

function EducationSection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  return (
    <div>
      <SectionTitle templateId={templateId}>EDUCATION</SectionTitle>
      {doc.education.length ? (
        <div className="mt-3 space-y-3 text-[15px]">
          {doc.education.map((x, idx) => (
            <div key={`${x.school}-${idx}`} className="flex items-baseline justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-900">{x.school}</div>
                <div className="text-[13px] text-slate-600">{[x.degree, x.field].filter(Boolean).join(", ")}</div>
              </div>
              <div className="text-[13px] text-slate-500">{[x.startDate, x.endDate].filter(Boolean).join(" – ")}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-2 text-sm text-slate-500">Add your education.</div>
      )}
    </div>
  );
}

function SkillsSection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  return (
    <div>
      <SectionTitle templateId={templateId}>SKILLS</SectionTitle>
      {doc.skills.groups.length ? (
        <div className="mt-3 space-y-3 text-[15px]">
          {doc.skills.groups.map((g) => (
            <div key={g.name}>
              <div className="text-[13px] font-semibold text-slate-800">{g.name}</div>
              <div className="mt-1 text-[13px] text-slate-600">{g.items.join(", ")}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-2 text-sm text-slate-500">Add your skills.</div>
      )}
    </div>
  );
}

function CertificationsSection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  if (!doc.certifications || !doc.certifications.length) {
    return (
      <div>
        <SectionTitle templateId={templateId}>CERTIFICATIONS</SectionTitle>
        <div className="mt-2 text-sm text-slate-500">Add your certifications.</div>
      </div>
    );
  }
  return (
    <div>
      <SectionTitle templateId={templateId}>CERTIFICATIONS</SectionTitle>
      <div className="mt-3 space-y-3 text-[15px]">
        {doc.certifications.map((x, idx) => (
          <div key={`${x.name}-${idx}`} className="flex items-baseline justify-between gap-3">
            <div>
              <div className="font-semibold text-slate-900">{x.name}</div>
              {x.issuer && <div className="text-[13px] text-slate-600">{x.issuer}</div>}
            </div>
            <div className="text-[13px] text-slate-500">{x.date}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AchievementsSection({ doc, templateId }: { doc: ResumeJson; templateId: TemplateId }) {
  if (!doc.achievements || !doc.achievements.length) {
    return (
      <div>
        <SectionTitle templateId={templateId}>ACHIEVEMENTS</SectionTitle>
        <div className="mt-2 text-sm text-slate-500">Add your achievements.</div>
      </div>
    );
  }
  return (
    <div>
      <SectionTitle templateId={templateId}>ACHIEVEMENTS</SectionTitle>
      <ul className="mt-3 list-disc pl-5 text-[15px] space-y-1 text-slate-800">
        {doc.achievements.map((b, i) => (
          <li key={i}>{b}</li>
        ))}
      </ul>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-xs font-semibold text-slate-700">{label}</div>
      <div className="mt-2">{children}</div>
    </label>
  );
}

function EditModal({
  editing,
  doc,
  onClose,
  onSave,
}: {
  editing: EditingState;
  doc: ResumeJson;
  onClose: () => void;
  onSave: (next: ResumeJson) => void;
}) {
  const [draft, setDraft] = useState<ResumeJson>(() => doc);
  const [experienceIndex, setExperienceIndex] = useState(0);
  const [projectIndex, setProjectIndex] = useState(0);
  const [educationIndex, setEducationIndex] = useState(0);

  if (!editing) return null;

  const style: React.CSSProperties = {
    top: editing.top,
  };

  return (
    <div
      className="absolute right-6 z-20 w-[360px] max-w-[calc(100%-3rem)]"
      style={style}
    >
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="px-4 py-3 border-b border-slate-200">
          <div className="text-sm font-semibold text-slate-900">Edit {editing.sectionId}</div>
        </div>

        <div className="p-4 space-y-4">
          {editing.sectionId === "profile" ? (
            <>
              <Field label="Full Name">
                <input
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={draft.profile.fullName}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, profile: { ...d.profile, fullName: e.target.value } }))
                  }
                />
              </Field>
              <Field label="Headline">
                <input
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={draft.profile.headline || ""}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, profile: { ...d.profile, headline: e.target.value } }))
                  }
                />
              </Field>
              <Field label="Email">
                <input
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={draft.profile.email || ""}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, profile: { ...d.profile, email: e.target.value } }))
                  }
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Phone">
                  <input
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    value={draft.profile.phone || ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, profile: { ...d.profile, phone: e.target.value } }))
                    }
                  />
                </Field>
                <Field label="Location">
                  <input
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    value={draft.profile.location || ""}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        profile: { ...d.profile, location: e.target.value },
                      }))
                    }
                  />
                </Field>
              </div>
            </>
          ) : null}

          {editing.sectionId === "summary" ? (
            <Field label="Summary">
              <textarea
                className="w-full min-h-[140px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                value={draft.summary || ""}
                onChange={(e) => setDraft((d) => ({ ...d, summary: e.target.value }))}
              />
            </Field>
          ) : null}

          {editing.sectionId === "experience" ? (
            <>
              <Field label="Role">
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={experienceIndex}
                  onChange={(e) => setExperienceIndex(Number(e.target.value))}
                >
                  {draft.experience.map((x, idx) => (
                    <option key={idx} value={idx}>
                      {x.title} — {x.company}
                    </option>
                  ))}
                </select>
              </Field>

              {draft.experience[experienceIndex] ? (
                <>
                  <Field label="Job Title">
                    <input
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={draft.experience[experienceIndex].title}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.experience];
                          next[experienceIndex] = { ...next[experienceIndex], title: e.target.value };
                          return { ...d, experience: next };
                        })
                      }
                    />
                  </Field>
                  <Field label="Company">
                    <input
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={draft.experience[experienceIndex].company}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.experience];
                          next[experienceIndex] = { ...next[experienceIndex], company: e.target.value };
                          return { ...d, experience: next };
                        })
                      }
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Start">
                      <input
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={draft.experience[experienceIndex].startDate || ""}
                        onChange={(e) =>
                          setDraft((d) => {
                            const next = [...d.experience];
                            next[experienceIndex] = {
                              ...next[experienceIndex],
                              startDate: e.target.value,
                            };
                            return { ...d, experience: next };
                          })
                        }
                      />
                    </Field>
                    <Field label="End">
                      <input
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={draft.experience[experienceIndex].endDate || ""}
                        onChange={(e) =>
                          setDraft((d) => {
                            const next = [...d.experience];
                            next[experienceIndex] = { ...next[experienceIndex], endDate: e.target.value };
                            return { ...d, experience: next };
                          })
                        }
                      />
                    </Field>
                  </div>

                  <Field label="Bullets (one per line)">
                    <textarea
                      className="w-full min-h-[140px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={(draft.experience[experienceIndex].bullets || []).join("\n")}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.experience];
                          next[experienceIndex] = {
                            ...next[experienceIndex],
                            bullets: e.target.value
                              .split("\n")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          };
                          return { ...d, experience: next };
                        })
                      }
                    />
                  </Field>
                </>
              ) : (
                <div className="text-sm text-slate-500">Add an experience entry first.</div>
              )}
            </>
          ) : null}

          {editing.sectionId === "projects" ? (
            <>
              <Field label="Project">
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={projectIndex}
                  onChange={(e) => setProjectIndex(Number(e.target.value))}
                >
                  {draft.projects.map((x, idx) => (
                    <option key={idx} value={idx}>
                      {x.name || `Project ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </Field>

              {draft.projects[projectIndex] ? (
                <>
                  <Field label="Name">
                    <input
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={draft.projects[projectIndex].name}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.projects];
                          next[projectIndex] = { ...next[projectIndex], name: e.target.value };
                          return { ...d, projects: next };
                        })
                      }
                    />
                  </Field>
                  <Field label="Link">
                    <input
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={draft.projects[projectIndex].link || ""}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.projects];
                          next[projectIndex] = { ...next[projectIndex], link: e.target.value };
                          return { ...d, projects: next };
                        })
                      }
                    />
                  </Field>
                  <Field label="Tech (comma-separated or one per line)">
                    <textarea
                      className="w-full min-h-[110px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={(draft.projects[projectIndex].tech || []).join("\n")}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.projects];
                          next[projectIndex] = {
                            ...next[projectIndex],
                            tech: e.target.value
                              .split(/\n|,/g)
                              .map((s) => s.trim())
                              .filter(Boolean),
                          };
                          return { ...d, projects: next };
                        })
                      }
                    />
                  </Field>
                  <Field label="Bullets (one per line)">
                    <textarea
                      className="w-full min-h-[140px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={(draft.projects[projectIndex].bullets || []).join("\n")}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.projects];
                          next[projectIndex] = {
                            ...next[projectIndex],
                            bullets: e.target.value
                              .split("\n")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          };
                          return { ...d, projects: next };
                        })
                      }
                    />
                  </Field>
                </>
              ) : (
                <div className="text-sm text-slate-500">Add a project entry first.</div>
              )}
            </>
          ) : null}

          {editing.sectionId === "education" ? (
            <>
              <Field label="Entry">
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={educationIndex}
                  onChange={(e) => setEducationIndex(Number(e.target.value))}
                >
                  {draft.education.map((x, idx) => (
                    <option key={idx} value={idx}>
                      {x.school}
                    </option>
                  ))}
                </select>
              </Field>

              {draft.education[educationIndex] ? (
                <>
                  <Field label="School">
                    <input
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={draft.education[educationIndex].school}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.education];
                          next[educationIndex] = { ...next[educationIndex], school: e.target.value };
                          return { ...d, education: next };
                        })
                      }
                    />
                  </Field>
                  <Field label="Degree">
                    <input
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={draft.education[educationIndex].degree || ""}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.education];
                          next[educationIndex] = { ...next[educationIndex], degree: e.target.value };
                          return { ...d, education: next };
                        })
                      }
                    />
                  </Field>
                  <Field label="Field">
                    <input
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={draft.education[educationIndex].field || ""}
                      onChange={(e) =>
                        setDraft((d) => {
                          const next = [...d.education];
                          next[educationIndex] = { ...next[educationIndex], field: e.target.value };
                          return { ...d, education: next };
                        })
                      }
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Start">
                      <input
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={draft.education[educationIndex].startDate || ""}
                        onChange={(e) =>
                          setDraft((d) => {
                            const next = [...d.education];
                            next[educationIndex] = {
                              ...next[educationIndex],
                              startDate: e.target.value,
                            };
                            return { ...d, education: next };
                          })
                        }
                      />
                    </Field>
                    <Field label="End">
                      <input
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={draft.education[educationIndex].endDate || ""}
                        onChange={(e) =>
                          setDraft((d) => {
                            const next = [...d.education];
                            next[educationIndex] = { ...next[educationIndex], endDate: e.target.value };
                            return { ...d, education: next };
                          })
                        }
                      />
                    </Field>
                  </div>
                </>
              ) : (
                <div className="text-sm text-slate-500">Add an education entry first.</div>
              )}
            </>
          ) : null}

          {editing.sectionId === "skills" ? (
            <>
              <Field label="Group Name">
                <input
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={draft.skills.groups[0]?.name || ""}
                  onChange={(e) =>
                    setDraft((d) => {
                      const groups = [...(d.skills.groups || [])];
                      if (!groups[0]) groups[0] = { name: "", items: [] };
                      groups[0] = { ...groups[0], name: e.target.value };
                      return { ...d, skills: { ...d.skills, groups } };
                    })
                  }
                />
              </Field>
              <Field label="Items (comma-separated or one per line)">
                <textarea
                  className="w-full min-h-[140px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={(draft.skills.groups[0]?.items || []).join("\n")}
                  onChange={(e) =>
                    setDraft((d) => {
                      const groups = [...(d.skills.groups || [])];
                      if (!groups[0]) groups[0] = { name: "Skills", items: [] };
                      groups[0] = {
                        ...groups[0],
                        items: e.target.value
                          .split(/\n|,/g)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      };
                      return { ...d, skills: { ...d.skills, groups } };
                    })
                  }
                />
              </Field>
            </>
          ) : null}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-lg bg-[#C5FF41] px-4 py-2 text-sm font-semibold text-black hover:bg-[#A8D22F]"
              onClick={() => onSave(draft)}
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
