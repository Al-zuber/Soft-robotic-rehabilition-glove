# Companion app architecture

## Frontend

- Use React, TypeScript, Vite, React Router, and plain CSS in `frontend/`. App setup and routes live in `src/app/`, shared UI in `src/components/`, and screen-specific UI in `src/features/`. Device, session, and IndexedDB modules live in `src/services/`. The app creates one session controller per document.
- The current foundation provides a responsive browser entry point. The later PWA phase adds a manifest, Home Screen icons, and service-worker caching. Verify installation and offline behavior on the intended secure origin.
- The controller moves from idle to starting, then running after the initial checkpoint commits, then ended on a terminal simulator report. A rejected start returns to idle. A new run requires a deliberate Start. On reload, recover an interrupted record when a local session was in progress. Physical state requires device reconciliation and a new deliberate start before motion.

## Local persistence and cloud

- Use IndexedDB for session records and in-progress checkpoints. Create a stable session ID before starting. Save the selected exercise and fingers, mode, start time, elapsed duration, completed repetition count, completion reason, and reported safety-stop events. A record can include zero reported events even when device status was unavailable. Show missing confirmation explicitly.
- One IndexedDB row follows each stable ID from start to summary and save. A unique active index arbitrates competing starts. Running sessions checkpoint each elapsed second. Navigation, page hiding, and reload request an interruption. After abrupt closure the next history read or start can recover a five-second-old heartbeat at its last committed counters. Recovery never starts a device.
- Finished results await Save and remain accessible from History. Interruptions save automatically. Progress counts saved rows by local start date.
- Finalize the local record for summary and history, and surface a storage error if saving fails. Use persisted checkpoints to recover an interrupted record and retain the latest available progress. A reload cannot determine what physical motion occurred during the gap.
- After local persistence, use Supabase Auth and PostgreSQL for accounts and optional record sync. Store schema and row-level security migrations in `backend/supabase/migrations/`. Scope cloud reads and writes to the authenticated owner and local views to the active local or signed-in profile. Require explicit account association before syncing pre-sign-in records.
- Use the stable session ID with the owner as the cloud idempotency key. Retry failed uploads when signed in and online. Cloud availability must never gate stopping a session. Keep Supabase credentials and privileges appropriate to a browser client.

## Device interface

- The typed adapter exposes capabilities, status, start, stop, and progress/end reports. The simulator uses a monotonic clock, two seconds per repetition, and explicit fault and safety-stop test controls. This cadence is a software test setting.
- A future physical adapter will use a validated local connection between the phone and the ESP32. Hardware notes supplied for planning identify an ESP32 and PCA9685 servo driver. The exact board, present firmware, sensors, and protocol remain unconfirmed. See the [device contract draft](DEVICE_PROTOCOL_DRAFT.md).
- Physical limits, loss-of-connection handling, and safe stop must work without the app, Wi-Fi, or Supabase. Display physical stop confirmation only when the device reports it. Keep commanded targets separate from any confirmed sensor readings.

## Repository layout

Alzuber owns the frontend and backend. The cross-platform, mobile-first PWA targets iOS and Android, with iPhone first for design and testing. The firmware, hardware and CAD directories currently contain guidance only. Musa leads mechanical design with CAD contributions from Alzuber. Berk coordinates electrical testing and integration, and Soad owns biomedical research, ergonomics, safety requirements and validation. See the [team workflow](TEAM_WORKFLOW.md) for ownership and the [integration checklist](INTEGRATION_CHECKLIST.md) for verification stages.

| Path | Contents |
| --- | --- |
| `frontend/` | Companion app. Styles in `src/styles/`, shared types in `src/types/`, future PWA assets in `public/`, and browser tests in `src/test/`. |
| `frontend/src/services/` | `device/`, `session/`, and `storage/` modules. Cloud access is planned. |
| `backend/supabase/migrations/` | Future database schema and access policies |
| `firmware/` | ESP32 firmware owned by Saleh |
| `hardware/` | Board, wiring, and bench-test records |
| `cad/` | Hand-model and glove design files |
| `docs/` | Planning documents and project status |
