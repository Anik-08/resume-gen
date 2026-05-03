import { NextResponse } from "next/server";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { createServiceToken } from "@/lib/ai/serviceToken";
import { postToAI } from "@/lib/ai/client";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { resumeId, jobDescription, resumeData, tailoringMode, allowedSections } = await req.json();

    if (!resumeId || !jobDescription) {
      return NextResponse.json({ error: "Missing resumeId or jobDescription" }, { status: 400 });
    }

    const token = createServiceToken({ userId, scope: "tailor" });
    const data = await postToAI("/v1/tailor", token, {
      resumeId,
      jobDescription,
      resumeData,
      tailoringMode,
      allowedSections,
    });

    return NextResponse.json(data, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: err?.message || "Tailor failed" }, { status: 500 });
  }
}
