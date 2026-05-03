import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/Users";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";

export const runtime = "nodejs";

const ALLOWED_TEMPLATES = ["ats_classic", "ats_modern", "ats_compact"] as const;

type AllowedTemplate = (typeof ALLOWED_TEMPLATES)[number];

export async function PATCH(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const body = (await req.json()) as { defaultTemplateId?: unknown };

    const updates: Record<string, unknown> = {};

    if (body.defaultTemplateId !== undefined) {
      const val = String(body.defaultTemplateId).trim();
      const ok = (ALLOWED_TEMPLATES as readonly string[]).includes(val);
      if (!ok) {
        return NextResponse.json(
          {
            error: `Invalid defaultTemplateId. Must be one of: ${ALLOWED_TEMPLATES.join(", ")}`,
            code: "SETTINGS_INVALID_TEMPLATE",
          },
          { status: 422 }
        );
      }
      updates["settings.defaultTemplateId"] = val as AllowedTemplate;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No updates provided", code: "SETTINGS_NO_UPDATES" },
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
      { error: "Settings update failed", code: "SETTINGS_UPDATE_FAILED" },
      { status: 500 }
    );
  }
}
