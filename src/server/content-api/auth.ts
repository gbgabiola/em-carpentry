import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { ContentApiConfig } from "./config.ts";

export function createTokenVerifier(
  config: ContentApiConfig,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(config.jwksUrl), {
    timeoutDuration: 5000,
  }),
) {
  const issuer = new URL(config.authBaseUrl).origin;
  return async (token: string) => {
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      algorithms: ["EdDSA"],
      requiredClaims: ["sub", "iat", "exp"],
      maxTokenAge: "15m",
      clockTolerance: 5,
    });
    if (typeof payload.sub !== "string" || !payload.sub)
      throw new Error("Invalid identity.");
    return payload.sub;
  };
}
