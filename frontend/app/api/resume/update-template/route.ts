import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { ResumeJsonSchema } from "@/lib/resume/schema";

export const runtime = "nodejs";

/**
 * Autosave template editor JSON.
 * Expects full ResumeJSON (simple + safe).
 */
export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { resumeId, templateResumeJson, activeTemplateId } = await req.json();

    if (!resumeId) return NextResponse.json({ error: "Missing resumeId" }, { status: 400 });

    const parsed = ResumeJsonSchema.parse(templateResumeJson);

    await connectDB();

    const resume = await Resume.findOne({ _id: resumeId, userId });
    if (!resume) return NextResponse.json({ error: "Not found" }, { status: 404 });

    resume.templateResumeJson = parsed;
    resume.templateIsDemo = false;
    if (activeTemplateId) resume.activeTemplateId = activeTemplateId;
    await resume.save();

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}