# Supabase backend workspace

Supabase provides ReGrip’s email/password Auth and an optional PostgreSQL copy of saved simulation sessions. The simulator and IndexedDB work without a Supabase project. The application uses a publishable key and authenticated user sessions. Keep secret keys, service-role keys, database passwords and test credentials untracked.

## Hosted ReGrip project

The ReGrip Free project in Frankfurt was configured, linked and migrated on December 8, 2026. The hosted migration `20261208090000_session_records.sql` has already been applied. The [progress log](../docs/PROGRESS.md) records the live registration and synchronization checks.

1. In the Supabase Dashboard, select the existing ReGrip project. Keep its database password in your password manager.
2. In **Authentication → Sign In / Providers → Email**, enable the Email provider and allow email signups. Turn on **Confirm email**. Under the Auth security settings, set the minimum password length to 8. Keep the default confirmation and reset templates with `{{ .ConfirmationURL }}` as the link. The hosted built-in sender delivers to organization team addresses and limits the project to two emails per hour with confirmation enabled. Use a team inbox or local Mailpit for email-flow checks. [Password-based Auth](https://supabase.com/docs/guides/auth/passwords) · [Test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows)
3. In **Authentication → URL Configuration**, keep the required localhost development redirects. Once the stable ReGrip HTTPS URL is known, set **Site URL** to that origin and add the exact production redirects in the table. For trusted LAN development testing, replace `LAPTOP_LAN_IP` with the laptop’s current address and add both paths if needed. Open the email link in the same browser profile and on the same origin that requested it so the PKCE verifier is available. See the [deployment guide](../docs/DEPLOYMENT.md). [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

   | Browser origin | Redirect URLs |
   | --- | --- |
   | `http://localhost:5173` | `http://localhost:5173/settings/confirm`, `http://localhost:5173/settings/update-password` |
   | `http://127.0.0.1:5173` | `http://127.0.0.1:5173/settings/confirm`, `http://127.0.0.1:5173/settings/update-password` |
   | `http://LAPTOP_LAN_IP:5173` | `http://LAPTOP_LAN_IP:5173/settings/confirm`, `http://LAPTOP_LAN_IP:5173/settings/update-password` |
   | `https://PRODUCTION_DOMAIN` | `https://PRODUCTION_DOMAIN/settings/confirm`, `https://PRODUCTION_DOMAIN/settings/update-password` |

4. In **Integrations → Data API**, keep the Data API enabled with `public` exposed. The commands below are the verified Windows CLI 3.5.0 workflow from `backend/` for linking and applying a future approved migration. Review the dry run and confirm the intended project before applying new migrations. [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations)

   ```powershell
   npx.cmd supabase login
   npx.cmd supabase link --project-ref YOUR_PROJECT_REF
   npx.cmd supabase db push --remote --dry-run
   npx.cmd supabase db push --remote
   ```

5. Copy the **Project URL** from **Connect** and the **Publishable key** (`sb_publishable_…`) from **Settings → API Keys**. Copy `frontend/.env.example` to `frontend/.env.local`, fill in the two values, and restart Vite. Vite exposes only the validated project origin and publishable key. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

## Local Supabase and verification

1. Use Supabase CLI 3.5.0 and start a container runtime. From `backend/`, run the commands below. `start` applies pending migrations on a fresh local stack. Local config enables signups globally with `auth.enable_signup`, the email provider with `auth.email.enabled`, and confirmations with `auth.email.enable_confirmations`. [Supabase CLI v3 migration guide](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3)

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
