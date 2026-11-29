---
name: studio-numbers
description: 'Read the numbers of a studio''s live posts with an analytics tool you have (vidIQ, a platform''s own analytics…) and record them in kovar ("update the numbers", "how did VID-12 do?", a scheduled numbers job). Read-only on that tool: never post, edit, upload, reply or change anything there.'
---

# Studio numbers

A studio records each live post's numbers at its checkpoints (hours after it went live; by default
24 hours, 3 days and 7 days). You read them with an **analytics tool connected to you** (an MCP
server such as vidIQ's, or a platform's own analytics), using **only its reading tools**, and record
them in kovar. Numbers a person typed are kept over yours, so never worry about overwriting them.

No analytics tool connected? Say so and stop: never guess a number.

## Steps

1. `studio_numbers_due` for the workspace: each item is a live post (platform, link, piece, post id)
   and the checkpoint (`hours`) that is due.
2. For each, read the post's numbers with your tool's **reading tools only**: find the post by its
   link (a YouTube id from `/shorts/<id>`, `watch?v=<id>` or `youtu.be/<id>`; on other platforms
   the account's posts, matched by link). Not found, or the platform isn't covered: skip it and say
   so at the end.
3. `studio_record_numbers` with the piece, post id, `hours`, what you read (views, likes; follows
   only when the tool gives the followers that post brought) and `source`: the tool's short name
   (e.g. `vidiq`), shown beside the numbers.
4. Finish with a short summary: what you recorded, what you skipped and why.

## Never

Use tools that publish, schedule, upload, reply to comments, edit videos or titles, or spend credits
generating anything. If a step would need one, stop and tell the user.
