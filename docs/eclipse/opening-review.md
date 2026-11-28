# Revised Eclipse homepage

The [interaction review](interaction-review.md) documents search previews, saved comparisons and engineering views added after this opening was approved for further development.

[Local homepage](http://127.0.0.1:4173/) · [Interaction recording](views/folio-motion.webm) · [Research fields](views/research-atlas.png)

CRZ Studio's prismatic light at 0:04 informed a ribbon drawn from a moving grid of facets. Moving a pointer or dragging across the artwork turns it. The Turn the prism button gives keyboard users the same control. The ribbon settles after each turn, suspends drawing offscreen and responds immediately when reduced motion is enabled. Units and Studio use separate typographic covers linking directly to the tools.

The Table Tales recording at 0:08–0:14 shows sheets rotating about their shared upper corner. Four viewport-sized sheets unfold from the hamburger and reverse when it closes. Escape restores focus to the menu button. [Menu in motion](views/menu-in-motion.png)

The transition from dark stage to pale index at 0:05 in Lusion informed the changing grounds. Research Fields moves from pale water into layered blue and back into the workflow section. Each discipline's scale represents its released tool count relative to the largest field. On interior pages a diagonal band and reading-progress line follow native scrolling in browsers supporting scroll timelines. All text, controls and links remain usable with reduced motion. Earlier tests below document the prior opening. [Full recording study](recording-study.html)

## Shared workspaces

Barlow Condensed sets workspace titles. DM Sans handles navigation, labels and instructions. Numbers use tabular figures in calculation inputs and results. Active selections and links use blue, method text uses slate, and the warm accent distinguishes an answer. Updated foregrounds cover worked and empty results, diagrams, history, measurement controls and converter listings. Both fonts are locally hosted with their licenses. The removed winding renderer, its three images and the unused Lenis JavaScript distribution are absent from the build. Older generated HTML can still load its scrolling compatibility stylesheet.

[Search](views/revised-discovery.jpg) · [Calculator](views/revised-rectangle-area-1440.jpg) · [Worked result](views/revised-result.jpg) · [History](views/revised-history.jpg) · [Converters](views/revised-converters-1440.jpg) · [Formula Studio](views/revised-builder-1440.jpg) · [Measurement Lab](views/revised-measure-1440.jpg)

## Verification

- The complete local regression suite passed all 164 tests, including the real-browser calculator and keyboard checks.
- Chrome, Firefox and WebKit exercised 13 representative routes. The 104 route and viewport combinations produced zero recorded page exceptions or horizontal overflows. Each engine also exercised menu dismissal and a search for “rectangle area”. [Browser results](revised-browser-checks.json)
- Chrome mounted the generated page bodies for all 303 calculators, 3,038 converters and 48 fields at 390 and 1,440 pixels. All 6,778 layouts displayed their main title within a document with no horizontal overflow. This check isolates prerendered layouts. The interactive regression suite exercises calculation and history behavior separately. [Layout results](generated-layout-checks.json)
- Five fresh local Chrome sessions at 1280 × 850 recorded median largest contentful paint of 1,232 ms, cumulative layout shift of 0.0002 and 110 ms from the first search input through two animation frames. Other local verification was running during these samples. [Measurements](opening-performance.json)
- The build verifier checks generated titles, duplicate IDs, script paths, canonical URLs, sitemap membership, verification files and the artwork size budget. Desktop artwork is 61,532 bytes. The mobile crop is 26,220 bytes.
- The production build passed its route and asset audit, including 3,393 sitemap entries. In Chrome, the built homepage displayed its directory on the first offline reload after registration and returned the rectangle calculator offline after a subsequent online visit. The source development server disables HTTP caching and needed a controlled online revisit before offline search worked.
- The browser checks use desktop engines and simulated viewport sizes. Live camera, tracked AR, GPS travel, paid provider sessions, a physical iPhone running Safari and a session with a screen-reader user remain outside this verification.

Run the production build with the public origin set, then run `node scripts/audit-eclipse-build.mjs`. To repeat the layout run, start the local preview and use `node scripts/audit-eclipse-layout.mjs http://127.0.0.1:4173`. The layout runner accepts a locally installed Playwright through `AURACALC_PLAYWRIGHT` and a Chrome executable through `AURACALC_CHROME_PATH`.
