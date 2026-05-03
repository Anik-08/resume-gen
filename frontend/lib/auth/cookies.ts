import { cookies } from "next/headers";
import { NextResponse } from "next/server";
export const ACCESS_TOKEN_COOKIE_NAME = "accessToken";
export const REFRESH_TOKEN_COOKIE_NAME = "refreshToken";

const isProd = process.env.NODE_ENV === "production";
const ACCESS_TOKEN_TTL_MIN = parseInt(
  process.env.ACCESS_TOKEN_TTL_MIN || process.env.ACCESS_TOKEN_EXPIRES_IN || "15",
  10
);
const REFRESH_TOKEN_TTL_DAYS = parseInt(
  process.env.REFRESH_TOKEN_TTL_DAYS || "7",
  10
);
const ACCESS_TOKEN_MAX_AGE_SECONDS = 60 * ACCESS_TOKEN_TTL_MIN;
const REFRESH_TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * REFRESH_TOKEN_TTL_DAYS;

// Attach auth cookies to an existing response
export function setAuthCookies(
  res: NextResponse,
  accessToken: string,
  refreshToken: string
) {
  res.cookies.set(ACCESS_TOKEN_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TOKEN_MAX_AGE_SECONDS,
  });

  res.cookies.set(REFRESH_TOKEN_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_TOKEN_MAX_AGE_SECONDS,
  });

  return res;
}

// Delete auth cookies on an existing response
export function clearAuthCookies(res: NextResponse) {
  res.cookies.delete(ACCESS_TOKEN_COOKIE_NAME);
  res.cookies.delete(REFRESH_TOKEN_COOKIE_NAME);
  return res;
}

// Get access token from incoming request cookies
export async function getAccessTokenFromCookies() {
  const cookieStore = await cookies();
  return cookieStore.get(ACCESS_TOKEN_COOKIE_NAME)?.value || null;
}

// Get refresh token from incoming request cookies
export async function getRefreshTokenFromCookies() {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_TOKEN_COOKIE_NAME)?.value || null;
}