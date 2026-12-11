// Isolated sample records accepted only by the loopback fixture server.
import { syntheticSession } from "../src/test/browser/owner-session.ts";
const ownerSessions = new Map(
  ["populated", "empty", "unavailable"].map((state) => {
    const session = syntheticSession(true, state);
    return [session.access_token, { session, state }];
  }),
);
const outsiderSession = syntheticSession(false);
const enquiries = Array.from({ length: 25 }, (_, index) => ({
  id: `40000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  name: `Synthetic enquiry ${String(index + 1).padStart(2, "0")}`,
  contact_method: "email",
  contact_details: "synthetic-visitor@example.test",
  description: "Synthetic private enquiry for isolated owner browser checks.",
  suburb: "",
  status: index < 21 ? "new" : index < 23 ? "reviewed" : "closed",
  created_at: "2026-01-01T00:00:00Z",
  closed_at: index >= 23 ? "2099-01-01T00:00:00Z" : null,
  retention_expires_at: index >= 23 ? "2099-04-01T00:00:00Z" : null,
}));
const reviewerNames = [
  "Olivia Bennett",
  "Daniel Hart",
  "Priya Shah",
  "Liam Cooper",
  "Grace Wilson",
  "Ethan Clarke",
  "Amelia Ross",
  "Noah Martin",
  "Isla Turner",
  "Jack Mitchell",
  "Chloe Adams",
  "Lucas Ward",
  "Sophie Evans",
  "Henry Collins",
  "Mia Walker",
  "Leo Harris",
  "Emily Scott",
  "Oscar Reed",
  "Charlotte King",
  "Thomas Green",
  "Ava Brooks",
  "William Lee",
  "Zoe Parker",
  "James Carter",
  "Ruby Phillips",
];
const feedbackSamples = [
  "The sticking back door now closes smoothly, and the new timber trim matches the hallway.",
  "The pantry shelves fit neatly around the existing pipework. The kitchen was left clean and tidy.",
  "Loose decking boards were replaced carefully and the gate was adjusted so it opens properly.",
  "The hallway storage makes better use of a narrow space, with a neat finish around the skirting.",
];
const reviews = Array.from({ length: 25 }, (_, index) => ({
  id: `50000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  display_name: reviewerNames[index],
  body: feedbackSamples[index % feedbackSamples.length],
  rating: index % 2 ? 4 : null,
  source: index % 2 ? "website" : "facebook",
  source_url:
    index % 2
      ? null
      : "https://www.facebook.com/EMscarpentryworks/posts/synthetic-fixture",
  consent: true,
  status: index < 21 ? "pending" : index < 23 ? "approved" : "rejected",
  created_at: "2026-01-01T00:00:00Z",
  retention_started_at:
    index >= 21 && index < 23 ? null : "2099-01-01T00:00:00Z",
  retention_expires_at:
    index >= 21 && index < 23 ? null : "2099-01-31T00:00:00Z",
}));
function respond(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value));
}
export function serveOwnerFixture(request, response, url) {
  const token = request.headers.authorization?.replace(/^Bearer /, "");
  const fixture = ownerSessions.get(token);
  const session =
    fixture?.session ??
    (token === outsiderSession.access_token ? outsiderSession : null);
  if (url.pathname === "/auth/v1/user" && request.method === "GET") {
    respond(
      response,
      session ? 200 : 401,
      session?.user ?? { message: "Synthetic unauthenticated request" },
    );
    return true;
  }
  if (url.pathname === "/rest/v1/rpc/is_admin" && request.method === "POST") {
    respond(response, session ? 200 : 401, !!fixture);
    return true;
  }
  if (url.pathname === "/rest/v1/reviews" && request.method === "PATCH") {
    if (!fixture) {
      respond(response, 403, { message: "Owner access required" });
      return true;
    }
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      try {
        if (body.length > 16000) throw new Error();
        const input = JSON.parse(body);
        const row = reviews.find(
          (value) => `eq.${value.id}` === url.searchParams.get("id"),
        );
        if (!row?.consent || row.source !== "facebook") {
          respond(response, 403, { message: "Testimonial cannot be edited" });
          return;
        }
        for (const key of Object.keys(input))
          if (
            ![
              "display_name",
              "body",
              "source_url",
              "consent",
              "status",
              "source",
              "rating",
            ].includes(key)
          )
            throw new Error();
        Object.assign(row, input);
        respond(response, 200, { id: row.id });
      } catch {
        respond(response, 422, { message: "Invalid sample update" });
      }
    });
    return true;
  }
  if (
    !["/rest/v1/enquiries", "/rest/v1/reviews"].includes(url.pathname) ||
    !["GET", "HEAD"].includes(request.method)
  )
    return false;
  if (!session) {
    if (url.pathname.endsWith("/reviews")) return false;
    respond(response, 401, { message: "Synthetic owner membership required" });
    return true;
  }
  if (!fixture) {
    respond(response, 403, { message: "Synthetic owner membership required" });
    return true;
  }
  let rows = url.pathname.endsWith("/enquiries") ? enquiries : reviews;
  if (fixture.state === "empty") rows = [];
  const status = url.searchParams.get("status");
  if (status) rows = rows.filter((row) => `eq.${row.status}` === status);
  if (request.method === "HEAD") {
    if (
      fixture.state === "unavailable" &&
      url.pathname.endsWith("/enquiries")
    ) {
      response.writeHead(503);
      response.end();
      return true;
    }
    response.writeHead(200, {
      "Content-Range": `*/${rows.length}`,
      "Content-Type": "application/json",
    });
    response.end();
    return true;
  }
  rows = [...rows].sort((a, b) => b.id.localeCompare(a.id));
  const offset = Number(url.searchParams.get("offset") || 0);
  const limit = Number(url.searchParams.get("limit") || rows.length);
  respond(response, 200, rows.slice(offset, offset + limit));
  return true;
}
