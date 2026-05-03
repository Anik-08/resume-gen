import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { RefreshToken } from "@/lib/models/RefreshToken";
import { clearAuthCookies, REFRESH_TOKEN_COOKIE_NAME } from "@/lib/auth/cookies";
import { cookies } from "next/headers";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE_NAME)?.value || null;

    await connectDB();

    if (refreshToken) {
      await RefreshToken.deleteOne({ token: refreshToken }).exec();
    }

    const res = NextResponse.json(
      { message: "Logged out successfully" },
      { status: 200 }
    );
    clearAuthCookies(res);
    return res;
  } catch (err) {
    console.error("Logout error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}