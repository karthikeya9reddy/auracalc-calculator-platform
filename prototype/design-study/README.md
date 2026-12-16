# AuraCalc working atlas

Open [the local preview](http://127.0.0.1:4354/prototype/design-study/). To restart the server from PowerShell, set `$env:AURACALC_PORT = '4354'` and run `npm run dev` from this checkout.

The preview is one continuous sequence. It uses saffron paper, oxide red, and a deep green accent. All workspace links point to current AuraCalc tools. The local preview is excluded from the public build.

## Motion reference

The reference is a 92.7-second recording of Horned Hare at 30 frames per second. The observation log combines an overview of the whole clip with denser samples around major transitions. The range records sampled frames, rather than a claim to have viewed all 2,781 frames.

| Reference time | Observed motion | AuraCalc treatment |
| --- | --- | --- |
| 00:01–00:06 | The title and woodcut move relative to the navigation as the user changes scroll direction. | Large two-line words and a diagonally framed survey engraving. The image drifts inside its crop as the cover exits. |
| 00:07–00:22 | A dark print panel follows the illustration. Lines of type rise into view before the engraved scene returns. | The saffron cover cuts along a printed measuring rule to an oxblood directory with masked heading motion. |
| 00:23–00:30 | Three objects turn and occlude each other against a fixed drawing. | A single indexed dial uses perspective turns when the selected workspace changes. |
| 00:34–00:39 | Oversized letters track horizontally with scroll and give way to a split page. | A full-width green strip of mathematical notation moves across the threshold before the workspace chapter. |
| 00:48–01:07 | A fixed specimen stays visible while its adjacent content scrolls. Clicking a selection changes the leading object. | The dial stays on the right on desktop. Scrolling the notes or choosing a workspace changes its glyph. On narrow screens the links precede the notes and jump to them. |
| 01:08–01:23 | An oversized return to artwork includes a smaller inset and then a red closing chapter. | The close uses a sparse methods panel with one prominent route. |
| 01:24–01:32 | An opaque color panel covers the previous page during navigation. | In-page navigation keeps real anchor targets and browser history. Direct tool links open the existing pages immediately. |

## Artwork and dependencies

The survey plate is an AuraCalc-original generated image, encoded as WebP. Archivo Black and Baskervville include their OFL notices. GSAP and ScrollTrigger 3.13.0 provide local scroll and selection motion. Their [standard license notice](https://gsap.com/standard-license/) applies.

## Scope

The live application and its hamburger animation are untouched by the study. Full application rollout requires approval of the visual direction under [Project Signature Ω](../../docs/V1_1_PROJECT_SIGNATURE.md). The preceding [Sentinel checkpoint](../../docs/sentinel/RELEASE_READINESS_V1_1.md) remains the release audit record.
