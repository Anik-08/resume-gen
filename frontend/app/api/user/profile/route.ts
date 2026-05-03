import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/Users";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const body = (await req.json()) as { name?: unknown; photoUrl?: unknown };

    const updates: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2 || name.length > 50) {
        return NextResponse.json(
          { error: "Invalid name", code: "PROFILE_INVALID_NAME" },
          { status: 422 }
        );
      }
      updates.name = name;
    }

    if (body.photoUrl !== undefined) {
      const photoUrl = String(body.photoUrl).trim();
      updates.photoUrl = photoUrl;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No updates provided", code: "PROFILE_NO_UPDATES" },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true })
      .select("name email photoUrl settings");

    if (!user) {
      return NextResponse.json(
        { error: "Not found", code: "USER_NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          photoUrl: user.photoUrl || "",
          settings: user.settings || { defaultTemplateId: "ats_classic" },
        },
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    if (err instanceof Error && String(err.message) === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "Unauthorized", code: "AUTH_UNAUTHORIZED" },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: "Profile update failed", code: "PROFILE_UPDATE_FAILED" },
      { status: 500 }
    );
  }
}
