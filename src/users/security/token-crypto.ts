import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomInt,
} from "node:crypto";
import { isUUID } from "class-validator";
import { SignJWT, jwtVerify } from "jose";
import { DomainError } from "../../common/errors/domain-error.js";

import type { TokenConfig } from "../interfaces/token-config.js";

export type { TokenConfig } from "../interfaces/token-config.js";

export function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function newVerificationCode(): string {
  return randomInt(100000, 1000000).toString();
}

export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

import type { TokenClaims } from "../interfaces/token-claims.js";

export type { TokenClaims } from "../interfaces/token-claims.js";

export async function signToken(
  claims: TokenClaims,
  config: TokenConfig,
): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setJti(newSecret())
    .setIssuedAt()
    .setIssuer(config.jwtIssuer)
    .setAudience(config.jwtAudience)
    .setExpirationTime(
      claims.kind === "access" ? "15m" : claims.kind === "otp" ? "10m" : "30d",
    )
    .sign(new TextEncoder().encode(config.jwtSecret));
}

export async function verifyToken(
  token: string,
  kind: TokenClaims["kind"],
  config: TokenConfig,
): Promise<TokenClaims> {
  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(config.jwtSecret),
      {
        issuer: config.jwtIssuer,
        audience: config.jwtAudience,
        algorithms: ["HS256"],
        typ: "JWT",
      },
    );
    if (
      typeof payload.sub !== "string" ||
      !isUUID(payload.sub) ||
      typeof payload.sid !== "string" ||
      !isUUID(payload.sid) ||
      !Number.isInteger(payload.generation) ||
      !["access", "refresh", "otp"].includes(String(payload.kind))
    )
      throw new Error("Invalid claims");
    const claims: TokenClaims = {
      sub: payload.sub,
      sid: payload.sid,
      kind,
      generation: Number(payload.generation),
    };
    if (payload.kind !== kind) throw new Error("Wrong token kind");
    return claims;
  } catch {
    throw new DomainError("INVALID_TOKEN", 401);
  }
}

/** Outbox needs a recoverable delivery token; encryption keeps stored token credentials non-plaintext. */
export function encryptDeliverySecret(value: string, secret: string): string {
  const nonce = randomBytes(12);
  const key = createHash("sha256").update(`email-delivery:${secret}`).digest();
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}

export function decryptDeliverySecret(value: string, secret: string): string {
  const bytes = Buffer.from(value, "base64url");
  const key = createHash("sha256").update(`email-delivery:${secret}`).digest();
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([
    decipher.update(bytes.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
}
