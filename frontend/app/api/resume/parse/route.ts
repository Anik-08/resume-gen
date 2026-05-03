import { NextResponse } from "next/server";
import { getCurrentUserIdOrThrow } from "@/lib/auth/getCurrentUser";
import { createServiceToken } from "@/lib/ai/serviceToken";
import { postToAI } from "@/lib/ai/client";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const userId = await getCurrentUserIdOrThrow();
    const { resumeId } = await req.json();

    if (!resumeId) {
      return NextResponse.json({ error: "Missing resumeId" }, { status: 400 });
    }

    const token = createServiceToken({ userId, scope: "parse" });
    const data = await postToAI("/v1/parse", token, { resumeId });

    return NextResponse.json(data, { status: 200 });
  } catch (err: any) {
    if (String(err?.message) === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: err?.message || "Parse failed" }, { status: 500 });
  }
}
