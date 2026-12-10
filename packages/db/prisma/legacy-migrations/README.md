# Archived migrations

These migrations belong to the former monolithic application schema. That schema was intentionally pruned from this standalone Traffic Director package in commit `256fce3`; the archived migrations depend on models that are not part of this package or its database.

Do not run these files with the Traffic Director Prisma schema. The active migration history starts with `20260901000000_td_live_schema_baseline`, which represents the live Traffic Director schema, followed by the pixel and form migrations.
