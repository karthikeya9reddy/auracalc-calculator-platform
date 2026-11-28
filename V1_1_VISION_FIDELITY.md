# Aura Calc V1.1 engineering handoff

| Aegis goal | Implemented journey and evidence | Review still needed |
| --- | --- | --- |
| Fast discovery | Search the homepage, find a misspelled tool name or a directed unit pair, and open its existing route. The paired benchmark used 3,341 definitions and nine exact, intent, typo, and unmatched queries with identical ranked results. Median search was 15.31 ms before and 5.88 ms after. | Field performance and mobile hardware measurements |
| Trustworthy results | Open a specialist calculator, enter values and units, and press Enter. Editing an input takes the old answer and its actions out of the active result. A display-unit change keeps the answer available, and existing saved records remain readable. The browser regression exercises this workflow and the full suite covers published calculations and converter round trips. | Independent formula review beyond the existing reference cases |
| Accessible interaction | The homepage skip link moves keyboard focus to main content, search shows focus, and the feedback type requires a real selection. Chrome checked 320 px reflow, reduced-motion scrolling, contrast, and calculator error focus. | Screen-reader speech, broader zoom and cross-browser checks |
| Reliable delivery | Static generation writes into staging. The published URL structure, canonical metadata, ownership files, and sitemap are preserved. Chrome checked branded 404 handling and a cached Measure link with mode and locale while offline. Cache Storage keys omitted query data. | Hosting preview verification and offline use on first visits |
| Compatible hardening | The static bundle carries a report-only Content Security Policy. The local preview can enforce it for testing. Camera, location, and XR remain same-origin and microphone access stays disabled. | Confirm analytics injection and integrity in an authorized Cloudflare preview before considering enforcement |

## Constraints for later interface work

- Keep calculator methods, received units, versioned results, and history migrations on the shared calculation path. Preserve the ability to distinguish new calculations from saved records.
- Keep direct routes usable and measure both cold startup and first search when changing script delivery, graphics, or animation. Use equivalent desktop and mobile test conditions and preserve reduced-motion behavior and visible keyboard focus.
- Run `npm test` and `npm run build` at integration checkpoints. Set `AURACALC_CHROME_PATH` to a Chrome executable to enable the browser regression. Use `AURACALC_ENFORCE_CSP=1` for isolated policy enforcement tests.
- Apply the release checks in [deployment and maintenance](deployment-and-maintenance.md) before a separately authorized deployment.
