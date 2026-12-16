# Sentinel audit of the live Reforge release

## Release verdict

**NO-GO for a new production promotion.** The live site was audited read-only. The remediation package is for the experiment branch. Public routes and the published catalog are available, and the follow-up candidate addresses verified accessibility, disclosure, security-header and currency-provider gaps. Field performance, physical measurement, rights clearance and jurisdiction-specific review remain open.

| Baseline | Observed state |
| --- | --- |
| Production | Reforge merge `5c9a78a5622d50d0c57571ae520b17a7a1f0dbc8`, served by Cloudflare Pages on December 12, 2026 |
| Experiment starting point | `f12859be0820eb61348a0209e02b6261ba491004`. The production merge had the same application tree. |
| Impact of the audit | Candidate changes are confined to `aura-v1.1`. Live Git history, deployment settings, search properties and integrations were inspected without modification. |
| Recovery | The archived release is `auracalc-v1.1-reforge`. The preceding release is `auracalc-v1.1`. The previous production revision is the first parent of the Reforge merge. [Rollback instructions](../RELEASE_RECOVERY.md) |

## Findings and fixes

| Severity | Live evidence | Candidate response |
| --- | --- | --- |
| High | axe-core found 75 desktop label-in-name violations across six page families at 1440 px. The 390 px run found 72 label-in-name violations and one prohibited label on the artwork wrapper. Card labels differed from the visible link text and input-help labels omitted the visible question. | Cards, directory links and brand links use their visible content as their name. Input guidance keeps the visible question and appends the field and calculator. The artwork wrapper has a named group role. Changes live in shared source and the field directory generator. [WCAG 2.2](https://www.w3.org/TR/WCAG22/#label-in-name) |
| High | Three local mobile Lighthouse runs showed median 2,563 ms of total blocking time. The trace attributed substantial startup scripting to the homepage search module, which built the full converter text index up front. A first attempt to defer the whole index raised the first exact converter input-handler median from 51.5 to 374.1 ms. | Exact pairs now use the directed lookup immediately. The secondary text index builds in batches and yields between batches. Formula results remain available while converter suggestions prepare. Only results for the current query are shown. |
| Medium | About & Privacy described browser storage and email. It omitted the hosted analytics request and the preview's direct feedback relay. Chrome observed the Cloudflare beacon and performance endpoint. The live feedback status reports disabled and the experiment relay was previously verified. | About & Privacy explains the observed processing, browser controls, relay routing, accessibility contact and links to the shipped licenses. |
| Medium | The live HTTP entry point redirects to HTTPS. The final HTTPS responses had no Strict-Transport-Security header. The content security policy is report-only. The provider's injected analytics tag has no integrity attribute in the observed HTML. | The candidate adds a host-only one-day HSTS policy and consistent feedback JSON response headers. Content security policy enforcement and the managed analytics integration require a separate deployment decision and validation. [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/) · [Cloudflare beacon integrity guidance](https://developers.cloudflare.com/web-analytics/faq/#how-can-i-enforce-subresource-integrity-sri-with-the-js-beacon) |
| Medium | A malformed entry such as a null value or array-valued currency code could cause list parsing to throw and silently fall back to a small local list. A live USD-to-INR request did return a dated reference quote during this audit. | The currency list discards malformed rows while keeping valid entries. Existing invalid-rate, offline cache and history cases remain covered. [Frankfurter documentation](https://frankfurter.dev/) |
| Medium | An existing photon test used an absolute tolerance greater than the expected result. A value of zero could satisfy it. | The 1 Hz test now checks the exact Planck constant and the joule output unit. [NIST Planck constant](https://physics.nist.gov/cgi-bin/cuu/Value?h) |
| Medium | One of 261 baseline tests failed while deleting Chrome's temporary profile after an offline test on Windows. The exception identified a locked Crashpad metrics file. | The runner allows a longer bounded cleanup retry. The worker test also verifies retirement of old AuraCalc caches and preservation of unrelated caches. |

## Certification matrix

| Domain | Status and evidence |
| --- | --- |
| Mathematical accuracy and engineering | **PARTIAL.** Catalog scope inspection classified all 344 formulas as R0. Existing representative source, dimensional, boundary and workflow tests cover published families. The assurance policy still calls for qualified review according to use and risk. R0 metadata and automated tests are insufficient evidence for consequential use. [Calculation assurance policy](../../calculation-assurance-policy.md) |
| Converters and currency | **PASS for the tested scope.** Every one of the 3,080 generated conversion routes is exercised by the round-trip test. Selected exact scale and temperature cases use independent references. The live currency page returned a valid dated quote and its coverage includes failure, invalid response, cache and same-currency behavior. This is a reference-rate converter. |
| Formula Studio, Calculation Flow and history | **PASS for the tested scope.** Formula parsing, published result actions, history restoration, compatibility and flow are covered by the application suite. A browser check used the scientific pad to solve `(18 + 6) / 4` and render `6`. |
| Visual direction, responsiveness and motion | **PARTIAL.** The artwork-led home, ruled catalog and sensitivity and handoff panels preserve the approved Eclipse structure. Screenshots of the live landing, calculator and scientific pages corroborated the hierarchy at 390 and 1440 px. Hardware scroll cadence and mobile Safari remain open. |
| Accessibility | **PARTIAL.** Automated WCAG checks of representative rendered routes and keyboard regressions cover concrete defects. Manual VoiceOver, TalkBack and physical touch verification remain open. The scan does not establish site-wide WCAG conformance. |
| Performance | **PARTIAL.** Live Lighthouse mobile and desktop runs and repeated local mobile runs establish separate baselines. The field report in Search Console had insufficient data for either device class. The Cloudflare dashboard required sign-in, so account metrics and first-party real-user p75 values remain unverified. |
| Hosting and security | **PARTIAL.** Representative production routes returned HTTPS 200, a deliberately unknown page returned 404, and the live headers protect MIME handling, framing and device permissions. CSP is report-only. Public GET probes and local defensive tests covered documented API behavior. This audit made no live abuse tests or production setting changes. |
| Privacy and trust | **PARTIAL.** A candidate technical disclosure covers observed flows. The tests observed no AuraCalc cookies in fresh sessions. The Cloudflare measurement request establishes an external data flow, so zero cookies does not establish zero telemetry. Controller, retention, legal bases and international transfer details remain owner decisions. |
| Copyright and third-party licenses | **PARTIAL.** GSAP and Lenis matched the publisher packages and their notices ship. Fonts have local OFL notices. Some media provenance is missing, and independent passage-level clearance across the catalog is incomplete. [Copyright audit](COPYRIGHT_AND_LICENSE_AUDIT.md) · [Media register](MEDIA_RIGHTS_REGISTER.md) |
| Trademark and legal readiness | **BLOCKED.** The name screening found an active, similarly named calculator. There is no definitive clearance, market analysis or approved terms of use. See the legal checkpoints below. |
| SEO and indexing | **PARTIAL.** The production sitemap returned valid XML with 3,514 unique canonical URLs. Robots points to the singular sitemap. Google verification remained reachable. Search Console still reported “Couldn’t fetch” and zero discovered URLs for the canonical entry on December 12. The former plural sitemap remains a separate stale submission. Bing's XML ownership file is present. The Bing account and live indexing results remain unverified. |
| Build, navigation and recovery | **PASS for the static artifact.** The build verifier matched 3,514 sitemap entries to registered and internally reachable routes, with 48 field routes and five intentionally unindexed empty fields. The supplemental static scan found zero missing page targets across 43,046 internal links. Two scientific fragment links use JavaScript examples instead of static element IDs. Recovery tags remain intact. |
| Service worker | **PARTIAL.** The worker has a bounded same-origin cache and excludes API traffic and private query keys. The automated checks cover the new activation cleanup and offline calculation journeys. Installed update behavior on physical phones remains unverified. |
| Physical measurement and the excluded workflow | **BLOCKED.** Actual AR device tracking and independent GPS comparisons remain missing. Photo + AI was excluded from this mission. The live hosted AI status reports `configured:false`; no hosted image processing was exercised. Separate verification is required before enabling a provider. [Field checks](../REFORGE_FIELD_CHECKS.md) |
| Monetization and operations | **PARTIAL.** The audited public flow showed no billing or ads. Keep any future ad or paid integration subject to a separate owner review. Monitor build results, 404s, rate outages, error reports, indexing and field performance under the established recovery process. |

## Observed privacy flows

| Flow | Recipient and control |
| --- | --- |
| Calculation inputs, search and local records | Search and calculations run in browser code. History, favorites, local drafts and saved formulas use browser storage. Visitors can delete records in the relevant UI and clear all site data using browser controls. Generated reports are local until exported or shared. |
| Currency | Frankfurter receives a currency-list request and the selected pair. The amount is applied locally. Quotes are cached in memory and dated. The rate provider's handling of network metadata remains subject to its terms. |
| Feedback | The user can send through their mail app. When the direct relay is enabled, the feedback type, entered text and report ID pass through Cloudflare and Apps Script to the owner's Gmail account. Production uses the mail-app option with the relay disabled at audit time. The audit did not send mailbox messages. |
| Hosting and analytics | Cloudflare serves the site. The live homepage loads its beacon and sends data to the Cloudflare RUM endpoint. Observed responses also advertise network-error reporting. Confirm account retention, retention of Gmail feedback, processor arrangements and analytics presentation before formal policy approval. |

## Legal checkpoints for owner review

| Topic | Evidence and decision still needed |
| --- | --- |
| India data protection | MeitY's Gazette sets staggered commencement from November 2025. Confirm the operator's status, processing and applicable dates before treating the technical notice as a compliance policy. [Commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) |
| EU GDPR and UK privacy and storage rules | Assess territorial scope, hosting and analytics, feedback retention, contact and rights handling, processors, transfers and any applicable storage exception. Browser storage and performance collection must be evaluated using their actual purposes. [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) · [ICO storage and access guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/) |
| Consumer, accessibility and commercial disclosures | Confirm intended markets, whether paid services will be offered, contact details and any country-specific obligations. The public About page covers current technical practices and limits. Terms of use and statutory compliance need owner and qualified review. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| Ownership, artwork and brand | Close the two provenance gaps documented in the media register and review the similar-name listing. Preserve the existing rights notice and package terms. |

## Release evidence and follow-up

Chrome browser and Lighthouse evidence was collected December 12. Representative routes included home, rectangle area, converters, currency, Formula Studio, scientific calculator, the research directory, About, Live AR and Device Speedometer. The manual and automated review used synthetic values and local browser sessions. The live production checks used read-only requests.

The initial live Lighthouse mobile and desktop performance scores were 59 and 64. Initial LCP was 2,424 ms on mobile and 755 ms on desktop. Those were individual public-network lab runs and had no authority as field metrics. The three-run comparable local baseline had median mobile LCP 3,036 ms, total blocking time 2,563 ms, and homepage search-module scripting 1,769 ms.

### Checkpoint before the requested redesign

The final exact-pair implementation returned the same converter in a five-sample Chrome comparison. Cold input-handler medians were 60.9 ms for the live script and 60.6 ms for the candidate. Repeated-query medians were 55.4 and 48.7 ms. A 390 px browser check typed a general query, replaced it with a directed pair during indexing, and confirmed immediate exact results and no stale suggestions. The batched index passed the same-ranking regression.

Eight independently derived formula cases and three exact converter references passed. These included a mixed-unit rectangle, the percentage calculator's canonical ratio, a 5–12–13 triangle, Ohm's law, hydrostatic gauge pressure, electrical energy, a gear ratio and the Planck constant. The ownership files and deployed route metadata remained intact.

The final pre-redesign candidate passed all 262 automated tests. The static build verified 3,514 sitemap entries and linked routes, 344 formula calculators, 3,080 converters, 48 field pages, and 32 assets. The candidate was verified locally.

The owner requested a new visual reconstruction after these checks. This is a remediation checkpoint. Repeat interactive, accessibility, performance and deployment verification on the redesigned candidate before issuing a new release verdict.

## Print redesign candidate

The owner confirmed permission to reproduce the reference design and requested AuraCalc-specific artwork and palette. The experiment candidate uses an original engraved surveying scene, a yellow and oxide-red page rhythm, and restrained green in secondary chapters. The real homepage retains calculator search, history, and its existing hamburger choreography. The redesign replaces the prism and workspace illustrations with a red typographic chapter, scroll-linked perspective plates, and a sticky mathematical specimen beside the workspace articles. The shared utility templates use the same palette and ruled headings.

The existing automated suite completed with 262 passes on the first redesign candidate. The revised plate sequence passed targeted browser regressions for scientific transfers, mobile artwork selectors, search, category browsing, and converter submission. After the mobile artwork and motion startup refinements, Chrome route checks passed at 320, 390, and 1,440 pixels across the homepage and eight representative workspaces. These checks exercised search focus, menu dismissal, and motion startup. The generated layout audit examined 3,472 routes at two widths with no missing headings or horizontal overflow. The final package audit verified 3,514 sitemap entries and 35 assets. The desktop and mobile engravings weigh 121,298 and 41,276 bytes respectively.

An intermediate mobile Lighthouse run after artwork compression and deferred motion measured 3.29 seconds LCP and 2.87 seconds TBT. This was a local lab run before the final plate sequence. It does not clear the performance gate.

This is a local experiment candidate. The existing production release verdict and physical-device, field-performance, and indexing limitations still apply. The audit did not change production configuration.

### Paired recording review

The 92.7-second recording is a desktop website presentation. The review paired twelve representative composition and interaction states against the real AuraCalc browser output and inspected denser frame windows around the animated transitions. The recording has no direct counterpart for the calculator forms, converter inputs, Formula Studio, measurement modes or recovery pages. Those families were assessed using the same chapter typography, controls and paper treatment, with separate browser and layout checks.

The largest corrections were the contiguous five-cell masthead, the lower split-caption cover, torn chapter edges, three perspective plates, the oversized horizontal word passage, a 40/60 workspace split with a pinned specimen, and a red in-page navigation wipe. The fixed workspace links still use normal fragment navigation and keyboard focus. Calculator logic, histories and data handoffs continue to use the existing implementations. Reduced-motion users receive the static chapter composition. The instrument engraving is original generated AuraCalc artwork, stored as 115,220-byte and 44,126-byte desktop and phone WebPs. The recording, extracted reference frames and comparison gallery stay outside the deployable site.

The four targeted browser regressions passed. Chrome also visited sixteen representative page routes across desktop and phone layouts, including measurement, scientific, converter, information and recovery pages. Results on production indexing, real-device tracking and field performance remain outside this local visual comparison.

### Layered print and scroll motion

The gallery now rotates three arched plates around one three-dimensional axis. The decorative reel passes the plates in front of one another while the active workspace link and controls retain their positions. The hero foreground, rear engraving and headline move on separate scroll tracks. The shared wallpaper uses one gradient-blended engraving layer with a smaller source on phones. Tool controls, result panels and dialogs use the shared paper and ink palette. A viewport-height observation band keeps the pinned specimen synchronized with the right-hand workspace content.

Native scroll timelines handle the opening and shared background in supporting browsers. Desktop GSAP loads near the reel and word passage. The layer animations are static when reduced motion is selected. Real-time wheel input, fragment links and calculator behavior remain unchanged.

In a single local Chrome test of 100 scripted scroll frames per case after warm-up, the 1,440 px homepage's 95th-percentile frame interval was 66.8 ms on the preceding commit and 13.5 ms on the revised candidate. The final desktop rectangle and converter route samples also measured 13.5 ms at the 95th percentile, with five converter frames above 25 ms. These observations are specific to the test browser and hardware. They do not establish 90 fps or field performance.

## Lightweight candidate and follow-up verification

This local candidate restores the giant desktop Workspaces passage. Its first frame anchors the W at the reading edge. A small complete chapter label stays visible while the text moves. The hamburger uses the production sweep timing with the current print palette and viewport-sized panels. The shape system distinguishes capsule actions, circular controls and asymmetric paper surfaces.

The cold mobile browser sample transferred 1,248,286 encoded bytes for local scripts, styles, fonts and WebP resources on the preceding preview and 1,223,213 on the candidate, a reduction of 25,073 bytes. Both samples had 103 resources. The candidate deferred converter definition construction and avoided loading the wheel library before desktop pointer input. Removing two unused WebPs, GSAP and ScrollTrigger, then restoring the previously audited Lenis module, reduced the shipped motion and art inventory by 171,068 bytes. These are local observations rather than real-user timing or a frame-rate claim.

| Domain | Follow-up evidence | Status |
| --- | --- | --- |
| Discovery and offline | The directed query test confirms incompatible pairs show a clear message and exact temperatures and data units preserve the original input. The offline converter test confirmed its new dependency graph is cached with the HTTP cache disabled and that conversion still worked after server shutdown. | Pass for these paths |
| Mathematics and existing functionality | The reference browser test exercised 36 calculator routes and passed in isolation. The full first run exercised 262 tests, including registry, reports, feedback, safeguarding and all-converter round trips. The follow-up validation below records the initial failures and their rechecks. | See final validation |
| Visual and accessibility | Chromium exercised the motion and keyboard states from 390 to 1,440 pixels. A transient low-contrast catalog caption was corrected by keeping the text opaque during its entrance. Focus, touch and native reduced-motion checks are included. | Partial. Manual assistive technology and owner review remain open |
| Performance | Chrome observed intermediate wheel positions and a settled position. The enhancement has no idle animation loop and turns off with reduced motion. | Partial. Sustained 90 FPS, hardware cadence and field Web Vitals remain open |
| Security and privacy | Bundled software inventory is smaller. Existing local defensive API and feedback contract tests remain the applicable checks. This follow-up made no external submissions or production setting changes. | Partial. Hosted CSP and retention decisions remain open |
| Licensing | The current artifact excludes the two unused operator images and the unused GSAP files. Lenis license and active font notices are included. | Partial. Historical trademark, artwork provenance and legal review requirements remain open |
| Discovery and release | Static audit verified the 3,514 sitemap targets and matched them to the existing public route catalog and canonical metadata. The live robots endpoint was unavailable through the external browse tool in this follow-up. | Partial. Search Console indexing and account checks were not revalidated |

**Release verdict:** Keep the candidate on the experiment branch. Physical GPS and AR measurements, production refresh and indexing, ownership and legal clearance, field performance, and owner acceptance remain open. See [vision fidelity](../V1_1_VISION_FIDELITY.md) and the preceding certification matrix for the production boundary.


### Final local validation

- Generated layout audit examined 3,472 calculator, converter and field pages at 390 and 1,440 pixels. It reported zero issues across 6,944 layouts.
- The initial browser suite exposed a stale offline dependency probe, an assertion that read the converter loading state too early, a multi-route timeout and an image-readiness race. The offline probe now checks the actual converter registry. The directed search test waits for the result and verifies the original value carries through. The reference forms passed in isolation.
- The new browser regression verifies lazy wheel loading, intermediate scroll positions and the return to native behavior when reduced motion is enabled. Scoped WCAG A/AA scans on the homepage reported zero violations at 390 and 1,017 pixels after the catalog caption change. These were automated scans.
- The measurement handoff and photo outline browser tests passed in this round. The width and outline controls did not yet share the decoded-image readiness guard. The release polishing pass below applies and verifies that guard.

### Menu follow-up and visitor check

The December 12 reference shows the panels sweeping into place first, masked lettering rising afterward and a strip of the page remaining visible below. The experiment menu follows that timing with its own print palette. Its four panels take 790 milliseconds each and start 85 milliseconds apart. The menu stays mounted through closing. A second click during the sweep reverses the panels immediately without reapplying the stagger. Keyboard focus enters on activation and returns on Escape. Touch retains normal pointer focus. The reduced-motion menu opens and closes immediately.

The visitor walkthrough used the menu to open converters, converted 5 m to 16.404199 ft, returned to the homepage, closed the menu through the search shortcut, found Rectangle area and perimeter, calculated an area of 36 m² from 12 m and 3 m, and confirmed the saved result after reloading. It also covered quick reversals and checked that closing preserved the scroll position. The journeys passed in desktop and touch-width Chromium and in WebKit at 390 pixels. Chromium also passed the 320-pixel reduced-motion journey. Chromium initially reported an invalid-state error during cross-page snapshot transitions. Navigation now uses the browser's ordinary document change with the existing page-heading and in-page animations. The open-menu keyboard and automated accessibility check passed at 320 and 1,440 pixels.

A read-only production fetch returned HTTP 200 for robots.txt and application/xml for the sitemap. Robots identifies the singular sitemap, which contains 3,514 entries. This establishes public reachability. Search Console indexing, physical GPS and AR validation, owner review, rights clearance and sustained 90 FPS remain open. The preview remains on the experiment branch.

### Release polishing and first-time use

The homepage title now settles once with a short transform-only movement. It remains stationary with reduced motion enabled. Workspace links use inset rounded surfaces, while shared controls and result panels use distinct shapes. The homepage, calculator setup, directory and Studio copy was shortened where nearby content already explains the next action. Sources, limits, privacy notices and functional links were retained.

A fresh Chromium session found a calculator from “room area,” calculated 36 square metres, downloaded its report and restored its history after reopening. It also checked saved formulas and pinned scenarios, scientific expressions, field discovery, local feedback drafts and export, the practice photo and the AR support and speedometer entry points. The width and outline tools now both wait for a decoded image. The complete automated run at this checkpoint passed 263 tests, including the measurement handoff and photo outline workflows.

The narrow-screen route audit found measurement navigation spilling past a 320-pixel viewport and clipping on the expanded AR target form. The shared navigation can now wrap, and both inputs fit the form. Dedicated AR and speed routes also render the selected instrument before JavaScript loads. The final settled browser scan covered 16 route types at 320 and 1,440 pixels. The generated layout audit checked 3,472 calculator, converter and field pages at 390 and 1,440 pixels and found zero issues across 6,944 layouts. The build audit verified 3,514 sitemap entries.

The production promotion remains on hold. The browser run did not exercise GPS, AR or moving-image tracking on supported hardware. Brand and rights clearance remain open. The release candidate stays on the experiment branch.
