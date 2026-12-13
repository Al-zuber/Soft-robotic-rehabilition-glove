# Integration checklist

The frontend design preview was delivered in `3b85817`. Below, unchecked **Planned** items are development or agreement tasks. Unchecked **Unverified** items need observed results. Mark an item `[x]` only after recording its outcome and evidence in the [progress log](PROGRESS.md). Stages 1 and 2 can proceed in parallel.

## Stage 1. Independent firmware development — planned

- [ ] Confirm the exact board, driver, actuators, sensors and power components present.
- [ ] Saleh selects the firmware environment after checking hardware and tools.
- [ ] Define calibration and approved movement limits for the fixture.
- [ ] Establish safe startup and fault handling.
- [ ] Coordinate power isolation, physical E-stop and other safety mechanisms with Musa and Berk.
- [ ] Establish basic servo control on the hand-model fixture under approved bench conditions.

## Stage 2. Application simulation — verified in desktop Chrome

- [x] Implement the typed device adapter and simulated device.
- [x] Implement the session state controller, timing and repetition counting.
- [x] Save sessions in IndexedDB, including interruption and completion.
- [x] Connect History and Progress to saved records and verify them after reload.

### Phase 3 account and cloud verification — implemented, partially verified live

Manual hosted checks were completed on December 8, 2026. Phase 3 acceptance remains open. See the [progress log](PROGRESS.md#manual-hosted-verification--december-8-2026).

- [x] Create the ReGrip Supabase project on the Free plan in Frankfurt and configure email authentication with an eight-character minimum password length.
- [x] Install Supabase CLI 3.5.0, link the project, apply `20261208090000_session_records.sql`, and connect the frontend.
- [x] Register a real account and synchronize an exercise session with the hosted project. Confirm repeated **Sync Now** operations create no duplicate records.
- [x] Pass lint, typecheck, production build, all 11 browser tests, and local PostgreSQL security tests during the earlier automated verification.
- [ ] Verify live two-account isolation and RLS policies, including anonymous access denial. Alzuber deferred the two-account tests until the application is deployed online.
- [ ] Verify cross-device synchronization.
- [ ] Verify hosted email confirmation, session restoration, password recovery and the remaining authentication flows.

The [backend guide](../backend/README.md) gives the setup and commands.

### Phase 4 ReGrip PWA — implemented locally

- [x] Package the ReGrip manifest, Apple metadata, icons and installation guidance for browser and Home Screen use.
- [x] Prepare the frontend-only Vercel configuration and document the Supabase production redirects. [Deployment guide](DEPLOYMENT.md)
- [x] Verify the production worker, offline simulation and History, and update with persisted records in desktop Chrome on loopback. [Local test results](PROGRESS.md#local-verification-1)
- [ ] Deploy the reviewed `main` revision over HTTPS and verify live routes, static assets and account callbacks.
- [ ] Verify offline launch, simulated exercise and local record access on the deployed origin.
- [ ] Test on actual iPhone Safari and Android Chrome and record the results in the phone verification table below.

## Stage 3. Communication agreement — planned

- [ ] Alzuber and Saleh agree on transport, command and response formats, and framing.
- [ ] Agree on device state transitions, acknowledgements, errors and stop confirmation.
- [ ] Agree on request, session and event identification and repetition reporting.
- [ ] Confirm the firmware’s approved response to communication loss, timeout and reconnection.

## Stage 4. Physical integration — unverified

- [ ] Verify communication from the intended iPhone and ESP32 using the proposed deployment origin. Repeat on Android using the browser checks below.
- [ ] Read device identity, capabilities and current status.
- [ ] Verify a deliberate start and correlate its acknowledgement with the session.
- [ ] Request a stop and verify device confirmation that motion has ended.
- [ ] Verify repetition reports against the hand-model run.
- [ ] Test communication loss and reconnection under approved bench conditions.
- [ ] Verify no unintended restart after reconnect, reset or fault.
- [ ] With the hardware team, verify independent physical E-stop operation and check how its event is reported.

## Stage 5. Project verification — unverified

- [ ] Demonstrate the one-finger prototype on the articulated hand model.
- [ ] Integrate thumb, index and middle fingers on that model.
- [ ] Record movement and accuracy results against agreed criteria using an independent measurement reference.
- [ ] Test repeatability and retain the procedure and observations.
- [ ] Complete safety verification with the responsible team members.
- [ ] Verify session recording, including stops and interruptions.
- [ ] Complete the final hand-model demonstration.

### Phone verification record

Run each check separately on real devices when its implementation is ready. For each cell, record phone, OS/browser version, origin, browser or Home Screen mode, and outcome in the progress log. Use the intended secure origin for PWA checks. For communication checks, record the ESP32 and firmware revision as well.

| Check | iPhone Safari | Android Chrome |
| --- | --- | --- |
| Responsive layout, navigation, keyboard and touch controls | Unverified | Unverified |
| Home Screen installation and standalone launch | Unverified | Unverified |
| Local IndexedDB session survives closing and reopening | Unverified | Unverified |
| Offline launch, simulated session and local record retrieval | Unverified | Unverified |
| ESP32 status, start, stop, disconnect and reconnect in browser and installed modes | Unverified | Unverified |
