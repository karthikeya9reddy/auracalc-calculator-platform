# AuraCalc visual study

Run `$env:AURACALC_PORT = '4354'; npm run dev` from the experiment checkout and open [the visual study](http://127.0.0.1:4354/prototype/design-study/). The direction selector switches the layout and motion in place. This HTML is excluded from the published static build.

## Recording study

The local recording dated November 23 at 21:30:13 shows Horned Hare. At 00:00 it layers display type over a full-bleed print. At 00:18 a torn-paper edge changes chapters. Around 00:27 the media planes move at different speeds. At 00:36 a large word becomes a transition, followed by a pinned illustration and adjacent selection controls around 00:45. Around 01:08 the scene shifts to thin letterforms and a small paper inset, followed by a red close around 01:20.

The study uses bold print hierarchy, stepped crop marks, ink-colored paper and an independently commissioned visual composition. An illustrated plate moves within a bounded frame as the page scrolls. GSAP crop reveals and chapter entrances run on native scroll, with short press and selection responses. The underlying page scroll remains available to every control.

## Directions

| Direction     | Composition and interaction                                                                                                                                                                                                                          | Practical tradeoff                                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Field Guide   | A split opening pairs display type with an engraved survey plate. Next comes a searchable index and adjacent pinned tool preview. A hatched plot scales to the normalized calculation inputs. The plate reveals left to right as the chapter begins. | Broadest entry for first-time visitors. The typography and illustration need separate mobile space.                                                          |
| Print Edition | Large saffron and cream type opens on oxblood. The wide print becomes a second beat, followed by a linear index and a horizontal tool specimen. The plate unrolls downward and the headings follow from below.                                       | Strongest sustained visual rhythm. The tall cover moves direct discovery farther down on narrow displays.                                                    |
| Workbench     | The form and numerical receipt lead the page. The illustrated opening and file index follow. Smaller movements keep state changes close to the fields and output.                                                                                    | Shortest route into a calculation and the simplest composition to reuse on dense utility pages. Needs a strong way into the broader catalog on the homepage. |
| Survey Map    | Search opens into a gridded tool index with the selected specimen to the left. The illustrated chapter reverses its layout. Entries move from the map edge. On narrow screens, the preview follows the index.                                        | Fastest access to discovery and the most context for browsing. The grid needs careful treatment for long titles or translated text.                          |

Field Guide is the proposed default. Buttons, links, focus and controls use the same core palette of ochre, brick red and a restrained deep green. The demo's search covers six existing tools. The rectangle sample uses the published calculation definition, shared validation and unit conversion. The production calculator, menu and calculation code retain their current behavior.

## Artwork and dependencies

`survey-print.webp` is a project-original generated illustration. Image generation used the following prompt. The bitmap was resized and encoded as WebP for the preview.

> Create a standalone wide 3:2 original bitmap illustration for AuraCalc, a modern mathematical tools site. It will function as a large editorial illustration without overlaid text inside a rectangular poster panel. Art direction is a tactile early scientific atlas print in two crisp layers of blackened forest ink and muted burnt-sienna on warm luminous golden ochre paper. Depict a monumental open geometric surveying instrument constructed of two precise intersecting metal hoops, an indexed arc and a triangular sight, arranged diagonally above receding topographic contours with a deliberate open wedge. Make the mathematics tangible with finely hatched curved surfaces, deliberate line weights, dotted construction traces and a subtle ink-on-fibrous-paper effect. Deep forest shadows and selected vermilion ink strokes only. Strong central composition, clear contrast and high craft without clutter. Full bleed; legible at small crop. No text, letters, labels, logo, outlined display lettering, character, animal, alcohol, brand imagery, product packaging or imitation of a specific website’s compositions.

The display typeface is Archivo Black and the editorial serif is Baskervville. Their supplied SIL Open Font License files sit alongside the WOFF2 files. The prototype uses the same GSAP 3.13.0 core already present in AuraCalc. The ScrollTrigger 3.13.0 file is from the publisher package and carries the publisher's [standard license notice](https://gsap.com/standard-license/).

## Review and release

Review the chosen direction before applying it to the public page templates. The current Sentinel evidence is recorded separately in the [release audit](../../docs/sentinel/RELEASE_READINESS_V1_1.md).
