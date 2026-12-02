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

## Pending

| Area | Status | Test evidence |
| --- | --- | --- |
| Simulator and IndexedDB history | Next phase | Execution and persistence are pending. |
| Supabase accounts and record sync | Planned | Project setup, migrations, and access checks are pending. |
| PWA packaging and real-device UI checks | Later phase | Installation and offline support remain planned. |
| Physical connection and firmware integration | Pending hardware and firmware confirmation | No iPhone-to-ESP32 connection or physical hand-model test has been performed in this phase. |

## Next task

Implement a typed simulated device and explicit session transitions for start, stop, finish, interruption, and faults. Assign stable session IDs, persist session records in IndexedDB, and connect History and Progress to stored records. Test the configure → start → stop or finish → save → view history flow, including reload and fault handling.

Physical integration is gated on Saleh's confirmation of the board, firmware, sensors, and independent safeguards, agreement on the device contract, and a real iPhone connectivity test from the intended PWA context. These decisions can proceed alongside the simulator phase.
