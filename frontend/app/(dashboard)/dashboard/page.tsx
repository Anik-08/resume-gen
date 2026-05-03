import DashboardClient from "./DashboardClient";
import { cookies } from "next/headers";
import { verifyAccessToken } from "@/lib/auth/tokens";

type User = {
  id: string;
  email: string;
  name: string;
} | null;

// Helper to get user info from access token cookie (synchronous)
async function getUserFromAccessToken(): Promise<User> {
  const cookieStore = await cookies();
  const token = cookieStore.get("accessToken")?.value;
  if (!token) return null;

  const decoded = verifyAccessToken(token);
  if (!decoded) return null;

  return {
    id: decoded.sub,
    email: decoded.email,
    name: decoded.name || decoded.email,
  };
}

export default async function DashboardPage() {
  const user = await getUserFromAccessToken();

  // Middleware should already block unauthenticated users,
  // but we guard here as well.
  if (!user) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-semibold">Unauthorized</h1>
        <p className="mt-2 text-sm text-gray-600">
          You are not logged in. Please go to the login page.
        </p>
      </main>
    );
  }

  return (
    <main className="p-6">
      <DashboardClient userName={user.name} />
    </main>
  );
}