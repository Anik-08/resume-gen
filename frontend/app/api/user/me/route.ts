import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/Users";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";

export const runtime = "nodejs";

export async function GET() {
  try {
    const userId = await getCurrentUserIdOrThrow();
    await connectDB();

    const user = await User.findById(userId).select("name email photoUrl settings");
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
      { error: "Failed to load user", code: "USER_ME_FAILED" },
      { status: 500 }
    );
  }
}
