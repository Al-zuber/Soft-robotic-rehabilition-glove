# Team 05 workflow

| Team member | Responsibility and working directories |
| --- | --- |
| Alzuber Mohammed Alabdali | Owns the application, frontend, backend, database and UI/UX in `frontend/` and `backend/`. Maintains progress in `docs/` and contributes to `cad/`. |
| Saleh Abbas | Owns ESP32 firmware, servo control, calibration, sensor processing and firmware safety in `firmware/`. Reviews the shared device interface with Alzuber. |
| Musa Ahmad Abdullahi | Owns the mechanical mechanism, motors, tendons, power and hardware in `hardware/`. Leads mechanical design in `cad/`. |
| Berk Yağız Kalafat | Owns electrical testing, hardware–software integration and coordination. Records bench setup and results in `hardware/` and coordinates integration in `docs/`. |
| Soad Abadi | Owns biomedical research, ergonomics, safety requirements and validation. Maintains requirements and validation criteria in `docs/` and reviews relevant fixture and bench evidence with the hardware team. |

## Branches

Keep `main` stable for Vercel production releases. Use `develop-app` for app and data work, `develop-firmware` for embedded work and, when needed, `develop-hardware` for hardware, CAD and integration work. Coordinate edits to another member’s files first. Review changes to the [device protocol](DEVICE_PROTOCOL_DRAFT.md) together before either side relies on them. [ReGrip deployment guide](DEPLOYMENT.md)

## Starting work

Clone once and switch to your team branch. This example assumes Saleh’s branch has already been published.

```sh
git clone https://github.com/Al-zuber/Soft-robotic-rehabilition-glove.git
cd Soft-robotic-rehabilition-glove
git switch --track origin/develop-firmware
```

On later visits, use `git status`, switch to your existing branch and pull before editing.

```sh
git switch develop-firmware
git pull --ff-only
```

To **create** a shared branch for the first time, one member can run the following from a clean checkout after the organization changes land on main. Substitute the appropriate branch name.

```sh
git switch main
git pull --ff-only
git branch develop-firmware main
git push origin develop-firmware
```

## Sharing work

1. Make a small change with one purpose. Review `git diff`, stage specific files and check `git diff --cached`. For example, after editing the firmware overview on your branch:

   ```sh
   git add firmware/README.md
   git commit -m "Document the confirmed firmware environment"
   git push
   ```

2. Open a pull request from your branch into `main`. Summarize the change and the checks actually run. Ask the affected owner to review interface, safety or cross-directory changes.
3. If branches conflict, fetch the latest changes and merge `origin/main` into your working branch. Read both versions with the relevant owner, reconcile their intent, inspect the resolved diff and rerun affected checks before pushing.
4. At each milestone, update the [progress log](PROGRESS.md) and [integration checklist](INTEGRATION_CHECKLIST.md) with evidence. Identify the browser, simulation or physical fixture used.
