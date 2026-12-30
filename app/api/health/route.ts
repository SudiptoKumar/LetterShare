import { clientKeySecretSource, json } from "@/lib/auth";
import { healthCheck } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const h = await healthCheck();
  const secretSource = clientKeySecretSource();
  return json(
    {
      ok: h.dbOk,
      mode: h.mode,
      storage: h.storage,
      db: h.mode === "neon" ? (h.dbOk ? "ok" : "error") : "not-configured",
      productionReady: h.productionReady && secretSource === "env",
      migrations: {
        state: h.migrations.state,
        applied: h.migrations.applied,
        skipped: h.migrations.skipped,
        tables: h.migrations.tables,
        missingTables: h.migrations.missingTables,
        durationMs: h.migrations.durationMs,
        at: h.migrations.at,
        ...(h.migrations.error ? { error: h.migrations.error } : {}),
      },
      requireDb: h.requireDb,
      clientKeySecret: secretSource,
      label: h.mode === "neon"
        ? "Neon Postgres mode."
        : h.storage === "memory-demo"
          ? "DEMO mode: in-memory storage, resets on restart. Not production."
          : "DEMO mode: local file storage. Not production.",
      ...(h.warning ? { warning: h.warning } : {}),
      ...(secretSource === "ephemeral-process"
        ? { warningClientKey: "LETTERSHARE_CLIENT_KEY_SECRET not set: guest block/rate-limit keys use a per-process ephemeral secret and reset on restart." }
        : {}),
    },
    h.dbOk ? 200 : 503,
  );
}
