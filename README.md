# Soft-robotic-rehabilition-glove

Team 5's iPhone-first web app is for a hand-model prototype covering the thumb, index, and middle fingers. The current frontend lets you explore the exercise and account screens as design previews. Alzuber owns the app, data, and UI. Saleh owns ESP32 firmware.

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
