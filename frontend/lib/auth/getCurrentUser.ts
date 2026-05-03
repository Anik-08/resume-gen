import { cookies } from "next/headers";
import { jwtVerify } from "jose";

/**
 * Defaults per your instruction:
 * - access cookie: accessToken
 * - refresh cookie: refreshToken (used by /api/auth/refresh, not here)
 */
const ACCESS_COOKIE = "accessToken";

const secret = process.env.ACCESS_TOKEN_SECRET;
if (!secret) throw new Error("ACCESS_TOKEN_SECRET is not set");
const secretKey = new TextEncoder().encode(secret);

export async function getCurrentUserIdOrThrow(): Promise<string> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) throw new Error("UNAUTHORIZED");

  const { payload } = await jwtVerify(token, secretKey);

  const userId =
    (payload.sub as string | undefined) ||
    (payload.userId as string | undefined) ||
    (payload.id as string | undefined);

  if (!userId) throw new Error("UNAUTHORIZED");
  return userId;
}