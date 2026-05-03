import { NextResponse } from "next/server";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { createServiceToken } from "@/lib/ai/serviceToken";
import { postToAI } from "@/lib/ai/client";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { ResumeJsonSchema, isResumeJsonEffectivelyEmpty } from "@/lib/resume/schema";

export const runtime = "nodejs";

function isValidEmail(value: string) {
  // Simple sanity check; upstream may validate more strictly.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function sanitizeResumeData(input: unknown) {
  const resumeData: any =
    input && typeof input === "object" && !Array.isArray(input) ? { ...(input as any) } : {};

  const profileRaw = resumeData.profile;
  const profile: any =
    profileRaw && typeof profileRaw === "object" && !Array.isArray(profileRaw)
      ? { ...(profileRaw as any) }
      : {};

  const fullName = typeof profile.fullName === "string" ? profile.fullName.trim() : "";
  profile.fullName = fullName || "Your Name";

  const email = typeof profile.email === "string" ? profile.email.trim() : "";
  if (!email || !isValidEmail(email)) {
    delete profile.email;
  } else {
    profile.email = email;
  }

  resumeData.profile = profile;
  return resumeData;
}

function mergeResumeDocs(parsedJson: unknown, templateJson: unknown) {
  const parsed = parsedJson && typeof parsedJson === "object" && !Array.isArray(parsedJson) ? { ...(parsedJson as any) } : {};
  const template = templateJson && typeof templateJson === "object" && !Array.isArray(templateJson) ? { ...(templateJson as any) } : {};

  const pickText = (a: unknown, b: unknown) => {
    const sa = typeof a === "string" ? a.trim() : "";
    if (sa) return a;
    return b;
  };

  const pickArray = (a: unknown, b: unknown) => (Array.isArray(a) && a.length > 0 ? a : Array.isArray(b) ? b : []);

  const baseProfile = parsed.profile && typeof parsed.profile === "object" && !Array.isArray(parsed.profile) ? parsed.profile : {};
  const templateProfile =
    template.profile && typeof template.profile === "object" && !Array.isArray(template.profile) ? template.profile : {};

  const mergedProfile = {
    ...baseProfile,
    ...templateProfile,
    fullName: pickText((templateProfile as any).fullName, (baseProfile as any).fullName),
    headline: pickText((templateProfile as any).headline, (baseProfile as any).headline),
    email: pickText((templateProfile as any).email, (baseProfile as any).email),
    phone: pickText((templateProfile as any).phone, (baseProfile as any).phone),
    location: pickText((templateProfile as any).location, (baseProfile as any).location),
    links: pickArray((templateProfile as any).links, (baseProfile as any).links),
  };

  const mergedSkills = (() => {
    const templateSkills = template.skills;
    const parsedSkills = parsed.skills;
    if (templateSkills && typeof templateSkills === "object" && !Array.isArray(templateSkills)) {
      const groups = (templateSkills as any).groups;
      if (Array.isArray(groups) && groups.length > 0) return templateSkills;
      if (!("groups" in (templateSkills as any)) && Object.keys(templateSkills as any).length > 0) return templateSkills;
    }
    return parsedSkills ?? { groups: [] };
  })();

  return {
    ...parsed,
    ...template,
    profile: mergedProfile,
    summary: pickText(template.summary, parsed.summary) ?? "",
    skills: mergedSkills,
    experience: pickArray(template.experience, parsed.experience),
    projects: pickArray(template.projects, parsed.projects),
    education: pickArray(template.education, parsed.education),
    certifications: pickArray(template.certifications, parsed.certifications),
    achievements: pickArray(template.achievements, parsed.achievements),
  };
}

export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { resumeId, jobDescription, resumeData } = await req.json();

    if (!resumeId) {
      return NextResponse.json({ error: "Missing resumeId" }, { status: 400 });
    }

    let finalResumeData = resumeData;
    if (!finalResumeData) {
      await connectDB();
      let resume: any = await Resume.findOne({ _id: resumeId, userId })
        .select("templateResumeJson parsedJson parseStatus")
        .lean();
      if (!resume) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      finalResumeData = mergeResumeDocs(resume.parsedJson, resume.templateResumeJson);

      const isEmptyObject =
        !finalResumeData ||
        typeof finalResumeData !== "object" ||
        Array.isArray(finalResumeData) ||
        Object.keys(finalResumeData).length === 0;

      let looksEffectivelyEmpty = false;
      try {
        const parsed = ResumeJsonSchema.parse(finalResumeData);
        looksEffectivelyEmpty = isResumeJsonEffectivelyEmpty(parsed);
      } catch {
        // ignore; could be partial/invalid
      }

      // Best-effort: if parsing hasn't produced structured JSON yet, trigger it now.
      if ((isEmptyObject || looksEffectivelyEmpty) && resume.parseStatus !== "processing") {
        try {
          const token = createServiceToken({ userId, scope: "parse" });
          await postToAI("/v1/parse", token, { resumeId }, { timeoutMs: 60_000 });
          resume = await Resume.findOne({ _id: resumeId, userId })
            .select("templateResumeJson parsedJson")
            .lean();
          if (resume) {
            finalResumeData = mergeResumeDocs(resume.parsedJson, resume.templateResumeJson);
          }
        } catch {
          // If parse fails, still run ATS on whatever we have.
        }
      }
    }

    finalResumeData = sanitizeResumeData(finalResumeData);

    const token = createServiceToken({ userId, scope: "ats" });
    const data = await postToAI("/v1/ats", token, {
      resumeId,
      jobDescription,
      resumeData: finalResumeData,
    });

    return NextResponse.json(data, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: err?.message || "ATS failed" }, { status: 500 });
  }
}
