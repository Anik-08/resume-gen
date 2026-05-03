import { NextResponse } from "next/server";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { createServiceToken } from "@/lib/ai/serviceToken";
import { postToAI } from "@/lib/ai/client";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";

export const runtime = "nodejs";

function mergeResumeDocs(parsedJson: unknown, templateJson: unknown) {
  const parsed = parsedJson && typeof parsedJson === "object" && !Array.isArray(parsedJson) ? { ...(parsedJson as any) } : {};
  const template = templateJson && typeof templateJson === "object" && !Array.isArray(templateJson) ? { ...(templateJson as any) } : {};

  const pickText = (a: unknown, b: unknown) => {
    const sa = typeof a === "string" ? a.trim() : "";
    if (sa) return a;
    return b;
  };

  const pickArray = (a: unknown, b: unknown) => (Array.isArray(a) && a.length > 0 ? a : Array.isArray(b) ? b : []);

  return {
    ...parsed,
    ...template,
    profile: {
      ...(parsed.profile && typeof parsed.profile === "object" && !Array.isArray(parsed.profile) ? parsed.profile : {}),
      ...(template.profile && typeof template.profile === "object" && !Array.isArray(template.profile) ? template.profile : {}),
    },
    summary: pickText(template.summary, parsed.summary) ?? "",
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
    const { resumeId, jobDescription, tone } = await req.json();

    if (!resumeId || !jobDescription) {
      return NextResponse.json(
        { error: "Missing resumeId or jobDescription" },
        { status: 400 }
      );
    }

    await connectDB();

    const resume: any = await Resume.findOne({ _id: resumeId, userId })
      .select("templateResumeJson parsedJson originalName")
      .lean();

    if (!resume) {
      return NextResponse.json({ error: "Resume not found" }, { status: 404 });
    }

    const resumeData = mergeResumeDocs(resume.parsedJson, resume.templateResumeJson);

    const token = createServiceToken({ userId, scope: "cover_letter" });

    // POST to AI backend; falls back to local generation if endpoint not available
    let coverLetterText: string;
    try {
      const aiData = await postToAI("/v1/cover-letter", token, {
        resumeId,
        jobDescription,
        resumeData,
        tone: tone || "professional",
      });
      coverLetterText = aiData?.coverLetter || aiData?.text || "";
    } catch {
      // Local generation fallback (structural, no LLM)
      coverLetterText = generateLocalCoverLetter(resumeData, jobDescription, tone);
    }

    return NextResponse.json({ ok: true, coverLetter: coverLetterText }, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err?.message || "Cover letter generation failed" },
      { status: 500 }
    );
  }
}

function generateLocalCoverLetter(resumeData: any, jobDescription: string, tone = "professional"): string {
  const profile = resumeData?.profile || {};
  const name = profile.fullName || profile.name || "Applicant";
  const headline = profile.headline || profile.title || "professional";
  const email = profile.email || "";
  const location = profile.location || "";
  const summary = resumeData?.summary || profile.summary || "";

  const skills: string[] = [];
  const skillsData = resumeData?.skills;
  if (skillsData) {
    if (Array.isArray(skillsData?.groups)) {
      for (const g of skillsData.groups) {
        if (Array.isArray(g.items)) skills.push(...g.items.slice(0, 3));
      }
    } else if (typeof skillsData === "object") {
      for (const [, items] of Object.entries(skillsData)) {
        if (Array.isArray(items)) skills.push(...(items as string[]).slice(0, 3));
      }
    }
  }
  const skillList = skills.slice(0, 6).join(", ");

  const experience = Array.isArray(resumeData?.experience) ? resumeData.experience : [];
  const recentRole = experience[0];
  const roleStr = recentRole
    ? `As a ${recentRole.title || recentRole.role} at ${recentRole.company}, I ${(recentRole.bullets?.[0] || "").toLowerCase()}.`
    : "";

  const toneOpener =
    tone === "enthusiastic"
      ? "I'm thrilled to apply for"
      : tone === "formal"
      ? "I write to express my strong interest in"
      : "I am writing to apply for";

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return `${today}

${name}
${headline}
${location}${email ? `\n${email}` : ""}

Hiring Manager

Dear Hiring Manager,

${toneOpener} the position described in your job posting. With my background as a ${headline}, I am confident that my skills align well with your requirements.

${summary ? `${summary}\n\n` : ""}${roleStr ? `${roleStr}\n\n` : ""}My technical expertise includes ${skillList || "a broad range of relevant technologies"}, which I have applied to deliver real-world results. I am eager to bring this expertise to your team and contribute meaningfully from day one.

I have reviewed your job description and believe my profile is an excellent match. I would welcome the opportunity to discuss how I can contribute to your organization.

Thank you for considering my application.

Sincerely,
${name}`;
}
