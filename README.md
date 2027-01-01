# SQL Practice Quiz

A short quiz for practising SQL, built to collect clean product events for analysis with DuckDB and dbt.

**Try it:** https://gdsrosa.github.io/sql-practice-quiz/

- 15 multiple-choice questions on joins, GROUP BY and HAVING, NULL handling, CTEs and window functions. Every "what does this query return?" answer is checked by running the query in DuckDB.
- Six typed events, sent only if the visitor accepts tracking. The [tracking plan](docs/tracking-plan.md) describes each one.
- The quiz works the same for people who decline.

## Run it

You need Node.js 24.

```sh
npm install && npm run dev
```

Without Supabase settings, events are logged to the browser console, and the footer has a **Download events as JSONL** button. Nothing is sent anywhere.

## Architecture

```mermaid
flowchart TB
  subgraph browser[Visitor's browser]
    quiz[Quiz] -->|each action| consent{Accepted<br/>tracking?}
    consent -->|yes| track["track()"]
    consent -->|no or not yet| nothing[Nothing stored or sent]
    track --> queue[(Queue in<br/>localStorage)]
  end
  subgraph supabase["Supabase (Ireland)"]
    api[REST API] -->|insert only| events[(events table)]
    job[Daily job] -->|deletes after 1 year| events
  end
  subgraph laptop[Analyst's computer]
    raw[Parquet files<br/>data/raw] --> analysis[DuckDB and dbt<br/>data/analysis]
  end
  pages[GitHub Pages] -->|serves the app| quiz
  queue -->|batches, with retries| api
  events -->|read-only analyst role| raw
```

The site is static and has no backend of its own. Four choices keep the data reliable:

- **One action, one event.** Events come from changes in the quiz state, not from React effects, so StrictMode and double clicks can't repeat them.
- **Batches never change once created.** The database saves a whole batch or none of it. If a reply is lost, the same batch is sent again, and a duplicate-key error means it was already saved.
- **The database checks every row.** It rejects unknown event names, oversized properties and malformed values.
- **The browser can only insert.** Row level security and column permissions stop the public key from reading, changing or deleting events, or setting `received_at`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app locally |
| `npm run check` | Type check, lint and app tests |
| `npm run test:db` | Tests the migration and data scripts in Supabase's Postgres image. Needs Docker |
| `npm run build` | Builds the site into `dist/` |
| `npm run data:export` | Exports events from Supabase to `data/raw/` and deletes expired exports |
| `npm run data:delete-visitor -- VISITOR_ID` | Deletes one visitor's events, after asking you to confirm |

## Supabase setup

1. Create a Supabase project. The region can't be changed later. If you don't use Ireland, update the privacy page in `src/components/PrivacyPage.tsx`.
2. Sign in, link this folder to the project and preview the migration:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push --dry-run --remote
   ```

3. Apply it with `npx supabase db push --remote`. This creates the `events` table, its access rules, the `analyst` role and the daily deletion job.
4. Copy `.env.example` to `.env.local` and add the project URL and **publishable** key. The build refuses secret keys.
5. To export events, set a password for the `analyst` role in the Supabase SQL Editor, then follow [data/README.md](data/README.md):

   ```sql
   alter role analyst with password 'A_LONG_RANDOM_PASSWORD';
   ```

Events sent from `npm run dev`, or from any page opened with `?test=1`, have `is_test = true`.

## Deployment

`.github/workflows/deploy.yml` runs all the tests on every pull request and every push to `main`. A push to `main` then deploys to GitHub Pages. To set it up in your own repository:

1. In **Settings > Pages**, set the source to **GitHub Actions**.
2. In **Settings > Secrets and variables > Actions > Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. They aren't secrets, because the browser needs both. The deployment stops if either is missing.
3. Put your own contact details on the privacy page.
4. Push to `main`.

## Project layout

```
src/quiz/        questions, quiz logic and sharing
src/consent/     the visitor's tracking choice
src/tracking/    events, ids, queue and sending
src/components/  screens, consent notice and privacy page
supabase/        migration and database tests
scripts/         event export and visitor deletion
data/            event exports and analysis
docs/            tracking plan
```

## Known limits

- Anyone can send made-up events that pass the checks, because the publishable key is public by design.
- Only people who accept tracking are recorded, and there is no page-view event, so the data can't show how many people visit without starting a quiz.
- Supabase pauses free projects after a week without activity. Events then wait in each visitor's browser until that person returns.
- Free projects have no automatic backups, so the exports are the only copy.
