# AuraCalc Calculator Platform

AuraCalc is a responsive, statically deployable calculator website backed by a shared, dependency-free calculation engine. The Eclipse homepage opens onto a searchable catalog of formula calculators and unit converters. See the [development record](DEVELOPMENT_PROGRESS.md) for the approved design and verification history. Its 48-field directory is a research map, not a claim that every field has a finished calculator.

## Reforge V1.1 · experiment branch

You can search by task or unit, run a formula, then carry a result into the scientific pad. When you return to the originating calculator, choose the input to replace. Its other values and units remain available. On the homepage, the scientific pad follows the tool directory.

![Scientific calculator on the AuraCalc homepage](docs/eclipse/views/reforge-scientific-home-1280.png)

### Measurement workspaces

| Workspace | What it measures | What it needs |
| --- | --- | --- |
| Photo | Distance between selected points on the reference plane | An image and a known reference length |
| Live AR | Separation of tracked surface points or distance to a tracked reference image | A compatible device and browser with support for the selected tracking mode |
| Device speed | Travel speed and distance over observed intervals | Location permission and recent, usable fixes |
| Camera-motion prototype | Apparent target motion relative to a landmark, with optional planar calibration | Development server, textured targets and a stable reference plane |

The camera-motion prototype is available locally. Physical-device accuracy checks for camera motion, GPS and AR are pending. The [field test record](docs/REFORGE_FIELD_CHECKS.md) describes the reference measurements needed for each.

## Run the website locally

Install Node.js 20 or newer, open a terminal in this folder, and run:

```text
npm.cmd run dev
```

Open `http://127.0.0.1:4173`. Press `Ctrl+C` in the terminal to stop the local server.

The local server serves this project and an optional local-only photo analysis endpoint. Ordinary calculations remain local. When explicitly requested, AI photo analysis sends the selected image and question to OpenAI. The endpoint is limited to same-origin requests from the local computer and does not log image content.

### Enable photo AI locally

Set `OPENAI_API_KEY` as a server-side environment variable, then restart `npm run dev`. The key is never entered into the website or sent to the browser. An OpenAI API account with model access and billing may be required. Do not put the key in source files, commit it, or paste it into chat. The default model is `gpt-4.1-mini`; an operator can set `AURACALC_VISION_MODEL` to another compatible model. The optional AI button sends the resized photo and the user's question only when clicked. The model provides measurement guidance; numerical measurements still use the user-selected reference and calculation engine. The API request sets `store: false`; provider data handling remains subject to OpenAI's policy.

In PowerShell, in this project folder, use the following to enter the key without echoing it on screen. The key is available only to processes started from this terminal session:

```powershell
$auraSecret = Read-Host 'OpenAI API key' -AsSecureString
$env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', $auraSecret).Password
Remove-Variable auraSecret
npm.cmd run dev
```

The static build has no AI server. Public deployment requires a separately engineered authenticated backend, rate limits, cost controls, and privacy policy; do not expose the local endpoint to the internet. Live AR needs HTTPS (or localhost), browser support for immersive AR, hit testing and DOM overlays, and camera permission. It estimates the distance between two user-selected tracked surface points and has not been validated on physical devices.

## Build a static deployment bundle

```text
npm run build
npm run preview
```

The build creates `dist/`. The build script replaces that folder only when it recognizes an AuraCalc-generated marker (or the previous Nexora marker). You can deploy the contents of `dist/` to a static host that serves clean URLs and static ES modules. If a public HTTPS domain is configured, set `AURACALC_PUBLIC_URL` before building to generate a sitemap. No provider account, paid service, or public deployment is configured in this workspace.

## Run checks

```text
npm test
```

The checks use Node’s built-in test runner. Scrolling is native. The homepage loads its local GSAP animation bundle on demand.

## What works in this stage

- The approved Eclipse opening, responsive directory, keyboard search, saved tools and reduced-motion support
- A scientific calculator at `/scientific/` with a keyboard expression editor, degrees and radians, counts, memory and session history.
- A catalog of 344 published formula calculators, 3,080 separately counted unit-conversion pages, and a currency converter
- Unit conversion across the current curated physical-unit registry, with dimensional and temperature-role checks
- A currency converter using dated Frankfurter reference rates, with refresh and device-local history. Repeated requests share a bounded in-memory quote cache; outages explicitly mark a recent fallback as stale. It requires an internet connection; the rate date can precede today and the result excludes transaction fees.
- Formula Studio with scientific functions, named inputs, worked steps, saved definitions, four-scenario comparison, sampled plots and readable exports. Personal formulas are not part of the public catalog and do not check physical units.
- Typed, dimension-checked area-to-volume handoff with formula-version provenance
- Localized numeric input/display options, responsive layout, shared light theme, keyboard search shortcut, and reduced-motion styling
- Device-local result history with view, restore, delete, pause, and clear controls
- Readable print/Save as PDF reports and text downloads containing inputs, recorded method steps, results, precision notes and sources; local feedback capture/export, generated calculator information pages, and a static build
- Shared search with bounded typo tolerance, selected natural-language intents, and exact conversion-quantity prefill such as `500 N to lbf`. Prefilled values remain editable and require Calculate.
- Scientific display for tiny nonzero and very large results, malformed-history isolation, and stricter range/semantic checks on connected calculations
- A consent-gated advertising adapter interface; no ad provider is connected

## Boundaries

- Catalog methods are limited to their documented educational and estimate scopes. They do not approve structural, vehicle-safety, medical, tax, or other consequential decisions.
- Medical, finance, mining safety, code-based engineering, and similar high-consequence calculators require their own source, jurisdiction, qualified review, and release evidence before publication.
- Starter release records show developer self-review and executable reference cases; no independent domain review is recorded. “Published” here means included in this local product catalog, not deployed publicly.
- The unit registry and locale support are curated subsets, not exhaustive global coverage. Precision and rounding metadata do not yet select decimal or arbitrary-precision backends.
- Search uses local metadata and synonyms. Photo AI requires the optional local server configuration. AR and planar photo measurements are estimates. Unrestricted 3D reconstruction from a single photograph is outside their scope.
- History and feedback are stored in the current browser profile. Visitors can open an addressed email draft and send it to the project owner through their mail app. Sensitive values should not be stored on a shared device.
- The service worker installs a small shell and bounds its visited-resource cache to 180 entries. It does not download the whole catalog on install. Chrome verified that the scientific pad reloads and evaluates expressions offline after a direct visit completes cache installation. Physical-device offline checks are pending.
- Browser checks cover selected calculator, Studio, photo measurement, navigation, export and responsive flows. Public deployment, real-device AR, load testing and production-host verification remain outstanding. No million-user capacity claim has been established.

## Project map

- `web/` — AuraCalc website, responsive theme, catalog search, calculator workspaces, history, converter, service worker, and consent-gated ad adapter
- `catalog/public/` — published calculator definitions and registry
- `catalog/field-directory.mjs` — the 48-group research map
- `src/calculation-core/` — shared units, dimensions, parsing, arithmetic, release gates, execution, and workflow handoff
- `test/` — core and calculator reference tests
- `prototype/` — earlier product interaction demo, kept separate from the calculator website
- `calculation-assurance-policy.md` — source, verification, risk, and release requirements
- `baseline-engineering-report.md` — original workspace audit and implementation-stage records
- `deployment-and-maintenance.md` — provider-neutral static deployment and monthly maintenance guide
- `TITAN_RECONSTRUCTION.md` — latest change record, verification evidence, measured search performance and unresolved release gates

## Status and next checks

The development record covers the post-Aegis baseline, the Eclipse interface and the Reforge experiment. Catalog expansion stopped at 344 formulas and 3,080 conversion pages. Current release work focuses on measurement validation, mobile usability and confirmed feedback delivery. [Development history](DEVELOPMENT_PROGRESS.md) · [Field checks](docs/REFORGE_FIELD_CHECKS.md)

Use the homepage feedback form to report an issue or suggest an improvement. The email option opens a draft for the visitor to review and send.

For contributions, reproduce the issue through its public page and run the relevant checks. Keep synced files in `sources/` read-only. Consult the [assurance policy](calculation-assurance-policy.md) when a change affects a mathematical method or its limits.

Project and third-party assets have separate license terms. [Project license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
