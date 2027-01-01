# data

Where the analysis of the quiz events takes place.

- `raw/`: untouched event exports. Ignored by git because they contain visitor IDs.
- `analysis/`: DuckDB and dbt work. SQL is committed; `.duckdb` files are ignored.

## Export events from Supabase

Set up once:

1. Give the `analyst` role a password, as described in the main README.
2. Copy `data/.env.example` to `data/.env`.
3. In Supabase, open **Connect** and copy the **session pooler** host and port. The user is `analyst.` followed by your project ref.

Then run this whenever you want the latest events:

```sh
npm run data:export
```

It writes a new file to `raw/`, named with the UTC date and time. If that succeeds, it deletes any older export that holds events over 1 year old.

Each file is a full copy of the table, not only the new events. Query the newest file, not all of them together, or events will be counted more than once.

```sql
SELECT event_name, count(*)
FROM 'data/raw/events_2027-01-31_100000.parquet'
WHERE NOT is_test
GROUP BY event_name;
```

`properties` is exported as JSON text. Read one value with `->>` and give it a type:

```sql
SELECT
  properties->>'question_id' AS question_id,
  avg((properties->>'is_correct')::BOOLEAN::INTEGER) AS share_correct,
  median((properties->>'time_to_answer_ms')::INTEGER) AS median_ms
FROM 'data/raw/events_2027-01-31_100000.parquet'
WHERE event_name = 'question_answered' AND NOT is_test
GROUP BY question_id;
```

## Weekly export

`scripts/weekly-export.sh` runs the export, tries again if it fails, and shows a macOS notification if it still fails after 3 attempts. On the site owner's Mac, `~/Library/LaunchAgents/com.gdsrosa.sql-quiz-export.plist` runs it every Monday at 10:00, or when the Mac next wakes. If the Mac is switched off at that time, that week is skipped. Results go to `data/export.log`.

```sh
# Run it now
launchctl kickstart gui/$(id -u)/com.gdsrosa.sql-quiz-export
# Stop the weekly export
launchctl bootout gui/$(id -u)/com.gdsrosa.sql-quiz-export
rm ~/Library/LaunchAgents/com.gdsrosa.sql-quiz-export.plist
```

If you move the project folder, update the paths in that file.

## Deleting data

The privacy page promises that events are deleted after 1 year. A daily job does this in the database, and the export script does it here.

When someone asks for their data to be deleted:

1. Ask them to decline tracking first, or their browser will keep sending events with the same ID.
2. Run this with their visitor ID. It shows what it found and asks you to confirm.

   ```sh
   npm run data:delete-visitor -- VISITOR_ID
   ```

It deletes their events from Supabase and from every export file in `raw/`. You need to be signed in with `npx supabase login` and have the project linked.

Neither script changes databases you build in `analysis/`. Rebuild those from the newest export after events are deleted.
