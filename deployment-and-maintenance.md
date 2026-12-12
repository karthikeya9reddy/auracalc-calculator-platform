# AuraCalc deployment and monthly maintenance

Cloudflare Pages serves the existing release from `main`. Development continues on `aura-v1.1`, which publishes a separate preview with a `noindex` response header. A preview test confirmed delivery to the owner's Gmail inbox. [Production](https://auracalc-calculator-platform.pages.dev/) · [Reforge preview](https://aura-v1-1.auracalc-calculator-platform.pages.dev/)

## Run and review the site locally

Install Node.js 20 or newer. From the project folder:

```text
npm test
npm run build
npm run preview
```

Open `http://127.0.0.1:4173` in a browser and review the home page, calculator pages, converter, history controls, feedback form, keyboard flow, and narrow-screen layout. Selected desktop and narrow-screen browser checks have been completed locally; real mobile hardware, camera permissions, AR tracking and screen readers remain release checks. Stop the preview with `Ctrl+C`.

## Prepare a static deployment bundle

1. Choose a static host and domain, then confirm it supports HTTPS, clean directory URLs (for example `/calculators/rectangle-area/`), and JavaScript ES modules with the correct MIME type.
2. Set `AURACALC_PUBLIC_URL` to the site's final HTTPS origin before building if sitemap and canonical links are wanted. For PowerShell:

   ```powershell
   $env:AURACALC_PUBLIC_URL = "https://your-domain.example/"
   npm run build
   ```

   Use the real domain only. The build rejects non-HTTPS values and paths beyond the origin.
3. Use **`dist/`** as the document root. Configure any Pages Functions through Pages and keep Preview and Production bindings separate. Keep the project root, `sources/` and development files out of the document root.
4. Verify the deployed home page, every generated calculator route, unit converter, module loading, HTTPS, service-worker registration, canonical URLs, sitemap, and `robots.txt` in a browser.
5. Keep a copy of the last known-good deployment bundle so it can be restored if a release has a problem.

`npm run build` copies the website to a staging directory, regenerates calculator pages and service-worker routes there, and moves the completed bundle into `dist/`. The source tree stays untouched. An existing `dist/` must have the AuraCalc build marker. On Windows, stop the local preview before rebuilding if it holds a lock on `dist/`. For a local 404 smoke check, open an unknown route with `npm run preview` and confirm that it displays the branded page with HTTP 404. Lenis is vendored under `web/vendor/` with its license. Update the package, vendored module, stylesheet, and license together.

## Add or change a calculator

1. Follow `calculation-assurance-policy.md`; identify the exact use, exclusions, risk class, jurisdiction (where relevant), authoritative formula source and edition, units, and precision limits.
2. Add a versioned method definition under `catalog/public/` only after its risk-appropriate review is complete. Keep test fixtures out of the public catalog.
3. Add expected-value, boundary, invalid-input, unit, and regression cases. Have a second person independently derive and review the expected values when the risk policy requires it.
4. Run `npm test`, `npm run build`, then review the affected pages in a real browser. Inspect workflow links and downstream definitions if the changed method feeds another calculator.
5. Record the change and source/review evidence with the method version. Publish the new static bundle only after its release record is accurate.

The current starter calculators record developer self-review and automated/reference cases. They do not claim independent domain review. Do not use them for structural design, safety, medical, tax, or other consequential decisions.

## Monthly maintenance routine

- Check whether referenced equations, standards, data sources, supported units, or software dependencies changed. Immediately revisit affected methods when a source correction, bug report, or scope change is found.
- Review feedback for suspected result issues and missing tools. Device drafts remain local until the visitor exports them or sends a report. For a configured environment, verify that the report ID from an authorized test appears in the owner's inbox. [Relay runbook](integrations/gmail/README.md)
- Run the automated checks, build the bundle, review changed pages on desktop and mobile browsers, and confirm links, units, warnings, and result provenance.
- Retain the current and prior release bundles, record the changed calculator versions, and verify that a rollback copy is usable.
- Recheck privacy and consent before adding analytics, AI, camera uploads, account services, or advertising. The advertising adapter is disabled unless explicit consent and an adapter are supplied; no consent platform or provider is installed.
- Revisit accessibility, security headers/content policy, backups, uptime monitoring, incident reporting, and operational ownership before inviting public traffic.

## Reforge production release checks

Reforge remains on the preview branch. Confirm the reviewed build, device evidence, independent release review and Search Console sitemap status before promoting it. The existing live XML sitemap is accessible over HTTPS. The separate Sitemaps report still needs a successful processing result. After an authorized release, verify the homepage, `robots.txt`, XML sitemap and representative tool routes on production. [Current evidence](V1_1_VISION_FIDELITY.md) · [Release recovery](docs/RELEASE_RECOVERY.md)

The bundle includes a `_headers` file for hosts that support it. The camera, location and XR permissions are limited to the same origin. Microphone access is disabled.

The Content Security Policy is delivered in report-only mode. To enforce the same policy in an isolated local preview, set `AURACALC_ENFORCE_CSP=1` and run `npm run preview`. Inspect browser security messages while testing calculations, report printing, offline use, currency rates, and Measure. The candidate permits the Cloudflare beacon, Frankfurter rates, Google Fonts used by the legacy prototype, and local media previews. Verify the injected beacon and its provider-managed integrity behavior in a reviewed Pages preview before enabling production enforcement. This policy has no remote report collector.
