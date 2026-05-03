// app/api/auth/refresh/route.ts
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models/Users";
import { RefreshToken } from "@/lib/models/RefreshToken";
import { setAuthCookies, REFRESH_TOKEN_COOKIE_NAME } from "@/lib/auth/cookies";
import { signAccessToken, rotateRefreshToken } from "@/lib/auth/tokens";
import { cookies } from "next/headers";

async function handleRefresh(request) {
  try {
    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE_NAME)?.value;

    if (!refreshToken) {
      return NextResponse.json(
        { error: "No refresh token", code: "AUTH_NO_REFRESH_TOKEN" },
        { status: 401 }
      );
    }

    await connectDB();

    const existing = await RefreshToken.findOne({ token: refreshToken }).exec();
    if (!existing) {
      return NextResponse.json(
        { error: "Invalid refresh token", code: "AUTH_INVALID_REFRESH_TOKEN" },
        { status: 401 }
      );
    }

    if (existing.expiresAt < new Date()) {
      await RefreshToken.deleteOne({ _id: existing._id }).exec();
      return NextResponse.json(
        { error: "Refresh token expired", code: "AUTH_REFRESH_TOKEN_EXPIRED" },
        { status: 401 }
      );
    }

    const user = await User.findById(existing.user).exec();
    if (!user) {
      await RefreshToken.deleteOne({ _id: existing._id }).exec();
      return NextResponse.json(
        { error: "User not found", code: "AUTH_USER_NOT_FOUND" },
        { status: 401 }
      );
    }

    const accessToken = signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
    });

    const userAgent = request.headers.get("user-agent");
    const ip =
      request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") ||
      null;

    const newRefreshDoc = await rotateRefreshToken(
      refreshToken,
      user._id,
      userAgent,
      ip
    );

    // Support redirect flow: if ?next=/path is provided, redirect there
    const url = new URL(request.url);
    const nextPath = url.searchParams.get("next");
    if (nextPath) {
      const redirectRes = NextResponse.redirect(new URL(nextPath, url.origin), {
        status: 302,
      });
      return setAuthCookies(redirectRes, accessToken, newRefreshDoc.token);
    }

    const jsonRes = NextResponse.json(
      {
        ok: true,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
        },
      },
      { status: 200 }
    );
    return setAuthCookies(jsonRes, accessToken, newRefreshDoc.token);
  } catch (err) {
    return NextResponse.json(
      { error: "Internal server error", code: "AUTH_REFRESH_FAILED" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  return handleRefresh(request);
}
