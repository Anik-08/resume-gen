import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/Users";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { cloudinary } from "@/lib/cloudinary";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing file", code: "PHOTO_MISSING_FILE" },
        { status: 400 }
      );
    }

    const mimeType = file.type || "";
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Unsupported file type", code: "PHOTO_UNSUPPORTED_MIME" },
        { status: 422 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const dataUri = `data:${mimeType};base64,${bytes.toString("base64")}`;

    const upload = await cloudinary.uploader.upload(dataUri, {
      folder: `craftura/profile/${userId}`,
      public_id: "avatar",
      overwrite: true,
      resource_type: "image",
    });

    const photoUrl = String((upload as { secure_url?: unknown }).secure_url || "");
    if (!photoUrl) {
      return NextResponse.json(
        { error: "Upload failed", code: "PHOTO_UPLOAD_FAILED" },
        { status: 500 }
      );
    }

    await connectDB();
    await User.updateOne({ _id: userId }, { $set: { photoUrl } });

    return NextResponse.json({ photoUrl }, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof Error && String(err.message) === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "Unauthorized", code: "AUTH_UNAUTHORIZED" },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: "Photo upload failed", code: "PHOTO_UPLOAD_FAILED" },
      { status: 500 }
    );
  }
}
