# Progress

## 0.1.2 disk reservation

- The owner reported the same App Manager error after fetching 0.1.1 from GitHub. USB and GitHub carry the same package.
- The Store injects donor SDK modules and repacks the app before App Manager handles it. The compact 0.1.1 archive was checked before that step and still reserved only 2 MiB. Version 0.1.2 uses the pinned community kit's 20 MiB reservation and retains the compact payload and bounded logging.
- Eleven app tests and the package-size regression test passed. The preview build reported the expected version and reservation. Repeat Store builds produced a 500,979-byte archive, 1,284,920 expanded bytes before SDK injection, with SHA-256 `87fa750c65bf9c901a94e15aa24073cacb45335966fd9e2cf5faa9b061c568fa`.
- With the owner's approval, updated the [public MGU Store catalog](https://github.com/dinerboy/AHG-Diagnostics/releases/tag/catalog) to 0.1.2. Downloaded the catalog, package and icon anonymously and verified the digests and the 20 MiB reservation in the downloaded package.
- Next action is the owner's stationary retry on 0.1.2. If the error recurs, obtain the requested and available byte counts from the Store logs. An exhausted shared App Manager reservation can still block the new package.

## GitHub distribution

- Published the project source in the public [dinerboy/AHG-Diagnostics repository](https://github.com/dinerboy/AHG-Diagnostics) on the owner's request.
- Published the existing 0.1.1 package through the [MGU Store catalog release](https://github.com/dinerboy/AHG-Diagnostics/releases/tag/catalog). Downloaded the catalog, package and icon without GitHub authentication and verified their hashes, asset links and package length. Select the Releases channel in MGU Store.
- The GitHub archive is identical to the USB archive. The App Manager disk-usage refusal remains unresolved.

## 0.1.1 installation retry

- The owner's second screenshot shows that the Store detected 0.1.1. App Manager again returned `E_APP_MANAGER_MAX_DISK_USAGE_EXCEEDED` and reported no installation.
- The package digest and expanded file size were rechecked locally. The Store injects donor SDK files on the head unit, and App Manager reserves space across registered apps. Neither the prepared payload size nor the target's available reservation is visible in the screenshot.
- Next action is to inspect the failed install in the Store phone page's updater log. Preserve the relevant error and requested/available-byte lines. If those counts are absent, record the Store, deploy and firmware versions and the Storage screen.

## 0.1.1 package correction

- The owner's screenshot showed that MGU Store detected the USB catalog and refused 0.1.0 with an app manager disk-usage error. It reported no installation. Head-unit quota counters were unavailable.
- The 0.1.0 archive had 2,942,361 expanded payload bytes against a 2,097,152-byte reservation. The Store deploy source also documents refusals when the shared reservation across apps runs short. The exact rejection branch on the target remains unverified.
- Staged only the English AHG resources needed by the app. The 0.1.1 archive contains 1,284,919 expanded bytes and retains the 2,097,152-byte reservation. Its compressed length is 500,972 bytes and its SHA-256 is `5f8184380410f73f35ec303fb1c62966afc08646cf6d5a568b2372c89132ff38`.
- Packaging rejects an archive whose expanded file payload fails the declared quota check. The new regression test reproduces the mismatch locally. All 11 app tests, the package regression test and Python compilation passed. The compact 0.1.1 build rendered its electrical screen at 1920 × 720 in the Windows emulator. Two builds produced the same digest, and the USB copy matches it.
- The USB-ready copy is under `build/usb-0.1.1/mgu-repo/ahg-diagnostics/`. The owner's retry result is recorded above.

## 0.1.0 local checkpoint

- Created the dedicated Windows workspace and Git repository. The original workspace instructions were copied into the project. Cloned the six requested references separately and recorded pins, licenses, provenance and compatibility limits.
- Verified the pinned Redline build and WebGL preview at 1920 × 720 on Windows, using the community builder's offline preview path. AHG uses the same native canvas stack.
- Implemented six AHG screens, explicit fixture/vehicle modes, bounded logging, local export, fault scan cancellation and a limited foreground vehicle SOC adapter.
- Built and inspected the Store donor-format archive. Two consecutive builds produced the same SHA-256. The folder catalog includes the archive digest and length.

## Local verification

| Check | Result |
|---|---|
| `npm test` | 11 passed. Covers no signals, unsupported ECU, empty and multiple faults, timeout, malformed responses, stale data, partial scan, disconnect, restart, cancellation, read serialization, storage rotation and foreground SOC adapter lifecycle. |
| Node 8.16.2 `--check` | Passed on all AHG runtime JavaScript files. Compatibility parser ran from an isolated npm cache. |
| `python -m py_compile scripts/workspace.py scripts/verify_package.py` | Passed. |
| `node scripts/check-emulator.cjs 8079` | Passed in Edge at 1600 × 900 and 860 × 720 desktop viewport sizes. Native canvas remained 1920 × 720. Verified selected tabs, touchscreen target activation, scan/export, session logging, dashboard pinning, Back/Open, and rotary focus/press. Visual evidence is in `docs/previews/`. |
| `npm run package:store` | ID7 catalog, archive paths and identity, SDK-free contents, RHMI resources, PNG and subscription-only application signal verified. `ahg_diagnostics@0.1.0.tgz` is 1,301,967 bytes, SHA-256 `030a522fb015c41f748a583fdf3ae6fcd8a5282e66adbc74a19b1a07b0c80f34`. |

## Outstanding

Target firmware, Store, deploy, renderer, physical display and installed community apps are unverified. The next validation step is an owner-authorized review of the installed versions and exact candidate, followed by stationary use under [DEPLOYMENT.md](DEPLOYMENT.md). For the next development increment, establish a fixture or authorized bench capture for a single verified target-specific electrical channel, starting with main 12 V voltage. Preserve current unavailable states while the mapping, units and freshness are unknown. Actual vehicle access and deployment have not occurred.
