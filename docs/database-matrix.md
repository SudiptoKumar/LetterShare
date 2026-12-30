# Letter Share database persistence matrix

Neon Postgres is the production store (`DATABASE_URL`); local JSON/memory
is demo only and labelled. Every row below is written through
`lib/store.ts` (or `lib/hints.ts` for credits) in both modes with the
same function signatures, and covered by `tests/persistence.test.mjs`
(write in one process, read back in a fresh process).

| Area | Table(s) | Notes |
|---|---|---|
| Account | `"user"` | Firebase uid unique, email unique case-insensitive |
| Username claim | `profiles`, `username_claims` | Current + previous names claimed atomically, advisory lock |
| Session | `"session"` | SHA-256 token hash only |
| Profile/settings | `profiles` | Display name, bio, avatar photo + preset `avatar_id`, pause/filter/messages |
| Preferences | `user_preferences` | Language, default theme/font/stamp, hint + replay defaults |
| Public/private post | `letters` | Theme, font, stamp, replay events, hint consent/meta, tags, views |
| Draft / sent / inbox / trash | `letters` status + `deleted_for` | Per-participant trash, atomic array update |
| Share / receipt token | `letters.share_token`, `receipt_token` | Rotate/revoke, unique |
| Post idempotency | `letters.client_request_id` | Unique per sender; retry returns same letter |
| Letter reply | `replies` | Identity choice + stamp |
| Comment + comment reply | `comments.parent_id` | Parent must belong to same letter; `client_request_id` unique per author |
| Comment reaction | `comment_reactions` | Desired-state, unique (comment, user, kind) |
| Letter reaction / save | `reactions`, `saves` | Desired-state, unique per user |
| Follow | `follows` | Desired-state, no self-follow, follower counts derived |
| Conversation / message | `conversations`, `messages` | Pair-unique conversation, atomic message + touch, per-participant delete |
| Notification | `notifications` | letter/reply/comment/reaction/message/report/follow/comment_reaction |
| Block / report | `blocks`, `reports` | User or guest sender-key block, admin resolve |
| Hint credits | `credit_accounts`, `credit_ledger`, `hint_reveals`, `ad_rewards` | Ledger audit, one reveal per user/letter, ad event idempotent |
| Rate limit | `rate_limits` | DB-backed fixed window shared across instances |

Migrations are idempotent (`IF NOT EXISTS` everywhere): fresh database
applies `db/schema.sql` once; existing database re-applies
`db/schema.sql` or runs `db/migrations/001` to `005` in order.
No seed/demo rows are inserted by schema or migrations.
