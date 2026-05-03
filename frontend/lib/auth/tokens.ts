import jwt, { SignOptions } from "jsonwebtoken";
import crypto from "crypto";
import { Types } from "mongoose";
import { RefreshToken } from "../models/RefreshToken";

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET as string;
const REFRESH_TOKEN_TTL_DAYS = parseInt(
  process.env.REFRESH_TOKEN_TTL_DAYS || "7",
  10
);
const ACCESS_TOKEN_TTL_MIN = parseInt(
  process.env.ACCESS_TOKEN_TTL_MIN || process.env.ACCESS_TOKEN_EXPIRES_IN || "15",
  10
);

if (!ACCESS_TOKEN_SECRET) {
  throw new Error("ACCESS_TOKEN_SECRET is not defined");
}

export interface AccessTokenPayload {
  sub: string; // user id
  email: string;
  name: string;
}

export function signAccessToken(payload: AccessTokenPayload) {
  const options: SignOptions = {
    expiresIn: `${ACCESS_TOKEN_TTL_MIN}m`,
  };

  return jwt.sign(payload, ACCESS_TOKEN_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    return jwt.verify(token, ACCESS_TOKEN_SECRET) as AccessTokenPayload;
  } catch {
    return null;
  }
}

// Generate a random refresh token string
export function generateRefreshTokenString() {
  return crypto.randomBytes(40).toString("hex");
}

// Create & store refresh token in DB
export async function createRefreshToken(options: {
  userId: Types.ObjectId;
  userAgent?: string | null;
  ip?: string | null;
}) {
  const token = generateRefreshTokenString();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_TTL_DAYS);

  const refreshToken = await RefreshToken.create({
    user: options.userId,
    token,
    expiresAt,
    userAgent: options.userAgent || undefined,
    ip: options.ip || undefined,
  });

  return refreshToken;
}

// Rotate refresh token (delete old, create new)
export async function rotateRefreshToken(
  oldToken: string,
  userId: Types.ObjectId,
  userAgent?: string | null,
  ip?: string | null
) {
  await RefreshToken.deleteOne({ token: oldToken, user: userId }).exec();
  const newToken = await createRefreshToken({ userId, userAgent, ip });
  return newToken;
}