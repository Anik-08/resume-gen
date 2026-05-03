import jwt from "jsonwebtoken";

const SECRET = process.env.AI_SERVICE_JWT_SECRET as string;

if (!SECRET) {
  throw new Error("AI_SERVICE_JWT_SECRET is not set");
}

type ServiceScope = "parse" | "ats" | "tailor" | "render" | "cover_letter";

type CreateServiceTokenInput = {
  userId: string;
  scope: ServiceScope;
};

export function createServiceToken({ userId, scope }: CreateServiceTokenInput) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 10 * 60; // 10 minutes

  return jwt.sign(
    {
      sub: userId,
      scope,
      iat: now,
      exp,
    },
    SECRET
  );
}
