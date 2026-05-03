import { NextRequest, NextResponse } from "next/server";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const refreshToken = req.cookies.get("refreshToken")?.value;

  // Simple gate: require refresh token to view protected pages
  if (!refreshToken) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // If refresh token exists, allow navigation. Client can refresh when needed.
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/upload",
    "/upload/:path*",
    "/history",
    "/history/:path*",
    "/myresumes",
    "/myresumes/:path*",
    "/customize",
    "/customize/:path*",
    "/ats-check/:path*",
    "/ats-audit/:path*",
    "/auto-tailor/:path*",
    "/ats-tools",
    "/ats-tools/:path*",
    "/settings",
    "/settings/:path*",
    "/profile",
    "/profile/:path*",
  ],
};
