# Architecture

```text
OAP / community kit lifecycle and canvas
      main.js     view.js
           Session + signal registry
      scanner.js    storage.js
           providers.js
```

`main.js` starts the application with the generated OAP entry and uses the kit's visibility, focus and canvas behavior. The native app uses the platform's content region and leaves its Back/Home/status chrome to the HMI. The 1600 × 520 logical canvas is composed into the verified community 1920 × 720 iDrive 7 surface. The GPU path supports tab/row targets, on-screen search and controller focus. The kit's standard HMI button path offers page cycling and basic actions when routed targets are unavailable.

`providers.js` isolates the synthetic callback-based ECU reader from the optional vehicle signal subscription. Device mode has no scanner transport. The signal binding is created while AHG is visible, released on hide and honors the kit's Stop all callback. A four-second setup deadline caps the connecting state. If the kit returns a handle after the deadline, AHG closes it. There is no app autostart, independent background job, wake request or diagnostic sweep. The kit owns HMI and lifecycle traffic. Its signal helper can do availability/initial reads when a field's installed config declares a getter. AHG declares a subscription only and sets no polling option.

`session.js` owns freshness, bounded snapshots, warnings and timeline events. It samples available values at two-second intervals without scheduling an ECU read. Samples carry a timestamp and source. A source outage or age over 15 seconds makes cached values stale. The UI shows last-successful fault rows separately from failed responses. Synthetic voltage markers correlate on the same UTC clock as other observations. They use a fixture threshold and carry no diagnostic interpretation. The native adapter exposes vehicle-reported state of charge, not an independently measured battery value.

`scanner.js` allows one simulated scan with one ECU read in flight. The inter-read delay is 280 ms and the per-ECU fixture timeout is 850 ms. These are desktop behavior parameters. Live rate limits and integration need a separate target-specific review. App hide cancels scanning and stops session logging.

`storage.js` retains up to 360 logged samples, 80 events and 12 scan records per session store. Live traces hold 60 points in memory. An opt-in recording samples every 2, 5 or 10 seconds, with occasional atomic snapshots and a flush on leaving. Each JSON file is capped at 256 KiB. A local report is overwritten explicitly by the next export, with no network transfer. Desktop fixture scenarios write separate data from vehicle mode. The report schema contains normalized signal and fault evidence with timestamps, and has no VIN or raw vehicle payload field.

Future service and coding designs belong in separate modules. Plan read-only inspection or simulation first. Keep actuators, reset, coding writes and security access out of the application pending separate permission and design review.
