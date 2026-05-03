"use client";

import type { ResumeJson } from "@/lib/resume/schema";
import ProfileBlock from "./blocks/ProfileBlock";
import SummaryBlock from "./blocks/SummaryBlock";
import SkillsBlock from "./blocks/SkillsBlock";
import ExperienceBlock from "./blocks/ExperienceBlock";
import ProjectsBlock from "./blocks/ProjectsBlock";
import EducationBlock from "./blocks/EducationBlock";

export default function BlocksPanel({
  value,
  onChange,
}: {
  value: ResumeJson;
  onChange: (next: ResumeJson) => void;
}) {
  return (
    <div className="space-y-4">
      <ProfileBlock value={value} onChange={onChange} />
      <SummaryBlock value={value} onChange={onChange} />
      <SkillsBlock value={value} onChange={onChange} />
      <ExperienceBlock value={value} onChange={onChange} />
      <ProjectsBlock value={value} onChange={onChange} />
      <EducationBlock value={value} onChange={onChange} />
    </div>
  );
}