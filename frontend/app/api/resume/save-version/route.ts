import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { ResumeJsonSchema } from "@/lib/resume/schema";

export const runtime = "nodejs";

/**
 * Creates a new derived resume document from an existing one (for tailored / template versions).
 * The new document inherits the parent's metadata (originalName, mimeType, etc.) but
 * stores a separate templateResumeJson, a parentResumeId link, and a resumeType tag.
 */
export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { parentResumeId, templateResumeJson, resumeType = "tailored", activeTemplateId } =
      await req.json();

    if (!parentResumeId) {
      return NextResponse.json({ error: "Missing parentResumeId" }, { status: 400 });
    }

    await connectDB();

    // Load the parent to inherit metadata
    const parent: any = await Resume.findOne({ _id: parentResumeId, userId }).lean();
    if (!parent) {
      return NextResponse.json({ error: "Parent resume not found" }, { status: 404 });
    }

    const parsedJson = ResumeJsonSchema.parse(templateResumeJson);

    // Build a unique publicId for the derived version
    const derivedPublicId = `${parent.publicId}__${resumeType}_${Date.now()}`;

    const derived = await Resume.create({
      userId,
      originalName: `${parent.originalName} (${resumeType === "tailored" ? "AI Tailored" : "Template"})`,
      mimeType: parent.mimeType,
      size: parent.size,
      publicId: derivedPublicId,
      secureUrl: parent.secureUrl,
      parseStatus: "done",
      rawText: parent.rawText || "",
      parsedJson: parent.parsedJson || null,
      templateResumeJson: parsedJson,
      templateIsDemo: false,
      activeTemplateId: activeTemplateId || parent.activeTemplateId || "ats_classic",
      parentResumeId: parent._id,
      resumeType,
      parseConfidence: parent.parseConfidence || 0,
    });

    return NextResponse.json({ ok: true, resume: { _id: derived._id } }, { status: 201 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[save-version]", err);
    return NextResponse.json({ error: "Failed to save version" }, { status: 500 });
  }
}
