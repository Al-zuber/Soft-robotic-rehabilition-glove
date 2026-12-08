# ReGrip architecture

## Frontend

- Use React, TypeScript, Vite, React Router, and plain CSS in `frontend/`. App setup and routes live in `src/app/`, shared UI in `src/components/`, and screen-specific UI in `src/features/`. Device, session, and IndexedDB modules live in `src/services/`. The app creates one session controller per document.
- ReGrip’s standalone manifest and icons are emitted or copied by the Vite production build. Vercel serves the build from `frontend/`. Route rewrites cover the React Router paths and static files keep their own responses. See the [deployment guide](DEPLOYMENT.md).
- The controller moves from idle to starting, then running after the initial checkpoint commits, then ended on a terminal simulator report. A rejected start returns to idle. A new run requires a deliberate Start. On reload, recover an interrupted record when a local session was in progress. Physical state requires device reconciliation and a new deliberate start before motion.

## Local persistence and cloud

- Use IndexedDB for session records and in-progress checkpoints. Create a stable session ID before starting. Save the selected exercise and fingers, mode, start time, elapsed duration, completed repetition count, completion reason, and reported safety-stop events. A record can include zero reported events even when device status was unavailable. Show missing confirmation explicitly.
- One IndexedDB row follows each stable ID from start to summary and save. A unique active index arbitrates competing starts. Running sessions checkpoint each elapsed second. Navigation, page hiding, and reload request an interruption. After abrupt closure the next history read or start can recover a five-second-old heartbeat at its last committed counters. Recovery never starts a device.
- Finished results await Save and remain accessible from History. Interruptions save automatically. Progress counts saved rows by local start date.
- Finalize the local record for summary and history, and surface a storage error if saving fails. Use persisted checkpoints to recover an interrupted record and retain the latest available progress. A reload cannot determine what physical motion occurred during the gap.
- IndexedDB v2 copies v1 rows into the guest profile in a single upgrade transaction. Records use `[owner, id]` and one browser-origin-wide active index. Start captures the owner before reserving the checkpoint. Account changes isolate History, Progress and summaries immediately. If the account changes during a run, the stop control can still end it under its original owner.
- Supabase Auth uses email and password with PKCE links for confirmation and recovery. The SDK restores auth and propagates changes across tabs. The current account owns local History and Progress. An explicit confirmation moves the reviewed set of saved guest sessions in a single transaction.
- Sync defaults to off per browser and account. Eligible local records are finished and saved. Enabled sync runs on sign-in, saved results, reconnection or **Sync now**. Each run uses an account-scoped token and cancels queued requests and local merges on account change. The simulator has no cloud dependency.
- The database uses `(owner_id, session_id)` for idempotent inserts. The first committed cloud row wins for a conflicting ID. A different saved local row stays intact, gets a conflict marker, and is excluded from upload retries. A fresh browser downloads the cloud version. The [backend guide](../backend/README.md) covers configuration and retention.

## Offline shell and updates

- `vite-plugin-pwa` injects the production asset list into the Workbox precache. The published shell includes HTML, both app and Supabase bundles, styles, the manifest and local icons. ReGrip reports offline readiness after the controlling worker checks the precache. Ordinary Vite development has no worker registration.
- Known app navigations use the versioned cached shell, including local detail URLs. Supabase traffic and email callback navigations go directly to the network. Callback queries reach the original route without creating Cache Storage entries. IndexedDB remains the local session store and each browser origin has its own records.
- An installed update waits for a user action. ReGrip defers the update and reload controls during runs, pending writes, Auth callbacks and sync. Preparing an update activates the new worker, which removes obsolete ReGrip precache entries. Reload is a separate action in each tab.

## Device interface

- The typed adapter exposes capabilities, status, start, stop, and progress/end reports. The simulator uses a monotonic clock, two seconds per repetition, and explicit fault and safety-stop test controls. This cadence is a software test setting.
- A future physical adapter will use a validated local connection between the phone and the ESP32. Hardware notes supplied for planning identify an ESP32 and PCA9685 servo driver. The exact board, present firmware, sensors, and protocol remain unconfirmed. See the [device contract draft](DEVICE_PROTOCOL_DRAFT.md).
- Physical limits, loss-of-connection handling, and safe stop must work without the app, Wi-Fi, or Supabase. Display physical stop confirmation only when the device reports it. Keep commanded targets separate from any confirmed sensor readings.

## Repository layout

Alzuber owns the frontend and backend. The cross-platform, mobile-first PWA targets iOS and Android, with iPhone first for design and testing. The firmware, hardware and CAD directories currently contain guidance only. Musa leads mechanical design with CAD contributions from Alzuber. Berk coordinates electrical testing and integration, and Soad owns biomedical research, ergonomics, safety requirements and validation. See the [team workflow](TEAM_WORKFLOW.md) for ownership and the [integration checklist](INTEGRATION_CHECKLIST.md) for verification stages.

| Path | Contents |
| --- | --- |
| `frontend/` | ReGrip UI, browser tests in `src/test/`, install icons in `public/icons/`, and Vercel project configuration. |
| `frontend/src/services/` | `device/`, `session/`, `storage/`, `cloud/`, and `pwa/` modules. |
| `backend/supabase/migrations/` | PostgreSQL schema, ownership constraints and access policies. |
| `firmware/` | ESP32 firmware owned by Saleh |
| `hardware/` | Board, wiring, and bench-test records |
| `cad/` | Hand-model and glove design files |
| `docs/` | Planning documents and project status |
