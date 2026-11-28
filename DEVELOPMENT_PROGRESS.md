# Eclipse development record

The [18-recording implementation map](docs/eclipse/reference-implementation.md) connects each clip to its working interaction, including the revised tool directory, sensitivity plots, dimension layers, Studio comparisons and calibration guidance.

The owner approved the current arithmetic-art opening and workspace design. The home drawing exercise was retired at the owner's request. The regular rectangle calculator and its area-to-volume workflow remain part of the catalog.

| Evidence | Where to find it |
|---|---|
| Complete collection of 18 reference recordings and four explored directions | [Recording study](docs/eclipse/recording-study.html) and [direction comparison](docs/eclipse/directions.html) |
| Approved homepage, shared typography, responsive layouts and performance samples | [Revised opening review](docs/eclipse/opening-review.md) |
| Search previews, scenario comparison, mathematical graphics and owner acceptance | [Interaction review](docs/eclipse/interaction-review.md) |
| Where future tools, units, graphics and workflows belong | [Engineering standard and Reforge handoff](docs/eclipse/engineering.md) |
| Original creative requirements and attribution | [Project Signature](docs/V1_1_PROJECT_SIGNATURE.md) and [third-party notices](THIRD_PARTY_NOTICES.md) |

The early [Eclipse review](docs/eclipse/review.md) records historical design trials. Use the revised opening review for the accepted appearance. The cool ground and slate text carry the hierarchy, blue marks active navigation, and copper identifies answers. The shared styles define their exact values and keyboard focus treatment.

The final token check used sRGB relative luminance from the actual shared stylesheet. These ratios apply to opaque foregrounds on the three specified surfaces. Disabled controls, text over images, and other composite states require component-level checks.

| Foreground | Page ground #EDF1F7 | Panel #F9FAFC | Raised surface #DFE8F3 |
|---|---:|---:|---:|
| Primary text #16243A | 13.75 | 14.92 | 12.60 |
| Secondary text #41526A | 7.02 | 7.62 | 6.43 |
| Link blue #294AA8 | 7.02 | 7.62 | 6.43 |
| Answer copper #944321 | 6.01 | 6.52 | 5.50 |

The reference review considered scroll-linked effects from Motion, chart forms from Bklit, keyboard discovery and tactile controls from Kokonut, and task-first navigation from Manus. The approved implementation uses native scrolling, an on-demand GSAP bundle, existing DOM controls and local result renderers. Importing a component stack for these interactions would duplicate facilities already exercised by the regression suite. [Motion](https://motion.dev/docs/scroll) · [Bklit](https://bklit.com/) · [Kokonut](https://kokonutui.com/) · [Manus](https://manus.im/)

## Local checkpoints and release evidence

- Aegis foundation at `242ee4f3`. Local production branch at `35bc13e8`.
- Eclipse checkpoint `1056e06d` removed the drawing exercise and corrected camera-session races and stale speed readings. All 164 tests passed. The owner confirmed the spoken result and edit notice during the one-off desktop check.
- Build cleanup excludes the original Fieldwork interaction demo. Its README describes illustrative results and mock task suggestions. The local development server retains the reference, and the public build audit rejects an accidental copy.
- The local build passed its audit across 303 calculators, 3,038 converters, 48 field pages and 3,394 sitemap entries. The full regression suite passed 164 tests with zero skips. Chrome exercised the homepage footer, About page and return to feedback at 320, 390 and 1,440 pixels. The final About text column measured 284, 341 and 744 pixels respectively without horizontal overflow.
- Physical iPhone Safari, real camera and AR tracking, outdoor GPS speed and the live paid vision provider remain unverified. Desktop WebKit and simulated camera and speed tests cover the software paths only. Release and production settings remain under owner control.
- The feedback form prepares an email to the owner-designated address. Visitors review and send it in their mail app. The browser test checks the destination, category, Unicode message and empty-form validation without sending mail. Inbox receipt requires a sent message. Local saving and export remain available.
- The expanded brief includes a separate Reforge program. The dedicated universal scientific calculator, bulk catalog expansion and advanced measurement algorithms belong to that program under the owner's scope override. Formula Studio already supports named expressions, worked steps and scenario comparisons.

- The tool directory draws a measured rule into view, field numbers settle beside their disciplines, and the feedback heading and margin move together. Native scrolling preserves keyboard, touch and scrollbar control. Reduced motion keeps all three sections static. [Browser recording](docs/eclipse/views/home-scroll.webm)
- The revised opening parts two panels around the arithmetic artwork. As it leaves the viewport, the image enlarges and the frame narrows. Directory, Fields, Flow and feedback headings enter as their sections arrive. Supported browsers also move catalog titles while preserving their stationary link targets. Shared action buttons lift on hover and compress on press. Calculator navigation has a page reveal and an entering workspace heading. Chrome at desktop and phone widths exercised the opening, section entrance and calculator navigation. The reduced-motion run kept those effects off.
