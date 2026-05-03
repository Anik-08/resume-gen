import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { searchParams } = new URL(req.url);
    const resumeId = searchParams.get("resumeId");

    if (!resumeId) {
      return NextResponse.json({ error: "Missing resumeId" }, { status: 400 });
    }

    await connectDB();

    const resume = await Resume.findOne({ _id: resumeId, userId }).select("-rawText").lean();
    if (!resume) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json({ ok: true, resume }, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to fetch resume" }, { status: 500 });
  }
}