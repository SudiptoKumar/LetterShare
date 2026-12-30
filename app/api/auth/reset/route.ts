import { apiError } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Password reset mail is sent by Firebase Auth from the browser
// (sendPasswordResetEmail in lib/firebase-client.ts) and the letter opens
// the custom handler at /auth/action. No reset mail is sent from here.
export async function POST() {
  return apiError(
    "Password reset happens through Firebase on the sign-in page. Open /signin?mode=reset. No email was sent by this endpoint.",
    501, { code: "use_firebase_client" });
}
