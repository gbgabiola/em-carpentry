// The policy for every page. Next.js inlines its bootstrap and page data
// scripts, so scripts still need 'unsafe-inline'; the other directives limit
// where an injected script could load from or send data to.
export function contentSecurityPolicy(authOrigin, apiOrigin) {
  for (const value of [authOrigin, apiOrigin])
    if (!/^https:\/\/[a-z0-9.-]+(?::\d{1,5})?$/.test(value))
      throw Error("Policy sources must be exact origins.");
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    // Owner photo previews are blob URLs; published photos may be on Cloudinary.
    "img-src 'self' data: blob: https://res.cloudinary.com",
    "font-src 'self'",
    `connect-src 'self' ${authOrigin} ${apiOrigin}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
