export interface ContentApiConfig {
  buildSecret: string;
  deploymentSecret?: string;
  retentionTriggerEnabled?: boolean;
  ownerId: string;
  allowedOrigin: string;
  authBaseUrl: string;
  jwksUrl: string;
}
export function contentApiConfig(
  env: Record<string, string | undefined>,
): ContentApiConfig {
  const buildSecret = env.CMS_BUILD_SECRET;
  if (!buildSecret || !/^[a-f0-9]{64}$/.test(buildSecret))
    throw new Error("CMS_BUILD_SECRET must be a private 32-byte hex key.");
  const deploymentSecret = env.CMS_DEPLOYMENT_SECRET;
  if (
    deploymentSecret &&
    (!/^[a-f0-9]{64}$/.test(deploymentSecret) ||
      deploymentSecret === buildSecret)
  )
    throw new Error("Configure a separate private deployment key.");
  if (
    env.CMS_RETENTION_TRIGGER_ENABLED &&
    !["true", "false"].includes(env.CMS_RETENTION_TRIGGER_ENABLED)
  )
    throw new Error("Invalid retention trigger setting.");
  const ownerId = env.CMS_OWNER_ID?.trim();
  if (!ownerId || !/^[a-zA-Z0-9_-]{1,128}$/.test(ownerId))
    throw new Error("CMS_OWNER_ID is required.");
  const origin = new URL(env.CMS_ALLOWED_ORIGIN ?? "");
  if (
    origin.protocol !== "https:" ||
    origin.origin !== env.CMS_ALLOWED_ORIGIN ||
    origin.username ||
    origin.password
  )
    throw new Error("CMS_ALLOWED_ORIGIN must be an exact HTTPS origin.");
  const auth = new URL(env.NEON_AUTH_BASE_URL ?? "");
  const jwks = new URL(env.NEON_AUTH_JWKS_URL ?? "");
  if (
    auth.protocol !== "https:" ||
    auth.username ||
    auth.password ||
    auth.search ||
    auth.hash ||
    jwks.protocol !== "https:" ||
    jwks.origin !== auth.origin ||
    jwks.username ||
    jwks.password ||
    jwks.search ||
    jwks.hash
  )
    throw new Error("Configure matching HTTPS Auth and JWKS URLs.");
  return {
    buildSecret,
    deploymentSecret,
    retentionTriggerEnabled: env.CMS_RETENTION_TRIGGER_ENABLED === "true",
    ownerId,
    allowedOrigin: origin.origin,
    authBaseUrl: auth.href,
    jwksUrl: jwks.href,
  };
}
