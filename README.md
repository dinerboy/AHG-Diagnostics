# AHG Diagnostics

AHG Diagnostics is an original native iDrive 7 diagnostic app from After Hours Garage. Version 0.1.1 is a local development release for the G30 530e project. The desktop emulator uses labeled synthetic vehicle data. Target firmware and installed app versions await verification.

![AHG Diagnostics overview in the Windows MGU emulator](docs/previews/overview.png)

The six screens cover a vehicle summary, electrical traces and session logging, fault memory, ECU details, health timeline and a pinned-signal dashboard. Scan, search, scan history and fault details are available with desktop fixtures. The vehicle adapter implements one optional application-level read for vehicle-reported 12 V state of charge. Live ECU scans, voltage and current are unavailable in this version.

```powershell
npm ci
npm test
npm run emulate -- --port 8079
```

Open [the local MGU emulator](http://127.0.0.1:8079) after it reports that AHG is running. Use the mouse for touch, square brackets to turn the controller, Enter to press, arrow keys to tilt and Backspace for Back. Settings offers electrical, empty-memory, partial-response, disconnected and missing-signal fixtures.

[Electrical preview](docs/previews/electrical.png) · [Fault memory preview](docs/previews/fault-memory.png) · [Rotary focus preview](docs/previews/rotary-focus.png)

[Development and build](DEVELOPMENT.md) · [Capability matrix](docs/CAPABILITIES.md) · [Package review and rollback](docs/DEPLOYMENT.md) · [Research](docs/REFERENCES.md) · [Progress](docs/PROGRESS.md)
