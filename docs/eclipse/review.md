# Eclipse Ω · Instrument room

Open the [local application](http://127.0.0.1:4195/) or the [local production build](http://127.0.0.1:4196/). From the homepage, select **Trace path**, change the winding ratio, then turn the view angle. Choose **Find a calculator** to move directly into the searchable directory. For a numerical comparison, open **Kinetic energy**, calculate a result and expand **Explore input sensitivity**.

## Visual record

| Experience | Browser evidence |
|---|---|
| Original V1.0 and post-Aegis | [V1.0 homepage](views/v1-home.jpg) · [Aegis homepage](views/before-home.jpg) · [Aegis calculator](views/before-calculator.jpg) |
| First Eclipse critique | [Desktop contact sheet](views/first-pass-desktop.jpg) · [Phone contact sheet](views/first-pass-phone.jpg) |
| Finished opening | [Desktop](views/home-desktop.jpg) · [Tablet](views/home-768.jpg) · [Phone](views/home-390.jpg) · [Trace mode](views/trace-desktop.jpg) |
| Discovery and computation | [Index](views/directory-desktop.jpg) · [Research fields](views/fields-desktop.jpg) · [Calculator](views/calculator-desktop.jpg) · [Engineering on tablet](views/engineering-768.jpg) · [Sensitivity](views/result-sensitivity.jpg) |
| Specialist workspaces | [Unit conversion](views/convert-desktop.jpg) · [Currency](views/currency-desktop.jpg) · [Formula Studio](views/studio-desktop.jpg) · [Measurement Lab](views/measure-desktop.jpg) · [History](views/history.jpg) |

The [side-by-side comparison](views/comparison.jpg) uses actual Chrome renders. The original Ascension screenshot attachments remain a historical reference in the conversation. Their original image files were unavailable at the supplied paths. The restored application and the V1.0 capture came from independent copies of the recorded Git revisions.

## How the references changed the application

The owner confirmed **18 recordings** in the complete collection. The [recording study](recording-study.html) links observations to the original local MP4s. Three moments drove different design decisions.

- **Lusion, 0:45.** A bounded scene can occupy substantial space while navigation remains legible. The instrument room gives the selected object its own optical bed and keeps the navigation stationary beside it.
- **Sidejob, 0:35.** Selection and surrounding context remain visible together. The topic index stays beside the result field on desktop. On phones the filters precede results and every destination remains a conventional link.
- **Horned Hare, 0:40.** Contrasting regions can establish a clear reading order. A calculator gives inputs and results separate columns, with working, numerical sensitivity and transfer actions attached to the answer.

The original homepage gave its largest object to a catalog count. The first Eclipse version gave that space to a real knot, but still placed a large headline beside artwork and put three links beneath it. The finished homepage moves the title across the full width and puts four useful destinations alongside the instrument. Phone navigation precedes the model. This lets someone open a calculator, converter or measuring tool before interacting with the artwork.

The [four direction studies](directions.html) compare a light linear ruler, a dark discipline index, a light/dark split instrument and the selected harmonic instrument. Each study supports changing two lengths and selecting a real destination. The [captured studies](views/directions.jpg) show their four layouts. The ruler was fast to scan at the cost of visual range. The discipline index consumed valuable phone width. The split instrument worked for short quantities, but prescribed the same composition for every problem. The harmonic direction lets discovery, computation and measurement each use their own structure. No reference footage or wildlife photographs ship with the site.

## Design and engineering decisions

| Component | Implementation |
|---|---|
| Type and color | Self-hosted DM Sans leads navigation and input labels. Instrument Serif carries instrument names and italic display text. Tabular figures keep changing numerical values aligned. Pearl text, glacier reference marks and copper selected states sit on charcoal blue. Focus rings, labels, markers and borders reinforce color. |
| Mathematical artwork | Three original renderings are generated from a torus-knot centerline, a local tube frame and a fluted surface. The interactive projection uses the same winding ratios, camera and dimensions. The adjustable view angle changes orientation only. |
| Motion | A user-initiated GSAP 3.13 timeline traces the winding path and settles the readout. The canvas supports direct angle changes with touch and keyboard. The full diagram is available immediately with reduced motion. The sequence stops offscreen, on page exit and when the document is hidden. Local image transitions use Web Animations. CSS coordinates navigation, focus and the flow example. Scrolling is native. |
| Search | A shared search field serves calculators, unit-aware conversions and fields. The header and homepage navigation focus the same field. Conversion suggestions precede the formula grid. Editing a query reuses the topic controls when the active topic stays the same. |
| Computation | Formula pages and individual converter routes share an instrument heading, section navigation, editable quantities, numerical readout and method disclosure. The unit converter index instead puts both unit selectors alongside an immediately updating answer. Result actions remain attached to the currently valid calculation. |
| Quantitative exploration | Pendulum period, kinetic energy, hydrostatic gauge pressure and rectangle area expose a sampled input sweep. Nine scenarios run through the existing calculation engine. The slider identifies the input, units and output. Invalid ranges receive an explanation. Editing the underlying inputs removes the study with the previous result. |
| Specialist tools | Formula Studio keeps editing, comparison and sweeps together. Measurement Lab gives the capture, calibration and measurement surfaces priority. Currency retains the date and provenance of the rate. History remains local. Exported reports use a separate print treatment. |
| Architecture | The shared design system sits above a named CSS layer containing existing functional layout rules. The old homepage calculator modal had no caller. Its duplicate calculation and result code, duplicate input assistant, pointer-tracking loop and obsolete scroll reveals were removed from the homepage. Public calculator routes remain the calculation entry point. |
| Accessibility | Native links, inputs, disclosure controls and focus outlines survive animation failure. Keyboard users can submit, navigate search results, select a winding ratio and compare samples. The trace supplies a text readout of winding counts and angle. |

The registered Signature text was consulted from local commit `2caab001`. The four November Eclipse directives and the owner’s explicit reconstruction authorization govern this implementation.

The original renderer is in [render-harmonics.py](../../scripts/render-harmonics.py). The optional animation bundle is loaded locally when requested. Fresh calculator visits and the initial homepage display do not load GSAP. A second animation library would duplicate timing and scroll facilities here. A continuously running WebGL scene would add startup and idle cost to a study that changes only on request. [GSAP timelines](https://gsap.com/docs/v3/GSAP/Timeline/) · [Motion scroll](https://motion.dev/docs/scroll) · [Licensing and attribution](../../THIRD_PARTY_NOTICES.md)

## Verification

Chrome ran 16 representative routes at **320, 390, 768, 1280 and 1440 pixels**. An initial pass found narrow-header overflow on calculator pages and the general converter. The revised pass recorded zero horizontal overflow or uncaught page exceptions in that matrix. The finished winding controls were also rechecked at all five widths. The measurement practice board, figure selection, touch emulation, keyboard submission, saved history, unit-aware search and input invalidation were exercised. [Route-family results](browser-review.json)

A 3 m × 4 m rectangle produced **12 m²**. Carrying that area into the prism calculator with 2 m depth produced **24 m³**. The rectangle sensitivity sweep at 4.5 m gave **18 m²**, leaving the original result at 12 m². The converter produced **6.56168 ft** for 2 m. Formula Studio gave **5** for a 3–4 right triangle. Text export and the print layout were checked in Chrome. The trace and calculator journeys completed with zero reported violations under the existing security policy in enforcement mode. [Workflow evidence](workflow-review.json)

Eight alternating fresh Chrome contexts per version used the same local source servers, browser and 1280 × 850 viewport. Each run issued the same first search, “rectangle area.” Service workers were bypassed for this comparison. The time to the next paint is a two-animation-frame laboratory measurement. It cannot establish real-user INP.

| Metric | Aegis median / p95 | Eclipse median / p95 |
|---|---:|---:|
| Largest contentful paint | 1,178 / 2,524 ms | 926 / 1,380 ms |
| First search input handler | 57.0 / 76.4 ms | 50.0 / 74.0 ms |
| First search through next paint | 73.0 / 100.3 ms | 63.1 / 96.3 ms |
| Cumulative layout shift | <0.001 / <0.001 | 0.025 / 0.025 |
| Initial resource body bytes | 931,350 | 1,099,834 |

The sculpture and self-hosted fonts add about 165 KiB to the cold homepage and the font switch introduces a small measurable layout shift. The hero asset was reduced from 209,468 to 111,920 bytes during review. Other winding images only load after selection. The sample is small and the highest of eight observations is the nearest-rank p95. [Raw browser measurements](browser-measures.json)

The complete automated run passed **164 tests with zero skips**. The local build generated **303 formula pages, 3,038 converter pages and 48 field pages**. Empty research fields retain their intentional search-engine exclusions. The [build audit](route-audit.json) and [repeatable verifier](../../scripts/audit-eclipse-build.mjs) cover shared assets, sitemap membership, canonical URLs and both site-verification files.

A first offline check exposed a race between navigation and pending cache writes. The service worker now waits for pending writes on a cache miss and includes the four shared formula helpers needed by the catalog. An immediate offline reload produced 12 m² and an unknown route showed the reconnect page. The converter reflowed at 200% page-content zoom in a 640-pixel viewport. At 320 pixels plus 200% content zoom, the effective 160-pixel viewport still needs horizontal scrolling. Narrow-screen testing otherwise covered 320 CSS pixels and above.

The GSAP trace sample recorded 112 frame intervals in 1.5 seconds, with a median of 13.4 ms and a p95 of 13.5 ms in headless desktop Chrome. This was a single local trace. The four main text tokens measured from 9.23:1 to 13.82:1 against the instrument plate. [Measurement details](workflow-review.json)

## Boundaries and continuation

The browser matrix samples route families. The static route audit checks every generated calculator, converter and field page for the shared theme and an absolute canonical URL. The retained foundation layer still contains historical styling. Future features should use the shared tokens and replace individual legacy components as their behavior is verified.

There was no physical camera, tracked AR surface, GPS ride, paid vision-provider session, screen-reader session or Safari/Firefox device run in this review. The practice-board and emulated touch results cover different capabilities. The static site build is local. Visual acceptance and any release decision remain with the owner.


The Eclipse implementation checkpoint is `bde7f19b990b36e11ff64935ece3aabe4a599767`. Its parent is the verified post-Aegis checkpoint `242ee4f3ae085fed55866ab18a252df7bf460704`.
