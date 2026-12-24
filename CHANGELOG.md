# Changelog

## 0.1.2

- Set the App Manager disk reservation to 20 MiB, the pinned community kit's default. This gives Store-generated SDK files room in the prepared package.
- Retained the compact English payload and bounded session storage from 0.1.1.

## 0.1.1

- Reduced the expanded OAP package from 2,942,361 to 1,284,919 bytes by omitting unused translation data. Retained the 2 MiB app reservation.
- Added a build-time quota check and a regression test for compressed downloads that expand beyond the reservation.

## 0.1.0

- Added six native RHMI canvas screens, clearly labeled desktop fixtures, touch and rotary navigation, and lifecycle-bound sampling.
- Added fixture fault scans with ECU status, scan history, code search, filters, occurrence count and optional context.
- Added electrical charting, bounded local session logging, event timeline, a pinned dashboard and JSON evidence export.
- Added an optional read-only 12 V state-of-charge subscription and explicit missing/stale states.
- Added Windows emulator workflow, Store folder catalog and SDK-free package candidate. Target validation is pending.
