# Capability matrix

| Capability | Status | Evidence and model-specific limits |
|---|---|---|
| OAP build, 1920 × 720 UI, touch, rotary focus and Back | Emulator tested only | Pinned community kit on Windows. The target display, firmware, renderer and controller behavior still need confirmation. |
| Vehicle summary, ECU details and fault memory | Emulator tested only | Synthetic identity and software fields, individual/full fixture scan, status, count and optional context. Live VIN, identification, freeze frames, and ECU discovery are unsupported in 0.1.x. |
| Fault history, code search and status filter | Emulator tested only | Fixture data only. Partial reads preserve the last successful ECU evidence. |
| 12 V charge state | Awaiting authorized vehicle validation | Optional community-evidenced CDS status field, percentage 0–100. Verify availability, cadence and meaning on the exact firmware before relying on it. |
| Main 12 V voltage and current | Emulator tested only | Synthetic trace, extrema, timestamps and log. Live mappings await isolated bench evidence. |
| Auxiliary voltage, state of health, temperature, IBS, converter data, terminal and energy state | Unsupported | Electrical signal registry lists gaps explicitly. No target mappings or physical unit interpretations have been validated. |
| Health timeline and categorized live-data dashboard | Emulator tested only | Simulated voltage, engine activity and fault events. No automatic diagnosis. Stationary interaction is intended. |
| Session persistence, rotation, local reports, provider failures and cancellation | Implemented and locally tested | Automated domain and persistence tests plus local emulator export. Vehicle filesystem behavior is unverified. |
| Live ECU/UDS, fault clearing and any vehicle writes | Unsupported | No vehicle diagnostic transport is wired to the scanner. |
| Store archive and catalog | Implemented and locally tested | SDK-free layout, manifest, archive, expanded size and digest validated. USB discovery observed for 0.1.0 and 0.1.1. The target rejected both with an App Manager disk-usage error. Installation awaits the target's allocation detail. |
| Read-only service inspection and simulated service tests | Planned | Future module and separate review. |
| Configuration inspection and coding studio | Planned | Separate future design. Native coding writes require their own approval, verified compatibility and rollback. |
