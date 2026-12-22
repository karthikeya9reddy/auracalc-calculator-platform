# Reproduce and report a calculation issue

This checklist helps separate a mathematical issue from input parsing, selected units, display precision or a device-specific interaction. It complements the [calculation assurance policy](../calculation-assurance-policy.md), [field measurement checks](REFORGE_FIELD_CHECKS.md) and [release recovery guide](RELEASE_RECOVERY.md).

## A small reproducible example

Open the [production site](https://auracalc-calculator-platform.pages.dev/), search for Average speed, and select the corresponding calculator. Set total distance to 150 m and elapsed time to 10 s. The documented result is 15 m/s, because 150 / 10 = 15. Changing the displayed speed unit to km/h gives 54 km/h; zero elapsed time should be rejected rather than produce a result.

These are synthetic educational reference cases, not instrument readings. The current [calculator definition](../catalog/public/average-speed.mjs) describes its method, assumptions, reference cases, version and review status. Do not use this exercise as a vehicle-safety or physical-device speed test.

## What to include in a report

- Public page or calculator identifier and source commit (if available).
- Exact input values, selected units and relevant locale settings.
- Expected result with a brief derivation or independent reference.
- Actual result, error message or display difference; steps that reproduce it.
- Device, operating system, browser version and whether private/offline mode or a restored history entry was involved.
- Whether the issue repeats after a fresh visit; include evidence only if it contains no personal data.

Use small synthetic numbers instead of medical, financial, location or other private inputs. A rounded display can differ from stored precision; include the selected output unit and displayed result rather than assuming the underlying computation is wrong.

## For repository contributors

Read the project's [engineering standard](eclipse/engineering.md) and assurance policy before changing a method. Add a regression case with independent expected results, then run:

```bash
npm ci
npm test
AURACALC_PUBLIC_URL=https://example.org npm run build
node scripts/audit-eclipse-build.mjs
```

Use a temporary checkout for the static build. Windows PowerShell users can set `$env:AURACALC_PUBLIC_URL = 'https://example.org'` before running the build. These commands are validation instructions, not proof that a new release has passed. Follow the existing release review process and keep physical measurements, provider-dependent behavior and high-consequence calculations within their documented limits.
