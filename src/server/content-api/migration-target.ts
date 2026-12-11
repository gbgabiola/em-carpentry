export function migrationTarget(env: Record<string, string | undefined>) {
  const value = env.DATABASE_URL_UNPOOLED;
  const expected = env.CMS_MIGRATION_HOST;
  if (!value || !expected)
    throw new Error("Configure the direct migration target explicitly.");
  const url = new URL(value);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== expected ||
    !url.hostname.endsWith(".neon.tech") ||
    url.hostname.includes("-pooler.") ||
    decodeURIComponent(url.pathname) !== "/em_carpentry" ||
    url.hash
  )
    throw new Error(
      "Migration target is not the selected direct content database.",
    );
  return value;
}
