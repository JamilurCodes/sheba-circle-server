import type { Request, RequestHandler } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { AuthenticatedUser } from "../types/express.js";
import { ApiError } from "./errorHandler.js";

let remoteJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getRemoteJwks(): ReturnType<typeof createRemoteJWKSet> {
  if (remoteJwks) return remoteJwks;

  const authUrl = process.env.BETTER_AUTH_URL;
  if (!authUrl) {
    throw new Error("BETTER_AUTH_URL is missing. It must point to the Next.js Better Auth origin.");
  }

  // Better Auth JWT plugin exposes public signing keys at /api/auth/jwks by default.
  const jwksUrl = new URL("/api/auth/jwks", authUrl);
  remoteJwks = createRemoteJWKSet(jwksUrl);
  return remoteJwks;
}

async function verifyRequestToken(req: Request): Promise<AuthenticatedUser> {
  const authorization = req.headers.authorization;

  if (!authorization) {
    throw new ApiError(401, "Authentication required. Please sign in.");
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    throw new ApiError(401, "A valid Bearer token is required.");
  }

  try {
    const authUrl = process.env.BETTER_AUTH_URL;
    if (!authUrl) throw new Error("BETTER_AUTH_URL is not configured.");

    const issuer = process.env.JWT_ISSUER || authUrl;
    const audience = process.env.JWT_AUDIENCE || authUrl;

    const { payload } = await jwtVerify(token, getRemoteJwks(), {
      issuer,
      audience,
    });

    const id = typeof payload.sub === "string" ? payload.sub : undefined;
    const email = typeof payload.email === "string" ? payload.email : undefined;
    const name = typeof payload.name === "string" ? payload.name : "ShebaCircle member";

    if (!id || !email) {
      throw new ApiError(401, "The token does not contain a valid user identity.");
    }

    return { id, email, name };
  } catch (error) {
    if (error instanceof ApiError) throw error;

    // Do not expose token contents or cryptographic details to the caller.
    console.warn(
      "JWT verification failed:",
      error instanceof Error ? error.message : "Unknown verification error",
    );
    throw new ApiError(401, "Invalid or expired access token. Please sign in again.");
  }
}

// Protects private endpoints: a missing, invalid or expired token yields 401.
export const verifyToken: RequestHandler = async (req, _res, next) => {
  try {
    req.authUser = await verifyRequestToken(req);
    next();
  } catch (error) {
    next(error instanceof ApiError ? error : new ApiError(401, "Authentication required."));
  }
};

// For public endpoints that add personal data when the caller is signed in.
// A missing or invalid token never blocks the request; the caller stays anonymous.
export const optionalVerifyToken: RequestHandler = async (req, _res, next) => {
  if (req.headers.authorization) {
    try {
      req.authUser = await verifyRequestToken(req);
    } catch {
      req.authUser = undefined;
    }
  }
  next();
};
