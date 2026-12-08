# Team 05 glove repository

## Shared workspace

- Follow the [team workflow](docs/TEAM_WORKFLOW.md) for ownership and branches. Coordinate cross-directory changes with the affected team members.
- Embedded guidance lives in [firmware/AGENTS.md](firmware/AGENTS.md). Use `hardware/` for component records and bench evidence, `cad/` for mechanical design, and `docs/` for shared plans, requirements and progress.
- ReGrip is the Team 05 cross-platform, mobile-first Progressive Web Application targeting iOS and Android. Prioritize iPhone design and testing. Justify any platform-specific dependency.

## Application scope

- The frontend implements simulation, IndexedDB local records, optional Supabase account sync, and production PWA packaging. Keep recording and stopping independent of Auth and cloud availability. The worker precaches public build assets. Keep Auth, sync and email callback responses out of Cache Storage.
- Build an iPhone-first responsive PWA with Android browser support and a Home Screen install path. Native iOS distribution and paid Apple Developer membership are out of scope. Use free tiers where practical and do not create paid resources.
- Start with a visibly labelled simulation. The physical prototype covers the thumb, index, and middle fingers on a hand model. Alzuber owns the app, data, and UI. Saleh owns the ESP32 firmware.
- Keep the cloud off the motor-control path. A physical glove must enforce safety in firmware and hardware independently of the app. Display commanded targets and measured values with distinct labels. Measurements require a confirmed sensor source.
- Keep physical control gated on an agreed firmware contract and a real iPhone-to-ESP32 connectivity test. Treat Bluetooth support and access from hosted HTTPS to unsecured local endpoints as unverified.

## Working in the repository

- Inspect existing files and Git status before editing. Preserve unrelated changes and use small, focused phases. Choose sensible UI defaults and ask only about decisions that materially block work.
- Follow existing conventions. For new app code, use TypeScript strict mode, clear types at device and storage boundaries, and small React components. Reuse existing logic and justify new dependencies.
- Use npm and one lockfile in `frontend/`. Put routes and setup in `src/app/`, screen-specific UI in `src/features/`, and shared UI in `src/components/`. Keep device, storage, and cloud clients in `src/services/` when implemented. Put Supabase migrations in `backend/supabase/migrations/`.
- Keep credentials out of the repository. Use only a Supabase publishable key in frontend configuration. Scope cloud rows with `auth.uid()` and local rows to the guest profile or owning account. Associate guest records only after explicit consent.
- Keep commits, pushes, merges, and deployments outside this phase. Push, merge, or deploy only when requested.

## Verification

- For documentation, review links, requirements, and claims against repository evidence. Update [progress](docs/PROGRESS.md) with what is planned, implemented, and tested.
- From `frontend/`, run `npm.cmd run lint`, `npm.cmd run typecheck`, and `npm.cmd run build`. Run `npm.cmd test` for the simulator and persistence browser suite. Record the devices and browser modes used to verify changed flows.
- Record simulator checks, live Supabase verification, phone browser checks, and physical hand-model runs separately. See [backend verification](backend/README.md) for the SQL policy test and two-account integration test.
- Verify worker changes with a production build over HTTPS or loopback. Keep updates user-controlled while exercises, saves, Auth callbacks or sync are active. See the [deployment guide](docs/DEPLOYMENT.md) for phone and hosted checks.
