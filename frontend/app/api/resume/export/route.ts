import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { createServiceToken } from "@/lib/ai/serviceToken";
import { postToAI } from "@/lib/ai/client";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { resumeId, templateId } = (await req.json()) as {
      resumeId?: unknown;
      templateId?: unknown;
    };

    if (!resumeId) {
      return NextResponse.json(
        { error: "Missing resumeId", code: "RESUME_MISSING_ID" },
        { status: 400 }
      );
    }

    await connectDB();

    const resume = await Resume.findOne({
      _id: String(resumeId),
      userId,
      deletedAt: null,
    }).select("templateResumeJson activeTemplateId");

    if (!resume) {
      return NextResponse.json(
        { error: "Not found", code: "RESUME_NOT_FOUND" },
        { status: 404 }
      );
    }

    if (!resume.templateResumeJson) {
      return NextResponse.json(
        {
          error: "Template data is missing. Initialize the template first.",
          code: "EXPORT_TEMPLATE_MISSING",
        },
        { status: 409 }
      );
    }

    const activeTemplateId =
      (typeof templateId === "string" && templateId.trim()) ||
      (typeof resume.activeTemplateId === "string" && resume.activeTemplateId) ||
      "ats_classic";

    const token = createServiceToken({ userId, scope: "render" });
    const data = await postToAI("/v1/render/pdf", token, {
      resumeId: String(resumeId),
      activeTemplateId,
      templateResumeJson: resume.templateResumeJson,
    });

    return NextResponse.json(data, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "Unauthorized", code: "AUTH_UNAUTHORIZED" },
        { status: 401 }
      );
    }
    return NextResponse.json(
      { error: "Export failed", code: "EXPORT_FAILED" },
      { status: 500 }
    );
  }
}
