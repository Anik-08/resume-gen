import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import {
  ResumeJsonSchema,
  makeDemoResumeJson,
  makeEmptyResumeJson,
  isResumeJsonEffectivelyEmpty,
} from "@/lib/resume/schema";
import { createServiceToken } from "@/lib/ai/serviceToken";
import { postToAI } from "@/lib/ai/client";

export const runtime = "nodejs";

/**
 * Switch to ATS template mode:
 * - templateResumeJson is the editable source for the template editor
 * - If parsedJson exists: copy it in (validated)
 * - Else: initialize empty
 */
export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { resumeId, templateId } = await req.json();

    if (!resumeId) return NextResponse.json({ error: "Missing resumeId" }, { status: 400 });

    await connectDB();

    let resume = await Resume.findOne({ _id: resumeId, userId });
    if (!resume) return NextResponse.json({ error: "Not found" }, { status: 404 });

    function looksLikeDemoTemplate(doc: any) {
      try {
        const parsed = ResumeJsonSchema.parse(doc);
        return (
          parsed.profile?.fullName === "John Doe" &&
          parsed.profile?.email === "john.doe@example.com" &&
          (parsed.profile?.links || []).some((l) => String(l?.url || "").includes("linkedin.com/in/johndoe"))
        );
      } catch {
        return false;
      }
    }

    let parsedLooksEmpty = false;
    if (resume.parsedJson) {
      try {
        const parsed = ResumeJsonSchema.parse(resume.parsedJson);
        parsedLooksEmpty = isResumeJsonEffectivelyEmpty(parsed);
      } catch {
        parsedLooksEmpty = true;
      }
    }

    // If the user uploaded a resume but parsing hasn't run yet, auto-trigger parsing.
    // This ensures the template editor starts with their real data (not demo data).
    const shouldAutoParse =
      (!resume.parsedJson || parsedLooksEmpty || resume.parseStatus === "pending" || resume.parseStatus === "failed") &&
      resume.parseStatus !== "processing";

    if (shouldAutoParse) {
      try {
        const token = createServiceToken({ userId, scope: "parse" });
        await postToAI("/v1/parse", token, { resumeId }, { timeoutMs: 60_000 });
        // Re-read to pick up parsedJson/rawText written by the AI service.
        resume = await Resume.findOne({ _id: resumeId, userId });
      } catch {
        // Best-effort: if parsing fails (bad file/URL, AI service down), continue with demo/empty.
      }
    }

    if (!resume) return NextResponse.json({ error: "Not found" }, { status: 404 });

    let templateResumeJson = resume.templateResumeJson;

    const fallbackFromParsedOrDemo = (): { json: any; isDemo: boolean } => {
      if (resume?.parsedJson) {
        try {
          const parsed = ResumeJsonSchema.parse(resume.parsedJson);
          if (isResumeJsonEffectivelyEmpty(parsed)) {
            // Resume exists, but parsing produced empty data. Prefer an empty
            // editable doc over the John Doe demo (which looks like “wrong data”).
            return { json: makeEmptyResumeJson(), isDemo: true };
          }
          return { json: parsed, isDemo: false };
        } catch {
          return { json: makeEmptyResumeJson(), isDemo: true };
        }
      }
      // No parsedJson yet (or parse hasn't run). For uploaded resumes, prefer
      // empty rather than demo; the demo is reserved for “no resume” UX.
      return { json: makeEmptyResumeJson(), isDemo: true };
    };

    const parsedCandidate = fallbackFromParsedOrDemo();

    let templateIsDemo = Boolean((resume as any).templateIsDemo);

    if (!templateResumeJson) {
      templateResumeJson = parsedCandidate.json;
      templateIsDemo = parsedCandidate.isDemo;
    } else {
      // Existing docs may contain legacy shapes. If invalid, reset instead of throwing.
      try {
        const parsed = ResumeJsonSchema.parse(templateResumeJson);
        const empty = isResumeJsonEffectivelyEmpty(parsed);
        const demo = looksLikeDemoTemplate(parsed);

        // If the current template is demo/placeholder and we have real parsed content,
        // replace it so Customize reflects the uploaded resume.
        if ((templateIsDemo || demo) && !parsedCandidate.isDemo) {
          templateResumeJson = parsedCandidate.json;
          templateIsDemo = false;
        } else if (demo && parsedCandidate.isDemo) {
          // Parsing isn't available yet (or produced empty). Don't keep showing
          // the John Doe demo for an uploaded resume; use an empty placeholder.
          templateResumeJson = parsedCandidate.json;
          templateIsDemo = true;
        } else {
          templateResumeJson = empty ? makeEmptyResumeJson() : parsed;
          templateIsDemo = demo || empty;
        }
      } catch {
        templateResumeJson = parsedCandidate.json;
        templateIsDemo = parsedCandidate.isDemo;
      }
    }

    resume.templateResumeJson = templateResumeJson;
    (resume as any).templateIsDemo = templateIsDemo;
    resume.activeTemplateId = templateId || resume.activeTemplateId || "ats_classic";
    await resume.save();

    return NextResponse.json(
      { ok: true, resumeId: resume._id, templateResumeJson, activeTemplateId: resume.activeTemplateId },
      { status: 200 }
    );
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: err?.message || "Failed to init template" }, { status: 500 });
  }
}