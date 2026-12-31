# Letter Share database

Two modes, chosen by environment:

- **Local demo mode** (no `DATABASE_URL`): the app uses a JSON file at
  `.data/db.json`, seeded on first run with labelled demo data (users
  `karn` / `demo`, password `demo1234`, Bangla and English letters). This is
  for development and preview only. It is not production storage, and the
  health endpoint says so.
- **Neon mode** (`DATABASE_URL` set): Postgres through the `pg` pool in
  `lib/store.ts`, using the tables in `schema.sql`.

## Applying the schema to Neon

1. Create the Neon project and database (owner step; no credentials in chat).
2. Put the connection string in the server environment as `DATABASE_URL`
   (see `.env.example`). Never commit it.
3. Nothing to apply by hand: on first database use the server auto-applies
   `db/schema.sql` + `db/migrations/001`-`007` (embedded in
   `lib/migrations.generated.ts`, regenerate with `npm run db:generate`
   after editing any `db/*.sql`) in one advisory-locked transaction,
   recording checksums in `schema_migrations`. Unchanged steps are
   skipped, changed steps re-apply idempotently, and missing expected
   tables trigger one full re-apply. Failure is a loud error; with
   `DATABASE_URL` set the app never falls back to demo/memory storage.

4. Check `GET /api/health` returns `{"mode":"neon","db":"ok"}` with
   `migrations.state: "migrated"` and the verified table list.

## Notes

- Login is Firebase Auth only; `"user"` is the Letter Share account in
  Neon, linked by `firebase_uid` (unique when present). Apply
  `db/migrations/001_firebase_auth.sql` once to an existing database
  before deploying the Firebase build. `password_hash` remains only for
  older temporary email/password accounts.
- Drafts are letters with `status='draft'`; the `drafts` view exposes them.
- Anonymous does not mean untraceable to the service: `sender_key` is a
  salted hash used only for blocking and rate limiting, and it is never
  returned to any client.
- Making someone an admin in production is a deliberate database update:
  `UPDATE "user" SET role='admin' WHERE email='...';` No admin is seeded in
  Neon mode.

## Migration (audit-fix additions)

`db/schema.sql` is idempotent and now includes everything: hint-credit
tables (merged from `db/hints.sql`, which remains a standalone idempotent
copy), `letters.font_id` / `deleted_for`, `messages.deleted_for`,
`conversations.deleted_for`, nullable `letters.share_token` (NULL =
revoked share link), the `inland` theme, `username_claims`, and
`rate_limits`.

Existing Neon databases migrate automatically on first database use after
deploy (see above); no manual `psql` step is needed.

Then check for duplicate previous usernames (the claims backfill keeps the
first claim; resolve any rows this returns by hand before relying on
previous-username redirects):

```sql
SELECT prev, count(DISTINCT user_id) AS owners
FROM profiles, unnest(previous_usernames) AS prev
GROUP BY prev HAVING count(DISTINCT user_id) > 1;
```

Notes:

- TLS is verified by default. Neon certificates verify against system
  roots; set `DATABASE_CA_CERT` (PEM) only for a custom CA, and
  `sslmode=disable` in `DATABASE_URL` only for local Postgres.
- Rate limits are DB-backed (`rate_limits`) when Neon is configured and
  in-memory in demo mode; responses carry `x-ratelimit-backend`.
  Prune old buckets occasionally:
  `DELETE FROM rate_limits WHERE window_start < now() - interval '2 days';`
- Avatar images are small validated data URLs in `profiles.avatar_url`
  (no external object storage).
- Set `LETTERSHARE_REQUIRE_DB=1` in production so the app refuses demo
  storage with an honest 503 if `DATABASE_URL` ever goes missing.

## Social persistence (migration 005)

Comment replies (`comments.parent_id`), comment reactions
(`comment_reactions`), follows (`follows`), per-account preferences
(`user_preferences`: language, default theme/font/stamp, hint and replay
defaults), and client idempotency keys (`letters.client_request_id`,
`comments.client_request_id`, unique per author) so a retried post or
comment never duplicates. Reactions, saves, follows and comment
reactions are desired-state writes: repeating the same request is a
no-op. Auto-migration applies `db/schema.sql` then migrations `001` to `007` in
order, all idempotent, on fresh and existing databases alike. No seed
rows anywhere.

## Share counter (migration 006)

`letters.shares` is the real saved share count, incremented only on an
actual share (native share completed, link copied, channel chosen, or
share card downloaded), never when the share sheet opens. The migration
also adds the by-sender public-letters index used by profile pages.

## Device model hint (migration 007)

`letters.device_model` is an optional sanitized model label captured only when the sender allows hints. It is revealed only through the paid hint flow and never contains an IP address or precise location.
