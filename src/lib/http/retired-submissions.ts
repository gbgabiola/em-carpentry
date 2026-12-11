// Retired endpoints never read a body, issue credentials or contact the backend.
export function retiredSubmissionResponse() {
  return Response.json(
    {
      error:
        "Website submissions are no longer available. Please contact the business by phone, email or Facebook.",
    },
    {
      status: 410,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
