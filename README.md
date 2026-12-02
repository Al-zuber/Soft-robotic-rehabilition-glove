# Soft-robotic-rehabilition-glove

Team 05 is developing a soft robotic glove and a cross-platform, mobile-first Progressive Web Application (PWA) for configuring exercises and reviewing sessions. The prototype covers the thumb, index and middle fingers on an articulated hand model only. The app targets iOS and Android, with iPhone first for design and testing. Commit `3b85817` delivers the browser-based frontend design preview.

## Team and repository

| Directory | Purpose and responsibility |
| --- | --- |
| [frontend/](frontend/) | Alzuber Mohammed Alabdali owns the companion application and UI/UX. |
| [backend/](backend/README.md) | Alzuber owns backend and database development. Supabase implementation is planned. |
| [firmware/](firmware/README.md) | Saleh Abbas develops ESP32 firmware here, including servo control, calibration, sensor processing and firmware safety. |
| [hardware/](hardware/README.md) | Musa Ahmad Abdullahi owns the mechanism, motors, tendons, power and hardware. Berk Yağız Kalafat owns electrical testing, hardware–software integration and coordination. |
| [cad/](cad/README.md) | Musa leads mechanical design with CAD contributions from Alzuber. |
| [docs/](docs/) | Shared plans, interfaces and validation. Alzuber tracks progress. Soad Abadi owns biomedical research, ergonomics, safety requirements and validation. |

Saleh can begin in the firmware workspace while Alzuber develops the app. Review the [proposed communication contract](docs/DEVICE_PROTOCOL_DRAFT.md) together before connecting them. Keep `main` stable and work on `develop-app`, `develop-firmware` or the optional `develop-hardware` branch. See the [team workflow](docs/TEAM_WORKFLOW.md) and [integration checklist](docs/INTEGRATION_CHECKLIST.md).

## Run on Windows

From the repository root in PowerShell, use Node 24 and npm.

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:5173/` on the laptop, or use the Local URL printed by Vite.

## Test the UI on an iPhone

Stop the laptop-only server with Ctrl+C. From `frontend/`, start Vite on your trusted local network.

```powershell
npm.cmd run dev -- --host 0.0.0.0 --port 5173 --strictPort
```

In a second PowerShell window, find the laptop's IPv4 address under its active Wi-Fi adapter.

```powershell
ipconfig
```

Connect the iPhone and laptop to the same trusted network. Open `http://LAPTOP_LAN_IP:5173/` in Safari, substituting the laptop's address. For example, use `http://192.168.1.23:5173/` if that is the laptop's IPv4 address. On an iPhone, `localhost` refers to the iPhone itself. Keep the firewall enabled and avoid public exposure or port forwarding. Stop Vite with Ctrl+C after testing.

## Verify

From `frontend/` in PowerShell:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

## Current scope

Exercise setup opens a design preview. Session execution and local records come next. Authentication forms validate locally with submissions unavailable. Firmware, sensors, and iPhone-to-ESP32 connectivity remain unconfirmed. Home Screen installation and offline app-shell support are planned. Local HTTP testing on an iPhone checks the UI only. Service-worker and offline verification require the later PWA phase.

See the [project plan](docs/PROJECT_PLAN.md) and [progress log](docs/PROGRESS.md).
