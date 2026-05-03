import { NextResponse } from "next/server";
import { connectDB } from "../../../../lib/db";
import { Resume } from "@/lib/models/Resume";
import { cloudinary, getResumeFolderForUser } from "@/lib/cloudinary";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";

export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

type UploadResult = {
  public_id: string;
  secure_url: string;
  format?: string;
  pages?: number;
};

function fileExtFromName(name: string) {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
}

export async function POST(req: Request) {
  try {
    // AUTH via ACCESS token cookie
    const userId = await getCurrentUserIdOrThrow();

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: `File too large. Max ${MAX_BYTES / (1024 * 1024)}MB` },
        { status: 413 }
      );
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: `Invalid file type: ${file.type}` },
        { status: 415 }
      );
    }

    const originalName = file.name || "resume";
    const ext = fileExtFromName(originalName);

    const buffer = Buffer.from(await file.arrayBuffer());
    const folder = getResumeFolderForUser(userId);

    const uploadResult = await new Promise<UploadResult>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: "raw",
          folder,
          public_id: ext ? `resume_${Date.now()}.${ext}` : `resume_${Date.now()}`,
          overwrite: false,
          unique_filename: true,
        },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error("Cloudinary upload failed"));
            return;
          }

          resolve(result as UploadResult);
        }
      );

      stream.end(buffer);
    });

    await connectDB();

    const resume = await Resume.create({
      userId,
      originalName,
      mimeType: file.type,
      size: file.size,
      publicId: uploadResult.public_id,
      secureUrl: uploadResult.secure_url,
    });

    return NextResponse.json(
      {
        ok: true,
        resume: {
          id: resume._id,
          originalName: resume.originalName,
          mimeType: resume.mimeType,
          size: resume.size,
          secureUrl: resume.secureUrl,
          publicId: resume.publicId,
          createdAt: resume.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}