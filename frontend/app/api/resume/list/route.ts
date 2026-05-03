import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";

export const runtime = "nodejs";

export async function GET() {
  try {
    const userId = await getCurrentUserIdOrThrow();
    await connectDB();

    const resumes = await Resume.find({ userId })
      .sort({ createdAt: -1 })
      .select("originalName mimeType size secureUrl publicId createdAt")
      .lean();

    return NextResponse.json({ ok: true, resumes }, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to fetch resumes" }, { status: 500 });
  }
}