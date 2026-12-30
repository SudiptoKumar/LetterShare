import { apiError } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Google sign-in runs through Firebase Auth in the browser
// (lib/firebase-client.ts) and finishes at POST /api/auth/firebase.
// There is no server-side Google endpoint to call.
function unavailable() {
  return apiError(
    "Google sign-in happens through Firebase on the sign-in page. Open /signin and choose Continue with Google.",
    501, { code: "use_firebase_client" });
}
export async function GET() { return unavailable(); }
export async function POST() { return unavailable(); }
