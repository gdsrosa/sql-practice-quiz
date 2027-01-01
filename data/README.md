# data

Where the analysis of the quiz events takes place.

- `raw/`: untouched event exports. Ignored by git because they contain visitor IDs.
- `analysis/`: DuckDB and dbt work. SQL is committed; `.duckdb` files are ignored.

## Export events from Supabase

You need the [DuckDB CLI](https://duckdb.org/docs/installation/) and the `analyst` role's password.

1. Copy `data/.env.example` to `data/.env`.
2. In Supabase, open **Connect** and copy the **session pooler** host and port. The user is `analyst.` followed by your project ref.
3. From the project folder, run:

```sh
(
  set -a; . data/.env; set +a
  duckdb -c "
    INSTALL postgres; LOAD postgres;
    ATTACH '' AS quiz (TYPE postgres, READ_ONLY);
    COPY (FROM quiz.public.events ORDER BY occurred_at)
      TO 'data/raw/events_$(date +%F).parquet';
  "
)
```

Each file is a full copy of the table, not only the new events. Query the newest file, not all of them together, or events will be counted more than once.

```sql
SELECT event_name, count(*)
FROM 'data/raw/events_2027-01-31.parquet'
WHERE NOT is_test
GROUP BY event_name;
```

`properties` is exported as JSON text. Read one value with `->>` and give it a type:

```sql
SELECT
  properties->>'question_id' AS question_id,
  avg((properties->>'is_correct')::BOOLEAN::INTEGER) AS share_correct,
  median((properties->>'time_to_answer_ms')::INTEGER) AS median_ms
FROM 'data/raw/events_2027-01-31.parquet'
WHERE event_name = 'question_answered' AND NOT is_test
GROUP BY question_id;
```

## Deleting old data

The privacy page promises that events are deleted after 1 year. A daily job does this in the database, but not here:

- Delete export files once they contain events older than 1 year, and rebuild any DuckDB database made from them.
- If someone asks for their data to be deleted, remove their `visitor_id` from the database and from these files.
