# AHG Diagnostics — Project Agent Instructions

These instructions apply throughout the AHG Diagnostics repository. Read this file at the start of every task. Follow any more specific project instructions consistent with this document. Do not silently relax the deployment or safety boundaries.

## Mission

Build an original, native BMW iDrive 7 MGU diagnostic application for distribution through the community MGU Store, under the After Hours Garage (AHG) brand.

Prioritize a genuinely useful electrical diagnostic and fault-monitoring application over feature count. The first release is read-only. Plan service tests and a comfort/infotainment coding studio as separate future work, not as prerequisites for the initial release.

## Owner and target

- BMW G30 530e iPerformance, pre-LCI, B48 plug-in hybrid, RWD, approximately 180,000 km.
- iDrive 7 MGU already rooted; MGU Store already operational. Do not repeat or modify the rooting process.
- Previously installed apps: car_vitals 2.26.0, edrive 2.8.3, live_data 1.0.8. Verify actual versions before compatibility claims.
- Development PC: Windows, Intel Core i7, RTX 3060, 32 GB RAM. Prefer supported Windows-native tooling; use WSL when the verified toolchain requires it.

### Diagnostic context

The owner reports intermittent loss of KAFAS-related driver assistance features after several minutes, temporary recovery after restarting and previously after charging the 12 V system, and panoramic roof reinitialization with ISTA. The auxiliary battery has been replaced and registered using BimmerLink, but DME fault 218219 (reported as auxiliary battery charging control / battery aged) persists. A starter motor recall appointment is planned.

Treat these as reported observations, not confirmed causes. Do not assume that a converter, battery, sensor, starter, or communication module is defective. Do not use the application to suppress warnings or compensate for a fault. Preserve evidence and recommend appropriate professional diagnosis when evidence is insufficient.

## Operating rules and approval gates

- Work autonomously on ordinary local research, implementation, tests, and reversible project-local setup. Inspect installed tools first; avoid duplicates.
- Obtain approval before administrator/system-wide installations, destructive actions, or modifying unrelated projects.
- No connection to the vehicle, head-unit shell, installation, remote commands, live diagnostic probing, or deployment until explicitly authorized by the owner for a specific activity. Local emulation is the default.
- Version 0.x diagnostic functionality must use verified, supported read-only interfaces. No fault clearing, resets, actuator commands, adaptation changes, writes, security bypasses, firmware flashing, or arbitrary diagnostic command consoles.
- Never alter braking, steering, airbags, ADAS, powertrain or high-voltage control, safety warnings, reversing camera behavior, or factory instrument indications. Do not interfere with ordinary vehicle operation.
- Keep service/testing and coding modules isolated from the read-only core. Real write/test functionality requires a separate design review, documented compatibility, stationary safety conditions, recovery plan and explicit authorization. Limit any future coding work to supported non-safety-critical comfort and infotainment features. Do not circumvent access controls.
- Avoid excessive diagnostic traffic, interfering with other tools, or keeping the vehicle awake. Display uncertain or missing data honestly.
- Never include real VINs, credentials, private keys, proprietary BMW SDKs, unlicensed databases, or raw personal vehicle captures in public commits or reports. Sanitize diagnostic exports and keep them local by default.

## Verified upstream references

Investigate these public repositories, beginning with the first two:

- https://github.com/cauliflowermossgrape/idrive7-apps — community development kit, runtime examples, telemetry and diagnostic examples.
- https://github.com/robertnisipeanu/mgu-store — distribution, manifest format, packaging and lifecycle.
- https://github.com/tiraUnderCode23/AQ_MGU — catalog; trace entries to original upstream code.
- https://github.com/arefahmad/idrive7-apps — read-only apps and fault monitoring.
- https://github.com/hexlay/idrive7-custom-apps — application integration examples.
- https://github.com/FidelisClayton/awesome-bmw-mgu — ecosystem discovery.
- https://github.com/cauliflowermossgrape/idrive7-apps/blob/main/docs/emulator.md — emulator documentation; verify against the pinned checkout.

Reference apps to investigate: Fault Scanner (dtc_scanner), M Vitals (car_vitals), Live Data (live_data), eDrive (edrive), Service, Fault Watch, Battery & Electrical, ECU Live Data, Vehicle Network, Vehicle Health Center, Diagnostics, Bimmer Code. Catalog entries are leads, not proof of capabilities, source availability or safety.

Inspect current upstream documentation and source before relying on any interface. Record repository URL, commit/tag, relevant file path, license, compatibility evidence and limitations in docs/REFERENCES.md. Keep reference checkouts separate; pin tested revisions. Respect licenses and attribution; do not copy proprietary code or UI. Where a proprietary SDK or other authorized local asset is necessary, document the prerequisite and request an authorized copy. Never acquire protected resources through unauthorized means.

## Engineering discipline

- Never invent BMW-specific APIs, signal names, identifiers, diagnostic services, units, ECU addresses, runtime capabilities or response schemas.
- Verify MGU runtime, application lifecycle, graphics/input APIs, native layout dimensions, manifest format, package generation, emulator capabilities, storage limits and supported communication mechanisms from source.
- Use capability detection and explicit unavailable/unsupported states. Separate actual live measurements from calculated, stale, cached and simulated values; retain timestamps and source metadata.
- Make the emulator the default provider on a development computer. Mock data must be visibly labeled and never silently substituted for live data.
- Keep UI, diagnostic domain logic, provider adapters, signal registry, logging/storage and report generation independently testable.
- Use bounded polling, timeouts, concurrency limits, backoff, cancellation, lifecycle cleanup, bounded storage, log rotation and graceful handling of communication failures. Start with conservative documented request patterns; no broad live probing.
- Do not silently swallow errors or claim an ECU response proves the physical state of a component.
- Keep changes small, maintainable and reversible. Reuse verified licensed code where appropriate; avoid needless dependencies or unrelated refactors.
- Do not claim compatibility or completion without evidence. Distinguish emulator tests from real-vehicle validation.

## Product scope and priority

### P0 — Foundation

1. Inspect local prerequisites and establish a reproducible Windows/WSL workflow.
2. Pin references and verify the upstream build/emulator on a known example.
3. Build the original AHG Diagnostics shell with navigation and deterministic mock vehicle data.
4. Implement tests and a documented build workflow.

### P1 — Read-only diagnostics

- Vehicle overview: verified vehicle/operating state, fault counts, last scan and ECU communication state.
- ECU explorer: supported discovery, available identification and software details, communication status and fault memory.
- Fault scanner: individual or supported full scan, fault codes/descriptions, current/stored status, occurrence data and freeze frames where available, search, filters, timestamped scan history and local export.
- Never clear or modify a fault in the initial release.

### P1 — Electrical monitoring (highest diagnostic priority)

Investigate actual availability of main/auxiliary 12 V voltage, charging current, state of charge/health, temperature, IBS data, DC-DC converter operating/output state, energy management, terminal and power states, undervoltage events and charging faults. Display only verified data with correct units and freshness. Provide graphs, min/max, bounded configurable logging and diagnostic session export.

### P2 — Vehicle health and live data

- Event timeline correlating available voltage changes, communication failures, new faults, KAFAS-related events, ignition, engine start/stop and charging state. Correlation is not causation.
- Categorized available telemetry: electrical, hybrid, engine, transmission, thermal, body, infotainment and general vehicle state.
- User-selectable supported signals, custom dashboards, historical charts and useful local reports.

### P3 — Future work, gated

- Service/testing: read-only component inspection, maintenance information, guided troubleshooting and simulated test screens first; actual supported test routines only after separate review and explicit authorization.
- Coding studio: read-only configuration inspection, parameter search, backup/diff and a simulated workflow first; any later supported non-safety-critical comfort or infotainment changes must have separate review, verified compatibility, safe conditions, original backups, rollback and explicit authorization.
- Never build an unrestricted ECU write interface or a safety-feature bypass. Do not imply parity with BimmerCode or ISTA.

## UI and interaction

- Original premium automotive interface: charcoal backgrounds, restrained blue accents, clean typography, readable metrics and clear data/error status.
- AHG branding; no direct reproduction of proprietary BMW, ISTA or BimmerCode interface designs.
- Support touchscreen and iDrive rotary/controller navigation using verified runtime behavior.
- Make focus, selection, back navigation, loading, missing data and failures visible.
- Keep animations lightweight and text readable at native screen dimensions.
- Detailed interactive diagnostics intended for stationary use; no distracting overlays or replacement of factory safety indications.

## Project layout

Adapt this proposed layout to the verified SDK requirements:

```text
AHG-Diagnostics/
  AGENTS.md
  README.md
  DEVELOPMENT.md
  CHANGELOG.md
  THIRD_PARTY_NOTICES.md
  mgu-repo.json
  apps/ahg_diagnostics/
  references/
  docs/
    REFERENCES.md
    ARCHITECTURE.md
    CAPABILITIES.md
    PROGRESS.md
    DEPLOYMENT.md
  tests/
  fixtures/
  scripts/
  resources/
  build/
```

Ignore generated packages, dependency caches, private captures, local SDK assets and secret material as appropriate. Do not commit proprietary or machine-specific files. Keep mock fixtures synthetic or sanitized.

## Testing and definition of done

For each change:
1. Inspect relevant source and current instructions; identify the smallest coherent improvement.
2. Implement and update tests and documentation.
3. Run relevant lint/type checks, unit tests, integration tests, emulator checks and packaging validation as supported.
4. Verify on-screen layouts, focus and input behavior where changed.
5. Update docs/PROGRESS.md with results, outstanding items and exact next action; checkpoint coherent work in Git.

Required scenarios: no signals, unsupported ECU, empty fault memory, multiple faults, timeout, malformed response, stale data, partial scan, provider disconnect, restart, cancellation, log rotation/storage limits, and navigation at verified screen sizes. Verify mock data labeling, rate limits and absence of write calls in the initial provider.

A feature is done only when the implementation, tests, documented provenance and limitations agree. Use these statuses in docs/CAPABILITIES.md:
- Implemented and locally tested
- Emulator tested only
- Awaiting authorized vehicle validation
- Vehicle validated (document version and conditions)
- Unsupported
- Planned

Do not claim real-vehicle validation from emulator results.

## Packaging and deployment

Generate a Store-compatible manifest and package only with the verified toolchain and authorized resources. Keep source and redistributable assets distinct from any prohibited package contents.

Before requesting deployment approval, prepare a review that includes:
- Exact package/version, tested dependency revisions and target compatibility.
- Test evidence, known limitations, read-only scope and outstanding checks.
- Verified installation requirements, expected changes, rollback/uninstall procedure and stop conditions.
- A staged stationary validation plan with appropriate vehicle power conditions and minimal diagnostic traffic.

Deployment remains a separate, owner-authorized phase. Do not automatically publish a repository, upload a release, connect to the MGU, install anything or execute vehicle commands on completion of a build.

## Continuity across sessions

At the beginning of each session, read AGENTS.md, README.md, docs/PROGRESS.md, docs/CAPABILITIES.md and relevant architecture/reference documents if present. Inspect Git status and preserve the owner's changes.

Maintain a concise progress log, verified reference register, capability matrix, current build/test commands, and decision history. When blocked, document the blocker, continue independent local work where possible, and ask the owner only for information or permission genuinely required.

Do not finish with a plan alone when the requested stage can be implemented locally. Report completed work, exact verification results, uncertainties, and next steps. Update these instructions only with explicit owner approval.
