# Sentinel copyright and licensing review

The review covers the December 12, 2026 production release at `5c9a78a` and the corresponding experiment checkout. The repository's existing rights notice applies to original AuraCalc materials. Third-party components have separate terms. The production build distributes both the project notice and [third-party notices](../../THIRD_PARTY_NOTICES.md).

| Resource | Evidence and release status |
| --- | --- |
| GSAP core | The only package in the runtime lockfile is GSAP 3.13.0. The vendored core matches the npm publisher's distribution after normalizing line endings. Its notice remains in the file. The standard license permits this site's animation use. Separate redistribution or product scenarios need their own license assessment. [Official license](https://gsap.com/standard-license/) |
| Lenis | The served compatibility CSS and license match Lenis 1.3.27 from npm after normalizing line endings. The build includes the MIT notice. The Lenis JavaScript distribution is absent. [Publisher repository](https://github.com/darkroomengineering/lenis) |
| Fonts | The build includes DM Sans and Barlow Condensed locally with the SIL Open Font License 1.1 notices. Embedding and distribution are covered subject to the accompanying license. [Font and media register](MEDIA_RIGHTS_REGISTER.md) |
| Creative references | The project's 18-recording review maps motion principles to AuraCalc's own components. No reference recording appeared in the build inventory. The build audit rejects recordings and review directories. The documentation does not establish source clearance for every visual similarity. [Implementation record](../eclipse/reference-implementation.md) |
| Mathematical text | Published pages identify cited methods and show AuraCalc result steps. Source links and mathematical relationships do not by themselves clear reproduced prose or diagrams. The review sampled the result and source text across tool families. It did not establish passage-by-passage originality across the entire catalog. [U.S. Copyright Office on ideas and expression](https://www.copyright.gov/circs/circ33.pdf) |

## Name screening

A public search found a similarly named calculator app, AuraCalc Minimalist, in the Google Play store. Its listing is evidence of name use in a related category. The review did not establish priority, territory, registrability or a likelihood-of-confusion finding. Record the intended markets and obtain a register and common-law clearance review before claiming exclusivity or registering the name. [App listing](https://play.google.com/store/apps/details?id=com.aistudio.calc.aurapx) · [USPTO clearance guidance](https://www.uspto.gov/trademarks/search/comprehensive-clearance-search-similar-trademarks)

No ownership terms or license choices were changed. The unresolved artwork records and jurisdictional decisions are in the [media register](MEDIA_RIGHTS_REGISTER.md) and [readiness review](RELEASE_READINESS_V1_1.md).

## Experiment cleanup checkpoint

The candidate distributes the previously audited Lenis 1.3.27 module and stylesheet with their MIT notice. The unused GSAP core, ScrollTrigger and two older operator images were removed from this artifact. The npm lockfile has no packages beyond the project itself. This changes the candidate inventory. The production audit above remains historical. See [third-party notices](../../THIRD_PARTY_NOTICES.md) and the [media register](MEDIA_RIGHTS_REGISTER.md).
