import { retiredSubmissionResponse } from "@/lib/http/retired-submissions";
export const dynamic = "force-dynamic";
export function GET() {
  return retiredSubmissionResponse();
}
