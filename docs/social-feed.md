# Social letter feed

Old LetterShare code was read as plain text only. Its feed pattern:

- Tabs: All, Following, Trending. Following was fake in old code (same query as All); Trending sorted by view count.
- Post card: avatar, author name, headline, full date, own-post edit/delete menu, letter title/salutation/body/closing/signature, footer reaction popover, comment button with count, bookmark, share menu. Comments expanded inside the card.
- Reactions: one popover, six kinds (Love, Like, Inspiring, Joy, Moving, Insightful), total count on the trigger, selected kind highlighted, one reaction per user.
- Comments: avatar, name, relative time, bubble, heart like with count, reply with quoted content, nested replies, edit/delete/report. Letter page repeated the card, then comment count, composer with avatar, comment list.
- Share: download image, Facebook, Twitter, WhatsApp, native image share. Save: bookmark toggle with toast.

Current Letter Share keeps the social pattern, Bengali paper skin:

- Tabs All / Following / Trending are real. Following filters to followed visible authors. Trending ranks real views, reactions, and comments.
- Post card: preset/uploaded avatar, display name, `@username`, relative time, Follow/Following, themed letter paper with stamp, activity summary (reactions, comments, reads), four reaction buttons with counts and selected state, Comments with count expanding the thread, Share sheet, Save.
- Reactions stay the current four database kinds: love, like, sad, wow. Desired-state writes, so retries never flip twice. Multiple kinds may be selected, matching the Neon schema.
- Comments: avatar, display name, `@username`, date, bubble, four reactions with counts, Reply with reply count, nested replies, idempotent posting.
- Letter page: same author bar, follow, summary, reaction row, comment/share/save/report actions, comments section.
- Loading: post and comment skeletons in final layout, no generic spinner card.
- Not copied from old code: violet glass/gradient skin, fake Following tab, headline field, edit/delete menu on feed cards, six reaction kinds, image-only share menu. Current share sheet and stamp/theme system stay.
