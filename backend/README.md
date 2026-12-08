# Supabase backend workspace

Supabase provides email/password Auth and an optional PostgreSQL copy of saved simulation sessions. The simulator and IndexedDB work without a Supabase project. The application uses a publishable key and authenticated user sessions. Keep secret keys, service-role keys, database passwords and test credentials untracked.

## Hosted setup for Alzuber

1. In the Supabase Dashboard, select the Team 05 Free project or create a project on the Free plan. Keep its database password in your password manager.
2. In **Authentication → Sign In / Providers → Email**, enable the Email provider and allow email signups. Turn on **Confirm email**. Under the Auth security settings, set the minimum password length to 8. Keep the default confirmation and reset templates with `{{ .ConfirmationURL }}` as the link. The hosted built-in sender has test-only recipient and rate limits. Use an authorized team inbox for email-flow checks or use local Mailpit. [Password-based Auth](https://supabase.com/docs/guides/auth/passwords) · [Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows)
3. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:5173` for this development project. Add the exact redirect URLs below for the origins used in testing. For trusted LAN testing, replace `LAPTOP_LAN_IP` with the laptop's current address and add both paths. Open confirmation and recovery emails in the same browser profile and on the same origin used to request them. [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

   | Browser origin | Redirect URLs |
   | --- | --- |
   | `http://localhost:5173` | `http://localhost:5173/settings/confirm`, `http://localhost:5173/settings/update-password` |
   | `http://127.0.0.1:5173` | `http://127.0.0.1:5173/settings/confirm`, `http://127.0.0.1:5173/settings/update-password` |
   | `http://LAPTOP_LAN_IP:5173` | `http://LAPTOP_LAN_IP:5173/settings/confirm`, `http://LAPTOP_LAN_IP:5173/settings/update-password` |

4. In **Integrations → Data API**, enable the Data API and keep `public` in the exposed schemas. From `backend/`, apply the versioned migration to the intended project with the CLI. After reviewing the dry run, push the migration once. This records the version in Supabase migration history. [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations)

   ```powershell
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push --dry-run
   supabase db push
   ```

5. Copy the **Project URL** from **Connect** and the **Publishable key** (`sb_publishable_…`) from **Settings → API Keys**. Copy `frontend/.env.example` to `frontend/.env.local`, fill in the two values, and restart Vite. Vite exposes only the validated project origin and publishable key. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

## Local Supabase and verification

1. Install the Supabase CLI and start a Docker-compatible container runtime. From `backend/`, run the commands below. `start` applies pending migrations on a fresh local stack. The configuration enables local confirmation email. [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)

   ```powershell
   supabase start
   supabase migration up --local
   supabase test db
   ```

2. Use the local URL (`http://127.0.0.1:54321` by default) and the **Publishable** key reported by `supabase status` in `frontend/.env.local`. From `frontend/` run `npm.cmd ci` and `npm.cmd run dev -- --port 5173 --strictPort`. Request signup for two test addresses and confirm the emails through local Mailpit (`http://127.0.0.1:54324` by default). Check invalid-password errors, reload while signed in, then verify sign-out, reset email and password update. With a hosted project, two confirmed disposable accounts can also be created in **Authentication → Users → Add user → Create new user** for isolation testing. Verify the email flow separately through signup and reset.
3. Add `GLOVE_TEST_EMAIL_A`, `GLOVE_TEST_PASSWORD_A`, `GLOVE_TEST_EMAIL_B` and `GLOVE_TEST_PASSWORD_B` to the ignored `frontend/.env.local` or supply them as process environment variables. Run `npm.cmd run test:supabase` from `frontend/`. It signs in both accounts, checks owner and anonymous permissions through the Data API, retries a duplicate upload, and removes its own test rows. The SQL suite exercises role and RLS behavior in a rolled-back transaction.
4. For an end-to-end sync check, save a guest simulation and sign in as A. Confirm that History is empty until you explicitly associate the guest record. Enable sync and check **Pending uploads** and **Last successful sync**. Open a separate browser profile, sign in as A and enable sync to see the downloaded record. Sign in as B and confirm A's history and detail link are unavailable. With the app open, save another session offline and reconnect to verify upload. Use `supabase stop` from `backend/` when finished with the local stack.

## Data and retention

- `public.session_records` uses `(owner_id, session_id)` for identity. A foreign key references `auth.users`. RLS covers SELECT, INSERT, UPDATE and DELETE with `auth.uid()`. The session and owner IDs are immutable. Anonymous traffic has zero grants on the table.
- Uploads include finished, saved account records. The first committed cloud row stays canonical for an ID. If a browser holds a different saved record for the same ID, that record stays in IndexedDB and Settings flags a conflict. A browser without a local copy downloads the canonical row.
- Turning sync off or signing out leaves local and cloud copies in place. Settings exports the current profile’s finished local records, including results awaiting Save. Clearing site data via browser settings removes local records, preferences and saved sign-in for every profile on that origin. Enabling sync afterward can download any retained cloud copies.
- Phase 3 provides no per-session delete control. Cloud data stays until removed in Supabase or its owner is deleted, which cascades to that owner's cloud rows. Supabase administration does not remove IndexedDB copies from browsers. Coordinate cloud-side deletion with removal of any pending local copies on other browsers before re-enabling sync.
