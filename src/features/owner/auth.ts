import "./zod-config.ts";
import {
  BetterAuthVanillaAdapter,
  type BetterAuthVanillaAdapterInstance,
} from "@neon/auth/vanilla/adapters";
import { createAuthClient, type VanillaBetterAuthClient } from "@neon/auth";
import { httpsEndpoint, ownerApi } from "./api.ts";
let instance: VanillaBetterAuthClient | undefined;
export function ownerServices() {
  const authUrl = process.env.NEXT_PUBLIC_NEON_AUTH_URL;
  const apiUrl = process.env.NEXT_PUBLIC_CMS_API_URL;
  if (!authUrl || !apiUrl) throw new Error("Owner access is not configured.");
  instance ??= createAuthClient<BetterAuthVanillaAdapterInstance>(
    httpsEndpoint(authUrl),
    { adapter: BetterAuthVanillaAdapter() },
  );
  const auth = instance;
  const api = ownerApi(apiUrl, async () => {
    // The SDK can return its cached session envelope for /token; require a fresh JWT response.
    const result = await auth.token({
      fetchOptions: { headers: { "X-Force-Fetch": "true" } },
    });
    if (result.error || !result.data?.token) throw new Error("Sign in again.");
    return result.data.token;
  });
  return { auth, api };
}
