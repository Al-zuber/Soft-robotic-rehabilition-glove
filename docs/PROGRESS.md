# Project progress

## Completed planning

- Inspected the working tree and tracked files. The repository contained only the initial `README.md`. No existing `AGENTS.md`, app, firmware, or stored hardware notes were present. The hardware details in these documents come from the project brief.
- Added contributor guidance, a project plan, architecture, screen flow, and a proposed device contract for Saleh's review.

## Frontend foundation (`3b85817`)

- Established `frontend/` as the React, TypeScript, and Vite app and `backend/` as the future Supabase workspace. Reserved implementation folders will be added as needed. The original README heading was preserved.
- Built the shared layout and four bottom tabs, device setup, exercise configuration, active and summary previews, History with Progress and a session-detail route, Settings, account forms, and a not-found page.
- The exercise defaults to all three supported fingers and 10 repetitions. The design form accepts whole numbers from 1 to 30. These are UI defaults, with physical limits still to be defined by firmware. Preview links carry only finger selections and the repetition target.
- Stop opens the summary without sending a command. Preview counters are static, History and Progress use empty states, and the account forms only validate example input locally. Hardware mode is unavailable.

## Team handoff

- Added firmware, hardware and CAD workspaces with ownership guidance, a [branch workflow](TEAM_WORKFLOW.md), an [integration checklist](INTEGRATION_CHECKLIST.md) and a one-finger demonstration scope in the [protocol draft](DEVICE_PROTOCOL_DRAFT.md). These deliverables are documentation.
- Saleh can identify the board and tooling and begin independent firmware work while Alzuber develops the simulator and local persistence. Physical integration awaits joint protocol review and real-device checks.

- Handoff verification on Windows passed frontend lint, typecheck and production build. All 27 relative Markdown links resolved. No tracked frontend files changed. Phone, simulator and physical fixture tests were outside this documentation pass.

## Frontend foundation verification

- Installed npm dependencies with Node 24.12.0 and npm 11.6.2. `npm.cmd run lint`, `npm.cmd run typecheck`, and `npm.cmd run build` passed.
- Used a temporary Playwright runner with desktop Chrome to exercise all 13 routes at 320, 390, 768, and 1440 CSS pixels. Checked horizontal overflow, navigation clearance, and reachable content above the bottom tabs. Inspected mobile, tablet, and desktop screenshots.
- Checked invalid finger and repetition selections, settings carried through Preview and Edit setup, preview reload, Stop to summary, empty History and Progress, missing records, and invalid preview links. Login, signup, and reset validated locally with zero network submissions. Chrome reported no runtime errors.
- Narrow input focus was checked in Chrome. Actual iPhone Safari, the iPhone keyboard and safe areas, and Android browser behavior still require real-device verification.

## Phase 2. Simulator and local persistence

- Implemented on the local `develop-app` branch from `afb78df`. Alzuber owns the application work. The firmware contract remains a proposal for joint review with Saleh.
- Start validates the existing finger and repetition settings and reserves a session in IndexedDB. The simulator reports elapsed time and cumulative repetitions. Manual stop, target completion, simulated fault, simulated safety stop and interruption end the timer. The summary retains the configuration, timestamps, counters, reason and simulator events.
- Each repetition takes two seconds of simulated time. This is a UI testing convention. Counts describe software activity and carry no physical measurement or clinical interpretation.
- History exposes saved sessions and recoverable results awaiting Save. Home shows recent results. Progress counts saved sessions and completed simulated repetitions by local start date, including partial sessions.
- One random 128-bit ID follows the record through checkpoints and retries. A unique active index prevents simultaneous starts across tabs. Leaving the active screen or hiding the document interrupts and saves. After an abrupt closure, History or a new Start recovers a stale five-second lease at the last committed checkpoint. Missing time in the gap is excluded.
- Initial storage failure prevents start. A failed progress checkpoint interrupts the simulation. A failed final write preserves the result in memory for retry while the tab stays open. Browser profile, origin, quota and site-data retention govern local availability.

### Verification

- From `frontend/`, `npm.cmd run lint`, `npm.cmd run typecheck`, and `npm.cmd run build` passed. `npm.cmd test` passed all six browser tests with zero failures or uncaught page errors. All 24 relative Markdown links checked in the root guidance, README and shared documents resolved.
- The delayed-start test interrupted a pending reservation before the device ran, checked rejected configurations, and verified that concurrent saves of its ID left one record.
- Used Node 24.12.0 on Windows with headless desktop Chrome 158.0.8127.88 on loopback. The browser suite uses real IndexedDB and a temporary persistent profile to close Chrome fully, relaunch it, reopen a saved detail URL, and verify the recorded totals after reload.
- Exercised Configure → Start → automatic finish or manual Stop → Summary → Save → History, detail and Progress. Checked live time and counts, finger selection, interrupted navigation, loss of the final reload write, both simulator event types, duplicate starts across tabs, invalid input, and retries after injected storage errors.
- Checked horizontal overflow at 320 CSS pixels on setup and the active screen, at 1440 on session detail, and at 320, 390, 768 and 1440 on summary and Progress. These are desktop viewports. Actual iPhone Safari, Android Chrome, Home Screen mode and physical hand-model operation remain unverified.

## Phase 3. Accounts and cloud synchronization

**Status: Implemented with partial live verification. Phase 3 acceptance remains open.**

- Implemented on `develop-app` using the existing simulator and account screens. Supabase provides email/password sign-in, confirmation, recovery, password updates and sign-out. Guest mode works without configuration.
- IndexedDB v2 migrates Phase 2 rows to the guest profile. Account History, Progress and details use the current owner. A simulation keeps the owner captured at Start. Users can review and confirm a move of saved guest records and export finished records from the active profile.
- Sync defaults to off for each account on each browser. Enabled sync exchanges finished saved records. A conflicting cloud row keeps its first uploaded version, and a different local version remains available locally. Settings shows pending uploads, conflicts, connection state, failures and the last successful run.
- Added the `session_records` migration and rollback-only SQL tests for SELECT, INSERT, UPDATE, DELETE, idempotence, owner changes and anonymous access. The separate live integration command requires two confirmed Supabase accounts.

### Local verification

- On Windows with Node 24.22.2 and headless desktop Chrome 158.0.8127.108, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, and `npm.cmd test` passed. The browser suite passed 11 tests, including all six Phase 2 tests. Account checks covered confirmation and recovery callbacks, logout and cross-tab scope changes, v1 migration and explicit consent, offline saves, idempotent retries, downloads, conflicts, and an owner change during sync and an active run. Auth and Data API calls were intercepted in the browser tests.
- Checked account and Settings layouts at 320, 390, 768 and 1440 CSS pixels in desktop Chrome. All 31 relative documentation links resolved. A production build with a synthetic secret-format key confirmed that the rejected key and its accompanying project URL were absent from the bundle.
- PostgreSQL 16.15 passed the migration and rollback-only SQL tests over a loopback connection with local stand-ins for the Supabase Auth schema, roles and JWT helpers. This exercised actual PostgreSQL row-level security.
- During the initial implementation pass, Docker and the Supabase CLI were unavailable. `npm.cmd run test:supabase` stopped at its configuration check because the project URL, publishable key and two confirmed test accounts were unavailable at the time.

### Manual hosted verification — December 8, 2026

- Created the ReGrip Supabase project on the Free plan in Frankfurt and configured email authentication with an eight-character minimum password length.
- Installed Supabase CLI 3.5.0, linked the ReGrip project and successfully applied `20261208090000_session_records.sql`.
- Connected the frontend to the hosted project and successfully tested real account registration and exercise session cloud synchronization.
- Confirmed that repeated **Sync Now** operations created no duplicate database records.

### Remaining verification

- Live two-account isolation and RLS security checks remain pending. Alzuber deferred the two-account tests until the application is deployed online. Follow the [backend setup and test guide](../backend/README.md).
- Cross-device synchronization, password recovery and the remaining hosted authentication checks are pending.
- Real iPhone Safari and Android Chrome checks, including keyboard and touch behavior, remain pending.

## Phase 4. ReGrip PWA packaging and deployment preparation

**Status: Implemented locally. Deployed HTTPS and real-phone acceptance remain open.**

- Branded the app ReGrip with Team 05 attribution and added standalone manifest metadata, install icons and Settings guidance.
- The production service worker precaches the public app shell, including the separate Supabase SDK bundle. When Settings confirms readiness, ReGrip can open offline and use the existing IndexedDB simulator and records. Auth, database requests and email callback responses stay outside Cache Storage.
- Updates require user action to prepare and reload. The controls wait for the current exercise, local write, Auth flow or synchronization. Cache cleanup is limited to ReGrip’s app shell.
- Prepared only the frontend for Vercel Hobby and documented the deployment, exact production redirects and verification steps. Updated local Auth configuration for Supabase CLI 3.5.0. The Phase 3 hosted migration remains the one applied on December 8, 2026. See the [deployment guide](DEPLOYMENT.md).

### Local verification

- On Windows with Node.js 24.22.2 and headless desktop Chrome 158.0.8127.108, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` and `npm.cmd test` passed. All 15 browser tests passed, including the 11 existing tests and four PWA tests using production builds on loopback. The Vite worker build reports an upstream `inlineDynamicImports` deprecation warning.
- Verified valid manifest and decoded icon sizes, production rewrite and static responses, offline readiness after the worker precache, offline direct navigation and browser reopening, guest and account-scoped local records, reconnect sync, and private request exclusion from caches. Verified that a waiting update defers during exercise and that a user-controlled update retains the account and exercise records. The cloud calls in the new tests used a local test API.
- Checked Settings and account layouts at 320, 390, 768 and 1440 CSS pixels plus a desktop Chrome landscape viewport. Supabase CLI 3.5.0 accepted the local Auth configuration before its status check reached the missing container runtime.

### Remaining acceptance work

- Continue development on `develop-app`. Release the reviewed build from `main` over the stable Vercel HTTPS origin and configure exact production callbacks.
- On actual iPhone Safari and Android Chrome, verify installation, browser and standalone layouts, keyboard, offline launch, saved History and updates.
- Complete the Phase 3 hosted checks above, including the two-account isolation checks Alzuber deferred until deployment.
