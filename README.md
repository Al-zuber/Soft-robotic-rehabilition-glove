# ReGrip · Team 05 Soft Robotic Rehabilitation Glove

ReGrip is Team 05’s mobile-first Progressive Web Application for configuring simulated exercises and reviewing sessions. The soft robotic glove prototype covers the thumb, index and middle fingers on an articulated hand model. ReGrip targets iPhone Safari first and also supports Android and desktop browsers. It keeps session records in IndexedDB and offers optional account sync.

## Team and repository

| Directory | Purpose and responsibility |
| --- | --- |
| [frontend/](frontend/) | Alzuber Mohammed Alabdali owns the companion application and UI/UX. |
| [backend/](backend/README.md) | Alzuber owns Supabase Auth, the session schema and access policies. |
| [firmware/](firmware/README.md) | Saleh Abbas develops ESP32 firmware here, including servo control, calibration, sensor processing and firmware safety. |
| [hardware/](hardware/README.md) | Musa Ahmad Abdullahi owns the mechanism, motors, tendons, power and hardware. Berk Yağız Kalafat owns electrical testing, hardware–software integration and coordination. |
| [cad/](cad/README.md) | Musa leads mechanical design with CAD contributions from Alzuber. |
| [docs/](docs/) | Shared plans, interfaces and validation. Alzuber tracks progress. Soad Abadi owns biomedical research, ergonomics, safety requirements and validation. |

Saleh can begin in the firmware workspace while Alzuber develops the app. Review the [proposed communication contract](docs/DEVICE_PROTOCOL_DRAFT.md) together before connecting them. Vercel production releases use `main`. Application development stays on `develop-app`, with `develop-firmware` and the optional `develop-hardware` branch for their respective workspaces. See the [team workflow](docs/TEAM_WORKFLOW.md) and [integration checklist](docs/INTEGRATION_CHECKLIST.md).

## Run on Windows

From the repository root in PowerShell, use Node 24 and npm.

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:5173/` on the laptop, or use the Local URL printed by Vite.

The simulator runs as a guest with the default configuration. For email accounts and optional sync, follow the [Supabase setup and verification guide](backend/README.md). After signing in, open **Settings** to enable sync, review and confirm a move of saved guest records, or export local history.

## Install ReGrip and test on a phone

Open the deployed HTTPS site when it is available. On iPhone Safari, choose **Share → Add to Home Screen**. On Android Chrome, use the ReGrip install action in **Settings** when offered, or choose **Install app** or **Add to Home screen** from Chrome’s menu. Wait for **Ready for offline use on this device** in Settings before disconnecting. See the [deployment and installation guide](docs/DEPLOYMENT.md).

### Development UI check over the local network

Stop the laptop-only server with Ctrl+C. From `frontend/`, start Vite on your trusted local network.

```powershell
npm.cmd run dev -- --host 0.0.0.0 --port 5173 --strictPort
```

In a second PowerShell window, find the laptop's IPv4 address under its active Wi-Fi adapter.

```powershell
ipconfig
```

Connect the iPhone and laptop to the same trusted network. Open `http://LAPTOP_LAN_IP:5173/` in Safari, substituting the laptop’s address. On an iPhone, `localhost` refers to the iPhone itself. Use the development server for layout checks and the HTTPS production deployment for installation and offline verification. Stop Vite with Ctrl+C after testing.

## Verify

From `frontend/` in PowerShell:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open `http://127.0.0.1:4173/` to test the production worker on loopback. The automated browser suite includes production-build PWA tests, uses desktop Chrome and disposable browser profiles, and exercises Auth and sync against test responses. Set `CHROME_PATH` to use another Chromium executable. Run `npm.cmd run test:supabase` with two confirmed test accounts for live sign-in and database isolation.

## Try a simulated session

1. Open **Exercise**, select fingers and set a target of 2. Select **Start simulation**. Each simulated repetition takes two seconds.
2. Let the target finish, or select **Stop**. Check the counters and reason in the summary, then select **Save session**.
3. Open the session in **History**, select **Progress**, then reload or reopen the same URL in the same browser profile. Results awaiting Save can also be reopened from History.
4. Start another simulation and leave the session screen or reload. Check History for an interrupted record. To exercise fault reporting, expand **Simulator test controls** during a run.

## Current scope

Sessions simulate activity for the selected fingers. Timing and repetition counts describe the simulator. Local records are scoped to a guest profile or account on the current browser origin. Signing out retains local records. Clearing site data removes local copies for all profiles. Opt-in sync sends saved account sessions to Supabase. After the app shell is cached, ReGrip can launch offline, save simulations, and show the current profile’s local History and Progress. Hosted HTTPS and real-phone acceptance remain pending.

See the [project plan](docs/PROJECT_PLAN.md) and [progress log](docs/PROGRESS.md).
