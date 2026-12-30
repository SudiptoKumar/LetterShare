import { apiError, getSessionUser, json, publicProfile, readJson, storageGuard } from "@/lib/auth";
import { getLetterById, getProfileByUserId, getReport, listReports, resolveReport, updateLetter } from "@/lib/store";
import { redactLetterForRecipient } from "@/lib/validate";

export const dynamic = "force-dynamic";

async function requireAdmin(req: Request) {
  const session = await getSessionUser(req);
  if (!session) return { error: apiError("Sign in first.", 401), session: null };
  if (session.user.role !== "admin") return { error: apiError("Admin only.", 403), session: null };
  return { error: null, session };
}

export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const { error } = await requireAdmin(req);
  if (error) return error;
  const url = new URL(req.url);
  const status = url.searchParams.get("status") ?? undefined;
  const reports = await listReports(status);
  const views = await Promise.all(reports.map(async (r) => {
    const letter = await getLetterById(r.letterId);
    // Admin moderation view: letter content is shown so it can be judged,
    // but an anonymous sender's identity is still not attached here.
    const sender = letter?.identity === "visible" && letter.senderId
      ? await getProfileByUserId(letter.senderId) : null;
    return {
      ...r,
      letter: letter
        ? redactLetterForRecipient(letter, { senderProfile: sender ? publicProfile(sender) : null })
        : null,
    };
  }));
  return json({ reports: views });
}

export async function PATCH(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const { error, session } = await requireAdmin(req);
  if (error || !session) return error!;
  const body = await readJson(req);
  const id = typeof body.id === "string" ? body.id : "";
  const status = body.status === "dismissed" ? "dismissed" : "resolved";
  const report = await getReport(id);
  if (!report) return apiError("Report not found.", 404);
  if (body.action === "hide-letter") await updateLetter(report.letterId, { status: "hidden" });
  const updated = await resolveReport(id, status, session.user.id);
  return json({ report: updated });
}
