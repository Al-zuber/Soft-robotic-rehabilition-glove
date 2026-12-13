# ReGrip · Team 05 project plan

ReGrip targets iPhone first, with Android and desktop browser support. Phase 4 packages it for Home Screen installation and offline use from a secure origin. Use React, TypeScript, Vite, IndexedDB, Supabase Auth/PostgreSQL, and Vercel Hobby for the planned HTTPS deployment.

Alzuber owns the app, data, and UI. Saleh owns ESP32 firmware. The physical prototype is limited to the thumb, index, and middle fingers on a hand model.

## Phases and acceptance criteria

| Phase | Scope | Acceptance criteria |
| --- | --- | --- |
| 0. Project documentation | Requirements, architecture, screen flow, device draft, and progress | All six documents agree on scope, state, and hardware gates. Existing work is preserved. |
| 1. Frontend foundation and design | Responsive routes, exercise configuration, session and summary previews, empty history and progress, and account forms | A valid setup opens a labelled preview with the chosen settings. Stop opens a labelled summary. History remains empty. Verify routes, forms, and narrow and wide layouts. |
| 2. Simulator and local persistence | Typed simulated device, session transitions, IndexedDB, and record-driven history and charts | Configure, start, stop or finish, save, and reopen a session after reload. Verify interruption, faults, and reported safety-stop events. |
| 3. Accounts and synchronization | Supabase email/password Auth, guest mode, profile-scoped IndexedDB, explicit guest association, and optional cloud sync | Local recording works without cloud access. Retries produce one cloud row per owner and session. Verify email confirmation, recovery and two-account/anonymous access against real Supabase before acceptance. |
| 4. PWA packaging and real-device tests | ReGrip branding, manifest, icons, service worker, safe updates, and Vercel HTTPS preparation | Verify the production build locally, then deploy over HTTPS and verify installation, offline launch, local records, and updates on iPhone Safari and Android Chrome. |
| 5. Connectivity and hand-model pilot | Confirm hardware and firmware, test the local connection, and integrate an approved contract | Saleh confirms the board, firmware, sensors, safety limits, and contract. A real iPhone reaches the ESP32 from the intended PWA context. A supervised hand-model run verifies the independent safeguards before physical mode is enabled. |

## Record requirements

Each record includes elapsed duration, completed repetitions, mode (`simulation` or `physical`), completion reason, and safety-stop events reported by that mode. Summaries and activity charts derive from saved records and identify the record mode. Commanded servo targets and sensor measurements remain distinct.

## Open decisions

- **Firmware and safety:** Saleh to confirm current firmware, exact ESP32 board variant, PCA9685 configuration, available sensors, and the device-owned limits and stop/reset behavior. Agree on exercise definitions and physical repetition counting before the pilot.
- **Transport:** Evaluate candidate transports on the intended phones and ESP32. If Wi-Fi is selected, agree on topology, addressing and trust. Agree on framing and connection-loss behavior with Saleh. Direct Bluetooth in iPhone Safari and access from hosted HTTPS to unsecured local HTTP or WebSocket endpoints remain unverified.

Phase 3 retains records locally on sign-out. Users can export the current profile or clear all app data using browser settings. Account owners opt into synchronization on each browser. Saved guest records move only after confirmation. See the [backend guide](../backend/README.md) for retention and verification.
