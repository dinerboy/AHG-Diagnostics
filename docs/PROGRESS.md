# Progress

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
| `npm run package:store` | ID7 catalog, archive paths and identity, SDK-free contents, RHMI resources, PNG and subscription-only application signal verified. `ahg_diagnostics@0.1.0.tgz` is 1,301,976 bytes, SHA-256 `3c60cc2fa8e80e17de06038139012388577a6a22ba4949808e4978f776fa251a`. |

## Outstanding

Target firmware, Store, deploy, renderer, physical display and installed community apps are unverified. The next validation step is an owner-authorized review of the installed versions and exact candidate, followed by stationary use under [DEPLOYMENT.md](DEPLOYMENT.md). For the next development increment, establish a fixture or authorized bench capture for a single verified target-specific electrical channel, starting with main 12 V voltage. Preserve current unavailable states while the mapping, units and freshness are unknown. Actual vehicle access and deployment have not occurred.
