# Windows development

Verified tools are Git 2.41.0.windows.3, Node 24.14.1, npm 11.11.0, Python 3.12.2 and Microsoft Edge. Use Windows-native Node and Python on PATH. The pinned Windows emulator uses a named pipe for renderer IPC and a loopback HTTP/WebSocket server. WSL is unnecessary for this workflow. Python packaging and the emulator use the standard library and built-in Node modules. The locked Playwright dependency is used for desktop verification.

```powershell
npm ci
npm test
python -m unittest discover -s tests -p test_store_package.py
npm run preview:build -- --app redline
npm run emulate -- --app redline --port 8078
```

Open [the reference emulator](http://127.0.0.1:8078). Run the following in a second terminal for AHG.

```powershell
npm run emulate -- --port 8079
node scripts/check-emulator.cjs 8079
npm run package:store
```

The emulator check uses existing Edge and saves PNGs of the native 1920 × 720 framebuffer into `docs/previews/`. It generates synthetic scan history and local reports in `build/emulator/preview/emu/ahg_diagnostics`. Run against a dedicated development emulator instance. Copy edited app files into `build/emulator/apps/ahg_diagnostics/` during a running session for the kit's rebuild watcher, or restart the launcher to restage the source. Stop a launcher with Ctrl+C.

The dev launcher reads the pinned Git object and stages a subset of the kit in `build/`. On an empty machine, the first build fetches that single revision into `references/idrive7-apps/`. The staging patch adds the kit's existing `--preview-only` switch to its emulator subprocess. The stock CLI tries a local SDK-embedded build and fails on a clean machine. The development launcher sets `AHG_DESKTOP_EMULATOR=1` for the emulator process and its stub app. Ordinary native execution selects the vehicle provider and never falls back to fixtures.

`npm run package:store` stages a branch-source layout under `build/store-tree` and makes a Store folder catalog and SDK-free OAP archive under `build/store`. The Store publishing guide documents donor SDK injection for release-format archives. The staging patch keeps the pinned kit's OAP and RHMI generation and omits the SDK, node_modules tree and direct-install .mgu bundle. The staging verifier checks archive identity, layout, icon, signal manifest, donor-free contents and expanded payload against its declared disk reservation. The locally built archive awaits Store installation and target firmware validation.

A legacy SDK-embedded developer build of the unmodified community kit requires an owner-provided authorized SDK. AHG's preview and Store donor build require no local copy. No secret material or vehicle capture belongs in the workspace or distributable tree.

The app source uses the Node 8-era syntax and built-ins expected by the pinned OAP runtime. Node 24 is the Windows development baseline. Keep app modules flat because the pinned build script copies top-level JavaScript files.
