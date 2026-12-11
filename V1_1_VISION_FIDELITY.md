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

## Current Reforge scope

At the owner's stop point for catalog expansion, the experiment has 344 formula calculators, 41 above the 303-tool baseline. The build includes 3,080 converter pages and 48 research fields. At commit `970c531e`, all 225 tests passed with Chrome enabled and zero skipped. The rebuilt static site audit verified 3,478 sitemap URLs, 32 source-matched assets and every offline shell file. It also checked 10 page scripts and eight stylesheets referenced by the audited pages. The browser tests exercised the scientific pad, measurement workflows and feedback recovery with simulated device and mail responses. Earlier figures below describe earlier checkpoints.

The owner authorized merging the experiment into main after the release checks pass. Real-device GPS error, camera tracking in a measured scene, AR distance accuracy and owner receipt of submitted feedback still need external evidence. [Measurement field checks](docs/REFORGE_FIELD_CHECKS.md)

### Search discovery check, December 11, 2026

Google Search Console reported that the production homepage was unknown to its index. Its live test fetched the homepage and found it eligible for indexing. The public sitemap returned HTTP 200 and contained 3,394 URLs. Search Console accepted a fresh submission of the canonical sitemap, but its report still showed a fetch error and zero discovered pages during this session. The separate homepage indexing request hit the daily quota.

The Reforge build gives every unit conversion a static path through the measurement-type directory. Currency Converter, Live AR and Device Speedometer now have direct links. The build audit followed internal HTML links from the homepage and reached all 3,514 sitemap URLs. The prior application checkpoint at `6c6e37a2` passed 227 tests. The current build also passed the measurement page test and an HTTP smoke check for the new directory pages and measurement links.

## Reforge experiment checkpoints

| Visitor journey | Local implementation and evidence | Outstanding evidence |
| --- | --- | --- |
| Start device speed, move, stop, resume | /measure/speed/ validates fresh fixes, separates uncertain readings, releases watches and exports an optional coordinate-free field log. Chrome injected location fixes and checked unit switching, stop and a late callback. | Poco X6 Pro desk, shake, walk and passenger trip with an independent reference. Gauge review on actual mobile hardware. |
| Track an object | Local-only /prototype/reforge-motion/ follows a textured target and subtracts landmark translation. Synthetic patch translation and occlusion exercised. | Tracking retention, pose changes, perspective, lighting, calibrated scale and speed in physical units. |
| Measure a photo or AR distance | Pointer coordinates use the SVG screen transformation. Superseded image requests are ignored. AR avoids replacing a current hit-test source with an obsolete one. Unsupported AR links to calibrated photo measurement. | Real camera and WebXR trials; automatic subject selection, calibration usability and separate Photo + AI release checklist. |
| Find a tool using an everyday question | Four queries returned no result at baseline. After the local change each ranks the intended tool first, including salary increase, room tiling and average speed. | Broader query corpus, taxonomy review, latency distribution and mobile usability. |
| Read and use a result | After successful submission an offscreen answer scrolls into view. Reduced motion is respected. Method text uses scalable sizes and bounded line lengths. | Cross-browser zoom, touch and usability review. |
| Use the scientific pad | /scientific/ includes typed expressions, keypad, real-domain scientific functions, memory and local session history. Chrome evaluated a degree-mode expression and invalidated an erroneous result. | Larger keyboard/mobile usability review. Complex arithmetic is outside this checkpoint. |
| Discover new calculators and speed units | 306 formula definitions and 3,080 converter routes. Three number-theory tools exercise ordinary, inconsistent and bounded cases; the detailed expansion plan tracks 197 candidates. | Further bounded batches, candidate-specific primary sources and independent numerical verification. |
| Send owner feedback | Optional same-origin relay forwards a validated submission to an owner-managed Apps Script. Automated tests simulate forwarding, quota, duplicate suppression and failures. The local static preview retains email draft delivery. | Owner-approved preview configuration and an actual Gmail receipt. |
| Route and release checks | Build and audit pass at 87244448 with 3,440 sitemap entries, 48 field pages and 26 audited assets. 179 tests pass, zero skipped. | Physical benchmarks, independent Sentinel review, remaining release deliverables. |

Subsequent experiment verification covers 313 formula tools, 3,080 converter routes, exact membership of all 48 field pages, and 3,447 sitemap URLs. Ten of the 200 proposed tools are present. Calibrated planar tracking and editable photo-width proposals have synthetic ground truth. The two-reference tracking mode remains experimental. Field accuracy, assisted widths in varied real photographs, and feedback delivery require external evidence.

Code checkpoints: 6ec79f03 (measurement), d552aa2a (feedback relay), 87244448 (catalog and integrated workflows). Main remains at the pre-Reforge base. No production infrastructure was configured.
The moving-target AR option measures camera-to-print distance from two tracked poses in the same frame. Chrome exercised a 4 m initial reading, camera motion to 3 m, saving the reading, target motion to 5 m and tracking loss. The saved 3 m reading survived. Real-device image tracking and accuracy remain open. Current catalog evidence covers 339 tools, including 36 additions over the 303-tool baseline.

### December 3 owner interface review

At /scientific/, a successful calculation exposes Use result beside the answer. Search for a calculator by name, category or keywords. Choose its input using the displayed numeric value and unit. The destination opens with an editable field and waits for calculation. An expression edit withdraws the current answer. Chrome exercised a rectangle area of 119,025 m², transfer to arithmetic, unmatched and matching searches, Back, and deliberate reassignment of the numeric result to a width. This is numeric reuse with an explicitly selected target unit.

The mobile homepage uses the existing still artwork. Rapid cover changes make only the active artwork and its link eligible for display. Five page families were viewed at 360 and 1280 CSS pixels: homepage, scientific calculator, converters, a research field, and an input guide. The visual check confirmed the guide is readable and the scientific transfer fits the narrow viewport. Physical-device scroll performance still requires measurement.
