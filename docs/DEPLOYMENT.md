# Deployment review for 0.1.0

**Owner approval required.** The `ahg_diagnostics@0.1.0.tgz` candidate and `catalog.json` are generated in `build/store/`. The artifact is 1,301,976 bytes, with SHA-256 `3c60cc2fa8e80e17de06038139012388577a6a22ba4949808e4978f776fa251a`. The target is iDrive 7 (ID7). The package has its own app id, RHMI resources and foreground app settings. It contains no BMW SDK or bundled renderer binary. A compatible MGU Store must be able to provision the OAP SDK from its own stock donor. The desktop review used the pinned revisions in [REFERENCES.md](REFERENCES.md), including a Store checkout whose app manifest is version 0.9.64. The owner's actual versions and firmware are unknown.

## Preflight after authorization

1. Confirm the exact firmware, display resolution, Store, deploy and active renderer versions through the owner's existing screens or authorized records. Confirm support for the folder catalog, donor SDK injection, app removal and Store rollback on those versions. Confirm a known working renderer and controller setup before adding AHG. Keep existing Store and renderer configuration intact during the first validation.
2. Check the package against the size and SHA-256 inside its local catalog. Confirm authorization for the exact artifact and the first stationary test before connecting media or adding its source.
3. At a stationary approved session with appropriate, stable vehicle power, use the Store's documented local folder source flow. Install only AHG, inspect Store status, then open the foreground app and check Back, Home, touch, rotary focus and responsiveness. The expected new items are the AHG entry and its app-local data. Existing factory controls and warnings remain the source of truth.
4. Check whether 12 V state of charge is received. Capture value, timestamp and source label under the recorded test conditions, preferably against an appropriately authorized reference reading. Exercise exit and reopen and confirm any recent cached value ages out or is labeled. Leave scans unsupported. Close the app and check the system's normal behavior.
5. Stop on Store/provisioning errors, unstable power, an unexpected reboot, a safety warning, controller or factory HMI anomalies, or interference from another diagnostics session. End the test and preserve relevant error evidence locally.

## Rollback

Return to the Store's Installed screen, select AHG Diagnostics and use Remove after confirming the installed app id. Confirm the tile is absent and that factory HMI and the prior Store apps work. Remove the AHG-only source if one was added. Preserve any owner-approved evidence before uninstalling because app-local data may be removed by the installed version's lifecycle. If removal fails or the head unit behaves abnormally, stop and use the exact installed Store/deploy version's documented recovery path with the owner. Do not re-root or change firmware to recover this app.

Vehicle deployment, upstream publication and real vehicle diagnosis are separate activities. The reported charging code and driver-assistance behavior require professional evaluation if evidence remains inconclusive. The package does not provide confirmation of a cause.

[Store publishing guide](https://github.com/robertnisipeanu/mgu-store/blob/92f482bd0ddf83615a00745ebfff4c3c38d1611b/docs/PUBLISHING.md)
