import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Resume } from "@/lib/models/Resume";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { cloudinary } from "@/lib/cloudinary";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { resumeId } = await req.json();

    if (!resumeId) {
      return NextResponse.json(
        { error: "Missing resumeId", code: "RESUME_MISSING_ID" },
        { status: 400 }
      );
    }

    await connectDB();

    const resume = await Resume.findOne({ _id: resumeId, userId, deletedAt: null });
    if (!resume) {
      return NextResponse.json(
        { error: "Not found", code: "RESUME_NOT_FOUND" },
        { status: 404 }
      );
    }

    // 1) Soft-delete first (so we can rollback if Cloudinary fails)
    const deletedAt = new Date();
    await Resume.updateOne(
      { _id: resumeId, userId, deletedAt: null },
      { $set: { deletedAt } }
    );

    // 2) Delete Cloudinary asset
    try {
      const result = await cloudinary.uploader.destroy(resume.publicId, {
        resource_type: "raw",
      });
      const status = String((result as { result?: unknown } | undefined)?.result || "").toLowerCase();
      const ok = status === "ok" || status === "not found";
      if (!ok) {
        throw new Error(`Cloudinary destroy returned '${status || "unknown"}'`);
      }
    } catch (e) {
      // 3) Rollback soft-delete on failure
      await Resume.updateOne(
        { _id: resumeId, userId },
        { $set: { deletedAt: null } }
      );
      return NextResponse.json(
        { error: "Cloudinary deletion failed", code: "CLOUDINARY_DELETE_FAILED" },
        { status: 500 }
      );
    }

    // 4) Hard-delete only after Cloudinary confirms deletion
    await Resume.deleteOne({ _id: resumeId, userId });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof Error && String(err.message) === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "Unauthorized", code: "AUTH_UNAUTHORIZED" },
        { status: 401 }
      );
    }
    return NextResponse.json(
      { error: "Delete failed", code: "RESUME_DELETE_FAILED" },
      { status: 500 }
    );
  }
}